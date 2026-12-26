import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { homeRouteFor } from '../../src/utils/homeRoute';

export default function AuthLayout() {
  const { user, role, loading } = useAuth();
  const { colors } = useTheme();

  // Once the role is known, send each signed-in user to their own workspace
  if (!loading && user) {
    return <Redirect href={homeRouteFor(role)} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
