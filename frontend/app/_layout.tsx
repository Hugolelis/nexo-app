import { useState, useEffect } from 'react';
import { Stack } from 'expo-router';
import { Text, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import LoadingScreen from '../components/LoadingScreen';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

import {
  useFonts,
  Orbitron_900Black,
} from '@expo-google-fonts/orbitron';

import {
  Rajdhani_500Medium,
  Rajdhani_600SemiBold,
} from '@expo-google-fonts/rajdhani';

const MINIMUM_LOADING_MS = 5000;

export default function RootLayout() {
  return (
    <AuthProvider>
      <Layout />
    </AuthProvider>
  );
}

function Layout() {
  const [fontsLoaded] = useFonts({
    Orbitron_900Black,
    Rajdhani_500Medium,
    Rajdhani_600SemiBold,
  });

  const { isLoading: isAuthLoading } = useAuth();
  const [isMinimumTimeDone, setIsMinimumTimeDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsMinimumTimeDone(true), MINIMUM_LOADING_MS);
    return () => clearTimeout(timer);
  }, []);

  // Apply the default font globally exactly once. This used to run on every
  // render of Layout (e.g. whenever AuthContext re-renders), mutating
  // Text/TextInput.defaultProps.style into a deeper and deeper nested array
  // each time — on web that eventually confused react-native-web's style
  // resolution enough to drop unrelated styles (e.g. TextInput height)
  // a moment after mount.
  useEffect(() => {
    if (!fontsLoaded) return;
    const TextAny = Text as any;
    const TextInputAny = TextInput as any;
    if (TextAny.__nexoFontPatched) return;
    TextAny.__nexoFontPatched = true;
    const fontStyle = { fontFamily: 'Rajdhani_500Medium' };
    TextAny.defaultProps = { ...TextAny.defaultProps, style: [fontStyle, TextAny.defaultProps?.style] };
    TextInputAny.defaultProps = {
      ...TextInputAny.defaultProps,
      style: [fontStyle, TextInputAny.defaultProps?.style],
    };
  }, [fontsLoaded]);

  if (!fontsLoaded || !isMinimumTimeDone || isAuthLoading) {
    return <LoadingScreen />;
  }

  return (
    <SafeAreaProvider>
      <ToastProvider>
        <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)/login" />
          <Stack.Screen name="(auth)/register" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="games/[id]" />
          <Stack.Screen name="list/[id]" />
        </Stack>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
