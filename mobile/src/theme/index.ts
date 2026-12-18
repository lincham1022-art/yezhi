import { useColorScheme } from 'react-native';

const light = {
  bg: '#F8FBF8', paper: '#FFFFFF', ink: '#18332B', muted: '#5D706B', line: '#D9E5DF',
  subtle: '#ECF3EF', dim: '#494C51', green: '#087547', mint: '#DAF1E4',
  warm: '#B54D00', peach: '#FFF1E6',
};
const dark = {
  bg: '#0F1B18', paper: '#142520', ink: '#F1F2F4', muted: '#A3BCB2', line: '#2D433C',
  subtle: '#1C302A', dim: '#94989F', green: '#75D7A2', mint: '#183F2C',
  warm: '#FFA45E', peach: '#492D23',
};
export function useColors() {
  return useColorScheme() === 'dark' ? dark : light;
}
