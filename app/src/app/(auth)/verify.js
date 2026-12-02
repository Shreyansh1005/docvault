import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../../components/AuthLayout';
import OtpInput from '../../components/OtpInput';
import Button from '../../components/Button';
import Banner from '../../components/Banner';
import { api, errorText } from '../../lib/api';
import { checkCode } from '../../lib/validate';
import { useCountdown } from '../../lib/useCountdown';
import { useAuth } from '../../context/AuthContext';
import { useStyles } from '../../theme/ThemeContext';

// /verify?email=...&notice=notVerified
export default function Verify() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { signIn } = useAuth();
  const { email = '', notice } = useLocalSearchParams();

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState(notice === 'notVerified' ? t('auth.notVerified') : '');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, restartTimer] = useCountdown(60); // a code was sent just before this screen opened

  const submit = async (value = code) => {
    const invalid = checkCode(value);
    if (invalid) return setError(t(invalid));
    setBusy(true);
    setError('');
    try {
      const { data } = await api('/auth/verify-email', { method: 'POST', body: { email, code: value } });
      await signIn(data); // logged in: the root layout switches to the app
    } catch (err) {
      setError(errorText(err, t));
      setCode(''); // clear the boxes for the next try
    } finally {
      setBusy(false);
    }
  };

  // Submit automatically as soon as the 6th digit is typed or pasted
  useEffect(() => {
    if (code.length === 6 && !busy) submit(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const resend = async () => {
    setResending(true);
    setError('');
    try {
      await api('/auth/resend-otp', { method: 'POST', body: { email, purpose: 'verify_email' } });
      setInfo(t('auth.codeSent'));
      restartTimer();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout title={t('auth.verifyTitle')} subtitle={t('auth.verifySubtitle', { email })} logoSize={84}>

      <Banner kind="info" message={info} />
      <Banner message={error} />

      <OtpInput value={code} onChange={setCode} error={!!error} />
      <Text style={[styles.small, styles.spam]}>{t('auth.checkSpam')}</Text>

      <Button title={t('auth.verify')} onPress={() => submit()} loading={busy} />

      <Button
        variant="link"
        title={secondsLeft > 0 ? t('auth.resendIn', { s: secondsLeft }) : t('auth.resend')}
        onPress={resend}
        disabled={secondsLeft > 0}
        loading={resending}
        style={styles.gap}
      />
      <Button variant="link" title={t('auth.wrongEmail')} onPress={() => router.back()} />
    </AuthLayout>
  );
}

const makeStyles = ({ colors, font, space }) => ({
  small: { fontFamily: font('regular'), fontSize: 13, color: colors.muted },
  spam: { marginBottom: space.xl },
  gap: { marginTop: space.md },
});