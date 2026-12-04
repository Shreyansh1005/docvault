import { useEffect, useMemo, useRef } from 'react';
import { Animated, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import Avatar from './Avatar';
import { useStyles, useTheme } from '../theme/ThemeContext';

// Sizes used for the maths that places the connector lines
const NODE_W = 86; // width of one person
const GAP = 8; // space between people in a row
const LINK_H = 34; // height of the connector band between two rows

/**
 * The classic family tree: one row per generation (grandparents → grandchildren),
 * joined by connector lines.
 *
 *   <FamilyTree levels={tree.levels} me={myMemberId} onPress={(member) => …} />
 *
 * How the lines are drawn: every row is centred in a box of the same width, so the
 * centre of person i in a row of n is   offset + i * (NODE_W + GAP) + NODE_W / 2
 * where offset = (boxWidth - rowWidth) / 2. Knowing every centre, an SVG path draws
 * a stem down from the middle, a bar across, and a short drop to each person below.
 * If a row is wider than the screen, the whole tree scrolls sideways.
 */
export default function FamilyTree({ levels, me, onPress }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = useStyles(makeStyles);
  const { width: screenW } = useWindowDimensions();

  const rowWidth = (n) => n * NODE_W + (n - 1) * GAP;
  const widest = Math.max(...levels.map((l) => rowWidth(l.members.length)));
  const boxW = Math.max(widest + 16, Math.min(screenW, 560) - 40 - 32); // 40 page padding, 32 card padding

  const centres = (n) => {
    const offset = (boxW - rowWidth(n)) / 2;
    return Array.from({ length: n }, (_, i) => offset + i * (NODE_W + GAP) + NODE_W / 2);
  };

  // One fade+slide value per row; rows appear one after another, top to bottom
  const anims = useRef([]).current;
  const key = levels.map((l) => `${l.generation}:${l.members.length}`).join('|');
  const rows = useMemo(() => {
    levels.forEach((_, i) => {
      if (!anims[i]) anims[i] = new Animated.Value(0);
      anims[i].setValue(0);
    });
    return levels;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const native = Platform.OS !== 'web';
    Animated.stagger(
      140,
      rows.map((_, i) => Animated.spring(anims[i], { toValue: 1, friction: 7, tension: 60, useNativeDriver: native }))
    ).start();
  }, [rows, anims]);

  const linkPath = (fromN, toN) => {
    const mid = boxW / 2;
    const xs = centres(toN);
    const left = Math.min(xs[0], mid);
    const right = Math.max(xs[xs.length - 1], mid);
    const y = LINK_H / 2;
    let d = `M${mid} 0 V${y} M${left} ${y} H${right}`;
    xs.forEach((x) => (d += ` M${x} ${y} V${LINK_H}`));
    return d;
  };

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%', justifyContent: 'center' }}>
      <View style={{ width: boxW }}>
        {rows.map((level, li) => {
          const a = anims[li] || new Animated.Value(1);
          return (
            <View key={level.generation}>
              {li > 0 ? (
                <Animated.View style={{ opacity: a }}>
                  <Svg width={boxW} height={LINK_H}>
                    <Path d={linkPath(rows[li - 1].members.length, level.members.length)} stroke={colors.border} strokeWidth={2.5} strokeLinecap="round" fill="none" />
                  </Svg>
                </Animated.View>
              ) : null}

              <Animated.View
                style={[
                  s.row,
                  { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] },
                ]}
              >
                {level.members.map((m) => {
                  const isMe = String(m._id) === String(me);
                  return (
                    <Pressable
                      key={m._id}
                      onPress={() => onPress(m)}
                      style={({ pressed }) => [s.node, pressed && { transform: [{ scale: 0.95 }] }]}
                      accessibilityRole="button"
                      accessibilityLabel={`${m.name}, ${t(`relation.${m.relation}`)}`}
                    >
                      <Avatar name={m.name} color={m.avatarColor} status={m.status} size={isMe ? 64 : 58} badge={m.hasLogin ? 'login' : m.invitePending ? 'invited' : null} highlight={isMe} />
                      <Text style={[s.name, isMe && s.me]} numberOfLines={1}>
                        {isMe ? t('family.you') : m.name.split(' ')[0]}
                      </Text>
                      <Text style={s.rel} numberOfLines={1}>
                        {t(`relation.${m.relation}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </Animated.View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const makeStyles = ({ colors, font }) => ({
  row: { flexDirection: 'row', justifyContent: 'center', gap: GAP },
  node: { width: NODE_W, alignItems: 'center' },
  name: { fontFamily: font('bold'), fontSize: 13, color: colors.text, marginTop: 6, maxWidth: NODE_W },
  me: { color: colors.primary },
  rel: { fontFamily: font('regular'), fontSize: 11, color: colors.muted, maxWidth: NODE_W },
});