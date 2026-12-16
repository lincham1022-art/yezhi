import { View } from 'react-native';

export function Glyph({ name, color, filled = false }: {
  name: 'index' | 'explore' | 'saved' | 'profile'; color: string; filled?: boolean;
}) {
  const outline = { borderWidth: 2, borderColor: color };
  const solid = { backgroundColor: color };
  return <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
    {name === 'index' && <>
      <View style={[outline, { width: 16, height: 16, transform: [{ rotate: '45deg' }],
        borderBottomWidth: 0, borderRightWidth: 0, top: 5, position: 'absolute', borderRadius: 3 }]} />
      <View style={[outline, { width: 17, height: 12, marginTop: 8, borderTopWidth: 0, borderRadius: 3 }]} />
      <View style={[solid, { position: 'absolute', height: 7, width: 4, bottom: 2 }]} />
    </>}
    {name === 'explore' && <>
      <View style={[outline, { borderRadius: 10, width: 17, height: 17, marginRight: 4, marginBottom: 4 }]} />
      <View style={[solid, { position: 'absolute', width: 9, height: 2, right: 0, bottom: 4, transform: [{ rotate: '45deg' }] }]} />
    </>}
    {name === 'saved' && <>
      <View style={[outline, filled && solid, { width: 16, height: 15,
        borderTopLeftRadius: 3, borderTopRightRadius: 3, borderBottomWidth: 0 }]} />
      <View style={{ width: 16, height: 5, borderLeftWidth: filled ? 8 : 2, borderRightWidth: filled ? 8 : 2,
        borderBottomWidth: filled ? 5 : 0, borderColor: color, borderBottomColor: 'transparent' }}>
        {!filled && [-1, 1].map(side => <View key={side} style={[solid, { width: 9, height: 2, position: 'absolute',
          left: 1.5 + side * 3.5, top: 1, transform: [{ rotate: side * 30 + 'deg' }] }]} />)}
      </View>
    </>}
    {name === 'profile' && <>
      <View style={[outline, { borderRadius: 6, width: 11, height: 11 }]} />
      <View style={[outline, { width: 20, height: 9, marginTop: 2, borderTopLeftRadius: 10, borderTopRightRadius: 10 }]} />
    </>}
  </View>;
}
