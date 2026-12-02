import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import FolderLogo from './FolderLogo';
import { useTheme } from '../theme/ThemeContext';

const native = Platform.OS !== 'web';
const LEAVES = [
  { left: 70, top: 470, size: 12, delay: 0 },
  { left: 300, top: 500, size: 9, delay: 1500 },
  { left: 230, top: 550, size: 14, delay: 2800 },
];

/**
 * The animated intro. Plays once over the whole app, then fades away
 * as soon as the app is ready (fonts loaded + saved login checked).
 *
 * The phone first shows the NATIVE splash (a still image, same green) while
 * JavaScript loads; this component takes over seamlessly and animates.
 */
export default function AnimatedSplash({ ready, onDone }) {
  const { font } = useTheme();
  const [introDone, setIntroDone] = useState(false);

  // One Animated.Value per moving part
  const enter = useRef(new Animated.Value(0)).current; // folder spins in
  const open = useRef(new Animated.Value(0)).current; // flap tilts
  const lift = useRef(new Animated.Value(0)).current; // document rises
  const tick = useRef(new Animated.Value(0)).current; // check pops
  const words = useRef(new Animated.Value(0)).current; // name + tagline
  const fade = useRef(new Animated.Value(1)).current; // whole overlay
  const leaf = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Animated.sequence runs steps one after another; parallel runs them together
    Animated.sequence([
      Animated.spring(enter, { toValue: 1, friction: 7, tension: 40, useNativeDriver: native }),
      Animated.parallel([
        Animated.timing(open, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
        Animated.timing(lift, { toValue: 1, duration: 650, easing: Easing.out(Easing.back(1.4)), useNativeDriver: native }),
      ]),
      Animated.parallel([
        Animated.spring(tick, { toValue: 1, friction: 4, tension: 120, useNativeDriver: native }),
        Animated.timing(words, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      ]),
      Animated.parallel([
        Animated.timing(open, { toValue: 0.35, duration: 400, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
        Animated.timing(lift, { toValue: 0.6, duration: 400, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
      ]),
      Animated.delay(250),
    ]).start(() => setIntroDone(true));

    const leaves = Animated.loop(Animated.timing(leaf, { toValue: 1, duration: 4500, easing: Easing.linear, useNativeDriver: native }));
    leaves.start();
    // Cleanup: stop the endless leaf loop when the splash goes away,
    // so no animation keeps running behind the login screens
    return () => leaves.stop();
  }, [enter, open, lift, tick, words, leaf]);

  // When BOTH the intro finished and the app is ready, fade out
  useEffect(() => {
    if (!introDone || !ready) return;
    Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: native }).start(() => onDone?.());
  }, [introDone, ready, fade, onDone]);

  const spin = enter.interpolate({ inputRange: [0, 1], outputRange: ['-70deg', '-14deg'] });
  const tilt = enter.interpolate({ inputRange: [0, 1], outputRange: ['25deg', '12deg'] });
  const scale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const rise = words.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100 }]}
      onLayout={() => SplashScreen.hideAsync().catch(() => {})} // hand over from the native splash
      pointerEvents={introDone && ready ? 'none' : 'auto'}
    >
      <LinearGradient colors={['#0C6B52', '#053D30', '#021F18']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />

      {LEAVES.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: `${(p.left / 390) * 100}%`,
            top: `${(p.top / 844) * 100}%`,
            width: p.size,
            height: p.size,
            borderTopRightRadius: p.size,
            borderBottomLeftRadius: p.size,
            backgroundColor: i === 1 ? '#A7F3D0' : '#34D399',
            opacity: leaf.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
            transform: [
              { translateY: leaf.interpolate({ inputRange: [0, 1], outputRange: [0, -220] }) },
              { rotate: leaf.interpolate({ inputRange: [0, 1], outputRange: [`${i * 60}deg`, `${i * 60 + 200}deg`] }) },
            ],
          }}
        />
      ))}

      <View style={styles.center}>
        <Animated.View style={{ opacity: enter, transform: [{ perspective: 700 }, { rotateY: spin }, { rotateX: tilt }, { scale }] }}>
          <FolderLogo size={176} open={open} lift={lift} tick={tick} />
        </Animated.View>
        <Animated.View style={[styles.shadow, { opacity: enter }]} />

        <Animated.View style={[styles.words, { opacity: words, transform: [{ translateY: rise }] }]}>
          <Text style={[styles.name, { fontFamily: font('extrabold') }]}>
            Doc<Text style={{ color: '#6EE7B7' }}>Vault</Text>
          </Text>
          <Text style={[styles.tag, { fontFamily: 'Outfit_400Regular' }]}>Every family. Every document. On time.</Text>
          <Text style={[styles.tagHi, { fontFamily: 'NotoSansDevanagari_400Regular' }]}>हर परिवार, हर दस्तावेज़, समय पर</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  shadow: { width: 190, height: 22, marginTop: -6, borderRadius: 100, backgroundColor: 'rgba(0,0,0,0.28)' },
  words: { alignItems: 'center', marginTop: 34, gap: 8 },
  name: { fontSize: 42, color: '#FFFFFF', letterSpacing: -1 },
  tag: { fontSize: 16, color: '#BFE9D8' },
  tagHi: { fontSize: 14, color: '#9ED9C2' },
});