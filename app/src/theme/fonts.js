import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
} from '@expo-google-fonts/outfit';
import {
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_500Medium,
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
} from '@expo-google-fonts/noto-sans-devanagari';

// Passed to useFonts() once at startup. Free Google fonts, bundled with the app.
export const FONT_FILES = {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_500Medium,
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
};

// On phones, fontWeight does NOT pick a weight of a custom font:
// each weight is its own font file, so we choose the file by name.
const OUTFIT = { regular: 'Outfit_400Regular', medium: 'Outfit_500Medium', semibold: 'Outfit_600SemiBold', bold: 'Outfit_700Bold', extrabold: 'Outfit_800ExtraBold' };
const NOTO = { regular: 'NotoSansDevanagari_400Regular', medium: 'NotoSansDevanagari_500Medium', semibold: 'NotoSansDevanagari_600SemiBold', bold: 'NotoSansDevanagari_700Bold', extrabold: 'NotoSansDevanagari_700Bold' };

// Outfit has no Hindi letters; Noto Sans Devanagari has Hindi AND English letters.
export function fontFor(weight, language) {
  return (language === 'hi' ? NOTO : OUTFIT)[weight] || OUTFIT.regular;
}