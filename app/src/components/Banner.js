import { Text, View } from 'react-native';
import { useStyles } from '../theme/ThemeContext';

// Coloured message box; renders nothing when message is empty.
// kind: 'error' | 'success' | 'info'
export default function Banner({ message, kind = 'error' }) {
  const s = useStyles(makeStyles);
  if (!message) return null;
  return (
    <View style={[s.box, s[kind]]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={[s.text, s[`${kind}Text`]]}>{message}</Text>
    </View>
  );
}

const makeStyles = ({ colors, font, radius, space }) => ({
  box: { borderRadius: radius.md, padding: space.md, marginBottom: space.lg },
  text: { fontFamily: font('medium'), fontSize: 14, lineHeight: 20 },
  error: { backgroundColor: colors.dangerSoft },
  errorText: { color: colors.danger },
  success: { backgroundColor: colors.successSoft },
  successText: { color: colors.success },
  info: { backgroundColor: colors.infoSoft },
  infoText: { color: colors.info },
});