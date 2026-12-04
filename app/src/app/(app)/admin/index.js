import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, Switch, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Screen from '../../../components/Screen';
import Segmented from '../../../components/Segmented';
import Chip from '../../../components/Chip';
import Banner from '../../../components/Banner';
import Button from '../../../components/Button';
import TextField from '../../../components/TextField';
import Icon from '../../../components/Icon';
import { api, errorText } from '../../../lib/api';
import { tr, CATEGORY_TONE } from '../../../lib/docTypes';
import { useAuth } from '../../../context/AuthContext';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

/**
 * Platform admin panel (role: 'admin' only — DocVault staff, not family admins).
 * Overview · Users · Reminders · Document types.
 * The backend only gives counts and dates here, never document numbers or files.
 */
export default function Admin() {
  const { t, i18n } = useTranslation();
  const { signOut } = useAuth();
  const { colors, brand } = useTheme();
  const s = useStyles(makeStyles);

  const [tab, setTab] = useState('overview');
  const [types, setTypes] = useState([]); // full catalogue incl. inactive (used by every section for names)
  const [refreshKey, setRefreshKey] = useState(0); // bump to make the open section reload
  const [refreshing, setRefreshing] = useState(false);

  const loadTypes = useCallback(async () => {
    try {
      const { data } = await api('/admin/document-types');
      setTypes(data);
    } catch {
      // each section shows its own error
    }
  }, []);

  // Reload when we come back from the type form
  useFocusEffect(
    useCallback(() => {
      loadTypes();
      setRefreshKey((k) => k + 1);
    }, [loadTypes])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTypes();
    setRefreshKey((k) => k + 1);
    setTimeout(() => setRefreshing(false), 400);
  };

  const typeName = (key) => {
    const ty = types.find((x) => x.key === key);
    return ty ? tr(ty.name, i18n.language) : key;
  };

  // "4 Dec 2026" in the app language (month names come from the translations)
  const months = t('common.monthsShort', { returnObjects: true });
  const fmt = (d) => {
    if (!d) return '';
    const x = new Date(d);
    const m = months[x.getMonth()] || '';
    return `${x.getDate()} ${m.charAt(0) + m.slice(1).toLowerCase()} ${x.getFullYear()}`;
  };

  const section = { refreshKey, typeName, fmt, t, s, colors, brand };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[brand.emerald]} />}>
      <View style={s.header}>
        <View style={[s.shield, { backgroundColor: brand.deep }]}>
          <Icon name="shield" size={22} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{t('admin.title')}</Text>
          <Text style={s.muted}>{t('admin.subtitle')}</Text>
        </View>
        <Pressable onPress={signOut} style={s.iconBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('admin.logout')}>
          <Icon name="logout" size={20} color={colors.text} />
        </Pressable>
      </View>

      <Segmented
        value={tab}
        onChange={setTab}
        style={{ marginBottom: 18 }}
        options={[
          { value: 'overview', label: t('admin.tabs.overview') },
          { value: 'users', label: t('admin.tabs.users') },
          { value: 'reminders', label: t('admin.tabs.reminders') },
          { value: 'types', label: t('admin.tabs.types') },
        ]}
      />

      {tab === 'overview' ? <Overview {...section} /> : null}
      {tab === 'users' ? <Users {...section} /> : null}
      {tab === 'reminders' ? <Reminders {...section} /> : null}
      {tab === 'types' ? <Types {...section} types={types} reloadTypes={loadTypes} /> : null}
    </Screen>
  );
}

/* ───────────── Overview ───────────── */

