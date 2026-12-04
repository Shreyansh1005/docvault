import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import Icon from './Icon';
import { useStyles, useTheme } from '../theme/ThemeContext';

/**
 * Header for screens that open on top of the tabs: a back (or close) button,
 * a title, and an optional button on the right.
 *   <TopBar title="Add member" close />
 *   <TopBar title="Priya" right={{ icon: 'edit', onPress: …, label: 'Edit' }} />
 */
export default function TopBar({ title, close = false, right }) {
  const { colors } = useTheme();
  const s = useStyles(makeStyles);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={s.bar}>
      <Pressable onPress={goBack} style={s.btn} hitSlop={8} accessibilityRole="button" accessibilityLabel={close ? 'Close' : 'Back'}>
        <Icon name={close ? 'x' : 'back'} size={22} color={colors.text} />
      </Pressable>
      <Text style={s.title} numberOfLines={1}>
        {title}
      </Text>
      {right ? (
        <Pressable onPress={right.onPress} style={s.btn} hitSlop={8} accessibilityRole="button" accessibilityLabel={right.label}>
          <Icon name={right.icon} size={20} color={right.color || colors.primary} />
        </Pressable>
      ) : (
        <View style={s.spacer} />
      )}
    </View>
  );
}

const makeStyles = ({ colors, font, radius }) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  btn: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder },
  title: { flex: 1, fontFamily: font('bold'), fontSize: 20, color: colors.text },
  spacer: { width: 44 },
});