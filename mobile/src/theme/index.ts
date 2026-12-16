import { useColorScheme } from 'react-native';

const light = {
  bg: '#FFFFFF', paper: '#FFFFFF', ink: '#202124', muted: '#60646B', line: '#DADCE0',
  subtle: '#F1F3F4', dim: '#494C51', green: '#087547', mint: '#DAF1E4',
  warm: '#B54D00', peach: '#FFF1E6',
};
const dark = {
  bg: '#141517', paper: '#1C1D20', ink: '#F1F2F4', muted: '#B1B5BD', line: '#383B40',
  subtle: '#282A2E', dim: '#94989F', green: '#75D7A2', mint: '#183F2C',
  warm: '#FFA45E', peach: '#492D23',
};
export function useColors() {
  return useColorScheme() === 'dark' ? dark : light;
}
