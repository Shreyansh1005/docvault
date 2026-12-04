import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import FormScreen from '../../components/FormScreen';
import TopBar from '../../components/TopBar';
import TextField from '../../components/TextField';
import Segmented from '../../components/Segmented';
import Chip from '../../components/Chip';
import Avatar from '../../components/Avatar';
import Button from '../../components/Button';
import Banner from '../../components/Banner';
import Icon from '../../components/Icon';
import { api, errorText } from '../../lib/api';
import { CATEGORY_TONE, loadTypes, tr } from '../../lib/docTypes';
import { isValidDMY, maskDMY, toDMY } from '../../lib/family';
import { MAX_FILE_MB, pickDocuments, pickPhotos, prettySize, takePhoto, tooBig, uploadFiles } from '../../lib/files';
import { useStyles, useTheme } from '../../theme/ThemeContext';

const REMINDER_OPTIONS = [180, 90, 60, 30, 15, 7, 1, 0];
const toISO = (dmy) => (dmy ? dmy.split('-').reverse().join('-') : null); // DD-MM-YYYY → YYYY-MM-DD

/**
 * Add a document in 3 steps (whose → what → details → files), or edit one (?id=…, details only).
 *   /add                     start from step 1
 *   /add?member=<id>         member already chosen (from a member's page)
 *   /add?id=<documentId>     edit
 * Save: POST /documents, then POST /documents/:id/files with the picked files.
 */
