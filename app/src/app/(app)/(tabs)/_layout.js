import { Redirect, Tabs } from 'expo-router';
import TabBar from '../../../components/TabBar';
import { useTheme } from '../../../theme/ThemeContext';
import { useAuth } from '../../../context/AuthContext';

export default function TabsLayout() {
  const { colors } = useTheme();
  const { user } = useAuth();
  // The platform admin (DocVault staff) has no family or documents: their home is the admin panel
  if (user?.role === 'admin') return <Redirect href="/admin" />;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="family" />
      <Tabs.Screen name="docs" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}