import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { setLanguage } from '../i18n';
import { useStyles } from '../theme/ThemeContext';

const OPTIONS = [
  { code: 'en', label: 'EN', font: 'Outfit_700Bold' },
  { code: 'hi', label: 'हिं', font: 'NotoSansDevanagari_600SemiBold' },
];

// EN | हिं toggle. onDark: styled for the green band. onChange: also save to the account.
export default function LanguageSwitch({ onChange, onDark = false }) {
  const { i18n } = useTranslation();
  const s = useStyles(makeStyles);

  const choose = async (code) => {
    if (code === i18n.language) return;
    await setLanguage(code);
    onChange?.(code);
  };

  return (
    <View style={[s.row, onDark && s.rowDark]} accessibilityRole="radiogroup">
      {OPTIONS.map((o) => {
        const active = i18n.language === o.code;
        return (
          <Pressable
            key={o.code}
            onPress={() => choose(o.code)}
            style={[s.pill, active && (onDark ? s.activeDark : s.active)]}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
          >
            <Text style={[s.text, { fontFamily: o.font }, onDark && s.textDark, active && (onDark ? s.textActiveDark : s.textActive)]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = ({ colors, brand, radius }) => ({
  row: { flexDirection: 'row', alignSelf: 'flex-start', padding: 3, borderRadius: radius.pill, backgroundColor: colors.segment },
  rowDark: { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  pill: { paddingVertical: 6, paddingHorizontal: 13, borderRadius: radius.pill },
  active: { backgroundColor: colors.segmentActive },
  activeDark: { backgroundColor: '#FFFFFF' },
  text: { fontSize: 13, color: colors.muted },
  textDark: { color: brand.onBandMuted },
  textActive: { color: colors.text },
  textActiveDark: { color: '#053D30' },
});