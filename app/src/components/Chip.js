import { Pressable, Text } from 'react-native';
import { useStyles } from '../theme/ThemeContext';

/**
 * A small selectable pill, used for relations, blood groups and filters.
 *   <Chip label="Mother" selected={rel === 'mother'} onPress={() => setRel('mother')} />
 * count: optional number shown after the label (e.g. "Expired 2")
 */
export default function Chip({ label, selected = false, onPress, count, tone }) {
  const s = useStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.chip, selected && s.on, tone && !selected && { borderColor: tone }, pressed && { opacity: 0.75 }]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[s.text, selected && s.textOn]}>
        {label}
        {count !== undefined ? <Text style={[s.count, selected && s.textOn]}>{`  ${count}`}</Text> : null}
      </Text>
    </Pressable>
  );
}

const makeStyles = ({ colors, font, brand, isDark }) => ({
  chip: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card },
  on: { backgroundColor: isDark ? brand.emerald : brand.deep, borderColor: isDark ? brand.emerald : brand.deep },
  text: { fontFamily: font('semibold'), fontSize: 14, color: colors.text },
  textOn: { color: '#FFFFFF' },
  count: { fontFamily: font('bold'), color: colors.muted },
});