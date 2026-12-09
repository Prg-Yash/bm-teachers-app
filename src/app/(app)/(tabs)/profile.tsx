import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  Building2,
  ChevronRight,
  GraduationCap,
  Layers,
  Lock,
  LogOut,
  ShieldCheck,
  Users,
  X,
} from "lucide-react-native";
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

function formatFacultyType(raw: string | null | undefined): string {
  if (!raw) return "Faculty";
  if (raw === "FIXED") return "Fixed Faculty";
  if (raw === "VISITING") return "Visiting Faculty";
  return raw
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function TeacherProfileScreen() {
  const theme = useTeacherTheme();
  const user = useTeacherAuthStore((s) => s.user);
  const brands = useTeacherAuthStore((s) => s.brands);
  const activeBrand = useTeacherAuthStore(
    (s) => s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const selectedYearId = useTeacherAuthStore((s) => s.selectedAcademicYearId);
  const setAcademicYearId = useTeacherAuthStore((s) => s.setAcademicYearId);
  const logout = useTeacherAuthStore((s) => s.logout);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [curPwd, setCurPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [saving, setSaving] = useState(false);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  const displayName = activeBrand?.teacherName || user?.name || "Faculty";
  const initials = displayName
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();

  const isIncharge = (activeBrand?.inchargeBatches.length ?? 0) > 0;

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
      locations={[0, 0.32, 0.72]}
      style={{ flex: 1 }}
    >
      <BrandHeader title="Faculty Profile" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Identity Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.brandBorder },
          ]}
        >
          <View style={styles.heroRow}>
            <View
              style={[styles.avatar, { backgroundColor: theme.brandPrimary }]}
            >
              <Text
                style={[styles.avatarText, { color: theme.onBrandPrimary }]}
              >
                {initials}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: theme.text }]}>
                {displayName}
              </Text>
              <Text style={[styles.email, { color: theme.textSecondary }]}>
                {user?.email}
              </Text>
            </View>
          </View>

          <View style={styles.badgesRow}>
            <View style={[styles.pill, { backgroundColor: theme.brandSoft }]}>
              <Text style={[styles.pillText, { color: theme.brandDeep }]}>
                {formatFacultyType(activeBrand?.facultyType)}
              </Text>
            </View>

            {activeBrand?.role ? (
              <View
                style={[
                  styles.pill,
                  { backgroundColor: "rgba(15, 23, 42, 0.06)" },
                ]}
              >
                <Text
                  style={[styles.pillText, { color: theme.textSecondary }]}
                >
                  {activeBrand.isAdminLike
                    ? "Admin / Coordinator Access"
                    : activeBrand.role}
                </Text>
              </View>
            ) : null}

            {activeBrand?.visitingExpired ? (
              <View style={[styles.pill, { backgroundColor: theme.dangerBg }]}>
                <Text style={[styles.pillText, { color: theme.dangerText }]}>
                  Visiting Tenure Expired
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.pill,
                {
                  backgroundColor: isIncharge
                    ? theme.successBg
                    : "rgba(15, 23, 42, 0.05)",
                },
              ]}
            >
              <ShieldCheck
                size={12}
                color={isIncharge ? theme.successText : theme.textMuted}
              />
              <Text
                style={[
                  styles.pillText,
                  {
                    color: isIncharge ? theme.successText : theme.textMuted,
                  },
                ]}
              >
                {isIncharge
                  ? `Class Incharge (${activeBrand!.inchargeBatches.length})`
                  : "Not Class Incharge"}
              </Text>
            </View>
          </View>
        </View>

        {/* Class Incharge Spotlight */}
        {isIncharge ? (
          <Pressable
            onPress={() => router.push("/(app)/(tabs)/incharge")}
            style={[
              styles.inchargeCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.brandPrimary,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.rowIconTitle}>
                <ShieldCheck size={16} color={theme.brandDeep} />
                <Text style={[styles.cardTitle, { color: theme.brandDeep }]}>
                  Class Incharge Responsibilities
                </Text>
              </View>
              <Text style={[styles.helperText, { color: theme.textSecondary }]}>
                Batches:{" "}
                {activeBrand!.inchargeBatches.map((b) => b.name).join(", ")}
              </Text>
            </View>
            <ChevronRight size={18} color={theme.brandDeep} />
          </Pressable>
        ) : null}

        {/* Access & Scope Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.brandBorder },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Access & Assignments ({activeBrand?.name})
          </Text>

          {/* Branches */}
          <View style={styles.scopeBlock}>
            <View style={styles.scopeHeader}>
              <Building2 size={14} color={theme.brandPrimary} />
              <Text style={[styles.scopeLabel, { color: theme.textSecondary }]}>
                Branches ({activeBrand?.allowedBranches.length ?? 0})
              </Text>
            </View>
            <View style={styles.chipWrap}>
              {(activeBrand?.allowedBranches.length ?? 0) > 0 ? (
                activeBrand!.allowedBranches.map((br) => (
                  <View
                    key={br.id}
                    style={[styles.scopeChip, { backgroundColor: theme.canvas }]}
                  >
                    <Text style={[styles.scopeChipText, { color: theme.text }]}>
                      {br.name}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.emptyScope, { color: theme.textMuted }]}>
                  No branch restrictions
                </Text>
              )}
            </View>
          </View>

          {/* Standards */}
          <View style={styles.scopeBlock}>
            <View style={styles.scopeHeader}>
              <GraduationCap size={14} color={theme.brandPrimary} />
              <Text style={[styles.scopeLabel, { color: theme.textSecondary }]}>
                Standards ({activeBrand?.assignedStandards.length ?? 0})
              </Text>
            </View>
            <View style={styles.chipWrap}>
              {(activeBrand?.assignedStandards.length ?? 0) > 0 ? (
                activeBrand!.assignedStandards.map((st) => (
                  <View
                    key={st.id}
                    style={[styles.scopeChip, { backgroundColor: theme.canvas }]}
                  >
                    <Text style={[styles.scopeChipText, { color: theme.text }]}>
                      {st.name}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.emptyScope, { color: theme.textMuted }]}>
                  {activeBrand?.isAdminLike
                    ? "All standards (Admin access)"
                    : "No standards assigned"}
                </Text>
              )}
            </View>
          </View>

          {/* Batches */}
          <View style={styles.scopeBlock}>
            <View style={styles.scopeHeader}>
              <Layers size={14} color={theme.brandPrimary} />
              <Text style={[styles.scopeLabel, { color: theme.textSecondary }]}>
                Batches ({activeBrand?.assignedBatches.length ?? 0})
              </Text>
            </View>
            <View style={styles.chipWrap}>
              {(activeBrand?.assignedBatches.length ?? 0) > 0 ? (
                activeBrand!.assignedBatches.map((bt) => (
                  <View
                    key={bt.id}
                    style={[styles.scopeChip, { backgroundColor: theme.canvas }]}
                  >
                    <Text style={[styles.scopeChipText, { color: theme.text }]}>
                      {bt.name}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.emptyScope, { color: theme.textMuted }]}>
                  {activeBrand?.isAdminLike
                    ? "All batches (Admin access)"
                    : "No batches assigned"}
                </Text>
              )}
            </View>
          </View>

          {/* Multi-brand count */}
          {brands.length > 1 ? (
            <View style={styles.multiBrandNote}>
              <Users size={13} color={theme.brandDeep} />
              <Text style={[styles.multiBrandText, { color: theme.brandDeep }]}>
                Assigned across {brands.length} institutes — switch anytime from
                the header.
              </Text>
            </View>
          ) : null}
        </View>

        {/* Academic Year */}
        {(activeBrand?.academicYears.length ?? 0) > 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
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
                        fontSize: 12.5,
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

        {/* Account Actions */}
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
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 116,
    gap: 12,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontWeight: "800" },
  name: { fontSize: 18, fontWeight: "800" },
  email: { fontSize: 12.5, fontWeight: "500", marginTop: 2 },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillText: { fontSize: 11.5, fontWeight: "700" },
  inchargeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 15,
  },
  rowIconTitle: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardTitle: { fontSize: 14, fontWeight: "800" },
  helperText: { fontSize: 12.5, fontWeight: "500" },
  sectionTitle: { fontSize: 14.5, fontWeight: "800" },
  scopeBlock: { gap: 6 },
  scopeHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  scopeLabel: { fontSize: 12, fontWeight: "700" },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  scopeChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  scopeChipText: { fontSize: 12, fontWeight: "600" },
  emptyScope: { fontSize: 12, fontStyle: "italic" },
  multiBrandNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingTop: 4,
  },
  multiBrandText: { fontSize: 12, fontWeight: "600", flex: 1 },
  yearRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  yearPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  actionBtn: {
    height: 52,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    gap: 12,
  },
  logoutBtn: {
    height: 52,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    gap: 12,
  },
  actionText: { fontSize: 14.5, fontWeight: "700" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  sheetTitle: { fontSize: 17, fontWeight: "800" },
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
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
});
