import { View } from 'react-native';

const beads = Array.from({ length: 14 }, (_, index) => {
  const angle = Math.PI / 2 + (index / 14) * 2 * Math.PI;
  return { x: 12 + Math.cos(angle) * 7.7, y: 8.2 + Math.sin(angle) * 6.4 };
});

export function RosaryIcon({ color, size = 22, active = false }: { color: string; size?: number; active?: boolean }) {
  const unit = size / 24;
  const dot = (x: number, y: number, diameter: number) => ({
    position: 'absolute' as const, left: (x - diameter / 2) * unit, top: (y - diameter / 2) * unit,
    width: diameter * unit, height: diameter * unit, borderRadius: diameter * unit, backgroundColor: color,
  });
  return <View aria-hidden accessible={false} style={{ width: size, height: size }}>
    {beads.map(({ x, y }, index) => <View key={index} style={dot(x, y, active ? 2.45 : 2.05)} />)}
    <View style={dot(12, 17.5, active ? 2.3 : 1.9)} />
    <View style={{ position: 'absolute', left: 11.3 * unit, top: 19 * unit, width: 1.4 * unit, height: 5 * unit, borderRadius: unit, backgroundColor: color }} />
    <View style={{ position: 'absolute', left: 9.7 * unit, top: 20.2 * unit, width: 4.6 * unit, height: 1.3 * unit, borderRadius: unit, backgroundColor: color }} />
  </View>;
}
