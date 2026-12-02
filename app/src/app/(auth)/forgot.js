import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../../components/AuthLayout';
import TextField from '../../components/TextField';
import Button from '../../components/Button';
import Banner from '../../components/Banner';
import { api, errorText } from '../../lib/api';
import { checkEmail, cleanEmail } from '../../lib/validate';
import { useStyles } from '../../theme/ThemeContext';

export default function Forgot() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const params = useLocalSearchParams();
  const [email, setEmail] = useState(params.email ? String(params.email) : ''); // carried over from login
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    const invalid = checkEmail(email);
    setFieldError(invalid ? t(invalid) : '');
    if (invalid) return;
    setBusy(true);
    setError('');
    try {
      const clean = cleanEmail(email);
      // The backend answers "OK" even for unknown emails, so we always move on
      await api('/auth/forgot-password', { method: 'POST', body: { email: clean } });
      router.push({ pathname: '/reset', params: { email: clean } });
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')} logoSize={84}>
      <Banner message={error} />

      <TextField
        label={t('auth.email')}
        placeholder={t('auth.emailPh')}
        value={email}
        onChangeText={setEmail}
        error={fieldError}
        keyboardType="email-address"
        autoCapitalize="none"
        onSubmitEditing={onSubmit}
      />

      <Button title={t('auth.sendCode')} onPress={onSubmit} loading={busy} />
      <Button variant="link" title={t('common.back')} onPress={() => router.back()} style={styles.gap} />
    </AuthLayout>
  );
}

const makeStyles = ({ space }) => ({ gap: { marginTop: space.md } });