import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Screen from '../../components/Screen';
import TopBar from '../../components/TopBar';
import Chip from '../../components/Chip';
import Banner from '../../components/Banner';
import Icon from '../../components/Icon';
import { api, errorText } from '../../lib/api';
import { useStyles, useTheme } from '../../theme/ThemeContext';

// Icon + colour set per notification type (colour sets come from the theme: red / amber / green)
const LOOK = {
  reminder: { icon: 'calendar', tone: 'amber' },
  invite: { icon: 'mail', tone: 'green' },
  family: { icon: 'tree', tone: 'green' },
  system: { icon: 'bell', tone: 'green' },
};

/**
 * The bell screen: every in-app notification, newest first.
 * Tapping one marks it read and opens what it is about (a document, or the Family tab).
 */
export default function Notifications() {
  const { t } = useTranslation();
  const { colors, brand } = useTheme();
  const s = useStyles(makeStyles);

  const [items, setItems] = useState(null); // null = still loading
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api('/notifications');
      setItems(data);
      setError('');
    } catch (err) {
      setError(errorText(err, t));
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // Mark some (ids) or all (no ids) as read. Update the screen first so it feels instant.
  const markRead = async (ids) => {
    setItems((list) => list?.map((n) => (!ids || ids.includes(n._id) ? { ...n, read: true } : n)));
    try {
      await api('/notifications/read', { method: 'POST', body: ids ? { ids } : {} });
    } catch {
      // not critical: it will show as unread again on the next load
    }
  };

  const markAll = async () => {
    setMarking(true);
    await markRead();
    setMarking(false);
  };

  const open = (n) => {
    if (!n.read) markRead([n._id]);
    if (n.document) router.push(`/doc/${n.document}`);
    else if (n.type === 'invite' || n.type === 'family') router.navigate('/family');
  };

  const unread = items?.filter((n) => !n.read).length ?? 0;
  const shown = (items || []).filter((n) => filter === 'all' || !n.read);

  // Split into "Today" and "Earlier"
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const today = shown.filter((n) => new Date(n.createdAt) >= startOfToday);
  const earlier = shown.filter((n) => new Date(n.createdAt) < startOfToday);

  const ago = (date) => {
    const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (mins < 1) return t('notes.justNow');
    if (mins < 60) return t('notes.minAgo', { n: mins });
    if (mins < 60 * 24) return t('notes.hrAgo', { n: Math.floor(mins / 60) });
    return t('notes.dayAgo', { n: Math.floor(mins / 1440) });
  };

  const row = (n) => {
    const look = LOOK[n.type] || LOOK.system;
    const tone = colors[look.tone];
    const opens = Boolean(n.document) || n.type === 'invite' || n.type === 'family';
    return (
      <Pressable key={n._id} onPress={() => open(n)} style={({ pressed }) => [s.item, !n.read && s.itemUnread, pressed && { opacity: 0.8 }]} accessibilityRole="button">
        <View style={[s.iconBox, { backgroundColor: tone.bg }]}>
          <Icon name={look.icon} size={19} color={tone.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.itemTitle, !n.read && s.bold]}>{n.title}</Text>
          {n.body ? <Text style={s.itemBody}>{n.body}</Text> : null}
          <Text style={s.time}>{ago(n.createdAt)}</Text>
        </View>
        {!n.read ? <View style={[s.dot, { backgroundColor: brand.emerald }]} /> : opens ? <Icon name="chevron" size={18} color={colors.muted} /> : null}
      </Pressable>
    );
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[brand.emerald]} />}>
      <TopBar title={t('notes.title')} />
      <Banner message={error} />

      <View style={s.filters}>
        <Chip label={t('notes.all')} selected={filter === 'all'} onPress={() => setFilter('all')} count={items?.length} />
        <Chip label={t('notes.unread')} selected={filter === 'unread'} onPress={() => setFilter('unread')} count={unread} />
        {unread ? (
          <Pressable onPress={markAll} disabled={marking} hitSlop={8} style={s.markAll}>
            {marking ? <ActivityIndicator size="small" color={colors.primary} /> : <Text style={s.link}>{t('notes.markAll')}</Text>}
          </Pressable>
        ) : null}
      </View>

      {items === null && !error ? (
        [0, 1, 2, 3].map((i) => <View key={i} style={s.skeleton} />)
      ) : shown.length === 0 ? (
        <View style={s.empty}>
          <View style={[s.emptyIcon, { backgroundColor: colors.green.bg }]}>
            <Icon name={filter === 'unread' ? 'checkAll' : 'bell'} size={26} color={colors.green.fg} />
          </View>
          <Text style={s.emptyTitle}>{filter === 'unread' && items?.length ? t('notes.emptyUnread') : t('notes.empty')}</Text>
          {filter === 'all' ? <Text style={s.muted}>{t('notes.emptyBody')}</Text> : null}
        </View>
      ) : (
        <>
          {today.length ? <Text style={s.section}>{t('notes.today')}</Text> : null}
          {today.map(row)}
          {earlier.length ? <Text style={s.section}>{t('notes.earlier')}</Text> : null}
          {earlier.map(row)}
        </>
      )}
    </Screen>
  );
}

const makeStyles = ({ colors, font, radius, space }) => ({
  filters: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: space.md },
  markAll: { marginLeft: 'auto' },
  link: { fontFamily: font('bold'), fontSize: 14, color: colors.primary },
  section: { fontFamily: font('bold'), fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.muted, marginTop: space.md, marginBottom: space.sm },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: 10 },
  itemUnread: { borderColor: colors.focus, borderLeftWidth: 4 },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontFamily: font('semibold'), fontSize: 15, lineHeight: 21, color: colors.text },
  bold: { fontFamily: font('bold') },
  itemBody: { fontFamily: font('regular'), fontSize: 13, lineHeight: 19, color: colors.muted, marginTop: 2 },
  time: { fontFamily: font('medium'), fontSize: 12, color: colors.muted, marginTop: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  skeleton: { height: 78, borderRadius: radius.lg, backgroundColor: colors.skeleton, marginBottom: 10 },
  empty: { alignItems: 'center', padding: 28, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, gap: 8, marginTop: space.md },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontFamily: font('bold'), fontSize: 17, color: colors.text, textAlign: 'center' },
  muted: { fontFamily: font('regular'), fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: 'center' },
});