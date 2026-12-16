import { useColorScheme } from 'react-native';

const light = {
  bg: '#F4F7F3', paper: '#FFFFFF', ink: '#162F27', muted: '#586D65', line: '#DFE7E1',
  green: '#096849', mint: '#E2F4E9', warm: '#A23E1A', peach: '#FFF0E4', hero: '#07543E',
};
const dark = {
  bg: '#0B1713', paper: '#162820', ink: '#EFF8F2', muted: '#B0C5B9', line: '#31483D',
  green: '#97E9B8', mint: '#204637', warm: '#FFB790', peach: '#492D23', hero: '#0E503E',
};
export function useColors() {
  return useColorScheme() === 'dark' ? dark : light;
}
