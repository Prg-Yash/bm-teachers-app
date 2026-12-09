import { Image } from "expo-image";
import { router } from "expo-router";
import { Bell, Check, ChevronDown, X } from "lucide-react-native";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";

export function BrandHeader({
  title,
  unreadCount = 0,
  onPressBell,
}: {
  title?: string;
  unreadCount?: number;
  onPressBell?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const theme = useTeacherTheme();
  const brands = useTeacherAuthStore((s) => s.brands);
  const activeBrandId = useTeacherAuthStore((s) => s.activeBrandId);
  const switchBrand = useTeacherAuthStore((s) => s.switchBrand);
  const [open, setOpen] = useState(false);

  const activeBrand =
    brands.find((b) => b.brandId === activeBrandId) ?? brands[0];

  return (
    <>
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, 12) + 4 },
        ]}
      >
        <View style={styles.leftRow}>
          {activeBrand?.logoUrl ? (
            <Image
              source={{ uri: activeBrand.logoUrl }}
              style={[styles.brandLogo, { borderColor: theme.brandBorder }]}
              contentFit="contain"
            />
          ) : (
            <View
              style={[
                styles.brandFallback,
                { backgroundColor: theme.brandPrimary },
              ]}
            >
              <Text
                style={[styles.brandFallbackText, { color: theme.onBrandPrimary }]}
              >
                {activeBrand?.code?.slice(0, 2) || "EF"}
              </Text>
            </View>
          )}

          <View style={{ flex: 1 }}>
            <Text style={[styles.brandName, { color: theme.textSecondary }]} numberOfLines={1}>
              {activeBrand?.name || "ERP Faculty"}
            </Text>
            <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
              {title || activeBrand?.teacherName || "Command Center"}
            </Text>
          </View>
        </View>

        <View style={styles.rightRow}>
          {brands.length > 0 ? (
            <Pressable
              onPress={() => setOpen(true)}
              style={[
                styles.brandPill,
                {
                  backgroundColor: theme.surfaceTranslucent,
                  borderColor: theme.brandBorder,
                },
              ]}
            >
              <View
                style={[
                  styles.colorDot,
                  { backgroundColor: theme.brandPrimary },
                ]}
              />
              <Text style={[styles.pillText, { color: theme.text }]} numberOfLines={1}>
                {activeBrand?.code || "Brand"}
              </Text>
              <ChevronDown size={14} color={theme.textSecondary} />
            </Pressable>
          ) : null}

          <Pressable
            onPress={onPressBell ?? (() => router.push("/(app)/notifications"))}
            style={[
              styles.bellBtn,
              {
                backgroundColor: theme.surfaceTranslucent,
                borderColor: theme.brandBorder,
              },
            ]}
          >
            <Bell size={18} color={theme.text} />
            {unreadCount > 0 ? (
              <View
                style={[styles.unreadDot, { backgroundColor: theme.dangerText }]}
              />
            ) : null}
          </Pressable>
        </View>
      </View>

      <Modal
        visible={open}
        animationType="slide"
        transparent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHeader}>
              <View>
                <Text style={[styles.sheetTitle, { color: theme.text }]}>
                  Switch Brand Workspace
                </Text>
                <Text style={[styles.sheetSub, { color: theme.textSecondary }]}>
                  {brands.length} assigned {brands.length === 1 ? "brand" : "brands"}
                </Text>
              </View>
              <Pressable
                onPress={() => setOpen(false)}
                style={[styles.closeBtn, { backgroundColor: theme.canvas }]}
              >
                <X size={18} color={theme.text} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 380 }}>
              <View style={{ gap: 10 }}>
                {brands.map((b) => {
                  const isActive = b.brandId === activeBrand?.brandId;
                  return (
                    <Pressable
                      key={b.brandId}
                      onPress={async () => {
                        await switchBrand(b.brandId);
                        setOpen(false);
                      }}
                      style={[
                        styles.brandCard,
                        {
                          backgroundColor: isActive ? theme.brandSoft : theme.canvas,
                          borderColor: isActive ? b.primaryColor : theme.border,
                        },
                      ]}
                    >
                      {b.logoUrl ? (
                        <Image
                          source={{ uri: b.logoUrl }}
                          style={styles.cardLogo}
                          contentFit="contain"
                        />
                      ) : (
                        <View
                          style={[
                            styles.cardLogoFallback,
                            { backgroundColor: b.primaryColor },
                          ]}
                        >
                          <Text style={styles.cardLogoText}>
                            {b.code.slice(0, 2)}
                          </Text>
                        </View>
                      )}

                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardName, { color: theme.text }]}>
                          {b.name}
                        </Text>
                        <Text
                          style={[styles.cardMeta, { color: theme.textSecondary }]}
                        >
                          {b.facultyType || b.role || "Faculty"} •{" "}
                          {b.allowedBranches.length} branch(es)
                          {b.inchargeBatches.length > 0
                            ? ` • Incharge (${b.inchargeBatches.length})`
                            : ""}
                        </Text>
                      </View>

                      {isActive ? (
                        <View
                          style={[
                            styles.checkCircle,
                            { backgroundColor: b.primaryColor },
                          ]}
                        >
                          <Check size={14} color="#FFFFFF" />
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 10,
  },
  leftRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  brandLogo: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: "#FFFFFF",
  },
  brandFallback: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  brandFallbackText: {
    fontSize: 13,
    fontWeight: "800",
  },
  brandName: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  rightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  sheetSub: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  brandCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  cardLogo: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  cardLogoFallback: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cardLogoText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  cardName: {
    fontSize: 15,
    fontWeight: "700",
  },
  cardMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
