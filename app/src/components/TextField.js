import { useContext, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme } from '../theme/ThemeContext';
import { ScrollToFieldContext } from './AuthLayout';

/**
 * A deliberately SIMPLE text field: label, one plain TextInput, error/hint line,
 * and a Show/Hide button for passwords.
 *
 * On purpose it does NOT:
 *  - change its style or re-render when focused (no focus state)
 *  - send autofill hints (autoComplete / textContentType): autofill services and some
 *    keyboards were moving focus between fields on Android
 *  - jump to the next field from the keyboard's Next key
 * Only the props listed below reach the TextInput; anything else a screen passes is ignored.
 *
 * On focus it asks the screen's layout (if any) to scroll it above the keyboard.
 * That only moves the scroll position: no state change here, so no re-render.
 */
export default function TextField({
  label,
  error,
  hint,
  secure = false,
  prefix,
  style,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'none',
  maxLength,
  onSubmitEditing,
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = useStyles(makeStyles);
  const [hidden, setHidden] = useState(secure);
  const scrollToField = useContext(ScrollToFieldContext);
  const wrapRef = useRef(null);

  return (
    <View ref={wrapRef} collapsable={false} style={[s.wrap, style]}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={[s.box, error ? s.errorBox : null]}>
        {prefix ? <Text style={s.prefix}>{prefix}</Text> : null}
        <TextInput
          style={s.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          secureTextEntry={hidden}
          maxLength={maxLength}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => scrollToField?.(wrapRef)}
          importantForAutofill="no"
        />
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={12} accessibilityRole="button">
            <Text style={s.toggle}>{hidden ? t('common.showShort') : t('common.hideShort')}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

const makeStyles = ({ colors, font, radius, space }) => ({
  wrap: { gap: 7, marginBottom: space.lg },
  label: { fontFamily: font('semibold'), fontSize: 14, color: colors.text },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.inputBg,
    paddingHorizontal: 14,
  },
  errorBox: { borderColor: colors.danger },
  prefix: { fontFamily: font('medium'), fontSize: 16, color: colors.muted, marginRight: 8 },
  input: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: 12 },
  toggle: { fontFamily: font('bold'), fontSize: 14, color: colors.primary, paddingLeft: 10 },
  error: { fontFamily: font('regular'), color: colors.danger, fontSize: 13 },
  hint: { fontFamily: font('regular'), color: colors.muted, fontSize: 13 },
});