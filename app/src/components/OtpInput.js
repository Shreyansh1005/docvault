import { useRef } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useStyles } from '../theme/ThemeContext';

const LENGTH = 6;

// Six raised boxes that are really ONE hidden TextInput,
// so paste, backspace and email/SMS autofill all just work.
export default function OtpInput({ value, onChange, error, autoFocus = true }) {
  const s = useStyles(makeStyles);
  const inputRef = useRef(null);
  const digits = value.split('');
  const active = Math.min(value.length, LENGTH - 1);

  return (
    <Pressable onPress={() => inputRef.current?.focus()} style={s.row} accessibilityLabel="One-time code">
      {Array.from({ length: LENGTH }, (_, i) => (
        <View key={i} style={[s.box, digits[i] && s.filled, i === active && s.active, error && s.error]}>
          <Text style={s.digit}>{digits[i] ?? ''}</Text>
        </View>
      ))}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, LENGTH))}
        keyboardType="number-pad"
        autoComplete={Platform.OS === 'android' ? 'off' : 'one-time-code'} // see TextField.js for why not on Android
        importantForAutofill="no"
        textContentType="oneTimeCode"
        maxLength={LENGTH}
        autoFocus={autoFocus}
        caretHidden
        style={s.hidden}
      />
    </Pressable>
  );
}

const makeStyles = ({ colors, font, radius }) => ({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  box: {
    flex: 1,
    maxWidth: 56,
    aspectRatio: 0.85,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomWidth: 5, // thicker bottom border = raised tile
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { borderColor: colors.tileEdge },
  active: { borderColor: colors.focus },
  error: { borderColor: colors.danger },
  digit: { fontFamily: font('extrabold'), fontSize: 24, color: colors.text },
  hidden: { position: 'absolute', width: '100%', height: '100%', opacity: 0, color: 'transparent' },
});