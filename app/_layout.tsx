import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MAI_THEME } from '../config/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: MAI_THEME.background },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="permiso" />
        <Stack.Screen name="mapa" />
        <Stack.Screen name="escaner" />
        <Stack.Screen name="premio" />
        <Stack.Screen name="admin"/>
      </Stack>
    </>
  );
}