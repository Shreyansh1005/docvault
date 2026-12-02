import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme } from '../theme/ThemeContext';

// NOV / 28 tile, coloured by the document's status (red expired, amber soon, green fine)
export default function DateBadge({ date, status }) {
  const { t } = useTranslation();
  const { tone } = useTheme();
  const s = useStyles(makeStyles);
  const c = tone(status);
  const d = new Date(date);
  // returnObjects: get the whole months array from the translation file
  const months = t('common.monthsShort', { returnObjects: true });

  return (
    <View style={[s.box, { backgroundColor: c.bg }]}>
      <Text style={[s.month, { color: c.fg }]}>{Array.isArray(months) ? months[d.getMonth()] : ''}</Text>
      <Text style={[s.day, { color: c.fg }]}>{d.getDate()}</Text>
    </View>
  );
}

const makeStyles = ({ font, radius }) => ({
  box: { width: 52, borderRadius: radius.md, paddingVertical: 6, alignItems: 'center' },
  month: { fontFamily: font('bold'), fontSize: 11 },
  day: { fontFamily: 'Outfit_800ExtraBold', fontSize: 21, lineHeight: 24 },
});