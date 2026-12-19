import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  BookOpen,
  CheckCheck,
  Clock,
  Copy,
  Lock,
  Search,
  Users,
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
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DatePickerButton } from "@/components/ui/DatePickerModal";
import {
  useClassPadDetail,
  useCopyClassPadAttendance,
  useSaveClassPad,
  useTeacherTimetable,
} from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";
import type {
  AttendanceCode,
  ClassPadStudentRow,
  HomeworkCode,
} from "@/types/teacher";

const ATT_OPTIONS: Array<{ code: AttendanceCode; short: string }> = [
  { code: "PRESENT", short: "P" },
  { code: "ABSENT", short: "A" },
  { code: "LATE", short: "L" },
  { code: "SICK_LEAVE", short: "SL" },
  { code: "EXEMPT", short: "EX" },
];

const HW_OPTIONS: Array<{ code: HomeworkCode; label: string }> = [
  { code: "COMPLETE", label: "Done" },
  { code: "INCOMPLETE", label: "Inc" },
  { code: "PENDING", label: "Pend" },
  { code: "NA", label: "N/A" },
];

const ABSENT_REASON_PRESETS = [
  "Sick / Unwell",
  "Family Event",
  "Out of Station",
  "Uninformed",
];

type TabMode = "STUDENTS" | "LESSON";

