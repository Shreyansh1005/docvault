import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from './Icon';
import { useStyles, useTheme } from '../theme/ThemeContext';

/**
 * <Button title="Log in" onPress={…} loading={busy} icon="arrowRight" />
 * variant: 'primary' (raised green) | 'secondary' (outlined) | 'link' (text only)
 *
 * The "3D" look: a darker block (the edge) sits 5px under the face.
 * Pressing moves the face down onto the edge, like a real key.
 */
export default function Button({ title, onPress, loading = false, disabled = false, variant = 'primary', icon, style }) {
  const { brand, colors } = useTheme();
  const s = useStyles(makeStyles);
  const inactive = disabled || loading;
  const textColor = variant === 'primary' ? '#FFFFFF' : colors.primary;

  const content = loading ? (
    <ActivityIndicator color={textColor} />
  ) : (
    <View style={s.row}>
      <Text style={[s.text, variant === 'link' && s.linkText, { color: textColor }]}>{title}</Text>
      {icon ? <Icon name={icon} size={18} color={textColor} strokeWidth={2.6} /> : null}
    </View>
  );

  return (
    <Pressable onPress={onPress} disabled={inactive} accessibilityRole="button" accessibilityState={{ disabled: inactive, busy: loading }} style={[inactive && s.inactive, style]}>
      {({ pressed }) =>
        variant === 'primary' ? (
          <View style={s.edge}>
            <LinearGradient colors={[brand.buttonTop, brand.buttonBottom]} style={[s.face, { transform: [{ translateY: pressed ? 4 : 0 }] }]}>
              {content}
            </LinearGradient>
          </View>
        ) : (
          <View style={[variant === 'secondary' ? s.secondary : s.link, pressed && s.pressed]}>{content}</View>
        )
      }
    </Pressable>
  );
}

const makeStyles = ({ brand, colors, font, radius }) => ({
  edge: { borderRadius: radius.lg, backgroundColor: brand.buttonEdge, paddingBottom: 5 },
  face: { minHeight: 54, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  secondary: { minHeight: 52, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { fontFamily: font('bold'), fontSize: 17 },
  linkText: { fontFamily: font('semibold'), fontSize: 15 },
  pressed: { opacity: 0.75 },
  inactive: { opacity: 0.55 },
});