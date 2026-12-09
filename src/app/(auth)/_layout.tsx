import { Redirect, Stack } from "expo-router";
import React from "react";
import { useTeacherAuthStore } from "@/store/authStore";

export default function AuthLayout() {
  const isAuthenticated = useTeacherAuthStore((s) => s.isAuthenticated);
  if (isAuthenticated) {
    return <Redirect href="/(app)/(tabs)" />;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}
