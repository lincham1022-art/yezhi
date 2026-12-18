import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Recommendation } from '@/core/types';
import { useColors } from '@/theme';
import { Post } from './Post';
import { Button, Note, s } from './Kit';

export function useDeadlineRefresh(reload: () => void) {
  useFocusEffect(useCallback(() => {
    reload();
    const timer = setInterval(reload, 60000);
    return () => clearInterval(timer);
  }, [reload]));
}

export function Failure({ message, retry }: { message: string; retry: () => void }) {
  return <View style={s.stack}><Note warning>{message}</Note><Button label="重新載入" onPress={retry} /></View>;
}

export function openDetail(id: string) {
  router.push({ pathname: '/announcement/[id]', params: { id } });
}

export function Opportunity({ item, children }: { item: Recommendation; children?: React.ReactNode }) {
  const c = useColors();
  const { announcement: a } = item;
  return <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
    <Post name={a.source.publisher || a.source.site} date={a.source.published_at}
      title={a.title} url={a.source.url} id={a.id} item={item} />
    {children}
  </View>;
}
