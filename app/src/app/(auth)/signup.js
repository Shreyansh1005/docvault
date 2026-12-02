import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../../components/AuthLayout';
import Segmented from '../../components/Segmented';
import TextField from '../../components/TextField';
import Button from '../../components/Button';
import Banner from '../../components/Banner';
import { api, errorText } from '../../lib/api';
import { checkEmail, checkMobile, checkName, checkPassword, checkSame, cleanEmail } from '../../lib/validate';
import { useStyles } from '../../theme/ThemeContext';

const EMPTY = { name: '', email: '', mobile: '', password: '', confirm: '' };

export default function Signup() {
  const { t, i18n } = useTranslation();
  const s = useStyles(makeStyles);
  const [form, setForm] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // set('email') → a function that updates only that field (…prev keeps the rest)
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const validate = () => {
    const keys = {
      name: checkName(form.name),
      email: checkEmail(form.email),
      mobile: checkMobile(form.mobile),
      password: checkPassword(form.password),
      confirm: checkSame(form.password, form.confirm),
    };
    const errs = Object.fromEntries(Object.entries(keys).filter(([, v]) => v).map(([k, v]) => [k, t(v)]));
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onSubmit = async () => {
    if (!validate()) return;
    setBusy(true);
    setError('');
    try {
      const email = cleanEmail(form.email);
      await api('/auth/signup', {
        method: 'POST',
        body: { name: form.name.trim(), email, mobile: form.mobile || undefined, password: form.password, language: i18n.language },
      });
      router.push({ pathname: '/verify', params: { email } });
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t('auth.signupTitle')} subtitle={t('auth.signupSubtitle')} logoSize={84}>
      <Segmented
        value="signup"
        onChange={() => router.replace('/login')}
        options={[{ value: 'login', label: t('auth.tabLogin') }, { value: 'signup', label: t('auth.tabSignup') }]}
        style={s.tabs}
      />
      <Banner message={error} />

      <TextField label={t('auth.name')} placeholder={t('auth.namePh')} value={form.name} onChangeText={set('name')} error={fieldErrors.name}
        autoCapitalize="words" />
      <TextField label={t('auth.email')} placeholder={t('auth.emailPh')} value={form.email} onChangeText={set('email')} error={fieldErrors.email}
        keyboardType="email-address" autoCapitalize="none" />
      <TextField label={t('auth.mobile')} prefix="+91" placeholder={t('auth.mobilePh')} value={form.mobile} onChangeText={set('mobile')} error={fieldErrors.mobile}
        keyboardType="phone-pad" maxLength={14} />
      <TextField label={t('auth.password')} value={form.password} onChangeText={set('password')} error={fieldErrors.password} hint={t('auth.passwordHint')}
        secure autoCapitalize="none" />
      <TextField label={t('auth.confirmPassword')} value={form.confirm} onChangeText={set('confirm')} error={fieldErrors.confirm}
        secure autoCapitalize="none" onSubmitEditing={onSubmit} />

      <Button title={t('auth.signup')} icon="arrowRight" onPress={onSubmit} loading={busy} style={s.submit} />
    </AuthLayout>
  );
}

const makeStyles = ({ space }) => ({
  tabs: { marginBottom: space.xl },
  submit: { marginTop: space.sm },
});