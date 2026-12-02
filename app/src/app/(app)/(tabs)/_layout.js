import { Tabs } from 'expo-router';
import TabBar from '../../../components/TabBar';
import { useTheme } from '../../../theme/ThemeContext';

// Each file in this folder is one tab. The order here is the order in the bar;
// TabBar puts the raised + between the 2nd and 3rd.
export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="family" />
      <Tabs.Screen name="docs" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}