export default function ClassPadEditorScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const theme = useTeacherTheme();
  const activeBrand = useTeacherAuthStore(
    (s) => s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const brandId = activeBrand?.brandId;

  const { data, isLoading, error, refetch } = useClassPadDetail(
    sessionId ?? "",
  );
  const saveMutation = useSaveClassPad(sessionId ?? "");
  const copyMutation = useCopyClassPadAttendance(sessionId ?? "");

  const sessionDate = data?.session.sessionDate ?? "";
  const { data: dayTimetable } = useTeacherTimetable(sessionDate, sessionDate);

  const [tab, setTab] = useState<TabMode>("STUDENTS");
  const [search, setSearch] = useState("");
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [expandedRemarks, setExpandedRemarks] = useState<Record<string, boolean>>(
    {},
  );

  const [portionStatus, setPortionStatus] = useState<
    "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED"
  >("IN_PROGRESS");
  const [topicNote, setTopicNote] = useState("");
  const [taughtTopicIds, setTaughtTopicIds] = useState<string[]>([]);
  const [homeworkTitle, setHomeworkTitle] = useState("");
  const [homeworkDueDate, setHomeworkDueDate] = useState("");
  const [hasDailyQuiz, setHasDailyQuiz] = useState(false);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizMaxMarks, setQuizMaxMarks] = useState("");
  const [notes, setNotes] = useState("");
  const [students, setStudents] = useState<ClassPadStudentRow[]>([]);

  useEffect(() => {
    if (!data) return;
    setPortionStatus(data.log.portionStatus ?? "IN_PROGRESS");
    setTopicNote(data.log.topicNote ?? "");
    setTaughtTopicIds(data.log.taughtTopicIds ?? []);
    setHomeworkTitle(data.log.homeworkTitle ?? "");
    setHomeworkDueDate(data.log.homeworkDueDate ?? "");
    setHasDailyQuiz(Boolean(data.log.hasDailyQuiz));
    setQuizTitle(data.log.quizTitle ?? "");
    setQuizMaxMarks(
      data.log.quizMaxMarks != null ? String(data.log.quizMaxMarks) : "",
    );
    setNotes(data.log.notes ?? "");
    setStudents(data.students ?? []);
  }, [data]);

  const isReadOnly = Boolean(
    data?.log.isLocked && !data?.log.canOverrideLock,
  );

  const sameDaySources = useMemo(() => {
    const all = dayTimetable?.sessions ?? [];
    return all.filter((s) => s.sessionId !== sessionId);
  }, [dayTimetable, sessionId]);

  const counts = useMemo(() => {
    const present = students.filter(
      (s) => s.attendanceStatus === "PRESENT" || s.attendanceStatus === "LATE",
    ).length;
    const absent = students.filter(
      (s) =>
        s.attendanceStatus === "ABSENT" || s.attendanceStatus === "SICK_LEAVE",
    ).length;
    return { present, absent, total: students.length };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((st) =>
      `${st.fullName} ${st.rollNo ?? ""} ${st.grNo ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [students, search]);

  const updateStudent = (
    enrollmentId: string,
    patch: Partial<ClassPadStudentRow>,
  ) => {
    if (isReadOnly) return;
    setStudents((prev) =>
      prev.map((row) =>
        row.enrollmentId === enrollmentId ? { ...row, ...patch } : row,
      ),
    );
  };

  const handleMarkAllPresent = () => {
    if (isReadOnly) return;
    setStudents((prev) =>
      prev.map((row) => ({ ...row, attendanceStatus: "PRESENT" })),
    );
  };

  const toggleTopic = (topicId: string) => {
    if (isReadOnly) return;
    setTaughtTopicIds((prev) =>
      prev.includes(topicId)
        ? prev.filter((id) => id !== topicId)
        : [...prev, topicId],
    );
  };

  const handleCopyAttendance = async (sourceId: string) => {
    try {
      await copyMutation.mutateAsync(sourceId);
      setCopyModalOpen(false);
      await refetch();
      Alert.alert(
        "Attendance Copied",
        "Student attendance from the selected lecture has been applied.",
      );
    } catch (err) {
      Alert.alert(
        "Copy Failed",
        err instanceof Error ? err.message : "Could not copy attendance.",
      );
    }
  };

  const handleSave = async (markSessionCompleted: boolean) => {
    if (isReadOnly) return;
    const parsedMax = quizMaxMarks.trim() ? Number(quizMaxMarks.trim()) : null;
    if (hasDailyQuiz && (!parsedMax || parsedMax <= 0)) {
      Alert.alert(
        "Quiz Max Marks Required",
        "Please enter valid Max Marks for the Daily Quiz in the Lesson & Quiz tab.",
      );
      setTab("LESSON");
      return;
    }

    try {
      await saveMutation.mutateAsync({
        teacherId: data?.log.teacherId ?? null,
        portionStatus,
        topicNote: topicNote.trim() || null,
        taughtTopicIds,
        taughtSubTopicIds: data?.log.taughtSubTopicIds ?? [],
        homeworkTitle: homeworkTitle.trim() || null,
        homeworkDueDate: homeworkDueDate.trim() || null,
        hasDailyQuiz,
        quizTitle: quizTitle.trim() || null,
        quizMaxMarks: hasDailyQuiz ? parsedMax : null,
        notes: notes.trim() || null,
        markSessionCompleted,
        records: students.map((st) => ({
          enrollmentId: st.enrollmentId,
          attendanceStatus: st.attendanceStatus,
          absentReason: st.absentReason ?? null,
          homeworkStatus: st.homeworkStatus,
          homeworkRemark: st.homeworkRemark ?? null,
          disciplineTag: st.disciplineTag ?? null,
          teacherRemark: st.teacherRemark ?? null,
          quizMarks: hasDailyQuiz ? st.quizMarks : null,
          quizAttendance: hasDailyQuiz ? st.quizAttendance : null,
        })),
      });
      Alert.alert(
        markSessionCompleted ? "Class Pad Submitted" : "Draft Saved",
        "Attendance and lecture log saved successfully.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    } catch (err) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not save Class Pad.",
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
              {data?.session.subjectName ?? "Class Pad"}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.headerSub, { color: theme.textSecondary }]}
            >
              {data
                ? `${data.session.standardName} · ${data.session.startTime}–${data.session.endTime} · ${data.session.classroomName}`
                : "Loading lecture..."}
            </Text>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.brandPrimary} size="large" />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              Loading Class Pad...
            </Text>
          </View>
        ) : error || !data ? (
          <View style={styles.center}>
            <Text style={[styles.errorText, { color: theme.dangerText }]}>
              {error instanceof Error
                ? error.message
                : "Could not load lecture session."}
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
              {data.log.isLocked ? (
                <View
                  style={[
                    styles.lockBanner,
                    {
                      backgroundColor: theme.warningBg,
                      borderColor: theme.warningText,
                    },
                  ]}
                >
                  <Lock size={16} color={theme.warningText} />
                  <Text
                    style={[
                      styles.lockBannerText,
                      { color: theme.warningText },
                    ]}
                  >
                    {data.log.lockReason ||
                      "This Class Pad is locked (48h window elapsed)."}
                    {isReadOnly ? " Read-only view." : ""}
                  </Text>
                </View>
              ) : null}

              {/* Quick Stats & Actions */}
              <View
                style={[
                  styles.summaryCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.brandBorder,
                  },
                ]}
              >
                <View style={styles.countsRow}>
                  <View style={styles.countItem}>
                    <Text
                      style={[styles.countVal, { color: theme.successText }]}
                    >
                      {counts.present}
                    </Text>
                    <Text
                      style={[styles.countLbl, { color: theme.textSecondary }]}
                    >
                      Present
                    </Text>
                  </View>
                  <View style={styles.countDivider} />
                  <View style={styles.countItem}>
                    <Text
                      style={[styles.countVal, { color: theme.dangerText }]}
                    >
                      {counts.absent}
                    </Text>
                    <Text
                      style={[styles.countLbl, { color: theme.textSecondary }]}
                    >
                      Absent
                    </Text>
                  </View>
                  <View style={styles.countDivider} />
                  <View style={styles.countItem}>
                    <Text style={[styles.countVal, { color: theme.text }]}>
                      {counts.total}
                    </Text>
                    <Text
                      style={[styles.countLbl, { color: theme.textSecondary }]}
                    >
                      Eligible
                    </Text>
                  </View>
                </View>

                {!isReadOnly ? (
                  <View style={styles.quickActionRow}>
                    <Pressable
                      onPress={handleMarkAllPresent}
                      style={[
                        styles.quickBtn,
                        {
                          backgroundColor: theme.brandSoft,
                          borderColor: theme.brandBorder,
                        },
                      ]}
                    >
                      <CheckCheck size={14} color={theme.brandDeep} />
                      <Text
                        style={[
                          styles.quickBtnText,
                          { color: theme.brandDeep },
                        ]}
                      >
                        Mark All Present
                      </Text>
                    </Pressable>

                    {sameDaySources.length > 0 ? (
                      <Pressable
                        onPress={() => setCopyModalOpen(true)}
                        style={[
                          styles.quickBtn,
                          {
                            backgroundColor: theme.surface,
                            borderColor: theme.brandBorder,
                          },
                        ]}
                      >
                        <Copy size={14} color={theme.brandDeep} />
                        <Text
                          style={[
                            styles.quickBtnText,
                            { color: theme.brandDeep },
                          ]}
                        >
                          Copy Lecture
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {/* Segmented Tab */}
              <View
                style={[
                  styles.segmentWrap,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.brandBorder,
                  },
                ]}
              >
                <Pressable
                  onPress={() => setTab("STUDENTS")}
                  style={[
                    styles.segmentBtn,
                    tab === "STUDENTS" && {
                      backgroundColor: theme.brandPrimary,
                    },
                  ]}
                >
                  <Users
                    size={15}
                    color={
                      tab === "STUDENTS"
                        ? theme.onBrandPrimary
                        : theme.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          tab === "STUDENTS"
                            ? theme.onBrandPrimary
                            : theme.textSecondary,
                      },
                    ]}
                  >
                    Attendance & HW ({students.length})
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setTab("LESSON")}
                  style={[
                    styles.segmentBtn,
                    tab === "LESSON" && {
                      backgroundColor: theme.brandPrimary,
                    },
                  ]}
                >
                  <BookOpen
                    size={15}
                    color={
                      tab === "LESSON"
                        ? theme.onBrandPrimary
                        : theme.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          tab === "LESSON"
                            ? theme.onBrandPrimary
                            : theme.textSecondary,
                      },
                    ]}
                  >
                    Lesson & Quiz
                  </Text>
                </Pressable>
              </View>

              {tab === "STUDENTS" ? (
                <>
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
                      placeholder="Filter students by name or roll..."
                      placeholderTextColor={theme.textMuted}
                      style={[styles.searchInput, { color: theme.text }]}
                    />
                    {search.length > 0 ? (
                      <Pressable onPress={() => setSearch("")} hitSlop={8}>
                        <X size={15} color={theme.textMuted} />
                      </Pressable>
                    ) : null}
                  </View>

                  {filteredStudents.map((st) => (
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
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[styles.studentName, { color: theme.text }]}
                          >
                            {st.fullName}
                          </Text>
                          <Text
                            style={[
                              styles.studentMeta,
                              { color: theme.textSecondary },
                            ]}
                          >
                            {st.rollNo ? `Roll ${st.rollNo}` : "No Roll"}
                            {st.batchName ? ` · ${st.batchName}` : ""}
                          </Text>
                        </View>
                      </View>

                      {/* Attendance Pills */}
                      <View style={styles.pillRow}>
                        <Text
                          style={[
                            styles.rowLabel,
                            { color: theme.textSecondary },
                          ]}
                        >
                          Att:
                        </Text>
                        {ATT_OPTIONS.map((opt) => {
                          const active = st.attendanceStatus === opt.code;
                          const activeBg =
                            opt.code === "PRESENT"
                              ? theme.successText
                              : opt.code === "ABSENT" ||
                                  opt.code === "SICK_LEAVE"
                                ? theme.dangerText
                                : theme.warningText;
                          return (
                            <Pressable
                              key={opt.code}
                              disabled={isReadOnly}
                              onPress={() =>
                                updateStudent(st.enrollmentId, {
                                  attendanceStatus: opt.code,
                                  absentReason:
                                    opt.code === "ABSENT" ||
                                    opt.code === "SICK_LEAVE"
                                      ? st.absentReason
                                      : null,
                                })
                              }
                              style={[
                                styles.miniPill,
                                {
                                  backgroundColor: active
                                    ? activeBg
                                    : "rgba(15, 23, 42, 0.05)",
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.miniPillText,
                                  {
                                    color: active
                                      ? "#FFFFFF"
                                      : theme.textSecondary,
                                  },
                                ]}
                              >
                                {opt.short}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      {/* Homework Pills */}
                      <View style={styles.pillRow}>
                        <Text
                          style={[
                            styles.rowLabel,
                            { color: theme.textSecondary },
                          ]}
                        >
                          HW:
                        </Text>
                        {HW_OPTIONS.map((opt) => {
                          const active = st.homeworkStatus === opt.code;
                          return (
                            <Pressable
                              key={opt.code}
                              disabled={isReadOnly}
                              onPress={() =>
                                updateStudent(st.enrollmentId, {
                                  homeworkStatus: opt.code,
                                })
                              }
                              style={[
                                styles.miniPill,
                                {
                                  backgroundColor: active
                                    ? theme.brandPrimary
                                    : "rgba(15, 23, 42, 0.05)",
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.miniPillText,
                                  {
                                    color: active
                                      ? theme.onBrandPrimary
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

                      {/* Absent Reason Field (shown when Absent / Sick Leave) */}
                      {(st.attendanceStatus === "ABSENT" ||
                        st.attendanceStatus === "SICK_LEAVE") ? (
                        <View
                          style={[
                            styles.absentReasonBox,
                            {
                              backgroundColor: theme.dangerBg,
                              borderColor: "rgba(220, 38, 38, 0.22)",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.absentReasonLabel,
                              { color: theme.dangerText },
                            ]}
                          >
                            Absent Reason
                          </Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.presetRow}
                          >
                            {ABSENT_REASON_PRESETS.map((preset) => {
                              const selected = st.absentReason === preset;
                              return (
                                <Pressable
                                  key={preset}
                                  disabled={isReadOnly}
                                  onPress={() =>
                                    updateStudent(st.enrollmentId, {
                                      absentReason: selected ? null : preset,
                                    })
                                  }
                                  style={[
                                    styles.presetChip,
                                    {
                                      backgroundColor: selected
                                        ? theme.dangerText
                                        : theme.surface,
                                      borderColor: "rgba(220, 38, 38, 0.25)",
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.presetChipText,
                                      {
                                        color: selected
                                          ? "#FFFFFF"
                                          : theme.dangerText,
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
                            editable={!isReadOnly}
                            value={st.absentReason ?? ""}
                            onChangeText={(txt) =>
                              updateStudent(st.enrollmentId, {
                                absentReason: txt.trim() ? txt : null,
                              })
                            }
                            placeholder="Enter absent reason (optional)..."
                            placeholderTextColor={theme.textMuted}
                            style={[
                              styles.absentInput,
                              {
                                backgroundColor: theme.surface,
                                color: theme.text,
                                borderColor: "rgba(220, 38, 38, 0.25)",
                              },
                            ]}
                          />
                        </View>
                      ) : null}

                      {/* Optional Remark & Discipline Toggle */}
                      <View style={styles.remarkToggleRow}>
                        <Pressable
                          onPress={() =>
                            setExpandedRemarks((prev) => ({
                              ...prev,
                              [st.enrollmentId]: !prev[st.enrollmentId],
                            }))
                          }
                          hitSlop={6}
                        >
                          <Text
                            style={[
                              styles.remarkToggleText,
                              { color: theme.brandDeep },
                            ]}
                          >
                            {expandedRemarks[st.enrollmentId]
                              ? "Hide Remark"
                              : st.teacherRemark || st.disciplineTag
                                ? "Edit Remark / Tag"
                                : "+ Add Remark / Tag"}
                          </Text>
                        </Pressable>
                      </View>

                      {expandedRemarks[st.enrollmentId] ? (
                        <View style={styles.remarkEditor}>
                          {data.disciplineOptions.length > 0 ? (
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              contentContainerStyle={styles.presetRow}
                            >
                              {data.disciplineOptions.map((tag) => {
                                const selected = st.disciplineTag === tag;
                                return (
                                  <Pressable
                                    key={tag}
                                    disabled={isReadOnly}
                                    onPress={() =>
                                      updateStudent(st.enrollmentId, {
                                        disciplineTag: selected ? null : tag,
                                      })
                                    }
                                    style={[
                                      styles.presetChip,
                                      {
                                        backgroundColor: selected
                                          ? theme.brandPrimary
                                          : theme.canvas,
                                        borderColor: theme.brandBorder,
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.presetChipText,
                                        {
                                          color: selected
                                            ? theme.onBrandPrimary
                                            : theme.textSecondary,
                                        },
                                      ]}
                                    >
                                      {tag}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </ScrollView>
                          ) : null}

                          <TextInput
                            editable={!isReadOnly}
                            value={st.teacherRemark ?? ""}
                            onChangeText={(txt) =>
                              updateStudent(st.enrollmentId, {
                                teacherRemark: txt.trim() ? txt : null,
                              })
                            }
                            placeholder="Teacher remark for parent (optional)..."
                            placeholderTextColor={theme.textMuted}
                            style={[
                              styles.absentInput,
                              {
                                backgroundColor: theme.canvas,
                                color: theme.text,
                                borderColor: theme.brandBorder,
                              },
                            ]}
                          />
                        </View>
                      ) : null}

                      {hasDailyQuiz ? (
                        <View style={styles.quizRow}>
                          <Text
                            style={[
                              styles.rowLabel,
                              { color: theme.textSecondary },
                            ]}
                          >
                            Quiz:
                          </Text>
                          <TextInput
                            editable={!isReadOnly}
                            keyboardType="numeric"
                            value={
                              st.quizMarks != null ? String(st.quizMarks) : ""
                            }
                            onChangeText={(txt) =>
                              updateStudent(st.enrollmentId, {
                                quizMarks: txt.trim() ? Number(txt) : null,
                                quizAttendance: txt.trim()
                                  ? "PRESENT"
                                  : st.quizAttendance,
                              })
                            }
                            placeholder={`Out of ${quizMaxMarks || "?"}`}
                            placeholderTextColor={theme.textMuted}
                            style={[
                              styles.quizInput,
                              {
                                color: theme.text,
                                borderColor: theme.brandBorder,
                              },
                            ]}
                          />
                        </View>
                      ) : null}
                    </View>
                  ))}
                </>
              ) : (
                <View style={styles.lessonWrap}>
                  {/* Portion Progress */}
                  <View
                    style={[
                      styles.formCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.brandBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.formLabel, { color: theme.text }]}>
                      Portion Progress
                    </Text>
                    <View style={styles.portionRow}>
                      {(
                        [
                          { code: "NOT_STARTED", label: "Not Started" },
                          { code: "IN_PROGRESS", label: "In Progress" },
                          { code: "COMPLETED", label: "Completed" },
                        ] as const
                      ).map((p) => {
                        const active = portionStatus === p.code;
                        return (
                          <Pressable
                            key={p.code}
                            disabled={isReadOnly}
                            onPress={() => setPortionStatus(p.code)}
                            style={[
                              styles.portionPill,
                              {
                                backgroundColor: active
                                  ? theme.brandPrimary
                                  : "rgba(15, 23, 42, 0.05)",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.portionPillText,
                                {
                                  color: active
                                    ? theme.onBrandPrimary
                                    : theme.textSecondary,
                                },
                              ]}
                            >
                              {p.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    {data.subjectTopics.length > 0 ? (
                      <>
                        <Text
                          style={[
                            styles.formLabel,
                            { color: theme.text, marginTop: 8 },
                          ]}
                        >
                          Chapters / Topics Taught
                        </Text>
                        <View style={styles.topicsWrap}>
                          {data.subjectTopics.map((topic) => {
                            const active = taughtTopicIds.includes(topic.id);
                            return (
                              <Pressable
                                key={topic.id}
                                disabled={isReadOnly}
                                onPress={() => toggleTopic(topic.id)}
                                style={[
                                  styles.topicChip,
                                  {
                                    backgroundColor: active
                                      ? theme.brandSoft
                                      : "rgba(15, 23, 42, 0.04)",
                                    borderColor: active
                                      ? theme.brandPrimary
                                      : theme.brandBorder,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.topicChipText,
                                    {
                                      color: active
                                        ? theme.brandDeep
                                        : theme.textSecondary,
                                    },
                                  ]}
                                >
                                  {topic.chapterNo
                                    ? `Ch ${topic.chapterNo} · `
                                    : ""}
                                  {topic.name}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </>
                    ) : null}

                    <Text
                      style={[
                        styles.formLabel,
                        { color: theme.text, marginTop: 8 },
                      ]}
                    >
                      Topic / Lecture Summary
                    </Text>
                    <TextInput
                      editable={!isReadOnly}
                      value={topicNote}
                      onChangeText={setTopicNote}
                      placeholder="What was covered in today's lecture?"
                      placeholderTextColor={theme.textMuted}
                      multiline
                      style={[
                        styles.textArea,
                        { color: theme.text, borderColor: theme.brandBorder },
                      ]}
                    />
                  </View>

                  {/* Homework */}
                  <View
                    style={[
                      styles.formCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.brandBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.formLabel, { color: theme.text }]}>
                      Homework Assignment
                    </Text>
                    <TextInput
                      editable={!isReadOnly}
                      value={homeworkTitle}
                      onChangeText={setHomeworkTitle}
                      placeholder="e.g., Ex 4.2 Q1–Q8 in notebook"
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.textInput,
                        { color: theme.text, borderColor: theme.brandBorder },
                      ]}
                    />

                    <Text
                      style={[
                        styles.formLabel,
                        { color: theme.text, marginTop: 6 },
                      ]}
                    >
                      Homework Due Date
                    </Text>
                    <DatePickerButton
                      value={homeworkDueDate || undefined}
                      onChange={(d) => !isReadOnly && setHomeworkDueDate(d ?? "")}
                      placeholder="Select Due Date"
                    />
                  </View>

                  {/* Daily Quiz & Notes */}
                  <View
                    style={[
                      styles.formCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.brandBorder,
                      },
                    ]}
                  >
                    <View style={styles.switchRow}>
                      <Text style={[styles.formLabel, { color: theme.text }]}>
                        Conducted Daily Quiz?
                      </Text>
                      <Switch
                        disabled={isReadOnly}
                        value={hasDailyQuiz}
                        onValueChange={setHasDailyQuiz}
                        trackColor={{
                          false: "#CBD5E1",
                          true: theme.brandPrimary,
                        }}
                      />
                    </View>

                    {hasDailyQuiz ? (
                      <View style={{ gap: 8 }}>
                        <TextInput
                          editable={!isReadOnly}
                          value={quizTitle}
                          onChangeText={setQuizTitle}
                          placeholder="Quiz Title (optional)"
                          placeholderTextColor={theme.textMuted}
                          style={[
                            styles.textInput,
                            {
                              color: theme.text,
                              borderColor: theme.brandBorder,
                            },
                          ]}
                        />
                        <TextInput
                          editable={!isReadOnly}
                          keyboardType="numeric"
                          value={quizMaxMarks}
                          onChangeText={setQuizMaxMarks}
                          placeholder="Quiz Max Marks (e.g. 10)"
                          placeholderTextColor={theme.textMuted}
                          style={[
                            styles.textInput,
                            {
                              color: theme.text,
                              borderColor: theme.brandBorder,
                            },
                          ]}
                        />
                      </View>
                    ) : null}

                    <Text
                      style={[
                        styles.formLabel,
                        { color: theme.text, marginTop: 6 },
                      ]}
                    >
                      Internal Teacher Notes
                    </Text>
                    <TextInput
                      editable={!isReadOnly}
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Optional remarks for coordinators or next class"
                      placeholderTextColor={theme.textMuted}
                      multiline
                      style={[
                        styles.textArea,
                        { color: theme.text, borderColor: theme.brandBorder },
                      ]}
                    />
                  </View>
                </View>
              )}
            </ScrollView>

            {!isReadOnly ? (
              <SafeAreaView
                edges={["bottom"]}
                style={[
                  styles.footerWrap,
                  {
                    backgroundColor: theme.surface,
                    borderTopColor: theme.brandBorder,
                  },
                ]}
              >
                <View style={styles.footerMeta}>
                  <Text
                    style={[styles.footerMetaText, { color: theme.textSecondary }]}
                  >
                    Live Count:{" "}
                    <Text style={{ color: theme.successText, fontWeight: "800" }}>
                      {counts.present} Present
                    </Text>{" "}
                    ·{" "}
                    <Text style={{ color: theme.dangerText, fontWeight: "800" }}>
                      {counts.absent} Absent
                    </Text>
                  </Text>
                </View>
                <View style={styles.footer}>
                <Pressable
                  disabled={saveMutation.isPending}
                  onPress={() => handleSave(false)}
                  style={[
                    styles.draftBtn,
                    { borderColor: theme.brandBorder },
                  ]}
                >
                  <Text
                    style={[styles.draftBtnText, { color: theme.brandDeep }]}
                  >
                    Save Draft
                  </Text>
                </Pressable>
                <Pressable
                  disabled={saveMutation.isPending}
                  onPress={() => handleSave(true)}
                  style={[
                    styles.submitBtn,
                    { backgroundColor: theme.brandPrimary },
                  ]}
                >
                  {saveMutation.isPending ? (
                    <ActivityIndicator color={theme.onBrandPrimary} />
                  ) : (
                    <Text
                      style={[
                        styles.submitBtnText,
                        { color: theme.onBrandPrimary },
                      ]}
                    >
                      Submit Class Pad
                    </Text>
                  )}
                </Pressable>
                </View>
              </SafeAreaView>
            ) : null}
          </>
        )}
      </SafeAreaView>

      {/* Copy Attendance Modal */}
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
                Copy Attendance From Today
              </Text>
              <Pressable onPress={() => setCopyModalOpen(false)}>
                <X size={20} color={theme.textMuted} />
              </Pressable>
            </View>
            <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
              Select an earlier lecture on {sessionDate} to copy matching
              student attendance statuses.
            </Text>

            <View style={{ gap: 8, marginTop: 8 }}>
              {sameDaySources.map((src) => (
                <Pressable
                  key={src.sessionId}
                  disabled={copyMutation.isPending}
                  onPress={() => handleCopyAttendance(src.sessionId)}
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
                      style={[styles.copySubject, { color: theme.brandDeep }]}
                    >
                      {src.subjectName} · {src.standardName}
                    </Text>
                    <View style={styles.copyMetaRow}>
                      <Clock size={12} color={theme.textSecondary} />
                      <Text
                        style={[
                          styles.copyMeta,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {src.startTime} – {src.endTime} ·{" "}
                        {src.batchNames.join(", ")}
                      </Text>
                    </View>
                  </View>
                  <Copy size={16} color={theme.brandDeep} />
                </Pressable>
              ))}
            </View>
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
    gap: 12,
  },
  lockBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  lockBannerText: { flex: 1, fontSize: 12.5, fontWeight: "700" },
  summaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  countsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  countItem: { flex: 1, alignItems: "center", gap: 2 },
  countVal: { fontSize: 20, fontWeight: "800" },
  countLbl: { fontSize: 11.5, fontWeight: "600" },
  countDivider: {
    width: 1,
    height: 26,
    backgroundColor: "rgba(15, 23, 42, 0.08)",
  },
  quickActionRow: {
    flexDirection: "row",
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickBtnText: { fontSize: 12.5, fontWeight: "700" },
  segmentWrap: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
  },
  segmentText: { fontSize: 12.5, fontWeight: "700" },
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
    gap: 8,
  },
  studentTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  studentName: { fontSize: 14.5, fontWeight: "700" },
  studentMeta: { fontSize: 11.5, fontWeight: "500", marginTop: 1 },
  pillRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  rowLabel: { fontSize: 12, fontWeight: "700", width: 32 },
  miniPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  miniPillText: { fontSize: 12, fontWeight: "700" },
  quizRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  quizInput: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  lessonWrap: { gap: 12 },
  formCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  formLabel: { fontSize: 13, fontWeight: "700" },
  portionRow: { flexDirection: "row", gap: 8 },
  portionPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: "center",
  },
  portionPillText: { fontSize: 12, fontWeight: "700" },
  topicsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  topicChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  topicChipText: { fontSize: 12, fontWeight: "600" },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13.5,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 74,
    textAlignVertical: "top",
    fontSize: 13.5,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  footerWrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  footerMeta: {
    alignItems: "center",
  },
  footerMetaText: {
    fontSize: 12,
    fontWeight: "600",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
  },
  absentReasonBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  absentReasonLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  presetRow: {
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  absentInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 13,
  },
  remarkToggleRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  remarkToggleText: {
    fontSize: 12,
    fontWeight: "700",
  },
  remarkEditor: {
    gap: 8,
  },
  draftBtn: {
    flex: 0.4,
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  draftBtnText: { fontSize: 13.5, fontWeight: "700" },
  submitBtn: {
    flex: 0.6,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnText: { fontSize: 14, fontWeight: "800" },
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
    gap: 6,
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
  copyMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  copyMeta: { fontSize: 11.5 },
});
