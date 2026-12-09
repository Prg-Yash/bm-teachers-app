import {
  CalendarDays,
  ClipboardCheck,
  Home,
  ShieldCheck,
  User,
} from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";

interface BottomTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  descriptors: Record<string, { options: Record<string, any> }>;
  emitter: {
    emit: (event: any) => any;
  };
  navigateToTab: (routeKey: string) => void;
}

const TAB_LABELS: Record<string, string> = {
  index: "Home",
  timetable: "Schedule",
  tests: "Tests",
  incharge: "Incharge",
  profile: "Profile",
};

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const theme = useTeacherTheme();

  const renderIcon = (routeName: string, focused: boolean) => {
    const color = focused ? theme.brandPrimary : theme.textSecondary;
    const size = 19;
    switch (routeName) {
      case "index":
        return <Home size={size} color={color} strokeWidth={2.2} />;
      case "timetable":
        return <CalendarDays size={size} color={color} strokeWidth={2.2} />;
      case "tests":
        return <ClipboardCheck size={size} color={color} strokeWidth={2.2} />;
      case "incharge":
        return <ShieldCheck size={size} color={color} strokeWidth={2.2} />;
      case "profile":
        return <User size={size} color={color} strokeWidth={2.2} />;
      default:
        return <Home size={size} color={color} strokeWidth={2.2} />;
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 12) },
      ]}
    >
      <View
        style={[
          styles.bar,
          {
            backgroundColor: theme.brandGlass,
            borderColor: theme.brandBorder,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          if ((options as any).href === null) return null;

          const isFocused = state.index === index;

          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              style={[
                isFocused ? styles.activePill : styles.inactiveBtn,
                {
                  backgroundColor: isFocused
                    ? "#FFFFFF"
                    : "rgba(255,255,255,0.62)",
                },
              ]}
            >
              {renderIcon(route.name, isFocused)}
              {isFocused ? (
                <Text
                  style={[styles.activeLabel, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {TAB_LABELS[route.name] || route.name}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingHorizontal: 18,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 6,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 10,
  },
  activePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  inactiveBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  activeLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
});
