import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Search,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSavePaperMarks, useTeacherExamDetail } from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";
import type { ExamPaperStudentMarkRow } from "@/types/teacher";

const ATT_OPTIONS: Array<{
  code: "PRESENT" | "ABSENT" | "EXEMPT";
  label: string;
}> = [
  { code: "PRESENT", label: "Present" },
  { code: "ABSENT", label: "Absent" },
  { code: "EXEMPT", label: "Exempt" },
];

export default function ExamMarksEntryScreen() {
  const { examId } = useLocalSearchParams<{ examId: string }>();
  const theme = useTeacherTheme();
  const activeBrand = useTeacherAuthStore(
    (s) => s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const brandId = activeBrand?.brandId;

  const { data, isLoading, error, refetch } = useTeacherExamDetail(examId ?? "");
  const saveMutation = useSavePaperMarks(examId ?? "");

  const papers = data?.exam.papers ?? [];
  const [selectedPaperId, setSelectedPaperId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [draftByPaper, setDraftByPaper] = useState<
    Record<string, ExamPaperStudentMarkRow[]>
  >({});

  useEffect(() => {
    if (!data) return;
    if (!selectedPaperId && data.exam.papers.length > 0) {
      setSelectedPaperId(data.exam.papers[0].id);
    }
    setDraftByPaper(data.marksByPaper ?? {});
  }, [data, selectedPaperId]);

  const activePaper = useMemo(
    () => papers.find((p) => p.id === selectedPaperId) ?? papers[0],
    [papers, selectedPaperId],
  );

  const rows = activePaper ? (draftByPaper[activePaper.id] ?? []) : [];

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      `${r.fullName} ${r.rollNo ?? ""} ${r.grNo ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [rows, search]);

  const stats = useMemo(() => {
    const present = rows.filter((r) => r.attendanceStatus === "PRESENT").length;
    const entered = rows.filter(
      (r) =>
        r.attendanceStatus !== "PRESENT" ||
        (r.marksObtained !== null && !Number.isNaN(r.marksObtained)),
    ).length;
    return { present, entered, total: rows.length };
  }, [rows]);

  const updateRow = (
    enrollmentId: string,
    patch: Partial<ExamPaperStudentMarkRow>,
  ) => {
    if (!activePaper) return;
    setDraftByPaper((prev) => {
      const current = prev[activePaper.id] ?? [];
      return {
        ...prev,
        [activePaper.id]: current.map((r) =>
          r.enrollmentId === enrollmentId ? { ...r, ...patch } : r,
        ),
      };
    });
  };

  const handleSave = async () => {
    if (!activePaper) return;
    for (const r of rows) {
      if (
        r.attendanceStatus === "PRESENT" &&
        r.marksObtained !== null &&
        (r.marksObtained < 0 || r.marksObtained > activePaper.maxMarks)
      ) {
        Alert.alert(
          "Invalid Marks",
          `${r.fullName}'s marks (${r.marksObtained}) must be between 0 and ${activePaper.maxMarks}.`,
        );
        return;
      }
    }

    try {
      await saveMutation.mutateAsync({
        paperId: activePaper.id,
        entries: rows.map((r) => ({
          enrollmentId: r.enrollmentId,
          attendanceStatus: r.attendanceStatus,
          marksObtained:
            r.attendanceStatus === "PRESENT" ? r.marksObtained : null,
          retestMarks: r.retestMarks ?? null,
          remarks: r.remarks ?? null,
        })),
      });
      Alert.alert(
        "Marks Saved",
        `${activePaper.subjectName} marks saved successfully.`,
      );
      await refetch();
    } catch (err) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not save marks.",
      );
    }
  };

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.3, 0.72]}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={[
              styles.backBtn,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <ArrowLeft size={18} color={theme.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={[styles.headerTitle, { color: theme.text }]}
            >
              {data?.exam.name ?? "Marks Entry"}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.headerSub, { color: theme.textSecondary }]}
            >
              {data
                ? `${data.exam.standardName} · ${data.exam.batchNames.join(", ")}`
                : "Loading exam..."}
            </Text>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.brandPrimary} size="large" />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              Loading exam roster...
            </Text>
          </View>
        ) : error || !data || !activePaper ? (
          <View style={styles.center}>
            <Text style={[styles.errorText, { color: theme.dangerText }]}>
              {error instanceof Error
                ? error.message
                : "Could not load exam marks."}
            </Text>
            <Pressable
              onPress={() => refetch()}
              style={[styles.retryBtn, { backgroundColor: theme.brandPrimary }]}
            >
              <Text style={{ color: theme.onBrandPrimary, fontWeight: "700" }}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={styles.scroll}
              showsVerticalScrollIndicator={false}
            >
              {/* Paper Selector Tabs */}
              {papers.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.papersRow}
                >
                  {papers.map((p) => {
                    const active = p.id === activePaper.id;
                    return (
                      <Pressable
                        key={p.id}
                        onPress={() => setSelectedPaperId(p.id)}
                        style={[
                          styles.paperChip,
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
                            styles.paperChipText,
                            {
                              color: active
                                ? theme.onBrandPrimary
                                : theme.textSecondary,
                            },
                          ]}
                        >
                          {p.subjectName}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              {/* Paper Summary Card */}
              <View
                style={[
                  styles.summaryCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.brandBorder,
                  },
                ]}
              >
                <View style={styles.summaryTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.paperTitle, { color: theme.text }]}>
                      {activePaper.subjectName}
                    </Text>
                    <Text
                      style={[
                        styles.paperSub,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Date: {activePaper.examDate} · Max {activePaper.maxMarks} M
                      (Pass {activePaper.passingMarks} M)
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.progressBadge,
                      { backgroundColor: theme.brandSoft },
                    ]}
                  >
                    <Award size={14} color={theme.brandDeep} />
                    <Text
                      style={[
                        styles.progressText,
                        { color: theme.brandDeep },
                      ]}
                    >
                      {stats.entered}/{stats.total}
                    </Text>
                  </View>
                </View>

                {activePaper.topicLabel ? (
                  <Text
                    style={[styles.topicLabel, { color: theme.textMuted }]}
                  >
                    Syllabus: {activePaper.topicLabel}
                  </Text>
                ) : null}
              </View>

              {/* Search */}
              <View
                style={[
                  styles.searchBox,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.brandBorder,
                  },
                ]}
              >
                <Search size={16} color={theme.textMuted} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search student by name or roll..."
                  placeholderTextColor={theme.textMuted}
                  style={[styles.searchInput, { color: theme.text }]}
                />
                {search.length > 0 ? (
                  <Pressable onPress={() => setSearch("")} hitSlop={8}>
                    <X size={15} color={theme.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              {/* Student Marks List */}
              {filteredRows.map((row) => {
                const isPresent = row.attendanceStatus === "PRESENT";
                const isPassing =
                  isPresent &&
                  row.marksObtained !== null &&
                  row.marksObtained >= activePaper.passingMarks;

                return (
                  <View
                    key={row.enrollmentId}
                    style={[
                      styles.studentCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.brandBorder,
                      },
                    ]}
                  >
                    <View style={styles.studentTop}>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.studentName, { color: theme.text }]}
                        >
                          {row.fullName}
                        </Text>
                        <Text
                          style={[
                            styles.studentMeta,
                            { color: theme.textSecondary },
                          ]}
                        >
                          {row.rollNo ? `Roll ${row.rollNo}` : "No Roll"}
                          {row.batchName ? ` · ${row.batchName}` : ""}
                        </Text>
                      </View>

                      {isPresent ? (
                        <View style={styles.marksBox}>
                          <TextInput
                            keyboardType="numeric"
                            value={
                              row.marksObtained !== null
                                ? String(row.marksObtained)
                                : ""
                            }
                            onChangeText={(txt) => {
                              const cleaned = txt.replace(/[^0-9.]/g, "");
                              const num =
                                cleaned === "" ? null : Number(cleaned);
                              updateRow(row.enrollmentId, {
                                marksObtained:
                                  num !== null && !Number.isNaN(num)
                                    ? num
                                    : null,
                              });
                            }}
                            placeholder="—"
                            placeholderTextColor={theme.textMuted}
                            style={[
                              styles.marksInput,
                              {
                                color: theme.text,
                                borderColor:
                                  row.marksObtained !== null &&
                                  row.marksObtained > activePaper.maxMarks
                                    ? theme.dangerText
                                    : theme.brandBorder,
                              },
                            ]}
                          />
                          <Text
                            style={[
                              styles.maxLabel,
                              { color: theme.textSecondary },
                            ]}
                          >
                            / {activePaper.maxMarks}
                          </Text>
                        </View>
                      ) : (
                        <View
                          style={[
                            styles.absentBadge,
                            {
                              backgroundColor:
                                row.attendanceStatus === "ABSENT"
                                  ? theme.dangerBg
                                  : theme.warningBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.absentBadgeText,
                              {
                                color:
                                  row.attendanceStatus === "ABSENT"
                                    ? theme.dangerText
                                    : theme.warningText,
                              },
                            ]}
                          >
                            {row.attendanceStatus}
                          </Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.bottomRow}>
                      <View style={styles.attRow}>
                        {ATT_OPTIONS.map((opt) => {
                          const active = row.attendanceStatus === opt.code;
                          return (
                            <Pressable
                              key={opt.code}
                              onPress={() =>
                                updateRow(row.enrollmentId, {
                                  attendanceStatus: opt.code,
                                  marksObtained:
                                    opt.code === "PRESENT"
                                      ? row.marksObtained
                                      : null,
                                })
                              }
                              style={[
                                styles.attPill,
                                {
                                  backgroundColor: active
                                    ? opt.code === "PRESENT"
                                      ? theme.successText
                                      : opt.code === "ABSENT"
                                        ? theme.dangerText
                                        : theme.warningText
                                    : "rgba(15, 23, 42, 0.05)",
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.attPillText,
                                  {
                                    color: active
                                      ? "#FFFFFF"
                                      : theme.textSecondary,
                                  },
                                ]}
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      {isPresent && row.marksObtained !== null ? (
                        <View style={styles.passRow}>
                          <CheckCircle2
                            size={12}
                            color={
                              isPassing ? theme.successText : theme.dangerText
                            }
                          />
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: "700",
                              color: isPassing
                                ? theme.successText
                                : theme.dangerText,
                            }}
                          >
                            {Math.round(
                              (row.marksObtained / activePaper.maxMarks) * 100,
                            )}
                            %
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <SafeAreaView
              edges={["bottom"]}
              style={[
                styles.footer,
                {
                  backgroundColor: theme.surface,
                  borderTopColor: theme.brandBorder,
                },
              ]}
            >
              <Pressable
                disabled={saveMutation.isPending}
                onPress={handleSave}
                style={[
                  styles.saveBtn,
                  { backgroundColor: theme.brandPrimary },
                ]}
              >
                {saveMutation.isPending ? (
                  <ActivityIndicator color={theme.onBrandPrimary} />
                ) : (
                  <Text
                    style={[
                      styles.saveBtnText,
                      { color: theme.onBrandPrimary },
                    ]}
                  >
                    Save {activePaper.subjectName} Marks
                  </Text>
                )}
              </Pressable>
            </SafeAreaView>
          </>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "800" },
  headerSub: { fontSize: 12, fontWeight: "500", marginTop: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  loadingText: { fontSize: 13.5, fontWeight: "500" },
  errorText: { fontSize: 14, fontWeight: "600", textAlign: "center" },
  retryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 10,
  },
  papersRow: { gap: 8, paddingVertical: 2 },
  paperChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  paperChipText: { fontSize: 12.5, fontWeight: "700" },
  summaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  paperTitle: { fontSize: 16, fontWeight: "800" },
  paperSub: { fontSize: 12, fontWeight: "500", marginTop: 2 },
  progressBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  progressText: { fontSize: 12.5, fontWeight: "800" },
  topicLabel: { fontSize: 11.5, fontWeight: "500" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 13.5, paddingVertical: 0 },
  studentCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  studentTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  studentName: { fontSize: 14.5, fontWeight: "700" },
  studentMeta: { fontSize: 11.5, fontWeight: "500", marginTop: 1 },
  marksBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  marksInput: {
    width: 64,
    height: 38,
    borderRadius: 12,
    borderWidth: 1.5,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "800",
  },
  maxLabel: { fontSize: 12.5, fontWeight: "700" },
  absentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  absentBadgeText: { fontSize: 11.5, fontWeight: "800" },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  attRow: { flexDirection: "row", gap: 6 },
  attPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  attPillText: { fontSize: 11.5, fontWeight: "700" },
  passRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: 1,
  },
  saveBtn: {
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { fontSize: 14.5, fontWeight: "800" },
});
