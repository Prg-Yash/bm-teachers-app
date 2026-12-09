import { Redirect } from "expo-router";
import React from "react";
import { ActivityIndicator, View } from "react-native";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";

export default function IndexGate() {
  const theme = useTeacherTheme();
  const isHydrated = useTeacherAuthStore((s) => s.isHydrated);
  const isAuthenticated = useTeacherAuthStore((s) => s.isAuthenticated);
  const hasSeenOnboarding = useTeacherAuthStore((s) => s.hasSeenOnboarding);

  if (!isHydrated) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.canvas,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" color={theme.brandPrimary} />
      </View>
    );
  }

  if (isAuthenticated) {
    return <Redirect href="/(app)/(tabs)" />;
  }

  if (!hasSeenOnboarding) {
    return <Redirect href="/(auth)/welcome" />;
  }

  return <Redirect href="/(auth)/login" />;
}
