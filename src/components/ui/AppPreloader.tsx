import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";

export function AppPreloader({ ready }: { ready: boolean }) {
  const theme = useTeacherTheme();
  const [visible, setVisible] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);

  const opacity = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value(0.15)).current;

  useEffect(() => {
    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.06,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    pulseAnim.start();

    Animated.timing(progress, {
      toValue: 1,
      duration: 950,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    const timer = setTimeout(() => setMinElapsed(true), 1100);
    return () => {
      clearTimeout(timer);
      pulseAnim.stop();
    };
  }, [progress, pulse]);

  useEffect(() => {
    if (ready && minElapsed) {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 350,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setVisible(false);
      });
    }
  }, [ready, minElapsed, opacity]);

  if (!visible) return null;

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["15%", "100%"],
  });

  return (
    <Animated.View style={[styles.overlay, { opacity }]} pointerEvents="auto">
      <LinearGradient
        colors={[theme.gradientTop, theme.gradientMid, "#FFFFFF"]}
        style={styles.gradient}
      >
        <View style={styles.center}>
          <Animated.View
            style={[styles.emblem, { transform: [{ scale: pulse }] }]}
          >
            <Image
              source={require("../../../assets/images/splash-icon.png")}
              style={styles.logoImg}
              contentFit="contain"
            />
          </Animated.View>
          <Text style={[styles.title, { color: theme.text }]}>ERP Faculty</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Teacher & Class Incharge Portal
          </Text>

          <View style={[styles.track, { backgroundColor: theme.brandSoft }]}>
            <Animated.View
              style={[
                styles.fill,
                { width: barWidth, backgroundColor: theme.brandPrimary },
              ]}
            />
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
  },
  gradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    alignItems: "center",
    gap: 10,
  },
  emblem: {
    width: 116,
    height: 116,
    borderRadius: 32,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    padding: 10,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  logoImg: {
    width: 94,
    height: 94,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "600",
  },
  track: {
    width: 140,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 12,
  },
  fill: {
    height: "100%",
    borderRadius: 2,
  },
});
