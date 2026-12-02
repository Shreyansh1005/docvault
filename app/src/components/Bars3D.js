import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Text, View } from 'react-native';
import { useStyles } from '../theme/ThemeContext';

const native = Platform.OS !== 'web';
const W = 34; // bar width
const D = 12; // depth of the 3D effect

/**
 * One 3D bar = three faces:
 *   front: a plain rectangle
 *   top:   a rectangle skewed sideways (skewX) so it looks like a lid going back
 *   side:  a rectangle skewed upwards (skewY) so it looks like the right wall
 * Light top, mid front, dark side = it reads as a solid block.
 */
function Bar({ value, height, front, top, side, label, delay }) {
  const s = useStyles(makeStyles);
  const grow = useRef(new Animated.Value(0.08)).current;

  useEffect(() => {
    Animated.timing(grow, { toValue: 1, duration: 900, delay, easing: Easing.out(Easing.back(1.3)), useNativeDriver: native }).start();
  }, [grow, delay, height]);

  return (
    <View style={s.col}>
      <Text style={s.value}>{value}</Text>
      <Animated.View style={{ width: W, height, backgroundColor: front, transformOrigin: 'bottom', transform: [{ scaleY: grow }] }}>
        <View style={{ position: 'absolute', left: 0, top: -D, width: W, height: D, backgroundColor: top, transformOrigin: 'left bottom', transform: [{ skewX: '-45deg' }] }} />
        <View style={{ position: 'absolute', left: W, top: 0, width: D, height, backgroundColor: side, transformOrigin: 'left top', transform: [{ skewY: '-45deg' }] }} />
      </Animated.View>
      <Text style={s.label}>{label}</Text>
    </View>
  );
}

// bars: [{ value, label, front, top, side }]
export default function Bars3D({ bars, maxHeight = 112 }) {
  const s = useStyles(makeStyles);
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <View style={s.row} accessibilityRole="image" accessibilityLabel={bars.map((b) => `${b.value} ${b.label}`).join(', ')}>
      {bars.map((b, i) => (
        <Bar key={b.label} {...b} height={Math.max(8, Math.round((b.value / max) * maxHeight))} delay={i * 120} />
      ))}
    </View>
  );
}

const makeStyles = ({ colors, font }) => ({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 18, paddingRight: D + 2, paddingTop: 8 },
  col: { alignItems: 'center', gap: 8 },
  value: { fontFamily: font('bold'), fontSize: 14, color: colors.text, marginBottom: D - 2 },
  label: { fontFamily: font('regular'), fontSize: 11, color: colors.muted },
});