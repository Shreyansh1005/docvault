import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { API_URL } from '../config';
import { ApiError, getAuthToken } from './api';

// Everything about document files: picking (camera / gallery / PDF), uploading, opening.
// Picked files are normalised to { uri, name, mimeType, size, file? } (file = the browser File on web).

const isWeb = Platform.OS === 'web';
export const MAX_FILE_MB = 5; // must match the backend's MAX_FILE_MB

const fromImage = (a, i) => ({
  uri: a.uri,
  name: a.fileName || `photo-${Date.now()}-${i}.jpg`,
  mimeType: a.mimeType || 'image/jpeg',
  size: a.fileSize,
  file: a.file,
});

/** Take a photo with the camera (phones only). Returns [] if cancelled or not allowed. */
export async function takePhoto() {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('camera');
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 });
  return r.canceled ? [] : r.assets.map(fromImage);
}

/** Choose photos from the gallery. quality 0.6 keeps phone photos well under 5 MB. */
export async function pickPhotos() {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsMultipleSelection: true, selectionLimit: 4 });
  return r.canceled ? [] : r.assets.map(fromImage);
}

/** Choose PDFs or images from files / Drive. */
export async function pickDocuments() {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], multiple: true, copyToCacheDirectory: true });
  return r.canceled ? [] : r.assets.map((a) => ({ uri: a.uri, name: a.name, mimeType: a.mimeType || 'application/pdf', size: a.size, file: a.file }));
}

export const tooBig = (f) => (f.size || 0) > MAX_FILE_MB * 1024 * 1024;

/**
 * Upload up to 4 files to a document: POST /documents/:id/files (multipart/form-data, field "files").
 * On phones FormData takes { uri, name, type }; in the browser it takes the real File object.
 * No Content-Type header: fetch adds it with the multipart boundary itself.
 */
export async function uploadFiles(docId, files) {
  const form = new FormData();
  for (const f of files) {
    if (isWeb && f.file) form.append('files', f.file, f.name);
    else form.append('files', { uri: f.uri, name: f.name, type: f.mimeType });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  let res;
  try {
    res = await fetch(`${API_URL}/documents/${docId}/files`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${getAuthToken()}` },
      body: form,
      signal: controller.signal,
    });
  } catch (err) {
    throw new ApiError('Network error', 0, err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || `Upload failed (${res.status})`, res.status, data.code);
  return data;
}

/**
 * Open a stored file. The download needs our login token, so a plain link won't work:
 *  - web: fetch it with the token, then open the result in a new browser tab
 *  - phone: download it into the app's cache folder, then show the share sheet
 *    (from there: open in a PDF viewer / gallery, save to Files, send on WhatsApp…)
 */
export async function openFile(docId, file) {
  const url = `${API_URL}/documents/${docId}/files/${file._id}`;
  const headers = { Authorization: `Bearer ${getAuthToken()}` };

  if (isWeb) {
    const res = await fetch(`${url}?inline=1`, { headers });
    if (!res.ok) throw new ApiError('Download failed', res.status);
    const blobUrl = URL.createObjectURL(await res.blob());
    window.open(blobUrl, '_blank');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return;
  }

  const safeName = file.name.replace(/[^\w.\-]+/g, '_');
  const dest = new File(Paths.cache, safeName);
  await File.downloadFileAsync(url, dest, { headers, idempotent: true });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(dest.uri, { mimeType: file.mime, dialogTitle: file.name });
}

/** 1536000 → "1.5 MB" */
export function prettySize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}