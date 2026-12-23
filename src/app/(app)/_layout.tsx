import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Redirect, router, Stack } from "expo-router";
import React, { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { teacherApiFetch } from "@/lib/api/client";
import { useTeacherAuthStore } from "@/store/authStore";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function AppLayout() {
  const isAuthenticated = useTeacherAuthStore((s) => s.isAuthenticated);
  const switchBrand = useTeacherAuthStore((s) => s.switchBrand);
  const refreshBootstrap = useTeacherAuthStore((s) => s.refreshBootstrap);
  const lastSyncRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!isAuthenticated) return;
    const appSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        const now = Date.now();
        if (now - lastSyncRef.current > 30 * 1000) {
          lastSyncRef.current = now;
          void refreshBootstrap().catch(() => {});
        }
      }
    });
    return () => appSub.remove();
  }, [isAuthenticated, refreshBootstrap]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const registerPush = async () => {
      try {
        if (!Device.isDevice || Platform.OS === "web") return;
        const { status: existing } = await Notifications.getPermissionsAsync();
        let finalStatus = existing;
        if (existing !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== "granted") return;

        const tokenData = await Notifications.getExpoPushTokenAsync();
        if (tokenData?.data) {
          await teacherApiFetch("/api/teacher/v1/devices/register", {
            method: "POST",
            body: JSON.stringify({
              expoPushToken: tokenData.data,
              platform: Platform.OS === "ios" ? "ios" : "android",
            }),
          });
        }
      } catch {
        // ignore non-blocking push registration errors
      }
    };

    registerPush();

    const sub = Notifications.addNotificationResponseReceivedListener(
      async (response) => {
        const data = response.notification.request.content.data as
          | Record<string, unknown>
          | undefined;
        if (data?.brandId && typeof data.brandId === "string") {
          await switchBrand(data.brandId);
        }
        if (data?.screen && typeof data.screen === "string") {
          router.push(data.screen as any);
        } else {
          router.push("/(app)/notifications");
        }
      },
    );

    return () => sub.remove();
  }, [isAuthenticated, switchBrand]);

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="class-pad/[sessionId]" />
      <Stack.Screen name="marks/[examId]" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="syllabus" />
    </Stack>
  );
}
