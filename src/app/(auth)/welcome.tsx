import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  CalendarDays,
  Check,
  ClipboardCheck,
  ShieldCheck,
} from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";

const HIGHLIGHTS = [
  "1-tap Class Pad attendance, homework & portion tracking",
  "Multi-brand & multi-batch schedule in one workspace",
  "Fast exam marks entry & Class Incharge tools",
];

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTeacherTheme();
  const markOnboardingSeen = useTeacherAuthStore((s) => s.markOnboardingSeen);

  const handleGetStarted = async () => {
    await markOnboardingSeen();
    router.replace("/(auth)/login");
  };

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, "#FFFFFF"]}
      style={styles.root}
    >
      {/* Top Atmospheric Section with Floating Circular Emblems (Roobinium reference) */}
      <View style={[styles.topHero, { paddingTop: insets.top + 30 }]}>
        <View style={styles.orbitRow}>
          <View style={styles.orbitBubble}>
            <CalendarDays size={22} color={theme.brandPrimary} />
          </View>
          <View style={styles.centerLogoCircle}>
            <Image
              source={require("../../../assets/images/splash-icon.png")}
              style={styles.logoImg}
              contentFit="contain"
            />
          </View>
          <View style={styles.orbitBubble}>
            <ClipboardCheck size={22} color={theme.brandPrimary} />
          </View>
        </View>
        <View style={styles.badgePill}>
          <ShieldCheck size={14} color={theme.brandPrimary} />
          <Text style={[styles.badgeText, { color: theme.text }]}>
            ERP Faculty Portal
          </Text>
        </View>
      </View>

      {/* Curved White Bottom Sheet */}
      <View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 24) + 8 },
        ]}
      >
        <Text style={[styles.headline, { color: theme.text }]}>
          Manage Classes{"\n"}With Ease
        </Text>
        <Text style={[styles.subheadline, { color: theme.textSecondary }]}>
          Everything you need for daily lectures, student attendance, tests, and
          batch coordination.
        </Text>

        <View style={styles.list}>
          {HIGHLIGHTS.map((item, idx) => (
            <View key={idx} style={styles.listRow}>
              <View
                style={[
                  styles.checkIcon,
                  { backgroundColor: theme.brandSoft },
                ]}
              >
                <Check size={14} color={theme.brandPrimary} strokeWidth={2.8} />
              </View>
              <Text style={[styles.listText, { color: theme.textSecondary }]}>
                {item}
              </Text>
            </View>
          ))}
        </View>

        <Pressable
          onPress={handleGetStarted}
          style={({ pressed }) => [
            styles.ctaWrap,
            { opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <LinearGradient
            colors={[theme.brandPrimary, theme.brandDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.ctaBtn}
          >
            <Text style={[styles.ctaText, { color: theme.onBrandPrimary }]}>
              Get Started
            </Text>
          </LinearGradient>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "space-between",
  },
  topHero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    paddingHorizontal: 24,
  },
  orbitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  orbitBubble: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  centerLogoCircle: {
    width: 108,
    height: 108,
    borderRadius: 34,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
  logoImg: {
    width: 86,
    height: 86,
  },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.85)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: 26,
    paddingTop: 30,
    gap: 16,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 10,
  },
  headline: {
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.7,
    lineHeight: 36,
  },
  subheadline: {
    fontSize: 14,
    lineHeight: 20,
  },
  list: {
    gap: 12,
    marginVertical: 4,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  checkIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  listText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "500",
    lineHeight: 19,
  },
  ctaWrap: {
    marginTop: 8,
    borderRadius: 999,
    overflow: "hidden",
  },
  ctaBtn: {
    height: 54,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    fontSize: 16,
    fontWeight: "800",
  },
});
