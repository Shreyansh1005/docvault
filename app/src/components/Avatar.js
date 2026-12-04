import { Text, View } from 'react-native';
import { initials } from '../lib/family';
import { useTheme } from '../theme/ThemeContext';

// Ring colour = the member's most urgent document status (from GET /family/tree)
const RING = { expired: 'coral', expiring: 'amber', upcoming: 'emerald', valid: 'emerald' };

/**
 * Round avatar with initials, a status ring and an optional small badge.
 *   <Avatar name="Priya Mehta" color="#2563EB" status="expiring" size={64} badge="login" />
 * badge: 'login' (green dot: has their own login) | 'invited' (amber dot: invite pending) | null
 */
export default function Avatar({ name, color = '#0E9F6E', status, size = 60, badge, highlight = false }) {
  const { brand, colors } = useTheme();
  const ring = RING[status] ? brand[RING[status]] : colors.border;
  const ringWidth = Math.max(3, Math.round(size / 18));
  const dot = Math.max(12, Math.round(size / 4.2));

  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ringWidth,
          borderColor: ring,
          padding: 2,
          backgroundColor: colors.bg,
          // the "you" node gets a soft glow
          shadowColor: highlight ? brand.emerald : '#000',
          shadowOpacity: highlight ? 0.55 : 0.15,
          shadowRadius: highlight ? 12 : 6,
          shadowOffset: { width: 0, height: 4 },
          elevation: highlight ? 8 : 3,
        }}
      >
        <View style={{ flex: 1, borderRadius: size, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: 'Outfit_700Bold', fontSize: size * 0.34, color: '#FFFFFF' }}>{initials(name)}</Text>
        </View>
      </View>
      {badge ? (
        <View
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            borderWidth: 2,
            borderColor: colors.bg,
            backgroundColor: badge === 'login' ? brand.emerald : brand.amber,
          }}
        />
      ) : null}
    </View>
  );
}