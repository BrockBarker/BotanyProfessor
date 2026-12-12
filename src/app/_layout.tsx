import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { C } from '@/constants/theme';
import { StoreProvider, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync().catch(() => {});

function HideSplashWhenLoaded() {
  const { loaded } = useStore();
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);
  return null;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StoreProvider>
        <HideSplashWhenLoaded />
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerTransparent: false,
            headerStyle: { backgroundColor: C.cream },
            headerTintColor: C.forest,
            headerTitleStyle: { color: C.ink, fontWeight: '700' },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: C.cream },
            headerBackTitle: 'Back',
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
          <Stack.Screen name="local" options={{ title: 'Your local plants' }} />
          <Stack.Screen name="herbarium" options={{ title: 'Your herbarium' }} />
          <Stack.Screen name="study" options={{ title: "Today's plants" }} />
          <Stack.Screen name="plants" options={{ title: 'All my plants' }} />
          <Stack.Screen name="plant/[id]" options={{ title: '' }} />
          <Stack.Screen name="families" options={{ title: 'Plant families' }} />
          <Stack.Screen name="family/[id]" options={{ title: '' }} />
          <Stack.Screen name="category/[id]" options={{ title: '' }} />
          <Stack.Screen name="lessons" options={{ title: 'Course modules' }} />
          <Stack.Screen name="lesson/[id]" options={{ title: '' }} />
          <Stack.Screen name="progress" options={{ title: 'Progress and goals' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="topic/[id]" options={{ title: '' }} />
          <Stack.Screen name="glossary" options={{ title: 'Glossary' }} />
        </Stack>
      </StoreProvider>
    </GestureHandlerRootView>
  );
}
