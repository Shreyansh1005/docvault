import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';

const BASE_W = 176;
const BASE_H = 150;
const native = Platform.OS !== 'web'; // the native driver runs animations on the UI thread (phones only)

/**
 * The DocVault logo: a 3D family folder with a checked document inside.
 *
 * Built from plain Views, not an image, so its parts can move:
 *   open  0 → 1  tilts the front flap forward (rotateX)
 *   lift  0 → 1  slides the document up out of the folder
 *   tick  0 → 1  pops the green check
 * Pass Animated values from the splash; leave them out for a still logo.
 * `sway` adds a gentle 3D swing for login / welcome screens.
 */
export default function FolderLogo({ size = 176, open, lift, tick, sway = false, style }) {
  const k = size / BASE_W; // every measurement scales with the logo size

  // Still defaults: flap slightly open, document peeking out, check visible
  const openV = useRef(new Animated.Value(0.35)).current;
  const liftV = useRef(new Animated.Value(0.6)).current;
  const tickV = useRef(new Animated.Value(1)).current;
  const swayV = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!sway) return;
    // loop forever: 0 → 1 → 0, each half 3.5 s
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(swayV, { toValue: 1, duration: 3500, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(swayV, { toValue: 0, duration: 3500, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop(); // stop when the screen closes
  }, [sway, swayV]);

  const o = open ?? openV;
  const l = lift ?? liftV;
  const c = tick ?? tickV;

  // interpolate: map 0…1 onto real values (degrees, pixels, scale)
  const flap = o.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-42deg'] });
  const docY = l.interpolate({ inputRange: [0, 1], outputRange: [30 * k, -58 * k] });
  const docTilt = l.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-4deg'] });
  const swing = swayV.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '10deg'] });

  return (
    <Animated.View
      style={[{ width: size, height: BASE_H * k }, sway && { transform: [{ perspective: 700 }, { rotateY: swing }, { rotateX: '10deg' }] }, style]}
      accessibilityRole="image"
      accessibilityLabel="DocVault"
    >
      {/* folder tab */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 76 * k,
          height: 30 * k,
          borderTopLeftRadius: 12 * k,
          borderTopRightRadius: 12 * k,
          backgroundColor: '#0A5C44',
        }}
      />

      {/* back panel */}
      <LinearGradient
        colors={['#0E7A5A', '#08513C']}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 132 * k, borderRadius: 20 * k, borderTopLeftRadius: 4 * k }}
      />

      {/* the document, inside a box that clips anything below the folder's bottom edge,
          so at the start it is hidden IN the folder and only shows once it rises */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: -90 * k, bottom: 0, overflow: 'hidden' }}>
        <Animated.View
          style={[
            styles.doc,
            { left: 22 * k, right: 22 * k, bottom: 14 * k, height: 112 * k, borderRadius: 14 * k, padding: 16 * k, gap: 8 * k },
            { transform: [{ translateY: docY }, { rotate: docTilt }] },
          ]}
        >
          <View style={{ width: '55%', height: 8 * k, borderRadius: 4 * k, backgroundColor: '#0E7A5A' }} />
          <View style={{ width: '80%', height: 6 * k, borderRadius: 4 * k, backgroundColor: '#CDE8DD' }} />
          <View style={{ width: '65%', height: 6 * k, borderRadius: 4 * k, backgroundColor: '#CDE8DD' }} />
          <Animated.View
            style={[styles.check, { right: 12 * k, top: 12 * k, width: 30 * k, height: 30 * k, borderRadius: 15 * k }, { transform: [{ scale: c }] }]}
          >
            <Svg width={16 * k} height={16 * k} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="m5 12 5 5 9-10" />
            </Svg>
          </Animated.View>
        </Animated.View>
      </View>

      {/* front flap: tilts forward around its bottom edge */}
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 100 * k,
          transformOrigin: 'bottom',
          transform: [{ perspective: 600 }, { rotateX: flap }],
        }}
      >
        <LinearGradient
          colors={['#6EE7B7', '#10B981', '#047857']}
          locations={[0, 0.45, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.front, { borderRadius: 20 * k }]}
        >
          <View style={[styles.shine, { height: 2 * k, top: 4 * k, left: 10 * k, right: 10 * k }]} />
          <Svg width={54 * k} height={54 * k} viewBox="0 0 48 48" fill="none">
            <Circle cx="24" cy="12" r="5" fill="#FFFFFF" />
            <Circle cx="11" cy="34" r="5" fill="#FFFFFF" />
            <Circle cx="37" cy="34" r="5" fill="#FFFFFF" />
            <Path d="M24 17v8M24 25l-11 6M24 25l11 6" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" />
          </Svg>
        </LinearGradient>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  doc: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  check: { position: 'absolute', backgroundColor: '#10B981', alignItems: 'center', justifyContent: 'center' },
  front: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  shine: { position: 'absolute', borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.5)' },
});