export default function AddDocument() {
  const params = useLocalSearchParams();
  const editId = params.id;
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, brand } = useTheme();
  const s = useStyles(makeStyles);

  const [step, setStep] = useState(editId ? 2 : params.member ? 1 : 1);
  const [loading, setLoading] = useState(true);
  const [types, setTypes] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberId, setMemberId] = useState(params.member || '');
  const [typeKey, setTypeKey] = useState('');
  const [title, setTitle] = useState('');
  const [number, setNumber] = useState('');
  const [numberMasked, setNumberMasked] = useState(''); // edit: what's stored now ("XXXX 1234")
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [issuer, setIssuer] = useState('');
  const [notes, setNotes] = useState('');
  const [visibility, setVisibility] = useState('shared');
  const [reminders, setReminders] = useState([60, 30, 15, 7, 1, 0]);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [ty, fam] = await Promise.all([loadTypes(), api('/family')]);
        setTypes(ty);
        // Admins can add for anyone; members only for themselves
        const mine = fam.data.myRole === 'admin' ? fam.data.members : fam.data.members.filter((m) => String(m._id) === String(fam.data.myMember));
        setMembers(mine);
        if (!params.member && !editId) setMemberId(String(fam.data.myMember || mine[0]?._id || ''));
        if (editId) {
          const { data: d } = await api(`/documents/${editId}`);
          setMemberId(String(d.member));
          setTypeKey(d.type);
          setTitle(d.title || '');
          setNumberMasked(d.numberMasked || '');
          setIssueDate(toDMY(d.issueDate));
          setExpiryDate(toDMY(d.expiryDate));
          setIssuer(d.issuer || '');
          setNotes(d.notes || '');
          setVisibility(d.visibility || 'shared');
          setReminders(d.reminderDays || []);
        }
      } catch (err) {
        setBanner(errorText(err, t));
      } finally {
        setLoading(false);
      }
    })();
  }, [editId, params.member, t]);

  const type = useMemo(() => types.find((x) => x.key === typeKey), [types, typeKey]);
  const member = members.find((m) => String(m._id) === String(memberId));

  const chooseType = (ty) => {
    setTypeKey(ty.key);
    if (!editId) setReminders(ty.defaultReminderDays?.length ? ty.defaultReminderDays : [30, 7, 0]);
  };

  const toggleReminder = (d) => setReminders((r) => (r.includes(d) ? r.filter((x) => x !== d) : [...r, d].sort((a, b) => b - a)));

  const validateDetails = () => {
    const e = {};
    if (typeKey === 'custom' && !title.trim()) e.title = t('add.titleRequired');
    if (issueDate && !isValidDMY(issueDate)) e.issueDate = t('add.dateInvalid');
    if (expiryDate && !isValidDMY(expiryDate)) e.expiryDate = t('add.dateInvalid');
    if (type?.hasExpiry && !expiryDate) e.expiryDate = t('add.expiryRequired');
    if (!e.issueDate && !e.expiryDate && issueDate && expiryDate && toISO(expiryDate) < toISO(issueDate)) e.expiryDate = t('add.expiryBeforeIssue');
    if (type?.maskOnly && number && !/^\d{4}$/.test(number.replace(/\s/g, '').slice(-4))) e.number = t('add.last4');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    setBanner('');
    if (step === 1) {
      if (!memberId || !typeKey) return setBanner(t('add.pickBoth'));
      return setStep(2);
    }
    if (step === 2 && validateDetails()) setStep(3);
  };

  const addFiles = async (picker) => {
    setBanner('');
    try {
      const picked = await picker();
      const big = picked.filter(tooBig);
      if (big.length) setBanner(t('add.tooBig', { mb: MAX_FILE_MB }));
      setFiles((f) => [...f, ...picked.filter((x) => !tooBig(x))].slice(0, 4));
    } catch (err) {
      setBanner(err.message === 'camera' ? t('add.cameraDenied') : t('errors.GENERIC'));
    }
  };

  const save = async () => {
    setBanner('');
    if (!validateDetails()) return setStep(2);
    setSaving(true);
    const body = {
      title: title.trim(),
      issueDate: toISO(issueDate),
      expiryDate: toISO(expiryDate),
      issuer: issuer.trim(),
      notes: notes.trim(),
      visibility,
      reminderDays: reminders,
    };
    if (number.trim()) body.number = type?.maskOnly ? number.replace(/\D/g, '').slice(-4) : number.trim();
    try {
      if (editId) {
        await api(`/documents/${editId}`, { method: 'PATCH', body });
        router.canGoBack() ? router.back() : router.replace('/docs');
        return;
      }
      const { data: doc } = await api('/documents', { method: 'POST', body: { ...body, member: memberId, type: typeKey } });
      let uploadFailed = '';
      if (files.length) {
        try {
          await uploadFiles(doc._id, files);
        } catch (err) {
          uploadFailed = errorText(err, t);
        }
      }
      router.replace({ pathname: `/doc/${doc._id}`, params: uploadFailed ? { notice: t('add.savedNoFiles', { why: uploadFailed }) } : { notice: t('add.saved') } });
    } catch (err) {
      setBanner(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <FormScreen>
        <TopBar title={editId ? t('add.editTitle') : t('add.title')} close />
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      </FormScreen>
    );
  }

  const footer = editId ? (
    <Button title={t('common.save')} icon="check" loading={saving} onPress={save} />
  ) : (
    <View style={s.footerRow}>
      {step > 1 ? <Button title={t('common.back')} variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
      {step < 3 ? (
        <Button title={t('common.continue')} icon="arrowRight" onPress={next} style={{ flex: 1.6 }} />
      ) : (
        <Button title={files.length ? t('add.saveWithFiles', { n: files.length }) : t('add.save')} icon="check" loading={saving} onPress={save} style={{ flex: 1.6 }} />
      )}
    </View>
  );

  return (
    <FormScreen footer={footer}>
      <TopBar title={editId ? t('add.editTitle') : t('add.title')} close />

      {!editId ? (
        <View style={s.progress}>
          {[1, 2, 3].map((n) => (
            <View key={n} style={{ flex: 1, gap: 6 }}>
              <View style={[s.bar, n <= step && { backgroundColor: brand.emerald }]} />
              <Text style={[s.stepLabel, n === step && { color: colors.text }]}>{t(`add.step${n}`)}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Banner message={banner} />

      {/* STEP 1: whose document, and what kind */}
      {step === 1 ? (
        <>
          <Text style={s.label}>{t('add.whose')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.people}>
            {members.map((m) => {
              const on = String(m._id) === String(memberId);
              return (
                <Pressable key={m._id} onPress={() => setMemberId(String(m._id))} style={[s.person, on && s.personOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={m.name}>
                  <Avatar name={m.name} color={m.avatarColor} size={48} />
                  <Text style={[s.personName, on && { color: colors.primary }]} numberOfLines={1}>
                    {m.name.split(' ')[0]}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[s.label, { marginTop: 18 }]}>{t('add.what')}</Text>
          <View style={s.grid}>
            {types.map((ty) => {
              const on = ty.key === typeKey;
              const toneColor = CATEGORY_TONE[ty.category] || CATEGORY_TONE.other;
              return (
                <Pressable key={ty.key} onPress={() => chooseType(ty)} style={({ pressed }) => [s.typeTile, on && { borderColor: brand.emerald, backgroundColor: colors.successSoft }, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <View style={[s.typeIcon, { backgroundColor: toneColor }]}>
                    <Icon name={ty.key === 'custom' ? 'plus' : 'doc'} size={18} color="#FFFFFF" />
                  </View>
                  <Text style={s.typeName} numberOfLines={2}>
                    {tr(ty.name, lang)}
                  </Text>
                  {on ? (
                    <View style={s.tick}>
                      <Icon name="check" size={12} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      {/* STEP 2: details */}
      {step === 2 ? (
        <>
          <View style={s.summary}>
            {member ? <Avatar name={member.name} color={member.avatarColor} size={40} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={s.summaryTitle}>{type ? tr(type.name, lang) : typeKey}</Text>
              <Text style={s.muted}>{member?.name}</Text>
            </View>
            {!editId ? (
              <Pressable onPress={() => setStep(1)} hitSlop={8}>
                <Text style={s.link}>{t('add.change')}</Text>
              </Pressable>
            ) : null}
          </View>

          {type?.validity && tr(type.validity, lang) ? (
            <View style={s.info}>
              <Icon name="shield" size={16} color={colors.info} />
              <Text style={s.infoText}>{tr(type.validity, lang)}</Text>
            </View>
          ) : null}

          <TextField label={typeKey === 'custom' ? t('add.docName') : t('add.nickname')} value={title} onChangeText={setTitle} placeholder={typeKey === 'custom' ? t('add.docNamePh') : t('add.nicknamePh')} autoCapitalize="sentences" maxLength={100} error={errors.title} />

          <TextField
            label={type ? tr(type.numberLabel, lang) : t('add.number')}
            value={number}
            onChangeText={setNumber}
            placeholder={numberMasked || (type?.maskOnly ? '1234' : t('add.numberPh'))}
            autoCapitalize="characters"
            keyboardType={type?.maskOnly ? 'number-pad' : 'default'}
            maxLength={type?.maskOnly ? 4 : 40}
            error={errors.number}
            hint={type?.maskOnly ? t('add.maskHint') : numberMasked ? t('add.numberKeep') : t('add.numberHint')}
          />

          <View style={s.twoCol}>
            <TextField label={t('add.issueDate')} value={issueDate} onChangeText={(v) => setIssueDate(maskDMY(v))} placeholder="DD-MM-YYYY" keyboardType="number-pad" maxLength={10} error={errors.issueDate} style={{ flex: 1 }} />
            <TextField label={type ? tr(type.expiryLabel, lang) : t('add.expiryDate')} value={expiryDate} onChangeText={(v) => setExpiryDate(maskDMY(v))} placeholder="DD-MM-YYYY" keyboardType="number-pad" maxLength={10} error={errors.expiryDate} style={{ flex: 1 }} />
          </View>

          <TextField label={t('add.issuer')} value={issuer} onChangeText={setIssuer} placeholder={t('add.issuerPh')} autoCapitalize="words" maxLength={120} />
          <TextField label={t('add.notes')} value={notes} onChangeText={setNotes} placeholder={t('add.notesPh')} autoCapitalize="sentences" maxLength={1000} />

          {expiryDate ? (
            <View style={s.block}>
              <Text style={s.label}>{t('add.remindMe')}</Text>
              <View style={s.chips}>
                {REMINDER_OPTIONS.map((d) => (
                  <Chip key={d} label={d === 0 ? t('add.onDay') : t('add.daysBefore', { n: d, count: d })} selected={reminders.includes(d)} onPress={() => toggleReminder(d)} />
                ))}
              </View>
            </View>
          ) : null}

          <View style={s.block}>
            <Text style={s.label}>{t('add.whoSees')}</Text>
            <Segmented
              value={visibility}
              onChange={setVisibility}
              options={[
                { value: 'shared', label: t('add.shared') },
                { value: 'private', label: t('add.private') },
              ]}
            />
            <Text style={s.muted}>{visibility === 'private' ? t('add.privateHint') : t('add.sharedHint')}</Text>
          </View>
        </>
      ) : null}

      {/* STEP 3: photos / PDFs */}
      {step === 3 ? (
        <>
          <Text style={s.label}>{t('add.filesTitle')}</Text>
          <Text style={[s.muted, { marginBottom: 14 }]}>{t('add.filesBody', { mb: MAX_FILE_MB })}</Text>
          <View style={s.pickRow}>
            {Platform.OS !== 'web' ? <PickTile icon="camera" label={t('add.camera')} onPress={() => addFiles(takePhoto)} /> : null}
            <PickTile icon="upload" label={t('add.gallery')} onPress={() => addFiles(pickPhotos)} />
            <PickTile icon="file" label={t('add.pdf')} onPress={() => addFiles(pickDocuments)} />
          </View>

          {files.map((f, i) => (
            <View key={`${f.uri}-${i}`} style={s.fileRow}>
              <View style={s.fileIcon}>
                <Icon name={f.mimeType === 'application/pdf' ? 'file' : 'camera'} size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.fileName} numberOfLines={1}>
                  {f.name}
                </Text>
                {f.size ? <Text style={s.muted}>{prettySize(f.size)}</Text> : null}
              </View>
              <Pressable onPress={() => setFiles((all) => all.filter((_, j) => j !== i))} hitSlop={10} accessibilityLabel={t('add.removeFile')}>
                <Icon name="x" size={18} color={colors.muted} />
              </Pressable>
            </View>
          ))}
          {!files.length ? <Text style={[s.muted, { textAlign: 'center', marginTop: 8 }]}>{t('add.noFiles')}</Text> : null}
        </>
      ) : null}
    </FormScreen>
  );
}

function PickTile({ icon, label, onPress }) {
  const { colors } = useTheme();
  const s = useStyles(makeStyles);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.pickEdge, pressed && { transform: [{ translateY: 3 }] }]} accessibilityRole="button">
      <View style={s.pick}>
        <Icon name={icon} size={24} color={colors.primary} />
        <Text style={s.pickLabel}>{label}</Text>
      </View>
    </Pressable>
  );
}

const makeStyles = ({ colors, font, radius, space, brand }) => ({
  progress: { flexDirection: 'row', gap: 8, marginBottom: space.xl },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.segment },
  stepLabel: { fontFamily: font('semibold'), fontSize: 12, color: colors.muted },
  label: { fontFamily: font('semibold'), fontSize: 15, color: colors.text, marginBottom: 10 },
  people: { gap: 10, paddingVertical: 2 },
  person: { width: 76, alignItems: 'center', paddingVertical: 10, borderRadius: radius.lg, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.card },
  personOn: { borderColor: brand.emerald, backgroundColor: colors.successSoft },
  personName: { fontFamily: font('bold'), fontSize: 12, color: colors.text, marginTop: 6, maxWidth: 68 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  typeTile: { width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.cardBorder, backgroundColor: colors.card },
  typeIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  typeName: { flex: 1, fontFamily: font('bold'), fontSize: 14, color: colors.text },
  tick: { position: 'absolute', top: 6, right: 6, width: 18, height: 18, borderRadius: 9, backgroundColor: brand.emerald, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: space.lg },
  summaryTitle: { fontFamily: font('bold'), fontSize: 16, color: colors.text },
  link: { fontFamily: font('bold'), fontSize: 14, color: colors.primary },
  muted: { fontFamily: font('regular'), fontSize: 13, lineHeight: 19, color: colors.muted },
  info: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: colors.infoSoft, marginBottom: space.lg },
  infoText: { flex: 1, fontFamily: font('medium'), fontSize: 13, color: colors.info },
  twoCol: { flexDirection: 'row', gap: 10 },
  block: { marginBottom: space.lg, gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickRow: { flexDirection: 'row', gap: 10, marginBottom: space.lg },
  pickEdge: { flex: 1, borderRadius: radius.lg, backgroundColor: colors.tileEdge, paddingBottom: 4 },
  pick: { alignItems: 'center', gap: 8, paddingVertical: 18, borderRadius: radius.lg, backgroundColor: colors.tile, borderWidth: 1, borderColor: colors.cardBorder },
  pickLabel: { fontFamily: font('bold'), fontSize: 13, color: colors.text },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: 8 },
  fileIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.infoSoft },
  fileName: { fontFamily: font('semibold'), fontSize: 14, color: colors.text },
  footerRow: { flexDirection: 'row', gap: 10 },
});