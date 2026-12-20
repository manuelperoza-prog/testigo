import React from 'react';
import { Stack } from 'expo-router';
import { usePalette } from '@/src/theme/usePalette';

export default function AuthLayout() {
  const palette = usePalette();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.bgCanvas },
      }}
    />
  );
}
