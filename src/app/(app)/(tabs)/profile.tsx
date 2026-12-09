import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Lock, LogOut, X } from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BrandHeader } from "@/components/brand/BrandHeader";
import { teacherApiFetch } from "@/lib/api/client";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";

export default function TeacherProfileScreen() {
  const theme = useTeacherTheme();
  const user = useTeacherAuthStore((s) => s.user);
  const activeBrand = useTeacherAuthStore((s) =>
    s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const selectedYearId = useTeacherAuthStore((s) => s.selectedAcademicYearId);
  const setAcademicYearId = useTeacherAuthStore((s) => s.setAcademicYearId);
  const logout = useTeacherAuthStore((s) => s.logout);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [curPwd, setCurPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [saving, setSaving] = useState(false);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  const handleChangePwd = async () => {
    setPwdErr(null);
    if (newPwd.length < 6) {
      setPwdErr("New password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    try {
      await teacherApiFetch("/api/teacher/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: curPwd, newPassword: newPwd }),
      });
      setPwdOpen(false);
      setCurPwd("");
      setNewPwd("");
      Alert.alert("Success", "Password updated.");
    } catch (err: any) {
      setPwdErr(err?.message || "Could not update password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.35, 0.72]}
      style={{ flex: 1 }}
    >
      <BrandHeader title="Faculty Profile" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.brandBorder },
          ]}
        >
          <Text style={[styles.name, { color: theme.text }]}>
            {activeBrand?.teacherName || user?.name}
          </Text>
          <Text style={[styles.email, { color: theme.textSecondary }]}>
            {user?.email}
          </Text>
          <Text style={[styles.meta, { color: theme.brandPrimary }]}>
            {activeBrand?.name} • {activeBrand?.facultyType || activeBrand?.role}
          </Text>
        </View>

        {(activeBrand?.academicYears.length ?? 0) > 1 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              Academic Year
            </Text>
            <View style={styles.yearRow}>
              {activeBrand!.academicYears.map((y) => {
                const active = y.id === selectedYearId;
                return (
                  <Pressable
                    key={y.id}
                    onPress={() => setAcademicYearId(y.id)}
                    style={[
                      styles.yearPill,
                      {
                        backgroundColor: active
                          ? theme.brandPrimary
                          : theme.canvas,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "700",
                        color: active ? theme.onBrandPrimary : theme.text,
                      }}
                    >
                      {y.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <Pressable
          onPress={() => setPwdOpen(true)}
          style={[
            styles.actionBtn,
            { backgroundColor: theme.surface, borderColor: theme.brandBorder },
          ]}
        >
          <Lock size={17} color={theme.text} />
          <Text style={[styles.actionText, { color: theme.text }]}>
            Change Password
          </Text>
        </Pressable>

        <Pressable
          onPress={async () => {
            await logout();
            router.replace("/(auth)/login");
          }}
          style={[styles.logoutBtn, { backgroundColor: theme.dangerBg }]}
        >
          <LogOut size={17} color={theme.dangerText} />
          <Text style={[styles.actionText, { color: theme.dangerText }]}>
            Sign Out
          </Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={pwdOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setPwdOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPwdOpen(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>
                Change Password
              </Text>
              <Pressable
                onPress={() => setPwdOpen(false)}
                style={[styles.closeBtn, { backgroundColor: theme.canvas }]}
              >
                <X size={18} color={theme.text} />
              </Pressable>
            </View>

            <TextInput
              value={curPwd}
              onChangeText={setCurPwd}
              placeholder="Current password"
              secureTextEntry
              style={[
                styles.input,
                { borderColor: theme.brandBorder, color: theme.text },
              ]}
            />
            <TextInput
              value={newPwd}
              onChangeText={setNewPwd}
              placeholder="New password (min 6 chars)"
              secureTextEntry
              style={[
                styles.input,
                { borderColor: theme.brandBorder, color: theme.text },
              ]}
            />
            {pwdErr ? (
              <Text style={{ color: theme.dangerText, fontSize: 13 }}>
                {pwdErr}
              </Text>
            ) : null}
            <Pressable
              onPress={handleChangePwd}
              disabled={saving}
              style={[styles.saveBtn, { backgroundColor: theme.brandPrimary }]}
            >
              {saving ? (
                <ActivityIndicator color={theme.onBrandPrimary} />
              ) : (
                <Text
                  style={{ color: theme.onBrandPrimary, fontWeight: "700" }}
                >
                  Update Password
                </Text>
              )}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 112,
    gap: 12,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 4,
  },
  name: { fontSize: 20, fontWeight: "800" },
  email: { fontSize: 13, fontWeight: "500" },
  meta: { fontSize: 12, fontWeight: "700", marginTop: 4 },
  cardTitle: { fontSize: 14, fontWeight: "700", marginBottom: 6 },
  yearRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  yearPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  actionBtn: {
    height: 52,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutBtn: {
    height: 52,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  actionText: { fontSize: 15, fontWeight: "700" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitle: { fontSize: 18, fontWeight: "700" },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  saveBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
