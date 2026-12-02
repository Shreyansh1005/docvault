import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from './Icon';
import { useStyles, useTheme } from '../theme/ThemeContext';

// A raised square action button with a label under it.
// tone: 'green' | 'amber' (filled, colourful) | 'plain' (card colour)
export default function QuickTile({ icon, label, tone = 'plain', onPress }) {
  const { brand, colors } = useTheme();
  const s = useStyles(makeStyles);

  const filled = {
    green: { colors: [brand.mint, brand.emerald], edge: brand.deep, icon: '#FFFFFF' },
    amber: { colors: [brand.amberTop, brand.amber], edge: brand.amberEdge, icon: '#3B2600' },
  }[tone];

  return (
    <Pressable onPress={onPress} style={s.wrap} accessibilityRole="button" accessibilityLabel={label}>
      {({ pressed }) => (
        <>
          <View style={[s.edge, { backgroundColor: filled ? filled.edge : colors.tileEdge }]}>
            {filled ? (
              <LinearGradient colors={filled.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.face, pressed && s.down]}>
                <Icon name={icon} size={24} color={filled.icon} strokeWidth={2.2} />
              </LinearGradient>
            ) : (
              <View style={[s.face, s.plain, pressed && s.down]}>
                <Icon name={icon} size={24} color={colors.primary} strokeWidth={2.2} />
              </View>
            )}
          </View>
          <Text style={s.label} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const makeStyles = ({ colors, font }) => ({
  wrap: { flex: 1, alignItems: 'center', gap: 8 },
  edge: { borderRadius: 18, paddingBottom: 5 },
  face: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  plain: { backgroundColor: colors.tile, borderWidth: 1, borderColor: colors.border },
  down: { transform: [{ translateY: 4 }] },
  label: { fontFamily: font('semibold'), fontSize: 12, color: colors.text },
});