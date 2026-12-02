import { Text, View } from 'react-native';
import FolderLogo from './FolderLogo';
import { useStyles } from '../theme/ThemeContext';

// Friendly placeholder for screens we build in the next steps
export default function ComingSoon({ title, body, children }) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.wrap}>
      <FolderLogo size={110} sway />
      <Text style={s.title}>{title}</Text>
      <Text style={s.body}>{body}</Text>
      {children}
    </View>
  );
}

const makeStyles = ({ colors, font, space }) => ({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.xl },
  title: { fontFamily: font('bold'), fontSize: 24, color: colors.text, marginTop: space.lg },
  body: { fontFamily: font('regular'), fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center', maxWidth: 340 },
});