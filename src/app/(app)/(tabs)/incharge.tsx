import { LinearGradient } from "expo-linear-gradient";
import {
  AlertCircle,
  Phone,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BrandHeader } from "@/components/brand/BrandHeader";
import { useInchargeStudents } from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";

type StudentFilter = "ALL" | "LOW_ATT" | "HW_PENDING";

function cleanPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export default function TeacherInchargeScreen() {
  const theme = useTeacherTheme();
  const activeBrand = useTeacherAuthStore(
    (s) => s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );

  const [selectedBatchId, setSelectedBatchId] = useState<string | undefined>(
    undefined,
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StudentFilter>("ALL");

  const { data, isLoading, isRefetching, refetch } =
    useInchargeStudents(selectedBatchId);

  const batches = data?.batches ?? [];
  const activeBatchId = selectedBatchId ?? data?.selectedBatchId ?? undefined;
  const students = data?.students ?? [];

  const stats = useMemo(() => {
    const lowAtt = students.filter(
      (s) => s.attendancePct !== null && s.attendancePct < 75,
    ).length;
    const hwPending = students.filter((s) => s.hwIncomplete > 0).length;
    return {
      total: students.length,
      lowAtt,
      hwPending,
    };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((st) => {
      if (filter === "LOW_ATT") {
        if (st.attendancePct === null || st.attendancePct >= 75) return false;
      } else if (filter === "HW_PENDING") {
        if (st.hwIncomplete <= 0) return false;
      }

      if (!q) return true;
      const hay = `${st.fullName} ${st.grNo ?? ""} ${st.rollNo ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [students, filter, search]);

  const handleCall = async (phone: string | null, label: string) => {
    if (!phone) return;
    const url = `tel:${phone.replace(/\s+/g, "")}`;
    const can = await Linking.canOpenURL(url).catch(() => false);
    if (!can) {
      Alert.alert("Cannot place call", `${label}: ${phone}`);
      return;
    }
    await Linking.openURL(url);
  };

  const handleWhatsApp = async (phone: string | null, studentName: string) => {
    if (!phone) return;
    const waPhone = cleanPhone(phone);
    const text = encodeURIComponent(
      `Hello, this is regarding ${studentName}'s attendance / homework update.`,
    );
    const url = `https://wa.me/${waPhone}?text=${text}`;
    await Linking.openURL(url).catch(() => {
      Alert.alert("WhatsApp unavailable", `Phone: ${phone}`);
    });
  };

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.32, 0.72]}
      style={{ flex: 1 }}
    >
      <BrandHeader title="Class Incharge Hub" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={theme.brandPrimary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Batch Selector */}
        {batches.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {batches.map((b) => {
              const active = b.id === activeBatchId;
              return (
                <Pressable
                  key={b.id}
                  onPress={() => setSelectedBatchId(b.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active
                        ? theme.brandPrimary
                        : theme.surface,
                      borderColor: active
                        ? theme.brandPrimary
                        : theme.brandBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: active
                          ? theme.onBrandPrimary
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {b.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* KPI Cards */}
        <View style={styles.kpiRow}>
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <Users size={16} color={theme.brandPrimary} />
            <Text style={[styles.kpiValue, { color: theme.text }]}>
              {stats.total}
            </Text>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>
              Students
            </Text>
          </View>

          <Pressable
            onPress={() =>
              setFilter((prev) => (prev === "LOW_ATT" ? "ALL" : "LOW_ATT"))
            }
            style={[
              styles.kpiCard,
              {
                backgroundColor:
                  filter === "LOW_ATT" ? theme.dangerBg : theme.surface,
                borderColor:
                  filter === "LOW_ATT" ? theme.dangerText : theme.brandBorder,
              },
            ]}
          >
            <AlertCircle size={16} color={theme.dangerText} />
            <Text style={[styles.kpiValue, { color: theme.dangerText }]}>
              {stats.lowAtt}
            </Text>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>
              &lt;75% Att.
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setFilter((prev) =>
                prev === "HW_PENDING" ? "ALL" : "HW_PENDING",
              )
            }
            style={[
              styles.kpiCard,
              {
                backgroundColor:
                  filter === "HW_PENDING" ? theme.warningBg : theme.surface,
                borderColor:
                  filter === "HW_PENDING" ? theme.warningText : theme.brandBorder,
              },
            ]}
          >
            <ShieldCheck size={16} color={theme.warningText} />
            <Text style={[styles.kpiValue, { color: theme.warningText }]}>
              {stats.hwPending}
            </Text>
            <Text style={[styles.kpiLabel, { color: theme.textSecondary }]}>
              HW Pending
            </Text>
          </Pressable>
        </View>

        {/* Search & Filter Chips */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.surface, borderColor: theme.brandBorder },
          ]}
        >
          <Search size={16} color={theme.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search student by name, roll or GR no..."
            placeholderTextColor={theme.textMuted}
            style={[styles.searchInput, { color: theme.text }]}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <X size={15} color={theme.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {(
            [
              { key: "ALL", label: "All Students" },
              { key: "LOW_ATT", label: "Low Attendance" },
              { key: "HW_PENDING", label: "HW Defaulters" },
            ] as const
          ).map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? theme.brandDeep : theme.surface,
                    borderColor: active ? theme.brandDeep : theme.brandBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? "#FFFFFF" : theme.textSecondary },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={theme.brandPrimary} />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              Loading batch roster...
            </Text>
          </View>
        ) : batches.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <ShieldCheck size={34} color={theme.brandPrimary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              No Class Incharge Batch Assigned
            </Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              When you are assigned as Class Incharge for a batch in this brand,
              your student roster and parent quick-call tools appear here.
            </Text>
          </View>
        ) : filteredStudents.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <Users size={32} color={theme.brandPrimary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              No students match this filter
            </Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              Try switching back to All Students or clearing your search.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {filteredStudents.map((st) => {
              const attLow = st.attendancePct !== null && st.attendancePct < 75;
              const attMid =
                st.attendancePct !== null &&
                st.attendancePct >= 75 &&
                st.attendancePct < 85;
              const attBg = attLow
                ? theme.dangerBg
                : attMid
                  ? theme.warningBg
                  : theme.successBg;
              const attColor = attLow
                ? theme.dangerText
                : attMid
                  ? theme.warningText
                  : theme.successText;

              const primaryPhone = st.fatherPhone || st.motherPhone;

              return (
                <View
                  key={st.enrollmentId}
                  style={[
                    styles.studentCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                >
                  <View style={styles.studentTop}>
                    <View
                      style={[
                        styles.avatar,
                        { backgroundColor: theme.brandSoft },
                      ]}
                    >
                      <Text
                        style={[styles.avatarText, { color: theme.brandDeep }]}
                      >
                        {st.fullName
                          .split(" ")
                          .slice(0, 2)
                          .map((p) => p[0] ?? "")
                          .join("")
                          .toUpperCase()}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={[styles.studentName, { color: theme.text }]}>
                        {st.fullName}
                      </Text>
                      <Text
                        style={[
                          styles.studentMeta,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {st.rollNo ? `Roll ${st.rollNo}` : "No Roll"}
                        {st.grNo ? ` · GR ${st.grNo}` : ""}
                      </Text>
                    </View>

                    <View
                      style={[styles.attBadge, { backgroundColor: attBg }]}
                    >
                      <Text style={[styles.attBadgeText, { color: attColor }]}>
                        {st.attendancePct !== null
                          ? `${st.attendancePct}%`
                          : "—"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.statsLine}>
                    <Text
                      style={[styles.statText, { color: theme.textSecondary }]}
                    >
                      Lectures: {st.presentCount}/{st.totalLectures}
                    </Text>
                    <Text
                      style={[
                        styles.statText,
                        {
                          color:
                            st.hwIncomplete > 0
                              ? theme.warningText
                              : theme.successText,
                          fontWeight: "700",
                        },
                      ]}
                    >
                      {st.hwIncomplete > 0
                        ? `${st.hwIncomplete} HW Incomplete`
                        : st.hwTotal > 0
                          ? "All HW Complete"
                          : "No HW logged"}
                    </Text>
                  </View>

                  {(st.fatherPhone || st.motherPhone) ? (
                    <View style={styles.actionsRow}>
                      {st.fatherPhone ? (
                        <Pressable
                          onPress={() =>
                            handleCall(
                              st.fatherPhone,
                              st.fatherName ?? "Father",
                            )
                          }
                          style={[
                            styles.actionBtn,
                            {
                              backgroundColor: theme.brandSoft,
                              borderColor: theme.brandBorder,
                            },
                          ]}
                        >
                          <Phone size={13} color={theme.brandDeep} />
                          <Text
                            style={[
                              styles.actionBtnText,
                              { color: theme.brandDeep },
                            ]}
                          >
                            Call Father
                          </Text>
                        </Pressable>
                      ) : null}

                      {st.motherPhone ? (
                        <Pressable
                          onPress={() =>
                            handleCall(
                              st.motherPhone,
                              st.motherName ?? "Mother",
                            )
                          }
                          style={[
                            styles.actionBtn,
                            {
                              backgroundColor: theme.brandSoft,
                              borderColor: theme.brandBorder,
                            },
                          ]}
                        >
                          <Phone size={13} color={theme.brandDeep} />
                          <Text
                            style={[
                              styles.actionBtnText,
                              { color: theme.brandDeep },
                            ]}
                          >
                            Call Mother
                          </Text>
                        </Pressable>
                      ) : null}

                      {primaryPhone ? (
                        <Pressable
                          onPress={() =>
                            handleWhatsApp(primaryPhone, st.fullName)
                          }
                          style={[
                            styles.actionBtn,
                            {
                              backgroundColor: theme.successBg,
                              borderColor: "rgba(22, 163, 74, 0.2)",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.actionBtnText,
                              { color: theme.successText },
                            ]}
                          >
                            WhatsApp
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 118,
    gap: 12,
  },
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 12.5, fontWeight: "700" },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 4,
  },
  kpiValue: { fontSize: 18, fontWeight: "800" },
  kpiLabel: { fontSize: 11, fontWeight: "600" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "500",
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontWeight: "700" },
  list: { gap: 10 },
  studentCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  studentTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 14, fontWeight: "800" },
  studentName: { fontSize: 15, fontWeight: "700" },
  studentMeta: { fontSize: 12, fontWeight: "500", marginTop: 1 },
  attBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  attBadgeText: { fontSize: 12.5, fontWeight: "800" },
  statsLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 2,
  },
  statText: { fontSize: 12 },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 4,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 12, fontWeight: "700" },
  loadingBox: {
    paddingVertical: 48,
    alignItems: "center",
    gap: 10,
  },
  loadingText: { fontSize: 13, fontWeight: "500" },
  emptyCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 26,
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  emptySub: { fontSize: 13, textAlign: "center", lineHeight: 19 },
});
