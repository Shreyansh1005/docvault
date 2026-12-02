import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../../components/AuthLayout';
import Segmented from '../../components/Segmented';
import TextField from '../../components/TextField';
import Button from '../../components/Button';
import Banner from '../../components/Banner';
import Icon from '../../components/Icon';
import { api, errorText } from '../../lib/api';
import { checkEmail, cleanEmail } from '../../lib/validate';
import { useAuth } from '../../context/AuthContext';
import { useStyles, useTheme } from '../../theme/ThemeContext';

export default function Login() {
  const { t } = useTranslation();
  const { signIn } = useAuth();
  const { colors } = useTheme();
  const s = useStyles(makeStyles);
  const params = useLocalSearchParams();

  const [email, setEmail] = useState(params.email ? String(params.email) : '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Coming back after a password reset: same screen, new params
  useEffect(() => {
    if (params.email) setEmail(String(params.email));
    if (params.reset) {
      setPassword('');
      setError('');
    }
  }, [params.email, params.reset]);

  const onSubmit = async () => {
    const emailErr = checkEmail(email);
    const errs = { email: emailErr && t(emailErr), password: !password && t('validation.passwordRequired') };
    setFieldErrors(errs);
    if (errs.email || errs.password) return;

    setBusy(true);
    setError('');
    try {
      const { data } = await api('/auth/login', { method: 'POST', body: { email: cleanEmail(email), password } });
      await signIn(data);
    } catch (err) {
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        router.push({ pathname: '/verify', params: { email: cleanEmail(email), notice: 'notVerified' } });
      } else {
        setError(errorText(err, t, { 401: 'errors.WRONG_LOGIN' }));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <Segmented
        value="login"
        onChange={() => router.replace('/signup')}
        options={[{ value: 'login', label: t('auth.tabLogin') }, { value: 'signup', label: t('auth.tabSignup') }]}
        style={s.tabs}
      />

      <Banner kind="success" message={params.reset ? t('auth.resetDone') : ''} />
      <Banner message={error} />

      <TextField
        label={t('auth.email')}
        placeholder={t('auth.emailPh')}
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <TextField
        label={t('auth.password')}
        placeholder={t('auth.passwordPh')}
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        secure
        autoCapitalize="none"
        onSubmitEditing={onSubmit}
      />

      <Link href={{ pathname: '/forgot', params: { email } }} style={s.forgot}>
        {t('auth.forgot')}
      </Link>

      <Button title={t('auth.login')} icon="arrowRight" onPress={onSubmit} loading={busy} />

      <View style={s.note}>
        <View style={s.noteIcon}>
          <Icon name="mail" size={20} color={colors.primary} />
        </View>
        <Text style={s.noteText}>{t('auth.otpNote')}</Text>
      </View>
    </AuthLayout>
  );
}

const makeStyles = ({ colors, font, radius, space }) => ({
  tabs: { marginBottom: space.xl },
  forgot: { alignSelf: 'flex-end', fontFamily: font('bold'), fontSize: 14, color: colors.primary, marginTop: -space.sm, marginBottom: space.xl },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xxl, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  noteIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.segment, alignItems: 'center', justifyContent: 'center' },
  noteText: { flex: 1, fontFamily: font('regular'), fontSize: 13, lineHeight: 19, color: colors.muted },
});