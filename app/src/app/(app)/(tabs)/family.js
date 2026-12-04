import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import FamilyTree from '../../../components/FamilyTree';
import Button from '../../../components/Button';
import Icon from '../../../components/Icon';
import { api, errorText } from '../../../lib/api';
import { useAuth } from '../../../context/AuthContext';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

/**
 * Family tab: the classic tree of every member.
 * Data: GET /family (name, my role, my member id), GET /family/tree (rows by generation),
 * GET /family/invites/mine (invites other families sent to my email).
 */
export default function Family() {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const { colors, brand, isDark } = useTheme();
  const s = useStyles(makeStyles);
  const insets = useSafeAreaInsets();

  const [family, setFamily] = useState(null); // { family, members, myRole, myMember }
  const [tree, setTree] = useState(null); // { levels, count }
  const [invites, setInvites] = useState([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(''); // id of the invite being answered, or 'rename'

  const load = useCallback(async () => {
    try {
      const [f, tr, inv] = await Promise.all([api('/family'), api('/family/tree'), api('/family/invites/mine')]);
      setFamily(f.data);
      setTree(tr.data);
      setInvites(inv.data);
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

  const isAdmin = family?.myRole === 'admin';

  const saveName = async () => {
    const name = newName.trim();
    if (!name) return setRenaming(false);
    setBusy('rename');
    try {
      await api('/family', { method: 'PATCH', body: { name } });
      setRenaming(false);
      await load();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy('');
    }
  };

  // Accepting moves me into the other family, so my user object (family, role) must be refreshed
  const answer = async (inv, accept) => {
    setBusy(inv._id);
    try {
      await api(`/family/invites/${inv._id}/${accept ? 'accept' : 'decline'}`, { method: 'POST' });
      if (accept) {
        const me = await api('/me');
        await updateUser(me.data);
      }
      await load();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy('');
    }
  };

  const total = tree?.count ?? 0;
  const counts = family?.members.reduce(
    (acc, m) => ({ logins: acc.logins + (m.hasLogin ? 1 : 0), alerts: acc.alerts + (m.documents.expired + m.documents.expiring) }),
    { logins: 0, alerts: 0 }
  );

  return (
    <View style={s.page}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[brand.emerald]} />}
      >
        {!isDark ? <LinearGradient colors={brand.band} start={{ x: 0.9, y: 0 }} end={{ x: 0.1, y: 1 }} style={[s.band, { height: insets.top + 170 }]} /> : null}

        <View style={[s.inner, { paddingTop: insets.top + 16 }]}>
          {/* Header: family name (admin can rename) and a quick summary */}
          <View style={s.header}>
            <View style={{ flex: 1 }}>
              <Text style={s.eyebrow}>{t('family.eyebrow')}</Text>
              {renaming ? (
                <View style={s.renameRow}>
                  <TextInput
                    value={newName}
                    onChangeText={setNewName}
                    style={s.renameInput}
                    autoFocus
                    maxLength={80}
                    placeholder={t('family.namePh')}
                    placeholderTextColor={brand.onBandMuted}
                    onSubmitEditing={saveName}
                    importantForAutofill="no"
                  />
                  <Pressable onPress={saveName} style={s.smallBtn} hitSlop={6} accessibilityLabel={t('common.save')}>
                    {busy === 'rename' ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="check" size={18} color="#FFFFFF" strokeWidth={2.6} />}
                  </Pressable>
                  <Pressable onPress={() => setRenaming(false)} style={s.smallBtn} hitSlop={6} accessibilityLabel={t('common.cancel')}>
                    <Icon name="x" size={18} color="#FFFFFF" />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  disabled={!isAdmin}
                  onPress={() => {
                    setNewName(family?.family.name || '');
                    setRenaming(true);
                  }}
                  style={s.titleRow}
                >
                  <Text style={s.title} numberOfLines={1}>
                    {family?.family.name || t('family.title')}
                  </Text>
                  {isAdmin ? <Icon name="edit" size={17} color={isDark ? colors.muted : brand.onBandMuted} /> : null}
                </Pressable>
              )}
              <Text style={s.sub}>
                {family ? t('family.summary', { n: total, l: counts.logins }) : ' '}
              </Text>
            </View>
            {isAdmin ? (
              <Pressable onPress={() => router.push('/member/form')} style={s.addBtn} accessibilityRole="button" accessibilityLabel={t('family.add')}>
                <Icon name="userPlus" size={22} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>

          {/* Invitations other families sent me */}
          {invites.map((inv) => (
            <View key={inv._id} style={s.invite}>
              <View style={s.inviteIcon}>
                <Icon name="mail" size={20} color={colors.amber.fg} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.inviteTitle}>{t('family.inviteFrom', { who: inv.invitedBy?.name, family: inv.family?.name })}</Text>
                <Text style={s.muted}>{t('family.inviteAs', { name: inv.member?.name })}</Text>
                <View style={s.inviteBtns}>
                  <Pressable onPress={() => answer(inv, true)} disabled={!!busy} style={[s.pillBtn, { backgroundColor: brand.emerald }]}>
                    <Text style={[s.pillText, { color: '#fff' }]}>{busy === inv._id ? '…' : t('family.accept')}</Text>
                  </Pressable>
                  <Pressable onPress={() => answer(inv, false)} disabled={!!busy} style={[s.pillBtn, { borderWidth: 1.5, borderColor: colors.border }]}>
                    <Text style={[s.pillText, { color: colors.text }]}>{t('family.decline')}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ))}

          {error ? (
            <Pressable onPress={load} style={s.error}>
              <Text style={s.errorText}>
                {error} · {t('common.retry')}
              </Text>
            </Pressable>
          ) : null}

          {/* The tree, on a raised card */}
          <View style={s.cardEdge}>
            <View style={s.card}>
              {!tree ? (
                <View style={s.loading}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              ) : (
                <FamilyTree levels={tree.levels} me={family?.myMember} onPress={(m) => router.push(`/member/${m._id}`)} />
              )}

              {tree && total <= 1 ? (
                <View style={s.emptyBox}>
                  <Text style={s.emptyTitle}>{t('family.emptyTitle')}</Text>
                  <Text style={[s.muted, { textAlign: 'center' }]}>{isAdmin ? t('family.emptyBody') : t('family.emptyBodyMember')}</Text>
                </View>
              ) : null}

              {/* Legend */}
              {tree ? (
                <View style={s.legend}>
                  <Legend color={brand.emerald} label={t('family.legendOk')} ring />
                  <Legend color={brand.amber} label={t('family.legendSoon')} ring />
                  <Legend color={brand.coral} label={t('family.legendExpired')} ring />
                  <Legend color={brand.emerald} label={t('family.legendLogin')} />
                  <Legend color={brand.amber} label={t('family.legendInvited')} />
                </View>
              ) : null}
            </View>
          </View>

          {counts?.alerts ? (
            <View style={s.alert}>
              <Icon name="bell" size={18} color={colors.amber.fg} />
              <Text style={[s.alertText, { color: colors.amber.fg }]}>{t('family.alerts', { n: counts.alerts })}</Text>
            </View>
          ) : null}

          {isAdmin ? <Button title={t('family.add')} icon="userPlus" onPress={() => router.push('/member/form')} /> : null}
          <Text style={[s.muted, { textAlign: 'center', fontSize: 13 }]}>{t('family.tapHint')}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function Legend({ color, label, ring }) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.legendItem}>
      <View style={ring ? [s.legendRing, { borderColor: color }] : [s.legendDot, { backgroundColor: color }]} />
      <Text style={s.legendText}>{label}</Text>
    </View>
  );
}

const makeStyles = ({ colors, font, radius, space, isDark, brand }) => ({
  page: { flex: 1, backgroundColor: colors.bg },
  band: { position: 'absolute', left: 0, right: 0, top: 0, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  eyebrow: { fontFamily: font('bold'), fontSize: 12, letterSpacing: 1, color: isDark ? brand.mint : brand.onBandMuted },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: font('bold'), fontSize: 26, color: '#FFFFFF', flexShrink: 1 },
  sub: { fontFamily: font('regular'), fontSize: 14, color: isDark ? colors.muted : brand.onBandMuted, marginTop: 2 },
  renameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  renameInput: { flex: 1, fontFamily: font('bold'), fontSize: 20, color: '#FFFFFF', borderBottomWidth: 2, borderBottomColor: brand.mint, paddingVertical: 4 },
  smallBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  addBtn: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: isDark ? colors.border : 'rgba(255,255,255,0.25)' },
  cardEdge: { borderRadius: radius.xl, backgroundColor: colors.heroEdge, paddingBottom: 8, shadowColor: '#021F18', shadowOpacity: isDark ? 0.5 : 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  card: { borderRadius: radius.xl, paddingVertical: 22, paddingHorizontal: 16, backgroundColor: isDark ? '#063A2E' : colors.card, borderWidth: isDark ? 1 : 0, borderColor: 'rgba(110,231,183,0.25)', gap: 18 },
  loading: { height: 220, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  emptyTitle: { fontFamily: font('bold'), fontSize: 16, color: colors.text },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendRing: { width: 12, height: 12, borderRadius: 6, borderWidth: 2.5 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { fontFamily: font('medium'), fontSize: 12, color: colors.muted },
  invite: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1.5, borderColor: brand.amber },
  inviteIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.amber.bg },
  inviteTitle: { fontFamily: font('bold'), fontSize: 15, color: colors.text },
  inviteBtns: { flexDirection: 'row', gap: 8, marginTop: 8 },
  pillBtn: { paddingVertical: 9, paddingHorizontal: 16, borderRadius: 12 },
  pillText: { fontFamily: font('bold'), fontSize: 14 },
  muted: { fontFamily: font('regular'), fontSize: 14, lineHeight: 20, color: colors.muted },
  error: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
  errorText: { fontFamily: font('medium'), fontSize: 13, color: colors.danger },
  alert: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.amber.bg },
  alertText: { fontFamily: font('semibold'), fontSize: 14, flex: 1 },
});