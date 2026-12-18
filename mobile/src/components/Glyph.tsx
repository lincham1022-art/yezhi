import { View } from 'react-native';

export function Glyph({ name, color, filled = false }: {
  name: 'index' | 'explore' | 'saved' | 'profile' | 'ask' | 'external' | 'share'; color: string; filled?: boolean;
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
    {name === 'ask' && <>
      <View style={[outline, { width: 20, height: 17, borderRadius: 7, marginTop: 2, marginRight: 2,
        borderBottomLeftRadius: 1 }]} />
      {[0, 90, 180, 270].map(angle =>
        <View key={angle} style={{ position: 'absolute', width: 10, height: 10, top: 8, left: 6,
          transform: [{ rotate: angle + 'deg' }] }}>
          <View style={{ width: 6, height: 6, borderBottomRightRadius: 6,
            borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: color }} />
        </View>)}
      <View style={[solid, { position: 'absolute', height: 7, width: 1.8, top: 0, right: 3, borderRadius: 1 }]} />
      <View style={[solid, { position: 'absolute', height: 1.8, width: 7, top: 2.6, right: 0.4, borderRadius: 1 }]} />
    </>}
    {name === 'external' && <>
      <View style={[outline, { width: 17, height: 17, marginTop: 4, marginRight: 4, borderRadius: 4,
        borderRightWidth: 0, borderTopWidth: 0 }]} />
      <View style={[solid, { position: 'absolute', width: 8, height: 2, top: 5.5, left: 2.5 }]} />
      <View style={[solid, { position: 'absolute', width: 2, height: 8, bottom: 2.5, right: 5.5 }]} />
      <View style={[outline, { position: 'absolute', width: 10, height: 10, top: 2, right: 2,
        borderLeftWidth: 0, borderBottomWidth: 0 }]} />
      <View style={[solid, { position: 'absolute', width: 16, height: 2, top: 8, right: 0, transform: [{ rotate: '-45deg' }] }]} />
    </>}
    {name === 'share' && <>
      <View style={[outline, { width: 19, height: 9, borderTopWidth: 0, borderRadius: 3, marginTop: 11 }]} />
      <View style={[solid, { position: 'absolute', height: 14, width: 2, top: 2 }]} />
      <View style={[outline, { position: 'absolute', width: 10, height: 10, top: 3.5, borderRightWidth: 0,
        borderBottomWidth: 0, transform: [{ rotate: '45deg' }] }]} />
    </>}
    {name === 'profile' && <>
      <View style={[outline, { borderRadius: 6, width: 11, height: 11 }]} />
      <View style={[outline, { width: 20, height: 9, marginTop: 2, borderTopLeftRadius: 10, borderTopRightRadius: 10 }]} />
    </>}
  </View>;
}
