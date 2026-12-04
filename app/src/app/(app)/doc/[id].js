import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, RefreshControl, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import FormScreen from '../../../components/FormScreen';
import TopBar from '../../../components/TopBar';
import Banner from '../../../components/Banner';
import Icon from '../../../components/Icon';
import { whenText } from '../../../components/DocRow';
import { api, errorText } from '../../../lib/api';
import { docName, tr } from '../../../lib/docTypes';
import { toDMY } from '../../../lib/family';
import { MAX_FILE_MB, openFile, pickDocuments, pickPhotos, prettySize, takePhoto, tooBig, uploadFiles } from '../../../lib/files';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

// Hero colours per status: [gradient start, gradient end, raised edge]
const HERO = {
  expired: ['#F87171', '#B91C1C', '#7F1D1D'],
  expiring: ['#FBBF24', '#D97706', '#92400E'],
  upcoming: ['#34D399', '#047857', '#064E3B'],
  valid: ['#34D399', '#047857', '#064E3B'],
  none: ['#5EEAD4', '#0F766E', '#134E4A'],
};

/**
 * One document: status hero with the days left, masked number (tap to reveal), dates,
 * files (open / add / remove), and the renewal guide with a tickable checklist.
 */
export default function DocumentDetail() {
  const { id, notice: firstNotice } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, brand } = useTheme();
  const s = useStyles(makeStyles);

  const [doc, setDoc] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(firstNotice || '');
  const [refreshing, setRefreshing] = useState(false);
  const [revealed, setRevealed] = useState('');
  const [busy, setBusy] = useState(''); // 'reveal' | 'upload' | fileId | 'delete'
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [removeFile, setRemoveFile] = useState(''); // file id waiting for "tap again"

  const load = useCallback(async () => {
    try {
      const { data } = await api(`/documents/${id}`);
      setDoc(data);
      setError('');
    } catch (err) {
      setError(errorText(err, t));
    }
  }, [id, t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const act = async (key, fn) => {
    setBusy(key);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy('');
    }
  };

  const reveal = () =>
    revealed
      ? setRevealed('')
      : act('reveal', async () => {
          const { data } = await api(`/documents/${id}/reveal`, { method: 'POST' });
          setRevealed(data.number);
          setTimeout(() => setRevealed(''), 30_000); // hide again after 30 s
        });

  const addFiles = async (picker) => {
    let picked;
    try {
      picked = await picker();
    } catch (e) {
      return setError(e.message === 'camera' ? t('add.cameraDenied') : t('errors.GENERIC'));
    }
    if (!picked.length) return;
    if (picked.some(tooBig)) setNotice(t('add.tooBig', { mb: MAX_FILE_MB }));
    const ok = picked.filter((f) => !tooBig(f)).slice(0, 4);
    if (!ok.length) return;
    await act('upload', async () => {
      await uploadFiles(id, ok);
      setNotice(t('doc.uploaded', { n: ok.length }));
      await load();
    });
  };

  const tick = async (index, done) => {
    setDoc((d) => ({ ...d, checklist: d.checklist.map((v, i) => (i === index ? done : v)) })); // update the screen first, feels instant
    try {
      await api(`/documents/${id}/checklist`, { method: 'PATCH', body: { index, done } });
    } catch (err) {
      setError(errorText(err, t));
      load();
    }
  };

  const remove = () =>
    act('delete', async () => {
      await api(`/documents/${id}`, { method: 'DELETE' });
      router.canGoBack() ? router.back() : router.replace('/docs');
    });

  if (!doc) {
    return (
      <FormScreen>
        <TopBar title={t('doc.title')} />
        {error ? <Banner message={error} /> : <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />}
      </FormScreen>
    );
  }

  const info = doc.typeInfo;
  const hero = HERO[doc.status] || HERO.valid;
  const steps = info?.steps || [];
  const done = doc.checklist.filter(Boolean).length;
  const bigNumber = doc.daysLeft === null ? '∞' : Math.abs(doc.daysLeft);
  const bigLabel = doc.daysLeft === null ? t('doc.noExpiry') : doc.daysLeft < 0 ? t('doc.daysAgo') : t('doc.daysLeft');

  return (
    <FormScreen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} colors={[brand.emerald]} />}>
      <TopBar title={docName(doc, info ? [info] : [], lang)} right={doc.canEdit ? { icon: 'edit', label: t('doc.edit'), onPress: () => router.push(`/add?id=${doc._id}`) } : undefined} />

      {/* Status hero: a raised gradient card, the colour says it all */}
      <View style={[s.heroEdge, { backgroundColor: hero[2] }]}>
        <LinearGradient colors={[hero[0], hero[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.heroEyebrow}>{t(`doc.status.${doc.status}`)}</Text>
            <Text style={s.heroTitle} numberOfLines={2}>
              {docName(doc, info ? [info] : [], lang)}
            </Text>
            <Pressable onPress={() => router.push(`/member/${doc.member}`)} hitSlop={6}>
              <Text style={s.heroSub}>{doc.memberName} ›</Text>
            </Pressable>
            {doc.visibility === 'private' ? (
              <View style={s.privatePill}>
                <Icon name="lock" size={12} color="#FFFFFF" />
                <Text style={s.privateText}>{t('add.private')}</Text>
              </View>
            ) : null}
          </View>
          <View style={s.countBox}>
            <Text style={s.countN}>{bigNumber}</Text>
            <Text style={s.countLabel}>{bigLabel}</Text>
          </View>
        </LinearGradient>
      </View>

      <Banner message={error} />
      <Banner message={notice} kind="success" />

      {/* Details */}
      <View style={s.card}>
        {doc.numberMasked || doc.numberLast4 ? (
          <Row label={info ? tr(info.numberLabel, lang) : t('add.number')}>
            <View style={s.numberRow}>
              <Text style={s.number} selectable>
                {revealed || doc.numberMasked}
              </Text>
              {!info?.maskOnly ? (
                <Pressable onPress={reveal} hitSlop={10} accessibilityLabel={revealed ? t('common.hideShort') : t('common.showShort')}>
                  {busy === 'reveal' ? <ActivityIndicator size="small" color={colors.primary} /> : <Icon name={revealed ? 'eyeOff' : 'eye'} size={20} color={colors.primary} />}
                </Pressable>
              ) : null}
            </View>
          </Row>
        ) : null}
        <Row label={info ? tr(info.expiryLabel, lang) : t('add.expiryDate')} value={doc.expiryDate ? `${toDMY(doc.expiryDate)}  ·  ${whenText(doc, t)}` : t('home.noExpiry')} />
        {doc.issueDate ? <Row label={t('add.issueDate')} value={toDMY(doc.issueDate)} /> : null}
        {doc.issuer ? <Row label={t('add.issuer')} value={doc.issuer} /> : null}
        {doc.expiryDate && doc.reminderDays?.length ? <Row label={t('doc.reminders')} value={doc.reminderDays.map((d) => (d === 0 ? t('add.onDay') : t('add.daysBefore', { n: d, count: d }))).join(', ')} /> : null}
        {doc.notes ? <Row label={t('add.notes')} value={doc.notes} last /> : null}
      </View>

      {/* Files */}
      <View style={s.sectionRow}>
        <Text style={s.section}>{t('doc.files', { n: doc.files.length })}</Text>
        {busy === 'upload' ? <ActivityIndicator size="small" color={colors.primary} /> : null}
      </View>
      {doc.files.map((f) => (
        <View key={f._id} style={s.fileRow}>
          <Pressable style={s.fileMain} onPress={() => act(f._id, () => openFile(id, f))} accessibilityRole="button" accessibilityLabel={`${t('doc.open')} ${f.name}`}>
            <View style={s.fileIcon}>
              {busy === f._id ? <ActivityIndicator size="small" color={colors.primary} /> : <Icon name={f.mime === 'application/pdf' ? 'file' : 'camera'} size={18} color={colors.primary} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.fileName} numberOfLines={1}>
                {f.name}
              </Text>
              <Text style={s.muted}>
                {prettySize(f.size)} · {t('doc.tapOpen')}
              </Text>
            </View>
          </Pressable>
          {doc.canEdit ? (
            <Pressable
              onPress={() =>
                removeFile === f._id
                  ? act(`rm-${f._id}`, async () => {
                      await api(`/documents/${id}/files/${f._id}`, { method: 'DELETE' });
                      setRemoveFile('');
                      await load();
                    })
                  : setRemoveFile(f._id)
              }
              hitSlop={8}
              style={removeFile === f._id ? s.rmConfirm : null}
              accessibilityLabel={t('add.removeFile')}
            >
              {removeFile === f._id ? <Text style={s.rmText}>{t('doc.remove')}</Text> : <Icon name="trash" size={18} color={colors.muted} />}
            </Pressable>
          ) : null}
        </View>
      ))}
      {doc.canEdit && doc.files.length < 6 ? (
        <View style={s.pickRow}>
          {Platform.OS !== 'web' ? <SmallPick icon="camera" label={t('add.camera')} onPress={() => addFiles(takePhoto)} /> : null}
          <SmallPick icon="upload" label={t('add.gallery')} onPress={() => addFiles(pickPhotos)} />
          <SmallPick icon="file" label={t('add.pdf')} onPress={() => addFiles(pickDocuments)} />
        </View>
      ) : null}

      {/* Renewal guide */}
      {info && (steps.length || info.portal?.url) ? (
        <>
          <View style={s.sectionRow}>
            <Text style={s.section}>{t('doc.renew')}</Text>
            {steps.length ? <Text style={s.muted}>{t('doc.stepsDone', { d: done, n: steps.length })}</Text> : null}
          </View>
          <View style={s.card}>
            {steps.length ? (
              <View style={s.progressTrack}>
                <View style={[s.progressFill, { width: `${(done / steps.length) * 100}%` }]} />
              </View>
            ) : null}
            {steps.map((st, i) => {
              const on = Boolean(doc.checklist[i]);
              return (
                <Pressable key={i} onPress={() => tick(i, !on)} style={s.step} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                  <View style={[s.box, on && { backgroundColor: brand.emerald, borderColor: brand.emerald }]}>{on ? <Icon name="check" size={14} color="#FFFFFF" strokeWidth={3} /> : null}</View>
                  <Text style={[s.stepText, on && s.stepDone]}>{tr(st, lang)}</Text>
                </Pressable>
              );
            })}
            {info.documentsNeeded?.length ? (
              <View style={{ marginTop: 10, gap: 4 }}>
                <Text style={s.smallHead}>{t('doc.keepReady')}</Text>
                {info.documentsNeeded.map((d, i) => (
                  <Text key={i} style={s.muted}>
                    • {tr(d, lang)}
                  </Text>
                ))}
              </View>
            ) : null}
            {info.portal?.url ? (
              <Pressable onPress={() => Linking.openURL(info.portal.url)} style={s.portal} accessibilityRole="link">
                <Icon name="globe" size={18} color="#FFFFFF" />
                <Text style={s.portalText}>{t('doc.openPortal', { name: info.portal.name })}</Text>
                <Icon name="arrowRight" size={16} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}

      {/* Danger zone */}
      {doc.canEdit ? (
        <View style={{ marginTop: 22, gap: 10 }}>
          <Pressable onPress={() => router.push(`/add?id=${doc._id}`)} style={s.action}>
            <Icon name="calendar" size={19} color={colors.primary} />
            <Text style={s.actionText}>{t('doc.renewed')}</Text>
          </Pressable>
          <Pressable onPress={() => (confirmDelete ? remove() : setConfirmDelete(true))} style={[s.action, confirmDelete && { borderColor: colors.danger, backgroundColor: colors.dangerSoft }]}>
            {busy === 'delete' ? <ActivityIndicator size="small" color={colors.danger} /> : <Icon name="trash" size={19} color={colors.danger} />}
            <Text style={[s.actionText, { color: colors.danger }]}>{confirmDelete ? t('member.tapConfirm') : t('doc.delete')}</Text>
          </Pressable>
          {confirmDelete ? (
            <Pressable onPress={() => setConfirmDelete(false)} hitSlop={8}>
              <Text style={[s.link, { textAlign: 'center' }]}>{t('common.cancel')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </FormScreen>
  );
}

function Row({ label, value, children, last }) {
  const s = useStyles(makeStyles);
  return (
    <View style={[s.row, last && { borderBottomWidth: 0 }]}>
      <Text style={s.rowLabel}>{label}</Text>
      {children || <Text style={s.rowValue}>{value}</Text>}
    </View>
  );
}

function SmallPick({ icon, label, onPress }) {
  const { colors } = useTheme();
  const s = useStyles(makeStyles);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.smallPick, pressed && { opacity: 0.75 }]} accessibilityRole="button">
      <Icon name={icon} size={18} color={colors.primary} />
      <Text style={s.smallPickText}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = ({ colors, font, radius, space, brand }) => ({
  heroEdge: { borderRadius: radius.xl, paddingBottom: 7, marginBottom: space.lg, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  hero: { borderRadius: radius.xl, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroEyebrow: { fontFamily: font('bold'), fontSize: 12, letterSpacing: 1, color: 'rgba(255,255,255,0.85)', textTransform: 'uppercase' },
  heroTitle: { fontFamily: font('bold'), fontSize: 22, color: '#FFFFFF' },
  heroSub: { fontFamily: font('semibold'), fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  privatePill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 6, paddingVertical: 4, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.2)' },
  privateText: { fontFamily: font('bold'), fontSize: 11, color: '#FFFFFF' },
  countBox: { minWidth: 92, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 8, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  countN: { fontFamily: 'Outfit_800ExtraBold', fontSize: 38, lineHeight: 42, color: '#FFFFFF' },
  countLabel: { fontFamily: font('bold'), fontSize: 11, color: 'rgba(255,255,255,0.9)', textAlign: 'center' },
  card: { borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, paddingHorizontal: 14, paddingVertical: 6, marginBottom: space.lg },
  row: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 3 },
  rowLabel: { fontFamily: font('medium'), fontSize: 12, color: colors.muted },
  rowValue: { fontFamily: font('semibold'), fontSize: 15, color: colors.text },
  numberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  number: { fontFamily: 'Outfit_700Bold', fontSize: 18, letterSpacing: 1.5, color: colors.text },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  section: { fontFamily: font('bold'), fontSize: 18, color: colors.text },
  muted: { fontFamily: font('regular'), fontSize: 13, lineHeight: 19, color: colors.muted },
  link: { fontFamily: font('bold'), fontSize: 14, color: colors.primary },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingRight: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: 8 },
  fileMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  fileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.infoSoft },
  fileName: { fontFamily: font('semibold'), fontSize: 14, color: colors.text },
  rmConfirm: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.dangerSoft },
  rmText: { fontFamily: font('bold'), fontSize: 13, color: colors.danger },
  pickRow: { flexDirection: 'row', gap: 8, marginBottom: space.xl },
  smallPick: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border },
  smallPickText: { fontFamily: font('bold'), fontSize: 13, color: colors.primary },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.segment, marginTop: 10, marginBottom: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: brand.emerald },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepText: { flex: 1, fontFamily: font('medium'), fontSize: 14, lineHeight: 20, color: colors.text },
  stepDone: { color: colors.muted, textDecorationLine: 'line-through' },
  smallHead: { fontFamily: font('bold'), fontSize: 13, color: colors.text },
  portal: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 12, padding: 14, borderRadius: radius.md, backgroundColor: brand.deep },
  portalText: { flex: 1, fontFamily: font('bold'), fontSize: 14, color: '#FFFFFF' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  actionText: { fontFamily: font('bold'), fontSize: 15, color: colors.primary },
});