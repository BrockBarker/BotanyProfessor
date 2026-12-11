import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Text as SvgText } from 'react-native-svg';

import type { ArtKey } from '@/lib/lessons';

/** Simple drawings for the lessons. Drawn in code so they are ours to use, sharp at any size, and work offline. */

const GREEN = '#6FAF5F';
const DARK = '#2F5D3A';
const VEIN = '#3E7A3A';
const STEM = '#7A5C3E';
const BUD = '#C9971C';
const INK = '#1E2A1F';
const RED = '#B3261E';
const FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, sans-serif' : undefined;

type Edge = 'smooth' | 'toothed' | 'wavy';
type Shape = 'oval' | 'lance' | 'heart' | 'needle' | 'grass';

/** Outline of a leaf lying along +x, base at (0,0), tip at (len,0). */
function outline(len: number, w: number, shape: Shape, edge: Edge = 'smooth'): string {
  if (shape === 'heart') {
    return `M0,0 C${-w * 0.5},${-w * 1.2} ${len * 0.45},${-w * 1.15} ${len},0 C${len * 0.45},${w * 1.15} ${-w * 0.5},${w * 1.2} 0,0 Z`;
  }
  const n = edge === 'smooth' ? 24 : 36;
  const half = (t: number) => {
    if (shape === 'lance') return Math.pow(Math.sin(Math.PI * t), 1.3) * (1 - 0.35 * t);
    if (shape === 'needle') return 0.5;
    if (shape === 'grass') return t < 0.6 ? 1 : Math.pow((1 - t) / 0.4, 0.7);
    return Math.sin(Math.PI * Math.pow(t, 0.9));
  };
  const bump = (i: number, t: number) => {
    if (edge === 'toothed') return i % 2 === 0 ? 0 : w * 0.16 * Math.sin(Math.PI * t);
    if (edge === 'wavy') return w * 0.14 * Math.sin(t * Math.PI * 9) * Math.sin(Math.PI * t);
    return 0;
  };
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const h = half(t) * w + bump(i, t);
    top.push(`${(t * len).toFixed(1)},${(-h).toFixed(1)}`);
    bottom.push(`${(t * len).toFixed(1)},${h.toFixed(1)}`);
  }
  return `M${top.join(' L')} L${bottom.reverse().join(' L')} Z`;
}

type LeafProps = { x: number; y: number; a?: number; len: number; w: number; shape?: Shape; edge?: Edge; veins?: boolean; fill?: string };

