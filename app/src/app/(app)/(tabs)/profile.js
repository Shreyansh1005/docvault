import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Screen from '../../../components/Screen';
import Button from '../../../components/Button';
import Segmented from '../../../components/Segmented';
import LanguageSwitch from '../../../components/LanguageSwitch';
import Icon from '../../../components/Icon';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';
import { useStyles, useTheme } from '../../../theme/ThemeContext';

export default function Profile() {
  const { t } = useTranslation();
  const { user, signOut, updateUser } = useAuth();
  const { mode, setMode, colors } = useTheme();
  const s = useStyles(makeStyles);

  // Save the language on the account too, so emails and reminders use it
  const saveLanguage = async (language) => {
    try {
      const { data } = await api('/me', { method: 'PATCH', body: { language } });
      await updateUser(data);
    } catch {
      // not critical: the app already switched
    }
  };

  const themeIcon = (name) => (active) => <Icon name={name} size={17} color={active ? colors.text : colors.muted} />;

  return (
    <Screen edges={['top']}>
      <Text style={s.title}>{t('profile.title')}</Text>

      <View style={s.card}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{user?.name?.[0]?.toUpperCase() ?? '?'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{user?.name}</Text>
          <Text style={s.muted}>{user?.email}</Text>
          {user?.family?.name ? (
            <Text style={s.muted}>
              {t('profile.family')}: {user.family.name}
            </Text>
          ) : null}
        </View>
      </View>

      <Text style={s.label}>{t('profile.language')}</Text>
      <LanguageSwitch onChange={saveLanguage} />

      <Text style={s.label}>{t('profile.appearance')}</Text>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'system', label: t('profile.system'), icon: themeIcon('phone') },
          { value: 'light', label: t('profile.light'), icon: themeIcon('sun') },
          { value: 'dark', label: t('profile.dark'), icon: themeIcon('moon') },
        ]}
      />

      <Button title={t('profile.logout')} variant="secondary" onPress={signOut} style={s.logout} />
    </Screen>
  );
}

const makeStyles = ({ colors, font, radius, space, brand }) => ({
  title: { fontFamily: font('bold'), fontSize: 26, color: colors.text, marginBottom: space.lg },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.xl, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderBottomWidth: 5, borderBottomColor: colors.tileEdge },
  avatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: brand.deep, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'Outfit_800ExtraBold', fontSize: 24, color: '#FFFFFF' },
  name: { fontFamily: font('bold'), fontSize: 18, color: colors.text },
  muted: { fontFamily: font('regular'), fontSize: 13, color: colors.muted, marginTop: 2 },
  label: { fontFamily: font('bold'), fontSize: 15, color: colors.text, marginTop: space.xxl, marginBottom: space.sm },
  logout: { marginTop: space.xxl * 1.5 },
});