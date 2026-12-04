import { useEffect, useState } from 'react';
import { ActivityIndicator, Switch, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import FormScreen from '../../../components/FormScreen';
import TopBar from '../../../components/TopBar';
import TextField from '../../../components/TextField';
import Chip from '../../../components/Chip';
import Banner from '../../../components/Banner';
import Button from '../../../components/Button';
import { api, errorText } from '../../../lib/api';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

const CATEGORIES = ['identity', 'vehicle', 'insurance', 'travel', 'property', 'other'];
const blank = { en: '', hi: '' };

// [{en,hi}, …]  ⇄  two blocks of text, one line per item
const toLines = (arr, lang) => (arr || []).map((x) => x[lang] || '').join('\n');
const fromLines = (en, hi) => {
  const e = en.split('\n').map((x) => x.trim());
  const h = hi.split('\n').map((x) => x.trim());
  const out = [];
  for (let i = 0; i < Math.max(e.length, h.length); i++) if (e[i] || h[i]) out.push({ en: e[i] || '', hi: h[i] || '' });
  return out;
};

/**
 * Add or edit a document type (platform admin).
 *   /admin/type          → new type
 *   /admin/type?id=…     → edit (the key can't change: existing documents point to it)
 */
export default function TypeForm() {
  const { id } = useLocalSearchParams();
  const { t } = useTranslation();
  const { colors, brand } = useTheme();
  const s = useStyles(makeStyles);
  const editing = Boolean(id);

  const [loading, setLoading] = useState(editing);
  const [key, setKey] = useState('');
  const [name, setName] = useState(blank);
  const [category, setCategory] = useState('other');
  const [hasExpiry, setHasExpiry] = useState(true);
  const [expiryLabel, setExpiryLabel] = useState(blank);
  const [numberLabel, setNumberLabel] = useState(blank);
  const [maskOnly, setMaskOnly] = useState(false);
  const [days, setDays] = useState('60, 30, 15, 7, 1, 0');
  const [validity, setValidity] = useState(blank);
  const [portalName, setPortalName] = useState('');
  const [portalUrl, setPortalUrl] = useState('');
  const [steps, setSteps] = useState(blank); // multi-line text per language
  const [needed, setNeeded] = useState(blank);
  const [order, setOrder] = useState('100');
  const [active, setActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');

  // Load the type being edited (the admin list includes inactive ones)
  useEffect(() => {
    if (!editing) return;
    api('/admin/document-types')
      .then(({ data }) => {
        const ty = data.find((x) => x._id === id);
        if (!ty) throw new Error('not found');
        setKey(ty.key);
        setName({ ...blank, ...ty.name });
        setCategory(ty.category);
        setHasExpiry(ty.hasExpiry);
        setExpiryLabel({ ...blank, ...ty.expiryLabel });
        setNumberLabel({ ...blank, ...ty.numberLabel });
        setMaskOnly(ty.maskOnly);
        setDays((ty.defaultReminderDays || []).join(', '));
        setValidity({ ...blank, ...ty.validity });
        setPortalName(ty.portal?.name || '');
        setPortalUrl(ty.portal?.url || '');
        setSteps({ en: toLines(ty.steps, 'en'), hi: toLines(ty.steps, 'hi') });
        setNeeded({ en: toLines(ty.documentsNeeded, 'en'), hi: toLines(ty.documentsNeeded, 'hi') });
        setOrder(String(ty.order ?? 100));
        setActive(ty.active);
      })
      .catch((err) => setError(errorText(err, t)))
      .finally(() => setLoading(false));
  }, [editing, id, t]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/admin'));

  const save = async () => {
    setError('');
    const cleanKey = key.trim().toLowerCase().replace(/\s+/g, '_');
    if (!cleanKey || !name.en.trim()) return setError(t('admin.required'));
    const dayList = days
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
      .map(Number);
    if (dayList.some((n) => !Number.isInteger(n) || n < 0 || n > 365)) return setError(t('admin.badDays'));

    const body = {
      name: { en: name.en.trim(), hi: name.hi.trim() },
      category,
      hasExpiry,
      expiryLabel,
      numberLabel,
      maskOnly,
      defaultReminderDays: [...new Set(dayList)].sort((a, b) => b - a),
      validity,
      portal: { name: portalName.trim(), url: portalUrl.trim() },
      steps: fromLines(steps.en, steps.hi),
      documentsNeeded: fromLines(needed.en, needed.hi),
      order: Number(order) || 100,
      active,
    };
    setSaving(true);
    try {
      if (editing) await api(`/admin/document-types/${id}`, { method: 'PATCH', body });
      else await api('/admin/document-types', { method: 'POST', body: { ...body, key: cleanKey } });
      close();
    } catch (err) {
      setError(errorText(err, t));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm) return setConfirm(true);
    setDeleting(true);
    setError('');
    try {
      await api(`/admin/document-types/${id}`, { method: 'DELETE' });
      close();
    } catch (err) {
      // e.g. "3 document(s) use this type. Set it inactive instead"
      setError(errorText(err, t));
      setDeleting(false);
      setConfirm(false);
    }
  };

  // Two inputs side by side: English | Hindi
  const pair = (label, value, setValue) => (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={s.pair}>
        <TextField value={value.en} onChangeText={(v) => setValue({ ...value, en: v })} placeholder={t('admin.english')} autoCapitalize="sentences" style={s.half} />
        <TextField value={value.hi} onChangeText={(v) => setValue({ ...value, hi: v })} placeholder={t('admin.hindi')} style={s.half} />
      </View>
    </View>
  );

  // Two multi-line boxes: English | Hindi, one item per line
  const lines = (label, value, setValue) => (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      {['en', 'hi'].map((lang) => (
        <TextInput
          key={lang}
          multiline
          value={value[lang]}
          onChangeText={(v) => setValue({ ...value, [lang]: v })}
          placeholder={lang === 'en' ? t('admin.english') : t('admin.hindi')}
          placeholderTextColor={colors.muted}
          style={s.area}
          textAlignVertical="top"
        />
      ))}
      <Text style={s.hint}>{t('admin.linesHint')}</Text>
    </View>
  );

  const toggle = (label, value, setValue, hint) => (
    <View style={s.switchRow}>
      <View style={{ flex: 1 }}>
        <Text style={s.label}>{label}</Text>
        {hint ? <Text style={s.hint}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={setValue} trackColor={{ true: brand.emerald }} thumbColor="#FFFFFF" />
    </View>
  );

  return (
    <FormScreen footer={<Button title={t('common.save')} onPress={save} loading={saving} disabled={loading} />}>
      <TopBar title={editing ? t('admin.editType') : t('admin.newType')} close />
      <Banner message={error} />

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <>
          {editing ? (
            <View style={s.keyBox}>
              <Text style={s.hint}>{t('admin.key')}</Text>
              <Text style={s.keyText}>{key}</Text>
            </View>
          ) : (
            <TextField label={t('admin.key')} value={key} onChangeText={setKey} placeholder="pan_card" hint={t('admin.keyHint')} />
          )}

          {pair(t('admin.name'), name, setName)}

          <View style={s.field}>
            <Text style={s.label}>{t('admin.category')}</Text>
            <View style={s.chips}>
              {CATEGORIES.map((c) => (
                <Chip key={c} label={t(`admin.categories.${c}`)} selected={category === c} onPress={() => setCategory(c)} />
              ))}
            </View>
          </View>

          <View style={s.box}>
            {toggle(t('admin.hasExpiry'), hasExpiry, setHasExpiry)}
            {toggle(t('admin.maskOnly'), maskOnly, setMaskOnly, t('admin.maskOnlyHint'))}
            {toggle(t('admin.active'), active, setActive)}
          </View>

          {hasExpiry ? (
            <>
              {pair(t('admin.expiryLabel'), expiryLabel, setExpiryLabel)}
              <TextField label={t('admin.reminderDaysLabel')} value={days} onChangeText={setDays} keyboardType="numbers-and-punctuation" hint={t('admin.reminderDaysHint')} />
            </>
          ) : null}

          {pair(t('admin.numberLabel'), numberLabel, setNumberLabel)}
          {pair(t('admin.validity'), validity, setValidity)}

          <TextField label={t('admin.portalName')} value={portalName} onChangeText={setPortalName} placeholder="Passport Seva" autoCapitalize="words" />
          <TextField label={t('admin.portalUrl')} value={portalUrl} onChangeText={setPortalUrl} placeholder="https://" keyboardType="url" />

          {lines(t('admin.steps'), steps, setSteps)}
          {lines(t('admin.docsNeeded'), needed, setNeeded)}

          <TextField label={t('admin.order')} value={order} onChangeText={setOrder} keyboardType="number-pad" maxLength={4} />

          {editing ? (
            <Button title={confirm ? t('admin.confirmDelete') : t('admin.deleteType')} variant="secondary" icon="trash" loading={deleting} onPress={remove} style={{ marginBottom: 24 }} />
          ) : null}
        </>
      )}
    </FormScreen>
  );
}

const makeStyles = ({ colors, font, radius, space }) => ({
  field: { marginBottom: space.lg, gap: 7 },
  label: { fontFamily: font('semibold'), fontSize: 14, color: colors.text },
  hint: { fontFamily: font('regular'), fontSize: 13, color: colors.muted },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, marginBottom: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  area: { minHeight: 96, borderWidth: 2, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.inputBg, padding: 14, fontSize: 15, color: colors.text },
  box: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, gap: 12, marginBottom: space.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  keyBox: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.segment, marginBottom: space.lg },
  keyText: { fontFamily: font('bold'), fontSize: 16, color: colors.text, marginTop: 2 },
});