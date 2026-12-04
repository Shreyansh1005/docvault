import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import FormScreen from '../../../components/FormScreen';
import TopBar from '../../../components/TopBar';
import TextField from '../../../components/TextField';
import Segmented from '../../../components/Segmented';
import Chip from '../../../components/Chip';
import Avatar from '../../../components/Avatar';
import Button from '../../../components/Button';
import Banner from '../../../components/Banner';
import { api, errorText } from '../../../lib/api';
import { checkEmail, cleanEmail } from '../../../lib/validate';
import { AVATAR_COLORS, BLOOD_GROUPS, RELATION_GENDER, RELATION_GROUPS, isValidPastDMY, maskDMY, toDMY } from '../../../lib/family';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

/**
 * Add a member (no id) or edit one (?id=…).
 * New member + "Let them log in" on → POST /family/invites creates the profile AND emails
 * the invite; then PATCH /members/:id adds the extra details (birthday, blood group…).
 * Otherwise POST /members (new) or PATCH /members/:id (edit).
 */
export default function MemberForm() {
  const { id } = useLocalSearchParams();
  const editing = Boolean(id);
  const { t } = useTranslation();
  const { brand } = useTheme();
  const s = useStyles(makeStyles);

  const [loading, setLoading] = useState(editing);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [blood, setBlood] = useState('');
  const [color, setColor] = useState(AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]);
  const [invite, setInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const [saving, setSaving] = useState(false);

  // Editing: load the member and fill the form
  useEffect(() => {
    if (!editing) return;
    api(`/members/${id}`)
      .then(({ data }) => {
        const m = data.member;
        setName(m.name);
        setRelation(m.relation);
        setGender(m.gender || '');
        setDob(toDMY(m.dateOfBirth));
        setBlood(m.bloodGroup || '');
        setColor(m.avatarColor || AVATAR_COLORS[0]);
      })
      .catch((err) => setBanner(errorText(err, t)))
      .finally(() => setLoading(false));
  }, [editing, id, t]);

  const pickRelation = (key) => {
    setRelation(key);
    setErrors((e) => ({ ...e, relation: undefined }));
    if (!gender && RELATION_GENDER[key]) setGender(RELATION_GENDER[key]);
  };

  const validate = () => {
    const e = {};
    if (!name.trim()) e.name = t('member.nameRequired');
    if (!relation) e.relation = t('member.relationRequired');
    if (dob && !isValidPastDMY(dob)) e.dob = t('member.dobInvalid');
    if (invite && checkEmail(email)) e.email = t(checkEmail(email));
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    setBanner('');
    if (!validate()) return;
    setSaving(true);
    const details = { name: name.trim(), relation, gender, bloodGroup: blood, avatarColor: color, dateOfBirth: dob || null };
    try {
      if (editing) {
        if (relation === 'self') delete details.relation;
        await api(`/members/${id}`, { method: 'PATCH', body: details });
        router.canGoBack() ? router.back() : router.replace('/family');
      } else if (invite) {
        const { data } = await api('/family/invites', { method: 'POST', body: { email: cleanEmail(email), name: details.name, relation } });
        await api(`/members/${data.member._id}`, { method: 'PATCH', body: details });
        router.replace(`/member/${data.member._id}`);
      } else {
        const { data } = await api('/members', { method: 'POST', body: details });
        router.replace(`/member/${data._id}`);
      }
    } catch (err) {
      setBanner(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <FormScreen>
        <TopBar title={t('member.editTitle')} close />
        <ActivityIndicator style={{ marginTop: 40 }} />
      </FormScreen>
    );
  }

  return (
    <FormScreen footer={<Button title={editing ? t('common.save') : invite ? t('member.addAndInvite') : t('member.add')} icon={editing ? 'check' : invite ? 'send' : 'userPlus'} loading={saving} onPress={save} />}>
      <TopBar title={editing ? t('member.editTitle') : t('member.addTitle')} close />

      {/* Live preview of the avatar */}
      <View style={s.preview}>
        <Avatar name={name || '?'} color={color} size={86} status="valid" />
        <Text style={s.previewName} numberOfLines={1}>
          {name.trim() || t('member.previewName')}
        </Text>
        <Text style={s.previewRel}>{relation ? t(`relation.${relation}`) : t('member.previewRel')}</Text>
      </View>

      <Banner message={banner} />

      <TextField label={t('member.name')} value={name} onChangeText={setName} placeholder={t('member.namePh')} autoCapitalize="words" maxLength={80} error={errors.name} />

      {relation !== 'self' ? (
        <View style={s.block}>
          <Text style={s.label}>{t('member.relation')}</Text>
          {RELATION_GROUPS.map((g, gi) => (
            <View key={gi} style={s.chips}>
              {g.keys.map((k) => (
                <Chip key={k} label={t(`relation.${k}`)} selected={relation === k} onPress={() => pickRelation(k)} />
              ))}
            </View>
          ))}
          {errors.relation ? <Text style={s.error}>{errors.relation}</Text> : null}
        </View>
      ) : null}

      <View style={s.block}>
        <Text style={s.label}>{t('member.gender')}</Text>
        <Segmented
          value={gender}
          onChange={setGender}
          options={[
            { value: 'male', label: t('member.male') },
            { value: 'female', label: t('member.female') },
            { value: 'other', label: t('member.other') },
          ]}
        />
      </View>

      <TextField label={t('member.dob')} value={dob} onChangeText={(v) => setDob(maskDMY(v))} placeholder="DD-MM-YYYY" keyboardType="number-pad" maxLength={10} error={errors.dob} hint={t('member.optional')} />

      <View style={s.block}>
        <Text style={s.label}>{t('member.blood')}</Text>
        <View style={s.chips}>
          {BLOOD_GROUPS.map((b) => (
            <Chip key={b} label={b} selected={blood === b} onPress={() => setBlood(blood === b ? '' : b)} />
          ))}
        </View>
      </View>

      <View style={s.block}>
        <Text style={s.label}>{t('member.color')}</Text>
        <View style={s.swatches}>
          {AVATAR_COLORS.map((c) => (
            <Pressable key={c} onPress={() => setColor(c)} style={[s.swatch, { backgroundColor: c }, color === c && { borderColor: brand.emerald, transform: [{ scale: 1.12 }] }]} accessibilityLabel={c} />
          ))}
        </View>
      </View>

      {/* Invite them to log in with their own email (new members only) */}
      {!editing ? (
        <View style={s.inviteCard}>
          <View style={s.inviteRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.inviteTitle}>{t('member.inviteTitle')}</Text>
              <Text style={s.muted}>{t('member.inviteBody')}</Text>
            </View>
            <Switch value={invite} onValueChange={setInvite} trackColor={{ true: brand.emerald }} thumbColor="#FFFFFF" />
          </View>
          {invite ? (
            <TextField label={t('auth.email')} value={email} onChangeText={setEmail} placeholder={t('auth.emailPh')} keyboardType="email-address" error={errors.email} style={{ marginTop: 12, marginBottom: 0 }} />
          ) : null}
        </View>
      ) : null}
    </FormScreen>
  );
}

const makeStyles = ({ colors, font, radius, space }) => ({
  preview: { alignItems: 'center', gap: 4, marginBottom: space.xl },
  previewName: { fontFamily: font('bold'), fontSize: 19, color: colors.text, marginTop: 8 },
  previewRel: { fontFamily: font('regular'), fontSize: 14, color: colors.muted },
  block: { marginBottom: space.lg, gap: 8 },
  label: { fontFamily: font('semibold'), fontSize: 14, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { fontFamily: font('regular'), color: colors.danger, fontSize: 13 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: 'transparent' },
  inviteCard: { padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: space.lg },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  inviteTitle: { fontFamily: font('bold'), fontSize: 15, color: colors.text },
  muted: { fontFamily: font('regular'), fontSize: 13, lineHeight: 19, color: colors.muted, marginTop: 2 },
});