function Leaf({ x, y, a = 0, len, w, shape = 'oval', edge = 'smooth', veins = true, fill = GREEN }: LeafProps) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${a})`}>
      <Path d={outline(len, w, shape, edge)} fill={fill} stroke={DARK} strokeWidth={1.5} strokeLinejoin="round" />
      {veins && shape !== 'needle' ? <Line x1={0} y1={0} x2={len * 0.92} y2={0} stroke={VEIN} strokeWidth={1.4} /> : null}
    </G>
  );
}

function Bud({ x, y, r = 4 }: { x: number; y: number; r?: number }) {
  return <Circle cx={x} cy={y} r={r} fill={BUD} stroke={DARK} strokeWidth={1} />;
}

function Label({ x, y, children, color = INK, anchor = 'middle', size = 13 }: { x: number; y: number; children: ReactNode; color?: string; anchor?: 'start' | 'middle' | 'end'; size?: number }) {
  return (
    <SvgText x={x} y={y} fill={color} fontSize={size} fontWeight="700" textAnchor={anchor} fontFamily={FONT}>
      {children}
    </SvgText>
  );
}

function Stem({ x1, y1, x2, y2, w = 4 }: { x1: number; y1: number; x2: number; y2: number; w?: number }) {
  return <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={STEM} strokeWidth={w} strokeLinecap="round" />;
}

/** A compound leaf along +x from (0,0): stalk, `pairs` pairs of leaflets and one at the end. */
function Compound({ x, y, a = 0, len, pairs, size = 22 }: { x: number; y: number; a?: number; len: number; pairs: number; size?: number }) {
  const start = len * 0.25;
  const step = (len - start) / (pairs + 0.3);
  return (
    <G transform={`translate(${x} ${y}) rotate(${a})`}>
      <Line x1={0} y1={0} x2={len} y2={0} stroke={DARK} strokeWidth={2} />
      {Array.from({ length: pairs }, (_, i) => {
        const px = start + i * step;
        return (
          <G key={i}>
            <Leaf x={px} y={0} a={-60} len={size} w={size * 0.32} veins={false} />
            <Leaf x={px} y={0} a={60} len={size} w={size * 0.32} veins={false} />
          </G>
        );
      })}
      <Leaf x={len} y={0} len={size} w={size * 0.32} veins={false} />
    </G>
  );
}

function Lobed({ x, y, kind, scale = 1 }: { x: number; y: number; kind: 'star' | 'mitten' | 'three'; scale?: number }) {
  const d =
    kind === 'star'
      ? // Five pointed lobes around a center, like sweetgum.
        Array.from({ length: 10 }, (_, i) => {
          const ang = (-90 + i * 36) * (Math.PI / 180);
          const r = i % 2 === 0 ? 46 : 20;
          return `${i === 0 ? 'M' : 'L'}${(Math.cos(ang) * r).toFixed(1)},${(Math.sin(ang) * r).toFixed(1)}`;
        }).join(' ') + ' Z'
      : kind === 'mitten'
        ? 'M0,40 C-26,36 -30,6 -22,-14 C-16,-32 -4,-44 6,-44 C16,-42 18,-30 12,-20 C20,-28 30,-26 32,-16 C34,-4 26,24 0,40 Z'
        : 'M0,40 C-14,30 -40,8 -34,-14 C-30,-26 -18,-20 -10,-10 C-12,-28 -6,-46 0,-46 C6,-46 12,-28 10,-10 C18,-20 30,-26 34,-14 C40,8 14,30 0,40 Z';
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d={d} fill={GREEN} stroke={DARK} strokeWidth={1.5} strokeLinejoin="round" />
      <Line x1={0} y1={40} x2={0} y2={58} stroke={DARK} strokeWidth={2} />
    </G>
  );
}

/** `bare` hides captions that would give away a quiz answer. */
const DRAWINGS: Record<ArtKey, (bare: boolean) => ReactNode> = {
  'leaf-parts': () => (
    <>
      <Stem x1={50} y1={20} x2={50} y2={170} w={6} />
      <Line x1={50} y1={110} x2={95} y2={95} stroke={DARK} strokeWidth={3} />
      <Bud x={58} y={118} r={5} />
      <Leaf x={95} y={95} a={-14} len={150} w={42} />
      {[0.3, 0.5, 0.7].map((t) => (
        <G key={t} transform="translate(95 95) rotate(-14)">
          <Line x1={150 * t} y1={0} x2={150 * t + 22} y2={-28} stroke={VEIN} strokeWidth={1} />
          <Line x1={150 * t} y1={0} x2={150 * t + 22} y2={28} stroke={VEIN} strokeWidth={1} />
        </G>
      ))}
      <Label x={196} y={26}>blade</Label>
      <Line x1={196} y1={31} x2={190} y2={52} stroke={INK} strokeWidth={1} />
      <Label x={86} y={136}>petiole</Label>
      <Line x1={78} y1={124} x2={74} y2={104} stroke={INK} strokeWidth={1} />
      <Label x={270} y={128}>midrib</Label>
      <Line x1={255} y1={118} x2={230} y2={66} stroke={INK} strokeWidth={1} />
      <Label x={20} y={160} anchor="middle" color={BUD}>bud</Label>
      <Line x1={36} y1={150} x2={55} y2={122} stroke={BUD} strokeWidth={1.2} />
    </>
  ),
  simple: () => (
    <>
      <Stem x1={40} y1={150} x2={290} y2={90} w={5} />
      <Line x1={95} y1={137} x2={105} y2={112} stroke={DARK} strokeWidth={2} />
      <Leaf x={105} y={112} a={-70} len={70} w={22} />
      <Bud x={97} y={132} />
      <Line x1={175} y1={118} x2={190} y2={140} stroke={DARK} strokeWidth={2} />
      <Leaf x={190} y={140} a={40} len={60} w={20} />
      <Bud x={178} y={113} />
      <Line x1={250} y1={100} x2={262} y2={76} stroke={DARK} strokeWidth={2} />
      <Leaf x={262} y={76} a={-60} len={56} w={18} />
      <Label x={20} y={28} anchor="start">one blade on each stalk</Label>
    </>
  ),
  compound: (bare) => (
    <>
      <Stem x1={30} y1={40} x2={30} y2={160} w={5} />
      <Bud x={39} y={106} r={5} />
      <Compound x={32} y={98} len={250} pairs={4} size={34} />
      {bare ? null : <Label x={160} y={172}>one leaf, nine leaflets</Label>}
    </>
  ),
  'bud-test': () => (
    <>
      <Stem x1={30} y1={30} x2={30} y2={160} w={5} />
      <Compound x={32} y={90} len={250} pairs={3} size={34} />
      <Bud x={40} y={98} r={5} />
      <Circle cx={40} cy={98} r={14} fill="none" stroke={DARK} strokeWidth={2} />
      <Label x={48} y={150} color={DARK} anchor="start">bud ✓</Label>
      <Label x={48} y={166} size={11} color={DARK} anchor="start">a whole leaf</Label>
      <Line x1={52} y1={138} x2={44} y2={110} stroke={DARK} strokeWidth={1} />
      <Circle cx={124} cy={90} r={12} fill="none" stroke={RED} strokeWidth={2} strokeDasharray="4 3" />
      <Label x={150} y={28} color={RED} anchor="start">no bud ✗</Label>
      <Label x={150} y={44} size={11} color={RED} anchor="start">just a leaflet</Label>
      <Line x1={148} y1={34} x2={132} y2={80} stroke={RED} strokeWidth={1} />
    </>
  ),
  three: (bare) => (
    <>
      <G>
        <Line x1={80} y1={170} x2={80} y2={100} stroke={DARK} strokeWidth={2.5} />
        <Line x1={80} y1={100} x2={80} y2={78} stroke={DARK} strokeWidth={2} />
        <Leaf x={80} y={78} a={-90} len={60} w={22} />
        <Leaf x={80} y={100} a={-160} len={50} w={20} />
        <Leaf x={80} y={100} a={-20} len={50} w={20} />
        {bare ? null : <Label x={80} y={176} size={12}>three leaflets</Label>}
      </G>
      <G>
        <Line x1={190} y1={160} x2={300} y2={60} stroke={DARK} strokeWidth={2} />
        {[0.25, 0.5, 0.75].map((t) => {
          const bx = 190 + 110 * t;
          const by = 160 - 100 * t;
          return (
            <G key={t}>
              <Compound x={bx} y={by} a={-130} len={46} pairs={3} size={11} />
              <Compound x={bx} y={by} a={20} len={46} pairs={3} size={11} />
            </G>
          );
        })}
        {bare ? null : <Label x={250} y={176} size={12}>split twice</Label>}
      </G>
    </>
  ),
  alternate: () => (
    <>
      <Stem x1={160} y1={172} x2={160} y2={10} w={5} />
      {[0, 1, 2, 3].map((i) => {
        const y = 150 - i * 36;
        const right = i % 2 === 0;
        return (
          <G key={i}>
            <Leaf x={160} y={y} a={right ? -25 : -155} len={70} w={18} />
            <Bud x={right ? 165 : 155} y={y - 6} r={3} />
          </G>
        );
      })}
      <Label x={60} y={100} size={14}>alternate</Label>
      <Label x={60} y={118} size={11}>one at a time</Label>
    </>
  ),
  opposite: () => (
    <>
      <Stem x1={160} y1={172} x2={160} y2={10} w={5} />
      {[0, 1, 2].map((i) => {
        const y = 150 - i * 50;
        return (
          <G key={i}>
            <Leaf x={160} y={y} a={-25} len={70} w={18} />
            <Leaf x={160} y={y} a={-155} len={70} w={18} />
          </G>
        );
      })}
      <Label x={272} y={176} size={14}>opposite</Label>
      <Label x={48} y={176} size={11}>in pairs</Label>
    </>
  ),
  whorled: () => (
    <>
      <G>
        <Stem x1={80} y1={172} x2={80} y2={20} w={4} />
        {[112, 52].map((y) => (
          <G key={y}>
            {[-180, -150, -120, -60, -30, 0].map((a) => (
              <Leaf key={a} x={80} y={y} a={a} len={48} w={8} veins={false} />
            ))}
          </G>
        ))}
        <Label x={80} y={180} size={12}>whorled: a ring</Label>
      </G>
      <G>
        <Ellipse cx={240} cy={98} rx={70} ry={64} fill="#EFE7D6" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <Leaf key={a} x={240} y={98} a={a} len={58} w={14} />
        ))}
        <Circle cx={240} cy={98} r={5} fill={DARK} />
        <Label x={240} y={180} size={12}>basal rosette</Label>
      </G>
    </>
  ),
  shapes: () => (
    <>
      <Leaf x={40} y={20} a={90} len={110} w={30} shape="oval" />
      <Label x={40} y={168}>oval</Label>
      <Leaf x={120} y={30} a={90} len={100} w={36} shape="heart" />
      <Label x={120} y={168}>heart</Label>
      <Leaf x={200} y={16} a={90} len={130} w={12} shape="lance" />
      <Label x={200} y={168}>lance</Label>
      {[-6, 0, 6].map((a) => (
        <Leaf key={a} x={280} y={150} a={-90 + a} len={125} w={2.5} shape="needle" fill={DARK} />
      ))}
      <Label x={280} y={168}>needles</Label>
    </>
  ),
  lobes: () => (
    <>
      <Lobed x={60} y={80} kind="star" scale={1.1} />
      <Label x={60} y={170}>star</Label>
      <Lobed x={160} y={84} kind="mitten" scale={1.3} />
      <Label x={160} y={170}>mitten</Label>
      <Lobed x={260} y={84} kind="three" scale={1.15} />
      <Label x={260} y={170}>three fingers</Label>
    </>
  ),
  edges: () => (
    <>
      <Leaf x={55} y={18} a={90} len={130} w={32} edge="smooth" />
      <Label x={55} y={170}>smooth</Label>
      <Leaf x={160} y={18} a={90} len={130} w={32} edge="toothed" />
      <Label x={160} y={170}>toothed</Label>
      <Leaf x={265} y={18} a={90} len={130} w={32} edge="wavy" />
      <Label x={265} y={170}>wavy</Label>
    </>
  ),
  veins: (bare) => (
    <>
      <G>
        <Leaf x={80} y={150} a={-90} len={130} w={42} veins={false} />
        <Line x1={80} y1={150} x2={80} y2={28} stroke={VEIN} strokeWidth={2} />
        {[125, 100, 75, 52].map((y, i) => (
          <G key={y}>
            <Path d={`M80,${y} Q${100},${y - 12} ${112 - i * 3},${y - 26}`} stroke={VEIN} strokeWidth={1.3} fill="none" />
            <Path d={`M80,${y} Q${60},${y - 12} ${48 + i * 3},${y - 26}`} stroke={VEIN} strokeWidth={1.3} fill="none" />
            <Line x1={98} y1={y - 10} x2={108} y2={y + 2} stroke={VEIN} strokeWidth={0.8} />
            <Line x1={62} y1={y - 10} x2={52} y2={y + 2} stroke={VEIN} strokeWidth={0.8} />
          </G>
        ))}
        {bare ? null : <Label x={80} y={172}>net</Label>}
      </G>
      <G>
        <Leaf x={240} y={160} a={-90} len={150} w={14} shape="grass" veins={false} />
        {[-9, -4.5, 0, 4.5, 9].map((dx) => (
          <Line key={dx} x1={240 + dx} y1={158} x2={240 + dx * 0.1} y2={30} stroke={VEIN} strokeWidth={1} />
        ))}
        {bare ? null : <Label x={240} y={176}>parallel</Label>}
      </G>
    </>
  ),
  checklist: () => (
    <>
      <Leaf x={60} y={120} a={-30} len={150} w={40} edge="toothed" />
      <Circle cx={200} cy={70} r={38} fill="rgba(255,255,255,0.35)" stroke={INK} strokeWidth={6} />
      <Line x1={228} y1={98} x2={270} y2={140} stroke={INK} strokeWidth={10} strokeLinecap="round" />
    </>
  ),
};

export function LessonArt({ art, bare = false, style }: { art: ArtKey; bare?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.box, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 320 185" preserveAspectRatio="xMidYMid meet">
        {DRAWINGS[art](bare)}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#EEF4EA', aspectRatio: 320 / 185, width: '100%' },
});
