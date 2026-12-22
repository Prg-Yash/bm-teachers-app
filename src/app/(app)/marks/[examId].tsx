import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Copy,
  Search,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useCopyExamPaperAttendance,
  useExamCopyAttendanceSources,
  useSavePaperMarks,
  useTeacherExamDetail,
} from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import type { ExamPaperStudentMarkRow } from "@/types/teacher";

const ATT_OPTIONS: Array<{
  code: "PRESENT" | "ABSENT" | "EXEMPT";
  label: string;
}> = [
  { code: "PRESENT", label: "Present" },
  { code: "ABSENT", label: "Absent" },
  { code: "EXEMPT", label: "Exempt" },
];

const ABSENT_REASON_PRESETS = [
  "Not well / Medical",
  "Out of station",
  "Family function",
  "School event",
  "Uninformed",
];

const EXEMPT_REASON_PRESETS = [
  "School Exam",
  "Approved Leave",
  "Medical",
  "Joined Late",
];

export default function ExamMarksEntryScreen() {
  const { examId } = useLocalSearchParams<{ examId: string }>();
  const theme = useTeacherTheme();

  const { data, isLoading, error, refetch } = useTeacherExamDetail(
    examId ?? "",
  );
  const saveMutation = useSavePaperMarks(examId ?? "");
  const copyMutation = useCopyExamPaperAttendance(examId ?? "");

  const papers = data?.exam.papers ?? [];
  const [selectedPaperId, setSelectedPaperId] = useState<string>("");
  const [batchFilter, setBatchFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [copyModalOpen, setCopyModalOpen] = useState(false);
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

  const copySourcesQuery = useExamCopyAttendanceSources(
    examId ?? "",
    activePaper?.id ?? "",
    copyModalOpen,
  );

  const rows = activePaper ? (draftByPaper[activePaper.id] ?? []) : [];

  const batchOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rows) {
      if (r.batchId && r.batchName) {
        map.set(r.batchId, r.batchName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (batchFilter !== "ALL" && r.batchId !== batchFilter) return false;
      if (!q) return true;
      return `${r.fullName} ${r.rollNo ?? ""} ${r.grNo ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, batchFilter, search]);

  const stats = useMemo(() => {
    const present = rows.filter((r) => r.attendanceStatus === "PRESENT").length;
    const absent = rows.filter((r) => r.attendanceStatus === "ABSENT").length;
    const entered = rows.filter(
      (r) =>
        r.attendanceStatus !== "PRESENT" ||
        (r.marksObtained !== null && !Number.isNaN(r.marksObtained)),
    ).length;
    return { present, absent, entered, total: rows.length };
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

  const handleCopyAttendance = async (
    sourceType: "SESSION" | "PAPER",
    sourceId: string,
  ) => {
    if (!activePaper) return;
    try {
      const res = await copyMutation.mutateAsync({
        paperId: activePaper.id,
        sourceType,
        sourceId,
      });
      setCopyModalOpen(false);
      await refetch();
      Alert.alert(
        "Attendance Copied",
        `Applied ${res.presentCount} Present · ${res.absentCount} Absent · ${res.exemptCount} Exempt.`,
      );
    } catch (err) {
      Alert.alert(
        "Copy Failed",
        err instanceof Error ? err.message : "Could not copy test attendance.",
      );
    }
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
      if (
        r.attendanceStatus === "ABSENT" &&
        r.retestMarks !== null &&
        (r.retestMarks < 0 || r.retestMarks > activePaper.maxMarks)
      ) {
        Alert.alert(
          "Invalid Re-test Marks",
          `${r.fullName}'s re-test marks (${r.retestMarks}) must be between 0 and ${activePaper.maxMarks}.`,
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
          retestMarks:
            r.attendanceStatus === "ABSENT" ? r.retestMarks : null,
          remarks: r.remarks ?? null,
        })),
      });
      Alert.alert(
        "Marks Saved",
        `${activePaper.subjectName} attendance & marks saved successfully.`,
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
                  <Text style={[styles.topicLabel, { color: theme.textMuted }]}>
                    Syllabus: {activePaper.topicLabel}
                  </Text>
                ) : null}

                <View style={styles.summaryActions}>
                  <Text
                    style={[styles.miniStats, { color: theme.textSecondary }]}
                  >
                    {stats.present} Present · {stats.absent} Absent
                  </Text>
                  <Pressable
                    onPress={() => setCopyModalOpen(true)}
                    style={[
                      styles.copyBtn,
                      {
                        backgroundColor: theme.brandSoft,
                        borderColor: theme.brandBorder,
                      },
                    ]}
                  >
                    <Copy size={13} color={theme.brandDeep} />
                    <Text
                      style={[styles.copyBtnText, { color: theme.brandDeep }]}
                    >
                      Same As Attendance
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Batch Filter Pills (when exam spans multiple batches) */}
              {batchOptions.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.papersRow}
                >
                  <Pressable
                    onPress={() => setBatchFilter("ALL")}
                    style={[
                      styles.paperChip,
                      {
                        backgroundColor:
                          batchFilter === "ALL"
                            ? theme.brandDeep
                            : theme.surface,
                        borderColor:
                          batchFilter === "ALL"
                            ? theme.brandDeep
                            : theme.brandBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.paperChipText,
                        {
                          color:
                            batchFilter === "ALL"
                              ? "#FFFFFF"
                              : theme.textSecondary,
                        },
                      ]}
                    >
                      All Batches ({rows.length})
                    </Text>
                  </Pressable>
                  {batchOptions.map((b) => {
                    const active = batchFilter === b.id;
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => setBatchFilter(active ? "ALL" : b.id)}
                        style={[
                          styles.paperChip,
                          {
                            backgroundColor: active
                              ? theme.brandDeep
                              : theme.surface,
                            borderColor: active
                              ? theme.brandDeep
                              : theme.brandBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.paperChipText,
                            {
                              color: active ? "#FFFFFF" : theme.textSecondary,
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
                  placeholder="Search student by name, roll, or GR no..."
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
                const isAbsent = row.attendanceStatus === "ABSENT";
                const isExempt = row.attendanceStatus === "EXEMPT";
                const isPassing =
                  isPresent &&
                  row.marksObtained !== null &&
                  row.marksObtained >= activePaper.passingMarks;

                const reasonPresets = isExempt
                  ? EXEMPT_REASON_PRESETS
                  : ABSENT_REASON_PRESETS;

                return (
                  <View
                    key={row.enrollmentId}
                    style={[
                      styles.studentCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: isAbsent
                          ? "rgba(220, 38, 38, 0.28)"
                          : theme.brandBorder,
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
                          {row.grNo ? ` · GR ${row.grNo}` : ""}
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
                              backgroundColor: isAbsent
                                ? theme.dangerBg
                                : theme.warningBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.absentBadgeText,
                              {
                                color: isAbsent
                                  ? theme.dangerText
                                  : theme.warningText,
                              },
                            ]}
                          >
                            {isAbsent ? "ABSENT (AB)" : "EXEMPT (EX)"}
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
                                  retestMarks:
                                    opt.code === "ABSENT"
                                      ? row.retestMarks
                                      : null,
                                  remarks:
                                    opt.code === "PRESENT" ? null : row.remarks,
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
                              fontSize: 11.5,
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
                            {row.ratingLabel ? ` · ${row.ratingLabel}` : ""}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Absent / Exempt Reason + Optional Re-Test Marks */}
                    {(isAbsent || isExempt) ? (
                      <View
                        style={[
                          styles.reasonBox,
                          {
                            backgroundColor: isAbsent
                              ? theme.dangerBg
                              : theme.warningBg,
                            borderColor: isAbsent
                              ? "rgba(220, 38, 38, 0.22)"
                              : "rgba(217, 119, 6, 0.25)",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.reasonLabel,
                            {
                              color: isAbsent
                                ? theme.dangerText
                                : theme.warningText,
                            },
                          ]}
                        >
                          {isAbsent ? "Absent Reason" : "Exemption Reason"}
                        </Text>

                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.presetRow}
                        >
                          {reasonPresets.map((preset) => {
                            const selected = row.remarks === preset;
                            return (
                              <Pressable
                                key={preset}
                                onPress={() =>
                                  updateRow(row.enrollmentId, {
                                    remarks: selected ? null : preset,
                                  })
                                }
                                style={[
                                  styles.presetChip,
                                  {
                                    backgroundColor: selected
                                      ? isAbsent
                                        ? theme.dangerText
                                        : theme.warningText
                                      : theme.surface,
                                    borderColor: isAbsent
                                      ? "rgba(220, 38, 38, 0.25)"
                                      : "rgba(217, 119, 6, 0.25)",
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.presetChipText,
                                    {
                                      color: selected
                                        ? "#FFFFFF"
                                        : isAbsent
                                          ? theme.dangerText
                                          : theme.warningText,
                                    },
                                  ]}
                                >
                                  {preset}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </ScrollView>

                        <TextInput
                          value={row.remarks ?? ""}
                          onChangeText={(txt) =>
                            updateRow(row.enrollmentId, {
                              remarks: txt.trim() ? txt : null,
                            })
                          }
                          placeholder={
                            isAbsent
                              ? "Type absent reason (optional)..."
                              : "Type exemption reason (optional)..."
                          }
                          placeholderTextColor={theme.textMuted}
                          style={[
                            styles.reasonInput,
                            {
                              backgroundColor: theme.surface,
                              color: theme.text,
                              borderColor: isAbsent
                                ? "rgba(220, 38, 38, 0.25)"
                                : "rgba(217, 119, 6, 0.25)",
                            },
                          ]}
                        />

                        {isAbsent ? (
                          <View style={styles.retestRow}>
                            <Text
                              style={[
                                styles.retestLabel,
                                { color: theme.textSecondary },
                              ]}
                            >
                              Re-test Marks (optional):
                            </Text>
                            <TextInput
                              keyboardType="numeric"
                              value={
                                row.retestMarks !== null
                                  ? String(row.retestMarks)
                                  : ""
                              }
                              onChangeText={(txt) => {
                                const cleaned = txt.replace(/[^0-9.]/g, "");
                                const num =
                                  cleaned === "" ? null : Number(cleaned);
                                updateRow(row.enrollmentId, {
                                  retestMarks:
                                    num !== null && !Number.isNaN(num)
                                      ? num
                                      : null,
                                });
                              }}
                              placeholder={`0–${activePaper.maxMarks}`}
                              placeholderTextColor={theme.textMuted}
                              style={[
                                styles.retestInput,
                                {
                                  backgroundColor: theme.surface,
                                  color: theme.text,
                                  borderColor:
                                    row.retestMarks !== null &&
                                    row.retestMarks > activePaper.maxMarks
                                      ? theme.dangerText
                                      : theme.brandBorder,
                                },
                              ]}
                            />
                          </View>
                        ) : null}
                      </View>
                    ) : null}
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
                    Save {activePaper.subjectName} Marks ({stats.entered}/
                    {stats.total})
                  </Text>
                )}
              </Pressable>
            </SafeAreaView>
          </>
        )}
      </SafeAreaView>

      {/* Copy Test Attendance Modal */}
      <Modal
        visible={copyModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCopyModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Copy Attendance (Same As)
              </Text>
              <Pressable onPress={() => setCopyModalOpen(false)} hitSlop={8}>
                <X size={20} color={theme.textMuted} />
              </Pressable>
            </View>
            <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
              Copy Present / Absent / Exempt status from a submitted lecture or
              sibling paper on {activePaper?.examDate}.
            </Text>

            {copySourcesQuery.isLoading ? (
              <View style={{ paddingVertical: 20, alignItems: "center" }}>
                <ActivityIndicator color={theme.brandPrimary} />
              </View>
            ) : (copySourcesQuery.data?.sources?.length ?? 0) === 0 ? (
              <Text
                style={[
                  styles.modalSub,
                  { color: theme.textMuted, paddingVertical: 14 },
                ]}
              >
                No submitted lectures or tests found on {activePaper?.examDate}{" "}
                to copy from.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 320 }}>
                <View style={{ gap: 8, marginTop: 6 }}>
                  {copySourcesQuery.data!.sources.map((src) => (
                    <Pressable
                      key={`${src.sourceType}:${src.sourceId}`}
                      disabled={copyMutation.isPending}
                      onPress={() =>
                        handleCopyAttendance(src.sourceType, src.sourceId)
                      }
                      style={[
                        styles.copyRow,
                        {
                          backgroundColor: theme.brandSoft,
                          borderColor: theme.brandBorder,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.copySubject,
                            { color: theme.brandDeep },
                          ]}
                        >
                          {src.label}
                        </Text>
                        <Text
                          style={[
                            styles.copyMeta,
                            { color: theme.textSecondary },
                          ]}
                        >
                          {src.subLabel}
                        </Text>
                        <View style={styles.copyStatsRow}>
                          {src.startTime ? (
                            <View style={styles.copyTimeRow}>
                              <Clock size={11} color={theme.textSecondary} />
                              <Text
                                style={[
                                  styles.copyMeta,
                                  { color: theme.textSecondary },
                                ]}
                              >
                                {src.startTime}
                              </Text>
                            </View>
                          ) : null}
                          <Text
                            style={[
                              styles.copyMeta,
                              { color: theme.successText, fontWeight: "700" },
                            ]}
                          >
                            {src.presentCount}P · {src.absentCount}A ·{" "}
                            {src.exemptCount}EX
                          </Text>
                        </View>
                      </View>
                      <Copy size={16} color={theme.brandDeep} />
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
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
    gap: 8,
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
  summaryActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  miniStats: { fontSize: 12, fontWeight: "600" },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  copyBtnText: { fontSize: 12, fontWeight: "700" },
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
  absentBadgeText: { fontSize: 11, fontWeight: "800" },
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
  reasonBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  reasonLabel: { fontSize: 12, fontWeight: "700" },
  presetRow: { gap: 6 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  presetChipText: { fontSize: 11.5, fontWeight: "700" },
  reasonInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 13,
  },
  retestRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  retestLabel: { fontSize: 12, fontWeight: "700" },
  retestInput: {
    width: 84,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    textAlign: "center",
    fontSize: 13.5,
    fontWeight: "700",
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: { fontSize: 16, fontWeight: "800" },
  modalSub: { fontSize: 12.5, lineHeight: 18 },
  copyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  copySubject: { fontSize: 13.5, fontWeight: "700" },
  copyStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 3,
  },
  copyTimeRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  copyMeta: { fontSize: 11.5 },
});
