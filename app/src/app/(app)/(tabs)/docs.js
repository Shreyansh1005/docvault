import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import DocRow from '../../../components/DocRow';
import Chip from '../../../components/Chip';
import Avatar from '../../../components/Avatar';
import Segmented from '../../../components/Segmented';
import Button from '../../../components/Button';
import Icon from '../../../components/Icon';
import { api, errorText } from '../../../lib/api';
import { docName, loadTypes } from '../../../lib/docTypes';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

// Status filters. "valid" includes "upcoming" (61–90 days): both are fine for now.
const FILTERS = [
  { key: 'all', match: () => true },
  { key: 'expired', match: (d) => d.status === 'expired' },
  { key: 'expiring', match: (d) => d.status === 'expiring' },
  { key: 'valid', match: (d) => d.status === 'valid' || d.status === 'upcoming' },
  { key: 'none', match: (d) => d.status === 'none' },
];

/**
 * Docs tab: every document the user can see.
 * List view: search + status chips + member filter. Calendar view: expiries by month.
 * Everything is loaded once (GET /documents) and filtered on the phone, so filters are instant.
 * /docs?view=calendar opens straight on the calendar (used by the Home "Calendar" tile).
 */
export default function Docs() {
  const params = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { colors, brand, isDark } = useTheme();
  const s = useStyles(makeStyles);
  const insets = useSafeAreaInsets();

  const [docs, setDocs] = useState(null);
  const [members, setMembers] = useState([]);
  const [types, setTypes] = useState([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState(params.view === 'calendar' ? 'calendar' : 'list');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [member, setMember] = useState('all');
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());

  useEffect(() => {
    if (params.view === 'calendar') setView('calendar');
  }, [params.view]);

  const load = useCallback(async () => {
    try {
      const [d, fam, ty] = await Promise.all([api('/documents'), api('/family'), loadTypes()]);
      setDocs(d.data);
      setMembers(fam.data.members);
      setTypes(ty);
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

  // Filters by member + search first, so the chip counts show what each status would give
  const base = useMemo(() => {
    if (!docs) return [];
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      if (member !== 'all' && String(d.member) !== member) return false;
      if (!q) return true;
      return [docName(d, types, i18n.language), d.memberName, d.issuer, d.numberLast4, d.notes].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [docs, member, query, types, i18n.language]);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, base.filter(f.match).length])), [base]);
  const shown = base.filter(FILTERS.find((f) => f.key === status).match);

  // Calendar: documents expiring in the chosen year, per month
  const byMonth = useMemo(() => {
    const out = Array.from({ length: 12 }, () => []);
    base.forEach((d) => {
      if (!d.expiryDate) return;
      const dt = new Date(d.expiryDate);
      if (dt.getFullYear() === year) out[dt.getMonth()].push(d);
    });
    return out;
  }, [base, year]);

  const months = t('common.monthsShort', { returnObjects: true });
  const today = new Date();
  const monthTone = (list) => (list.some((d) => d.status === 'expired') ? 'red' : list.some((d) => d.status === 'expiring') ? 'amber' : 'green');

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={s.page}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[brand.emerald]} />}
      >
        {!isDark ? <LinearGradient colors={brand.band} start={{ x: 0.9, y: 0 }} end={{ x: 0.1, y: 1 }} style={[s.band, { height: insets.top + 150 }]} /> : null}

        <View style={[s.inner, { paddingTop: insets.top + 16 }]}>
          <View style={s.header}>
            <View style={{ flex: 1 }}>
              <Text style={s.eyebrow}>{t('docs.eyebrow')}</Text>
              <Text style={s.title}>{t('docs.title')}</Text>
            </View>
            <Pressable onPress={() => router.push('/add')} style={s.addBtn} accessibilityRole="button" accessibilityLabel={t('tabs.add')}>
              <Icon name="plus" size={22} color="#FFFFFF" />
            </Pressable>
          </View>

          {/* Search */}
          <View style={s.search}>
            <Icon name="search" size={19} color={colors.muted} />
            <TextInput value={query} onChangeText={setQuery} placeholder={t('docs.searchPh')} placeholderTextColor={colors.muted} style={s.searchInput} autoCorrect={false} importantForAutofill="no" />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel={t('docs.clear')}>
                <Icon name="x" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: t('docs.list') },
              { value: 'calendar', label: t('docs.calendar') },
            ]}
          />

          {/* Member filter */}
          {members.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.people}>
              <Pressable onPress={() => setMember('all')} style={[s.person, member === 'all' && s.personOn]} accessibilityState={{ selected: member === 'all' }}>
                <View style={[s.everyone, member === 'all' && { backgroundColor: brand.emerald }]}>
                  <Icon name="tree" size={20} color={member === 'all' ? '#FFFFFF' : colors.primary} />
                </View>
                <Text style={s.personName}>{t('docs.everyone')}</Text>
              </Pressable>
              {members.map((m) => {
                const on = member === String(m._id);
                return (
                  <Pressable key={m._id} onPress={() => setMember(on ? 'all' : String(m._id))} style={[s.person, on && s.personOn]} accessibilityState={{ selected: on }} accessibilityLabel={m.name}>
                    <Avatar name={m.name} color={m.avatarColor} status={m.status} size={40} />
                    <Text style={s.personName} numberOfLines={1}>
                      {m.name.split(' ')[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {error ? (
            <Pressable onPress={load} style={s.error}>
              <Text style={s.errorText}>
                {error} · {t('common.retry')}
              </Text>
            </Pressable>
          ) : null}

          {!docs ? (
            <ActivityIndicator style={{ marginTop: 30 }} color={colors.primary} />
          ) : docs.length === 0 ? (
            <View style={s.empty}>
              <Text style={s.emptyTitle}>{t('home.emptyTitle')}</Text>
              <Text style={s.muted}>{t('home.emptyBody')}</Text>
              <Button title={t('home.emptyCta')} icon="plus" onPress={() => router.push('/add')} style={{ marginTop: 12 }} />
            </View>
          ) : view === 'list' ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {FILTERS.map((f) => (
                  <Chip key={f.key} label={t(`docs.f.${f.key}`)} count={counts[f.key]} selected={status === f.key} onPress={() => setStatus(f.key)} />
                ))}
              </ScrollView>
              {shown.length === 0 ? (
                <View style={s.empty}>
                  <Text style={s.muted}>{t('docs.noMatch')}</Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {shown.map((d) => (
                    <DocRow key={d._id} doc={d} types={types} showMember={member === 'all'} onPress={() => router.push(`/doc/${d._id}`)} />
                  ))}
                </View>
              )}
            </>
          ) : (
            <>
              {/* Calendar: year switcher, 12 month tiles, then the chosen month's documents */}
              <View style={s.yearRow}>
                <Pressable onPress={() => setYear(year - 1)} style={s.yearBtn} hitSlop={8} accessibilityLabel={String(year - 1)}>
                  <Icon name="back" size={20} color={colors.text} />
                </Pressable>
                <Text style={s.year}>{year}</Text>
                <Pressable onPress={() => setYear(year + 1)} style={s.yearBtn} hitSlop={8} accessibilityLabel={String(year + 1)}>
                  <Icon name="chevron" size={20} color={colors.text} />
                </Pressable>
              </View>
              <View style={s.months}>
                {byMonth.map((list, i) => {
                  const on = i === month;
                  const isNow = year === today.getFullYear() && i === today.getMonth();
                  const tone = colors[monthTone(list)];
                  return (
                    <Pressable key={i} onPress={() => setMonth(i)} style={[s.month, on && s.monthOn, isNow && !on && { borderColor: brand.emerald }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                      <Text style={[s.monthName, on && { color: '#FFFFFF' }]}>{Array.isArray(months) ? months[i] : i + 1}</Text>
                      {list.length ? (
                        <View style={[s.monthCount, { backgroundColor: on ? 'rgba(255,255,255,0.25)' : tone.bg }]}>
                          <Text style={[s.monthCountText, { color: on ? '#FFFFFF' : tone.fg }]}>{list.length}</Text>
                        </View>
                      ) : (
                        <Text style={[s.monthDash, on && { color: 'rgba(255,255,255,0.7)' }]}>–</Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
              <Text style={s.section}>{t('docs.inMonth', { m: Array.isArray(months) ? months[month] : month + 1, y: year, n: byMonth[month].length })}</Text>
              {byMonth[month].length === 0 ? (
                <View style={s.empty}>
                  <Text style={s.muted}>{t('docs.nothingMonth')}</Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {byMonth[month].map((d) => (
                    <DocRow key={d._id} doc={d} types={types} showMember={member === 'all'} onPress={() => router.push(`/doc/${d._id}`)} />
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = ({ colors, font, radius, space, isDark, brand }) => ({
  page: { flex: 1, backgroundColor: colors.bg },
  band: { position: 'absolute', left: 0, right: 0, top: 0, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  eyebrow: { fontFamily: font('bold'), fontSize: 12, letterSpacing: 1, color: isDark ? brand.mint : brand.onBandMuted },
  title: { fontFamily: font('bold'), fontSize: 26, color: '#FFFFFF' },
  addBtn: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: isDark ? colors.border : 'rgba(255,255,255,0.25)' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.cardBorder, shadowColor: '#021F18', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  searchInput: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: 10 },
  people: { gap: 8 },
  person: { width: 66, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
  personOn: { borderColor: brand.emerald, backgroundColor: colors.successSoft },
  everyone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.infoSoft },
  personName: { fontFamily: font('semibold'), fontSize: 12, color: colors.text, marginTop: 5, maxWidth: 60 },
  error: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
  errorText: { fontFamily: font('medium'), fontSize: 13, color: colors.danger },
  empty: { padding: 18, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, gap: 6 },
  emptyTitle: { fontFamily: font('bold'), fontSize: 17, color: colors.text },
  muted: { fontFamily: font('regular'), fontSize: 14, lineHeight: 20, color: colors.muted },
  section: { fontFamily: font('bold'), fontSize: 17, color: colors.text, marginTop: 4 },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  yearBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  year: { fontFamily: 'Outfit_800ExtraBold', fontSize: 26, color: colors.text, minWidth: 80, textAlign: 'center' },
  months: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  month: { width: '23%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.cardBorder },
  monthOn: { backgroundColor: isDark ? brand.emerald : brand.deep, borderColor: isDark ? brand.emerald : brand.deep },
  monthName: { fontFamily: font('bold'), fontSize: 13, color: colors.text },
  monthCount: { minWidth: 26, paddingHorizontal: 6, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  monthCountText: { fontFamily: 'Outfit_800ExtraBold', fontSize: 13 },
  monthDash: { fontFamily: font('bold'), fontSize: 14, color: colors.muted, lineHeight: 22 },
});