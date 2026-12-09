import { Tabs } from "expo-router";
import React from "react";
import { FloatingTabBar } from "@/components/navigation/FloatingTabBar";
import { useTeacherAuthStore } from "@/store/authStore";

export default function TabsLayout() {
  const activeBrand = useTeacherAuthStore((s) =>
    s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const hasIncharge =
    (activeBrand?.inchargeBatches.length ?? 0) > 0 ||
    Boolean(activeBrand?.isAdminLike);

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="timetable" options={{ title: "Schedule" }} />
      <Tabs.Screen name="tests" options={{ title: "Tests" }} />
      <Tabs.Screen
        name="incharge"
        options={{
          title: "Incharge",
          href: hasIncharge ? undefined : null,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
