import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../../components/AuthLayout';
import Button from '../../components/Button';
import { languageState, setLanguage } from '../../i18n';
import { useStyles } from '../../theme/ThemeContext';

const CHOICES = [
  { code: 'en', title: 'English', note: 'Continue in English', font: 'Outfit_700Bold', noteFont: 'Outfit_400Regular' },
  { code: 'hi', title: 'हिन्दी', note: 'हिन्दी में आगे बढ़ें', font: 'NotoSansDevanagari_700Bold', noteFont: 'NotoSansDevanagari_400Regular' },
];

// First screen on a fresh install: pick a language, then sign up or log in.
export default function Welcome() {
  const { t, i18n } = useTranslation();
  const s = useStyles(makeStyles);
  const [alreadyChosen] = useState(languageState.chosen);
  if (alreadyChosen) return <Redirect href="/login" />;

  const go = (path) => {
    setLanguage(i18n.language); // remember the choice
    router.push(path);
  };

  return (
    <AuthLayout title={t('common.appName')} subtitle={t('common.tagline')} logoSize={132} showLanguage={false} sway>
      <Text style={s.heading}>{t('welcome.title')}</Text>
      <Text style={s.sub}>{t('welcome.subtitle')}</Text>

      <View style={s.cards}>
        {CHOICES.map((c) => {
          const active = i18n.language === c.code;
          return (
            <Pressable key={c.code} onPress={() => setLanguage(c.code)} style={[s.card, active && s.cardOn]} accessibilityRole="radio" accessibilityState={{ checked: active }}>
              <View style={[s.radio, active && s.radioOn]}>{active ? <View style={s.dot} /> : null}</View>
              <View>
                <Text style={[s.cardTitle, { fontFamily: c.font }]}>{c.title}</Text>
                <Text style={[s.cardNote, { fontFamily: c.noteFont }]}>{c.note}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={s.actions}>
        <Button title={t('auth.createAccount')} icon="arrowRight" onPress={() => go('/signup')} />
        <Button title={t('auth.login')} variant="secondary" onPress={() => go('/login')} />
      </View>
    </AuthLayout>
  );
}

const makeStyles = ({ colors, font, radius, space }) => ({
  heading: { fontFamily: font('bold'), fontSize: 18, color: colors.text },
  sub: { fontFamily: font('regular'), fontSize: 14, color: colors.muted, marginTop: 2, marginBottom: space.lg },
  cards: { gap: space.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, borderBottomWidth: 5, backgroundColor: colors.card },
  cardOn: { borderColor: colors.focus },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.focus },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.focus },
  cardTitle: { fontSize: 18, color: colors.text },
  cardNote: { fontSize: 13, color: colors.muted },
  actions: { marginTop: 'auto', paddingTop: space.xxl, gap: space.md },
});