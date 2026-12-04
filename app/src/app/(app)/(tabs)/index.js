import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Bars3D from '../../../components/Bars3D';
import QuickTile from '../../../components/QuickTile';
import DateBadge from '../../../components/DateBadge';
import Button from '../../../components/Button';
import Icon from '../../../components/Icon';
import { api, errorText } from '../../../lib/api';
import { useAuth } from '../../../context/AuthContext';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

// The document-type catalogue rarely changes: fetch it once per app run and keep it here
let typeNames = null;
async function loadTypeNames() {
  if (typeNames) return typeNames;
  const { data } = await api('/document-types');
  typeNames = Object.fromEntries(data.map((ty) => [ty.key, ty.name]));
  return typeNames;
}

export default function Home() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const theme = useTheme();
  const { colors, brand, isDark } = theme;
  const s = useStyles(makeStyles);
  const insets = useSafeAreaInsets();

  const [dash, setDash] = useState(null); // { counts, attention, upcoming }
  const [people, setPeople] = useState(0);
  const [unread, setUnread] = useState(0);
  const [names, setNames] = useState({});
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      // Promise.all: start all four requests at once and wait for all of them
      const [d, fam, notes, types] = await Promise.all([
        api('/documents/dashboard'),
        api('/family'),
        api('/notifications?unread=1'),
        loadTypeNames(),
      ]);
      setDash(d.data);
      setPeople(fam.data.members.length);
      setUnread(notes.unread || 0);
      setNames(types);
      setError('');
    } catch (err) {
      setError(errorText(err, t));
    }
  }, [t]);

  // useFocusEffect: reload every time this tab comes into view (e.g. after adding a document)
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

  const c = dash?.counts;
  const valid = c ? c.valid + c.upcoming + c.none : 0; // "no expiry" documents (e.g. Aadhaar) count as fine
  const soon = c?.expiring ?? 0;
  const expired = c?.expired ?? 0;
  const coming = dash ? [...dash.attention, ...dash.upcoming].slice(0, 3) : [];

  const docName = (d) => d.title || names[d.type]?.[i18n.language] || names[d.type]?.en || d.type;
  const when = (d) =>
    d.daysLeft === null ? t('home.noExpiry') : d.daysLeft < 0 ? t('home.expiredAgo', { n: -d.daysLeft }) : d.daysLeft === 0 ? t('home.expiresToday') : t('home.daysLeft', { n: d.daysLeft });

  const bars = [
    { value: valid, label: t('home.valid'), front: brand.emerald, top: brand.mint, side: brand.deep },
    { value: soon, label: t('home.soon'), front: brand.amber, top: brand.amberTop, side: brand.amberEdge },
    { value: expired, label: t('home.expired'), front: brand.coral, top: brand.coralLight, side: brand.coralEdge },
  ];

  const heroInner = (
    <View style={s.heroRow}>
      <View style={s.heroText}>
        <Text style={s.eyebrow}>{t('home.vault')}</Text>
        <Text style={s.big}>{c ? c.total : '–'}</Text>
        <Text style={s.muted}>{t('home.docsPeople', { p: people })}</Text>
        {c ? (
          <View style={[s.pill, { backgroundColor: soon + expired ? colors.amber.bg : colors.green.bg }]}>
            <Text style={[s.pillText, { color: soon + expired ? colors.amber.fg : colors.green.fg }]}>
              {soon + expired ? t('home.renewals', { n: soon }) : t('home.allGood')}
            </Text>
          </View>
        ) : null}
      </View>
      <Bars3D bars={bars} />
    </View>
  );

  return (
    <View style={s.page}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[brand.emerald]} />}
      >
        {/* Light mode: dark green band behind the greeting (variant 2). Dark mode: no band (variant 3). */}
        {!isDark ? <LinearGradient colors={brand.band} start={{ x: 0.9, y: 0 }} end={{ x: 0.1, y: 1 }} style={[s.band, { height: insets.top + 190 }]} /> : null}

        <View style={[s.inner, { paddingTop: insets.top + 16 }]}>
          <View style={s.header}>
            <View style={{ flex: 1 }}>
              <Text style={s.hello}>{t('home.greeting')}</Text>
              <Text style={s.name} numberOfLines={1}>
                {user?.name}
              </Text>
            </View>
            <Pressable style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.7 }]} onPress={() => router.push('/notifications')} accessibilityRole="button" accessibilityLabel={`Notifications, ${unread} new`}>
              <Icon name="bell" size={21} color="#FFFFFF" />
              {unread ? (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>

          {/* The 3D hero card: a darker block under the card makes it look raised */}
          <View style={s.heroEdge}>
            {isDark ? (
              <LinearGradient colors={colors.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
                {heroInner}
              </LinearGradient>
            ) : (
              <View style={s.hero}>{heroInner}</View>
            )}
          </View>

          {error ? (
            <Pressable onPress={load} style={s.error}>
              <Text style={s.errorText}>
                {t('home.loadFailed')} {error} · {t('common.retry')}
              </Text>
            </Pressable>
          ) : null}

          <View style={s.tiles}>
            <QuickTile icon="scan" label={t('home.scan')} tone="green" onPress={() => router.push('/add')} />
            <QuickTile icon="plus" label={t('home.addDoc')} tone="amber" onPress={() => router.push('/add')} />
            <QuickTile icon="tree" label={t('home.familyTree')} onPress={() => router.navigate('/family')} />
            <QuickTile icon="calendar" label={t('home.calendar')} onPress={() => router.navigate({ pathname: '/docs', params: { view: 'calendar' } })} />
          </View>

          <View style={s.sectionRow}>
            <Text style={s.section}>{t('home.comingUp')}</Text>
            <Pressable onPress={() => router.navigate('/docs')} hitSlop={8}>
              <Text style={s.link}>{t('home.viewAll')}</Text>
            </Pressable>
          </View>

          {c && c.total === 0 ? (
            <View style={s.empty}>
              <Text style={s.emptyTitle}>{t('home.emptyTitle')}</Text>
              <Text style={s.muted}>{t('home.emptyBody')}</Text>
              <Button title={t('home.emptyCta')} icon="plus" onPress={() => router.push('/add')} style={{ marginTop: 12 }} />
            </View>
          ) : c && coming.length === 0 ? (
            <View style={s.empty}>
              <Text style={s.muted}>{t('home.nothingSoon')}</Text>
            </View>
          ) : !c ? (
            [0, 1, 2].map((i) => <View key={i} style={s.skeleton} />)
          ) : (
            coming.map((d) => (
              <Pressable key={d._id} style={({ pressed }) => [s.item, pressed && { opacity: 0.8 }]} onPress={() => router.push(`/doc/${d._id}`)}>
                <DateBadge date={d.expiryDate} status={d.status} />
                <View style={{ flex: 1 }}>
                  <Text style={s.itemTitle} numberOfLines={1}>
                    {docName(d)}
                  </Text>
                  <Text style={s.itemSub} numberOfLines={1}>
                    {d.memberName} · {when(d)}
                  </Text>
                </View>
                <Icon name="chevron" size={18} color={colors.muted} />
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = ({ colors, font, radius, space, isDark, brand }) => ({
  page: { flex: 1, backgroundColor: colors.bg },
  band: { position: 'absolute', left: 0, right: 0, top: 0, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hello: { fontFamily: 'NotoSansDevanagari_400Regular', fontSize: 14, color: isDark ? colors.muted : brand.onBandMuted },
  name: { fontFamily: font('bold'), fontSize: 25, color: '#FFFFFF' },
  iconBtn: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: isDark ? colors.border : 'rgba(255,255,255,0.22)' },
  badge: { position: 'absolute', top: -5, right: -5, minWidth: 19, height: 19, paddingHorizontal: 4, borderRadius: 10, backgroundColor: '#FBBF24', alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: 'Outfit_800ExtraBold', fontSize: 11, color: '#3B2600' },
  heroEdge: { borderRadius: radius.xl, backgroundColor: colors.heroEdge, paddingBottom: 8, shadowColor: '#021F18', shadowOpacity: isDark ? 0.5 : 0.2, shadowRadius: 20, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  hero: { borderRadius: radius.xl, padding: 20, backgroundColor: colors.card, borderWidth: isDark ? 1 : 0, borderColor: 'rgba(110,231,183,0.25)' },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  heroText: { flex: 1, alignSelf: 'stretch', gap: 4 },
  eyebrow: { fontFamily: font('bold'), fontSize: 12, letterSpacing: 1, color: isDark ? brand.mint : brand.deep },
  big: { fontFamily: 'Outfit_800ExtraBold', fontSize: 50, lineHeight: 56, letterSpacing: -1.5, color: colors.text },
  muted: { fontFamily: font('regular'), fontSize: 14, lineHeight: 20, color: colors.muted },
  pill: { marginTop: 'auto', alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10 },
  pillText: { fontFamily: font('bold'), fontSize: 12 },
  error: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
  errorText: { fontFamily: font('medium'), fontSize: 13, color: colors.danger },
  tiles: { flexDirection: 'row', gap: 10 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: -6 },
  section: { fontFamily: font('bold'), fontSize: 19, color: colors.text },
  link: { fontFamily: font('bold'), fontSize: 14, color: colors.primary },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, marginTop: -8 },
  itemTitle: { fontFamily: font('bold'), fontSize: 15, color: colors.text },
  itemSub: { fontFamily: font('regular'), fontSize: 13, color: colors.muted, marginTop: 1 },
  skeleton: { height: 76, borderRadius: radius.lg, backgroundColor: colors.skeleton, marginTop: -8 },
  empty: { padding: 18, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, gap: 6 },
  emptyTitle: { fontFamily: font('bold'), fontSize: 17, color: colors.text },
});