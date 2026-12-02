import { useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../../components/AuthLayout';
import OtpInput from '../../components/OtpInput';
import TextField from '../../components/TextField';
import Button from '../../components/Button';
import Banner from '../../components/Banner';
import { api, errorText } from '../../lib/api';
import { checkCode, checkPassword, checkSame } from '../../lib/validate';
import { useCountdown } from '../../lib/useCountdown';
import { useStyles } from '../../theme/ThemeContext';

// /reset?email=...  — code + new password on one screen (the backend checks both together)
export default function Reset() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { email = '' } = useLocalSearchParams();

  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, restartTimer] = useCountdown(60);

  const onSubmit = async () => {
    const keys = { code: checkCode(code), password: checkPassword(password), confirm: checkSame(password, confirm) };
    const errs = Object.fromEntries(Object.entries(keys).filter(([, v]) => v).map(([k, v]) => [k, t(v)]));
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setError('');
    try {
      await api('/auth/reset-password', { method: 'POST', body: { email, code, password } });
      // dismissTo: go BACK to the login screen already in the history (closing forgot + reset),
      // instead of stacking a second login on top. The back button can't return to this finished form.
      router.dismissTo({ pathname: '/login', params: { email, reset: '1' } });
    } catch (err) {
      setError(errorText(err, t));
      if (err.code?.startsWith('OTP')) setCode('');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setError('');
    try {
      await api('/auth/resend-otp', { method: 'POST', body: { email, purpose: 'reset_password' } });
      setInfo(t('auth.codeSent'));
      restartTimer();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle', { email })} logoSize={84}>
      <Banner kind="info" message={info} />
      <Banner message={error} />

      <OtpInput value={code} onChange={setCode} error={!!fieldErrors.code} />
      {fieldErrors.code ? <Text style={styles.codeError}>{fieldErrors.code}</Text> : null}
      <Text style={[styles.small, styles.spam]}>{t('auth.checkSpam')}</Text>

      <TextField
        label={t('auth.newPassword')}
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        hint={t('auth.passwordHint')}
        secure
        autoCapitalize="none"
      />
      <TextField
        label={t('auth.confirmPassword')}
        value={confirm}
        onChangeText={setConfirm}
        error={fieldErrors.confirm}
        secure
        autoCapitalize="none"
        onSubmitEditing={onSubmit}
      />

      <Button title={t('auth.resetBtn')} onPress={onSubmit} loading={busy} />
      <Button
        variant="link"
        title={secondsLeft > 0 ? t('auth.resendIn', { s: secondsLeft }) : t('auth.resend')}
        onPress={resend}
        disabled={secondsLeft > 0}
        loading={resending}
        style={styles.gap}
      />
    </AuthLayout>
  );
}

const makeStyles = ({ colors, font, space }) => ({
  small: { fontFamily: font('regular'), fontSize: 13, color: colors.muted },
  codeError: { fontFamily: font('regular'), color: colors.danger, fontSize: 13, marginTop: -space.sm, marginBottom: space.sm },
  spam: { marginBottom: space.xl },
  gap: { marginTop: space.md },
});