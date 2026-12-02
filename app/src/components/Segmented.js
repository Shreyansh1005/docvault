import { Pressable, Text, View } from 'react-native';
import { useStyles } from '../theme/ThemeContext';

// A row of mutually exclusive options, e.g. Log in | Sign up, or System | Light | Dark.
//   <Segmented value={mode} onChange={setMode} options={[{ value: 'light', label: 'Light' }, …]} />
export default function Segmented({ value, onChange, options, style }) {
  const s = useStyles(makeStyles);
  return (
    <View style={[s.row, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => !active && onChange(o.value)}
            style={[s.item, active && s.active]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            {o.icon ? o.icon(active) : null}
            <Text style={[s.text, active && s.textActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = ({ colors, font, radius }) => ({
  row: { flexDirection: 'row', padding: 5, borderRadius: radius.lg, backgroundColor: colors.segment, gap: 4 },
  item: { flex: 1, minHeight: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  active: { backgroundColor: colors.segmentActive, borderBottomWidth: 3, borderBottomColor: colors.tileEdge },
  text: { fontFamily: font('semibold'), fontSize: 15, color: colors.muted },
  textActive: { fontFamily: font('bold'), color: colors.text },
});