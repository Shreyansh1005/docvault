import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import DateBadge from './DateBadge';
import Icon from './Icon';
import { docName } from '../lib/docTypes';
import { useStyles, useTheme } from '../theme/ThemeContext';

/** "12 days left", "expired 3 days ago", "no expiry date"… for a decorated document */
export function whenText(d, t) {
  if (d.daysLeft === null || d.daysLeft === undefined) return t('home.noExpiry');
  if (d.daysLeft < 0) return t('home.expiredAgo', { n: -d.daysLeft });
  if (d.daysLeft === 0) return t('home.expiresToday');
  return t('home.daysLeft', { n: d.daysLeft });
}

/**
 * One document in a list: date tile coloured by status, name, who it belongs to and when it expires.
 *   <DocRow doc={d} types={types} showMember onPress={…} />
 */
export default function DocRow({ doc, types, showMember = true, onPress }) {
  const { t, i18n } = useTranslation();
  const { colors, tone } = useTheme();
  const s = useStyles(makeStyles);
  const c = tone(doc.status);
  const sub = [showMember ? doc.memberName : null, whenText(doc, t)].filter(Boolean).join(' · ');

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]} accessibilityRole="button">
      {doc.expiryDate ? (
        <DateBadge date={doc.expiryDate} status={doc.status} />
      ) : (
        <View style={[s.none, { backgroundColor: c.bg }]}>
          <Icon name="shield" size={22} color={c.fg} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>
          {docName(doc, types, i18n.language)}
        </Text>
        <Text style={[s.sub, (doc.status === 'expired' || doc.status === 'expiring') && { color: c.fg }]} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {doc.fileCount ? <Icon name="file" size={16} color={colors.muted} /> : null}
      {doc.visibility === 'private' ? <Icon name="lock" size={16} color={colors.muted} /> : null}
      <Icon name="chevron" size={18} color={colors.muted} />
    </Pressable>
  );
}

const makeStyles = ({ colors, font, radius }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingRight: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  none: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font('bold'), fontSize: 15, color: colors.text },
  sub: { fontFamily: font('regular'), fontSize: 13, color: colors.muted, marginTop: 1 },
});