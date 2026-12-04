import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import FormScreen from '../../../components/FormScreen';
import TopBar from '../../../components/TopBar';
import Avatar from '../../../components/Avatar';
import DocRow from '../../../components/DocRow';
import Button from '../../../components/Button';
import Banner from '../../../components/Banner';
import TextField from '../../../components/TextField';
import Icon from '../../../components/Icon';
import { api, errorText } from '../../../lib/api';
import { loadTypes } from '../../../lib/docTypes';
import { ageFrom } from '../../../lib/family';
import { checkEmail, cleanEmail } from '../../../lib/validate';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

/**
 * One family member: profile, document counts, their documents, and admin actions
 * (invite to log in, cancel invite, make admin, remove login, delete).
 */
export default function MemberDetail() {
  const { id } = useLocalSearchParams();
  const { t } = useTranslation();
  const { colors, brand } = useTheme();
  const s = useStyles(makeStyles);

  const [data, setData] = useState(null); // { member, documents, counts }
  const [extra, setExtra] = useState(null); // this member's row from GET /family (login + invite info)
  const [role, setRole] = useState('member');
  const [myMember, setMyMember] = useState(null);
  const [inviteId, setInviteId] = useState(null);
  const [types, setTypes] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(''); // which action is running
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [confirm, setConfirm] = useState(''); // 'delete' | 'removeLogin' | 'admin' while asking "are you sure?"

  const load = useCallback(async () => {
    try {
      const [m, fam, ty] = await Promise.all([api(`/members/${id}`), api('/family'), loadTypes()]);
      setData(m.data);
      setExtra(fam.data.members.find((x) => String(x._id) === String(id)) || null);
      setRole(fam.data.myRole);
      setMyMember(fam.data.myMember);
      setTypes(ty);
      if (fam.data.myRole === 'admin') {
        const inv = await api('/family/invites');
        const pending = inv.data.find((i) => i.status === 'pending' && String(i.member?._id) === String(id));
        setInviteId(pending?._id || null);
      }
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

  // Run one admin action, show its message, reload
  const run = async (key, fn) => {
    setBusy(key);
    setError('');
    setNotice('');
    try {
      const res = await fn();
      setNotice(res?.message || '');
      setConfirm('');
      await load();
      return true;
    } catch (err) {
      setError(errorText(err, t));
      return false;
    } finally {
      setBusy('');
    }
  };

  const sendInvite = () => {
    const bad = checkEmail(email);
    if (bad) return setEmailError(t(bad));
    setEmailError('');
    run('invite', () => api('/family/invites', { method: 'POST', body: { email: cleanEmail(email), memberId: id } })).then((ok) => ok && setInviteOpen(false));
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await api(`/members/${id}`, { method: 'DELETE' });
      router.canGoBack() ? router.back() : router.replace('/family');
    } catch (err) {
      setError(errorText(err, t));
      setBusy('');
    }
  };

  if (!data) {
    return (
      <FormScreen>
        <TopBar title={t('member.title')} />
        {error ? <Banner message={error} /> : <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />}
      </FormScreen>
    );
  }

  const m = data.member;
  const isAdmin = role === 'admin';
  const isMe = String(m._id) === String(myMember);
  const canEdit = isAdmin || isMe;
  const age = ageFrom(m.dateOfBirth);
  const c = data.counts;
  const facts = [
    age !== null ? t('member.age', { n: age }) : null,
    m.gender ? t(`member.${m.gender}`) : null,
    m.bloodGroup || null,
  ].filter(Boolean);

  const loginLine = extra?.hasLogin
    ? extra.login?.familyRole === 'admin'
      ? t('member.loginAdmin')
      : t('member.loginYes')
    : extra?.invitePending
      ? t('member.invitedTo', { email: extra.invitePending })
      : t('member.loginNo');

  return (
    <FormScreen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} colors={[brand.emerald]} />}>
      <TopBar title={isMe ? t('member.you') : m.name} right={canEdit ? { icon: 'edit', label: t('member.editTitle'), onPress: () => router.push(`/member/form?id=${m._id}`) } : undefined} />

      {/* Profile card */}
      <View style={s.cardEdge}>
        <View style={s.card}>
          <Avatar name={m.name} color={m.avatarColor} status={extra?.status} size={92} badge={extra?.hasLogin ? 'login' : extra?.invitePending ? 'invited' : null} highlight={isMe} />
          <Text style={s.name}>{m.name}</Text>
          <Text style={s.rel}>{t(`relation.${m.relation}`)}</Text>
          {facts.length ? (
            <View style={s.facts}>
              {facts.map((f) => (
                <View key={f} style={s.fact}>
                  <Text style={s.factText}>{f}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <View style={s.loginRow}>
            <Icon name={extra?.hasLogin ? 'shield' : 'mail'} size={15} color={extra?.hasLogin ? colors.success : colors.muted} />
            <Text style={s.loginText}>{loginLine}</Text>
          </View>
        </View>
      </View>

      {/* Counts */}
      <View style={s.stats}>
        <Stat n={c.expired} label={t('home.expired')} tone="red" />
        <Stat n={c.expiring} label={t('home.soon')} tone="amber" />
        <Stat n={c.valid + c.upcoming + c.none} label={t('home.valid')} tone="green" />
      </View>

      <Banner message={error} />
      <Banner message={notice} kind="success" />

      <View style={s.sectionRow}>
        <Text style={s.section}>{t('member.documents', { n: c.total })}</Text>
        <Pressable onPress={() => router.push(`/add?member=${m._id}`)} hitSlop={8}>
          <Text style={s.link}>{t('member.addDoc')}</Text>
        </Pressable>
      </View>

      {data.documents.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.muted}>{t('member.noDocs', { name: m.name.split(' ')[0] })}</Text>
          <Button title={t('member.addDocFor', { name: m.name.split(' ')[0] })} icon="plus" variant="secondary" onPress={() => router.push(`/add?member=${m._id}`)} style={{ marginTop: 10 }} />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {data.documents.map((d) => (
            <DocRow key={d._id} doc={d} types={types} showMember={false} onPress={() => router.push(`/doc/${d._id}`)} />
          ))}
        </View>
      )}

      {/* Admin actions */}
      {isAdmin && !isMe ? (
        <View style={s.actions}>
          <Text style={s.section}>{t('member.manage')}</Text>

          {!extra?.hasLogin && !inviteId ? (
            inviteOpen ? (
              <View style={s.box}>
                <TextField label={t('member.inviteEmail')} value={email} onChangeText={setEmail} placeholder={t('auth.emailPh')} keyboardType="email-address" error={emailError} />
                <View style={s.rowBtns}>
                  <Button title={t('common.cancel')} variant="secondary" onPress={() => setInviteOpen(false)} style={{ flex: 1 }} />
                  <Button title={t('member.send')} icon="send" loading={busy === 'invite'} onPress={sendInvite} style={{ flex: 1.4 }} />
                </View>
              </View>
            ) : (
              <Action icon="send" label={t('member.inviteLogin')} sub={t('member.inviteLoginSub')} onPress={() => setInviteOpen(true)} />
            )
          ) : null}

          {inviteId ? <Action icon="x" label={t('member.cancelInvite')} sub={extra?.invitePending} busy={busy === 'cancel'} onPress={() => run('cancel', () => api(`/family/invites/${inviteId}`, { method: 'DELETE' }))} /> : null}

          {extra?.hasLogin && extra.login?.familyRole !== 'admin' ? (
            <>
              <Action icon="crown" label={t('member.makeAdmin')} sub={t('member.makeAdminSub')} confirming={confirm === 'admin'} busy={busy === 'admin'} onPress={() => (confirm === 'admin' ? run('admin', () => api('/family/transfer-admin', { method: 'POST', body: { memberId: id } })) : setConfirm('admin'))} />
              <Action icon="logout" label={t('member.removeLogin')} sub={t('member.removeLoginSub')} danger confirming={confirm === 'removeLogin'} busy={busy === 'removeLogin'} onPress={() => (confirm === 'removeLogin' ? run('removeLogin', () => api(`/family/members/${id}/remove-login`, { method: 'POST' })) : setConfirm('removeLogin'))} />
            </>
          ) : null}

          {!extra?.hasLogin && m.relation !== 'self' ? (
            <Action icon="trash" label={t('member.delete')} sub={t('member.deleteSub', { n: c.total })} danger confirming={confirm === 'delete'} busy={busy === 'delete'} onPress={() => (confirm === 'delete' ? remove() : setConfirm('delete'))} />
          ) : null}
          {confirm ? (
            <Pressable onPress={() => setConfirm('')} hitSlop={8}>
              <Text style={[s.link, { textAlign: 'center' }]}>{t('common.cancel')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </FormScreen>
  );
}

function Stat({ n, label, tone }) {
  const { colors } = useTheme();
  const s = useStyles(makeStyles);
  return (
    <View style={[s.stat, { backgroundColor: colors[tone].bg }]}>
      <Text style={[s.statN, { color: colors[tone].fg }]}>{n}</Text>
      <Text style={[s.statLabel, { color: colors[tone].fg }]}>{label}</Text>
    </View>
  );
}

// A tappable admin action. Dangerous ones ask "Tap again to confirm" first.
function Action({ icon, label, sub, onPress, danger, confirming, busy }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = useStyles(makeStyles);
  const color = danger ? colors.danger : colors.primary;
  return (
    <Pressable onPress={onPress} disabled={busy} style={({ pressed }) => [s.action, confirming && { borderColor: colors.danger, backgroundColor: colors.dangerSoft }, pressed && { opacity: 0.8 }]}>
      <View style={[s.actionIcon, { backgroundColor: danger ? colors.dangerSoft : colors.infoSoft }]}>{busy ? <ActivityIndicator size="small" color={color} /> : <Icon name={icon} size={19} color={color} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={[s.actionLabel, danger && { color: colors.danger }]}>{confirming ? t('member.tapConfirm') : label}</Text>
        {sub ? <Text style={s.muted}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

const makeStyles = ({ colors, font, radius, space, isDark }) => ({
  cardEdge: { borderRadius: radius.xl, backgroundColor: colors.heroEdge, paddingBottom: 7, marginBottom: space.lg },
  card: { borderRadius: radius.xl, padding: 20, alignItems: 'center', backgroundColor: isDark ? '#063A2E' : colors.card, borderWidth: isDark ? 1 : 0, borderColor: 'rgba(110,231,183,0.25)' },
  name: { fontFamily: font('bold'), fontSize: 22, color: colors.text, marginTop: 10, textAlign: 'center' },
  rel: { fontFamily: font('medium'), fontSize: 14, color: colors.muted },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 10 },
  fact: { paddingVertical: 5, paddingHorizontal: 11, borderRadius: 999, backgroundColor: colors.segment },
  factText: { fontFamily: font('semibold'), fontSize: 13, color: colors.text },
  loginRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  loginText: { fontFamily: font('medium'), fontSize: 13, color: colors.muted, flexShrink: 1 },
  stats: { flexDirection: 'row', gap: 10, marginBottom: space.lg },
  stat: { flex: 1, borderRadius: radius.lg, paddingVertical: 12, alignItems: 'center' },
  statN: { fontFamily: 'Outfit_800ExtraBold', fontSize: 26, lineHeight: 30 },
  statLabel: { fontFamily: font('semibold'), fontSize: 12 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  section: { fontFamily: font('bold'), fontSize: 18, color: colors.text },
  link: { fontFamily: font('bold'), fontSize: 14, color: colors.primary },
  empty: { padding: 16, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  muted: { fontFamily: font('regular'), fontSize: 13, lineHeight: 19, color: colors.muted },
  actions: { marginTop: space.xxl, gap: 10 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  actionIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontFamily: font('bold'), fontSize: 15, color: colors.text },
  box: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  rowBtns: { flexDirection: 'row', gap: 10 },
});