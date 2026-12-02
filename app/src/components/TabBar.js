import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import { useStyles, useTheme } from '../theme/ThemeContext';

const ICONS = { index: 'home', family: 'tree', docs: 'doc', profile: 'user' };

/**
 * Our own bottom bar. In this Expo Router version the Tabs navigator gives a custom bar:
 *   state         which tabs exist and which one is active
 *   emitter       to announce "tabPress" (so a screen could react to it)
 *   navigateToTab to switch tab by its key
 * Four tabs plus a raised round + in the middle that opens "Add document".
 */
export default function TabBar({ state, emitter, navigateToTab }) {
  const { t } = useTranslation();
  const { colors, brand } = useTheme();
  const s = useStyles(makeStyles);
  const insets = useSafeAreaInsets();

  const tab = (route, index) => {
    const focused = state.index === index;
    const color = focused ? colors.primary : colors.muted;
    const onPress = () => {
      const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !e.defaultPrevented) navigateToTab(route.key);
    };
    return (
      <Pressable key={route.key} onPress={onPress} style={s.tab} accessibilityRole="tab" accessibilityState={{ selected: focused }}>
        <Icon name={ICONS[route.name]} size={23} color={color} />
        <Text style={[s.label, { color }, focused && s.labelOn]}>{t(`tabs.${route.name}`)}</Text>
      </Pressable>
    );
  };

  const routes = state.routes;
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {routes.slice(0, 2).map((r, i) => tab(r, i))}

      <Pressable onPress={() => router.push('/add')} style={s.addWrap} accessibilityRole="button" accessibilityLabel={t('tabs.add')}>
        {({ pressed }) => (
          <View style={s.addEdge}>
            <LinearGradient colors={[brand.buttonTop, brand.buttonBottom]} style={[s.add, pressed && { transform: [{ translateY: 4 }] }]}>
              <Icon name="plus" size={28} color="#FFFFFF" strokeWidth={2.6} />
            </LinearGradient>
          </View>
        )}
      </Pressable>

      {routes.slice(2).map((r, i) => tab(r, i + 2))}
    </View>
  );
}

const makeStyles = ({ colors, brand, font }) => ({
  bar: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.tabBg, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 4 },
  label: { fontFamily: font('semibold'), fontSize: 12 },
  labelOn: { fontFamily: font('bold') },
  addWrap: { width: 76, alignItems: 'center', marginTop: -34 },
  // a ring in the page colour makes the button look cut out of the bar
  addEdge: { borderRadius: 34, backgroundColor: brand.buttonEdge, paddingBottom: 5, borderWidth: 4, borderColor: colors.bg },
  add: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
});