function Overview({ refreshKey, typeName, t, s, colors, brand }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/admin/stats')
      .then(({ data }) => {
        setStats(data);
        setError('');
      })
      .catch((err) => setError(errorText(err, t)));
  }, [refreshKey, t]);

  if (!stats) return error ? <Banner message={error} /> : <Skeleton s={s} />;

  // Fill in the days with no sign-ups so the chart always has 14 bars
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000 + 5.5 * 3_600_000); // the backend groups by India time
    const key = d.toISOString().slice(0, 10);
    days.push({ key, n: stats.signups.find((x) => x._id === key)?.count || 0, label: key.slice(8) });
  }
  const maxDay = Math.max(1, ...days.map((d) => d.n));
  const byType = stats.documents.byType.slice(0, 8);
  const maxType = Math.max(1, ...byType.map((x) => x.count));

  return (
    <View style={{ gap: 12 }}>
      <Banner message={error} />
      <View style={s.grid}>
        <Stat s={s} icon="users" tone={colors.green} n={stats.users.total} label={t('admin.users')} sub={`${stats.users.verified} ${t('admin.verified').toLowerCase()}`} />
        <Stat s={s} icon="user" tone={colors.green} n={stats.users.active7d} label={t('admin.active7d')} sub={`${stats.users.unverified} ${t('admin.unverified').toLowerCase()}`} />
        <Stat s={s} icon="tree" tone={colors.green} n={stats.families} label={t('admin.families')} sub={`${stats.members} ${t('admin.members').toLowerCase()}`} />
        <Stat s={s} icon="doc" tone={colors.green} n={stats.documents.total} label={t('admin.documents')} sub={`${stats.documents.withFiles} ${t('admin.withFiles')}`} />
        <Stat s={s} icon="bell" tone={colors.amber} n={stats.reminders.sentToday} label={t('admin.sentToday')} sub={`${stats.reminders.sentWeek} ${t('admin.sentWeek').toLowerCase()}`} />
        <Stat s={s} icon="x" tone={stats.reminders.failedWeek ? colors.red : colors.green} n={stats.reminders.failedWeek} label={t('admin.failedWeek')} />
        <Stat s={s} icon="upload" tone={colors.green} n={`${stats.storageMb}`} unit="MB" label={t('admin.storage')} />
      </View>

      <View style={s.panel}>
        <Text style={s.panelTitle}>{t('admin.signups')}</Text>
        <View style={s.chart}>
          {days.map((d) => (
            <View key={d.key} style={s.barCol}>
              <Text style={s.barN}>{d.n || ''}</Text>
              <View style={[s.bar, { height: 4 + (d.n / maxDay) * 86, backgroundColor: d.n ? brand.emerald : colors.skeleton }]} />
              <Text style={s.barLabel}>{d.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={s.panel}>
        <Text style={s.panelTitle}>{t('admin.byType')}</Text>
        {byType.length === 0 ? <Text style={s.muted}>{t('admin.noData')}</Text> : null}
        {byType.map((x) => (
          <View key={x._id} style={s.hRow}>
            <Text style={s.hLabel} numberOfLines={1}>
              {typeName(x._id)}
            </Text>
            <View style={s.hTrack}>
              <View style={[s.hFill, { width: `${(x.count / maxType) * 100}%`, backgroundColor: brand.emerald }]} />
            </View>
            <Text style={s.hN}>{x.count}</Text>
          </View>
        ))}
      </View>

      <View style={s.note}>
        <Icon name="lock" size={16} color={colors.muted} />
        <Text style={[s.muted, { flex: 1 }]}>{t('admin.privacy')}</Text>
      </View>
    </View>
  );
}

function Stat({ s, icon, tone, n, unit, label, sub }) {
  return (
    <View style={s.stat}>
      <View style={[s.statIcon, { backgroundColor: tone.bg }]}>
        <Icon name={icon} size={17} color={tone.fg} />
      </View>
      <Text style={s.statN}>
        {n}
        {unit ? <Text style={s.statUnit}> {unit}</Text> : null}
      </Text>
      <Text style={s.statLabel}>{label}</Text>
      {sub ? <Text style={s.statSub}>{sub}</Text> : null}
    </View>
  );
}

/* ───────────── Users ───────────── */

function Users({ refreshKey, fmt, t, s, colors }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(''); // '' | verified | unverified | disabled
  const [list, setList] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState(null); // id of the expanded user
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(null); // id waiting for "tap again to delete"
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const timer = useRef(null);

  const fetchPage = useCallback(
    async (p) => {
      const qs = new URLSearchParams({ page: String(p) });
      if (q.trim()) qs.set('q', q.trim());
      if (status) qs.set('status', status);
      const res = await api(`/admin/users?${qs}`);
      setPages(res.pages);
      setTotal(res.total);
      setPage(p);
      return res.data;
    },
    [q, status]
  );

  // Wait 350 ms after typing stops before searching, so we don't call the server on every key
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      fetchPage(1)
        .then((data) => {
          setList(data);
          setError('');
        })
        .catch((err) => setError(errorText(err, t)));
    }, 350);
    return () => clearTimeout(timer.current);
  }, [fetchPage, refreshKey, t]);

  const more = async () => {
    setLoadingMore(true);
    try {
      const data = await fetchPage(page + 1);
      setList((l) => [...l, ...data]);
    } catch (err) {
      setError(errorText(err, t));
    }
    setLoadingMore(false);
  };

  const act = async (u, action) => {
    if (action === 'delete' && confirm !== u._id) return setConfirm(u._id);
    setBusy(u._id + action);
    setError('');
    setNotice('');
    try {
      if (action === 'toggle') {
        const res = await api(`/admin/users/${u._id}`, { method: 'PATCH', body: { isActive: !u.isActive } });
        setList((l) => l.map((x) => (x._id === u._id ? { ...x, isActive: res.data.isActive } : x)));
        setNotice(res.message);
      } else if (action === 'resend') {
        const res = await api(`/admin/users/${u._id}/resend-verification`, { method: 'POST' });
        setNotice(res.message);
      } else if (action === 'delete') {
        const res = await api(`/admin/users/${u._id}`, { method: 'DELETE' });
        setList((l) => l.filter((x) => x._id !== u._id));
        setTotal((n) => n - 1);
        setNotice(res.message);
      }
    } catch (err) {
      setError(errorText(err, t));
    }
    setBusy('');
    setConfirm(null);
  };

  return (
    <View>
      <TextField value={q} onChangeText={setQ} placeholder={t('admin.search')} style={{ marginBottom: 10 }} />
      <View style={s.chips}>
        {[
          ['', t('admin.all')],
          ['verified', t('admin.verified')],
          ['unverified', t('admin.unverified')],
          ['disabled', t('admin.disabled')],
        ].map(([v, label]) => (
          <Chip key={v || 'all'} label={label} selected={status === v} onPress={() => setStatus(v)} />
        ))}
      </View>
      <Banner message={error} />
      <Banner message={notice} kind="success" />
      {list ? <Text style={[s.muted, { marginBottom: 8 }]}>{t('admin.total', { n: total })}</Text> : null}

      {list === null ? (
        <Skeleton s={s} />
      ) : list.length === 0 ? (
        <View style={s.panel}>
          <Text style={s.muted}>{t('admin.noUsers')}</Text>
        </View>
      ) : (
        list.map((u) => {
          const expanded = open === u._id;
          const isAdmin = u.role === 'admin';
          return (
            <View key={u._id} style={[s.card, !u.isActive && { opacity: 0.7 }]}>
              <Pressable onPress={() => setOpen(expanded ? null : u._id)} style={s.userRow} accessibilityRole="button">
                <View style={[s.initial, { backgroundColor: isAdmin ? colors.amber.bg : colors.green.bg }]}>
                  <Text style={[s.initialText, { color: isAdmin ? colors.amber.fg : colors.green.fg }]}>{u.name?.[0]?.toUpperCase() || '?'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={s.nameRow}>
                    <Text style={s.cardTitle} numberOfLines={1}>
                      {u.name}
                    </Text>
                    {isAdmin ? <Icon name="crown" size={14} color={colors.amber.fg} /> : null}
                  </View>
                  <Text style={s.cardSub} numberOfLines={1}>
                    {u.email}
                  </Text>
                  <View style={s.badges}>
                    {!u.isVerified ? <Badge s={s} tone={colors.amber} text={t('admin.unverified')} /> : null}
                    {!u.isActive ? <Badge s={s} tone={colors.red} text={t('admin.disabled')} /> : null}
                    <Text style={s.cardMeta}>{u.family ? t('admin.membersDocs', { m: u.members, d: u.documents }) : t('admin.noFamily')}</Text>
                  </View>
                </View>
                <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}>
                  <Icon name="chevron" size={18} color={colors.muted} />
                </View>
              </Pressable>

              {expanded ? (
                <View style={s.details}>
                  {u.family?.name ? <Text style={s.cardMeta}>{u.family.name}</Text> : null}
                  {u.mobile ? <Text style={s.cardMeta}>+91 {u.mobile}</Text> : null}
                  <Text style={s.cardMeta}>
                    {t('admin.joined', { date: fmt(u.createdAt) })} · {u.lastLoginAt ? t('admin.lastLogin', { date: fmt(u.lastLoginAt) }) : t('admin.never')}
                  </Text>
                  {!isAdmin ? (
                    <View style={s.actions}>
                      <SmallBtn s={s} icon={u.isActive ? 'lock' : 'check'} label={u.isActive ? t('admin.disable') : t('admin.enable')} busy={busy === u._id + 'toggle'} onPress={() => act(u, 'toggle')} color={colors.text} />
                      {!u.isVerified ? <SmallBtn s={s} icon="send" label={t('admin.resend')} busy={busy === u._id + 'resend'} onPress={() => act(u, 'resend')} color={colors.primary} /> : null}
                      <SmallBtn s={s} icon="trash" label={confirm === u._id ? t('admin.confirmDelete') : t('admin.delete')} busy={busy === u._id + 'delete'} onPress={() => act(u, 'delete')} color={colors.danger} strong={confirm === u._id} />
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })
      )}

      {list && page < pages ? <Button title={t('admin.loadMore')} variant="secondary" loading={loadingMore} onPress={more} style={{ marginTop: 6 }} /> : null}
    </View>
  );
}

/* ───────────── Reminders ───────────── */

function Reminders({ refreshKey, typeName, fmt, t, s, colors }) {
  const [status, setStatus] = useState('');
  const [list, setList] = useState(null);
  const [total, setTotal] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api(`/admin/reminders${status ? `?status=${status}` : ''}`);
      setList(res.data);
      setTotal(res.total);
      setError('');
    } catch (err) {
      setError(errorText(err, t));
    }
  }, [status, t]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const runNow = async () => {
    setRunning(true);
    setNotice('');
    setError('');
    try {
      const { data } = await api('/admin/reminders/run', { method: 'POST', timeout: 120_000 });
      setNotice(t('admin.ran', { sent: data?.sent ?? 0, failed: data?.failed ?? 0 }));
      await load();
    } catch (err) {
      setError(errorText(err, t));
    }
    setRunning(false);
  };

  return (
    <View>
      <Button title={t('admin.runNow')} icon="play" loading={running} onPress={runNow} style={{ marginBottom: 14 }} />
      <View style={s.chips}>
        {[
          ['', t('admin.all')],
          ['sent', t('admin.sent')],
          ['failed', t('admin.failed')],
        ].map(([v, label]) => (
          <Chip key={v || 'all'} label={label} selected={status === v} onPress={() => setStatus(v)} />
        ))}
      </View>
      <Banner message={error} />
      <Banner message={notice} kind="success" />
      {list ? <Text style={[s.muted, { marginBottom: 8 }]}>{t('admin.total', { n: total })}</Text> : null}

      {list === null ? (
        <Skeleton s={s} />
      ) : list.length === 0 ? (
        <View style={s.panel}>
          <Text style={s.muted}>{t('admin.noLogs')}</Text>
        </View>
      ) : (
        list.map((r) => {
          const ok = r.status === 'sent';
          const tone = ok ? colors.green : colors.red;
          return (
            <View key={r._id} style={[s.card, s.logRow]}>
              <View style={[s.statIcon, { backgroundColor: tone.bg }]}>
                <Icon name={ok ? 'check' : 'x'} size={16} color={tone.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle} numberOfLines={1}>
                  {r.document ? r.document.title || typeName(r.document.type) : '—'}
                </Text>
                <Text style={s.cardSub}>
                  {r.daysBefore === 0 ? t('admin.dayOf') : t('admin.daysBefore', { n: r.daysBefore })} · {t('admin.expiry', { date: fmt(r.expiryDate) })}
                </Text>
                <Text style={s.cardMeta}>
                  {fmt(r.createdAt)} · {t('admin.recipients', { n: r.recipients?.length || 0 })}
                </Text>
                {r.error ? <Text style={[s.cardMeta, { color: colors.danger }]}>{r.error}</Text> : null}
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

/* ───────────── Document types ───────────── */

function Types({ types, reloadTypes, t, s, colors, brand }) {
  const { i18n } = useTranslation();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const toggle = async (ty) => {
    setBusy(ty._id);
    setError('');
    try {
      await api(`/admin/document-types/${ty._id}`, { method: 'PATCH', body: { active: !ty.active } });
      await reloadTypes();
    } catch (err) {
      setError(errorText(err, t));
    }
    setBusy('');
  };

  return (
    <View>
      <Button title={t('admin.addType')} icon="plus" onPress={() => router.push('/admin/type')} style={{ marginBottom: 14 }} />
      <Banner message={error} />
      {types.length === 0 ? <Skeleton s={s} /> : null}
      {types.map((ty) => (
        <Pressable key={ty._id} onPress={() => router.push({ pathname: '/admin/type', params: { id: ty._id } })} style={({ pressed }) => [s.card, s.logRow, !ty.active && { opacity: 0.6 }, pressed && { opacity: 0.8 }]}>
          <View style={[s.statIcon, { backgroundColor: CATEGORY_TONE[ty.category] || CATEGORY_TONE.other }]}>
            <Icon name="doc" size={16} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle} numberOfLines={1}>
              {tr(ty.name, i18n.language)}
              {!ty.active ? <Text style={s.cardMeta}>{`  · ${t('admin.inactive')}`}</Text> : null}
            </Text>
            <Text style={s.cardSub} numberOfLines={1}>
              {ty.key} · {t(`admin.categories.${ty.category}`)}
            </Text>
            <Text style={s.cardMeta} numberOfLines={1}>
              {ty.hasExpiry ? t('admin.reminderDays', { days: ty.defaultReminderDays.join(', ') }) : t('admin.noExpiry')}
            </Text>
          </View>
          {busy === ty._id ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Switch value={ty.active} onValueChange={() => toggle(ty)} trackColor={{ true: brand.emerald }} thumbColor="#FFFFFF" />
          )}
        </Pressable>
      ))}
    </View>
  );
}

/* ───────────── small pieces ───────────── */

function Badge({ s, tone, text }) {
  return (
    <View style={[s.badge, { backgroundColor: tone.bg }]}>
      <Text style={[s.badgeText, { color: tone.fg }]}>{text}</Text>
    </View>
  );
}

function SmallBtn({ s, icon, label, onPress, busy, color, strong }) {
  return (
    <Pressable onPress={onPress} disabled={busy} style={({ pressed }) => [s.smallBtn, strong && { borderColor: color }, pressed && { opacity: 0.7 }]} accessibilityRole="button">
      {busy ? <ActivityIndicator size="small" color={color} /> : <Icon name={icon} size={15} color={color} />}
      <Text style={[s.smallBtnText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function Skeleton({ s }) {
  return [0, 1, 2].map((i) => <View key={i} style={s.skeleton} />);
}

const makeStyles = ({ colors, font, radius, space }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  shield: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font('bold'), fontSize: 24, color: colors.text },
  iconBtn: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  muted: { fontFamily: font('regular'), fontSize: 13, lineHeight: 19, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flexGrow: 1, flexBasis: '46%', padding: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderBottomWidth: 4, borderBottomColor: colors.tileEdge },
  statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statN: { fontFamily: 'Outfit_800ExtraBold', fontSize: 28, lineHeight: 34, color: colors.text, marginTop: 8 },
  statUnit: { fontFamily: font('bold'), fontSize: 14, color: colors.muted },
  statLabel: { fontFamily: font('semibold'), fontSize: 13, color: colors.text },
  statSub: { fontFamily: font('regular'), fontSize: 12, color: colors.muted, marginTop: 1 },
  panel: { padding: 16, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  panelTitle: { fontFamily: font('bold'), fontSize: 16, color: colors.text, marginBottom: 12 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 124 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '100%', maxWidth: 18, borderRadius: 5 },
  barN: { fontFamily: font('bold'), fontSize: 10, color: colors.text, marginBottom: 2 },
  barLabel: { fontFamily: font('medium'), fontSize: 9, color: colors.muted, marginTop: 4 },
  hRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  hLabel: { width: 110, fontFamily: font('medium'), fontSize: 13, color: colors.text },
  hTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.skeleton, overflow: 'hidden' },
  hFill: { height: '100%', borderRadius: 5 },
  hN: { width: 28, textAlign: 'right', fontFamily: font('bold'), fontSize: 13, color: colors.text },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingHorizontal: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: space.md },
  card: { padding: 12, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: 10 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  initial: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  initialText: { fontFamily: 'Outfit_800ExtraBold', fontSize: 18 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontFamily: font('bold'), fontSize: 15, color: colors.text, flexShrink: 1 },
  cardSub: { fontFamily: font('regular'), fontSize: 13, color: colors.muted, marginTop: 1 },
  cardMeta: { fontFamily: font('medium'), fontSize: 12, color: colors.muted, marginTop: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 },
  badge: { paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999 },
  badgeText: { fontFamily: font('bold'), fontSize: 11 },
  details: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card },
  smallBtnText: { fontFamily: font('bold'), fontSize: 13 },
  skeleton: { height: 72, borderRadius: radius.lg, backgroundColor: colors.skeleton, marginBottom: 10 },
});