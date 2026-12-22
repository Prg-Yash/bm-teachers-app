import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  BookCheck,
  BookOpen,
  CheckCheck,
  CheckSquare,
  ClipboardList,
  Clock,
  Copy,
  Lock,
  MessageCircle,
  Phone,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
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
import { QuickHomeworkCheckModal } from "@/components/class-pad/QuickHomeworkCheckModal";
import { DatePickerButton } from "@/components/ui/DatePickerModal";
import {
  useClassPadDetail,
  useCopyClassPadAttendance,
  useSaveClassPad,
  useTeacherTimetable,
} from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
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
  { code: "INCOMPLETE", label: "Partial" },
  { code: "PENDING", label: "Pend" },
  { code: "NA", label: "N/A" },
];

const ABSENT_REASON_PRESETS = [
  "Ringing - No reply",
  "Switched off / Not reachable",
  "Went to village",
  "Not well / Medical",
  "School exam / event",
  "Family function",
];

const HW_TASK_TYPES = [
  "Solve Sums",
  "Learn & Write",
  "Fair Notebook",
  "Worksheet",
  "Revision",
] as const;

type TabMode = "STUDENTS" | "LESSON" | "QUIZ";

function formatWhatsAppUrl(rawPhone: string, message: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

function parseTitleParts(
  rawTitle: string,
  allSubTopicNames: Set<string>,
): { task: string; note: string } {
  if (!rawTitle.trim()) return { task: "", note: "" };
  const parts = rawTitle
    .split(" · ")
    .map((p) => p.trim())
    .filter(Boolean);
  let task = "";
  const extraParts: string[] = [];
  for (const p of parts) {
    if (!task && HW_TASK_TYPES.some((t) => t === p)) {
      task = p;
      continue;
    }
    const tokens = p
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const allAreSubTopics =
      tokens.length > 0 && tokens.every((t) => allSubTopicNames.has(t));
    if (allAreSubTopics) continue;
    extraParts.push(p);
  }
  return { task, note: extraParts.join(" · ") };
}

function composeHwTitle(
  task: string,
  subTopicLabels: string[],
  note: string,
): string {
  const parts: string[] = [];
  if (task) parts.push(task);
  if (subTopicLabels.length > 0) parts.push(subTopicLabels.join(", "));
  if (note.trim()) parts.push(note.trim());
  return parts.join(" · ");
}

function getLockHoursRemaining(params: {
  sessionDate: string;
  submittedAt: string | null;
  isLocked: boolean;
}): number | null {
  if (params.isLocked) return null;
  const cutoffMs = params.submittedAt
    ? new Date(params.submittedAt).getTime() + 48 * 3600_000
    : new Date(`${params.sessionDate}T00:00:00Z`).getTime() + 72 * 3600_000;
  const diffHrs = Math.floor((cutoffMs - Date.now()) / 3600_000);
  if (diffHrs <= 0 || diffHrs > 36) return null;
  return diffHrs;
}

export default function ClassPadEditorScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const theme = useTeacherTheme();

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
  const [quickHwSessionId, setQuickHwSessionId] = useState<string | null>(null);
  const [expandedRemarks, setExpandedRemarks] = useState<
    Record<string, boolean>
  >({});

  const [portionStatus, setPortionStatus] = useState<
    "IN_PROGRESS" | "COMPLETED"
  >("IN_PROGRESS");
  const [topicNote, setTopicNote] = useState("");
  const [taughtTopicIds, setTaughtTopicIds] = useState<string[]>([]);
  const [taughtSubTopicIds, setTaughtSubTopicIds] = useState<string[]>([]);
  const [activeHwTopicId, setActiveHwTopicId] = useState<string>("");
  const [homeworkTitle, setHomeworkTitle] = useState("");
  const [homeworkDueDate, setHomeworkDueDate] = useState("");
  const [hasDailyQuiz, setHasDailyQuiz] = useState(false);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizMaxMarks, setQuizMaxMarks] = useState("20");
  const [notes, setNotes] = useState("");
  const [students, setStudents] = useState<ClassPadStudentRow[]>([]);

  useEffect(() => {
    if (!data) return;
    setPortionStatus(
      data.log.portionStatus === "COMPLETED" ? "COMPLETED" : "IN_PROGRESS",
    );
    setTopicNote(data.log.topicNote ?? "");
    setTaughtTopicIds(data.log.taughtTopicIds ?? []);
    const initialSubIds = data.log.taughtSubTopicIds ?? [];
    setTaughtSubTopicIds(initialSubIds);
    const firstPickedTopic = data.subjectTopics.find((t) =>
      t.subTopics.some((st) => initialSubIds.includes(st.id)),
    );
    setActiveHwTopicId(
      firstPickedTopic?.id ?? data.subjectTopics[0]?.id ?? "",
    );
    setHomeworkTitle(data.log.homeworkTitle ?? "");
    setHomeworkDueDate(data.log.homeworkDueDate ?? "");
    setHasDailyQuiz(Boolean(data.log.hasDailyQuiz));
    setQuizTitle(data.log.quizTitle ?? "");
    setQuizMaxMarks(
      data.log.quizMaxMarks != null ? String(data.log.quizMaxMarks) : "20",
    );
    setNotes(data.log.notes ?? "");
    setStudents(data.students ?? []);
  }, [data]);

  const isReadOnly = Boolean(
    data?.log.isLocked && !data?.log.canOverrideLock,
  );

  const lockHoursLeft = useMemo(() => {
    if (!data) return null;
    return getLockHoursRemaining({
      sessionDate: data.session.sessionDate,
      submittedAt: data.log.submittedAt,
      isLocked: data.log.isLocked,
    });
  }, [data]);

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
    const hwDone = students.filter(
      (s) => s.homeworkStatus === "COMPLETE",
    ).length;
    const hwNa = students.filter((s) => s.homeworkStatus === "NA").length;
    const hwCountable = Math.max(0, students.length - hwNa);
    return {
      present,
      absent,
      total: students.length,
      hwDone,
      hwCountable,
    };
  }, [students]);

  const absentees = useMemo(
    () =>
      students.filter(
        (s) =>
          s.attendanceStatus === "ABSENT" ||
          s.attendanceStatus === "SICK_LEAVE",
      ),
    [students],
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((st) =>
      `${st.fullName} ${st.rollNo ?? ""} ${st.grNo ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [students, search]);

  // Sub-topic lookup for HomeworkQuickBuilder
  const subTopicLookup = useMemo(() => {
    const map = new Map<string, string>();
    const names = new Set<string>();
    for (const t of data?.subjectTopics ?? []) {
      for (const st of t.subTopics) {
        map.set(st.id, st.name);
        names.add(st.name);
      }
    }
    return { map, names };
  }, [data?.subjectTopics]);

  const parsedHw = useMemo(
    () => parseTitleParts(homeworkTitle, subTopicLookup.names),
    [homeworkTitle, subTopicLookup.names],
  );

  const selectedSubLabels = useMemo(
    () =>
      taughtSubTopicIds
        .map((id) => subTopicLookup.map.get(id))
        .filter((v): v is string => Boolean(v)),
    [taughtSubTopicIds, subTopicLookup.map],
  );

  const activeHwTopic = useMemo(() => {
    const topics = data?.subjectTopics ?? [];
    return topics.find((t) => t.id === activeHwTopicId) ?? topics[0] ?? null;
  }, [data?.subjectTopics, activeHwTopicId]);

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

  // Match ERP ClassPadDetailClient: adding HW flips NA -> PENDING; clearing resets -> NA
  const handleHomeworkTitleChange = (nextTitle: string) => {
    if (isReadOnly) return;
    const hadTitle = homeworkTitle.trim().length > 0;
    const willHaveTitle = nextTitle.trim().length > 0;
    setHomeworkTitle(nextTitle);
    if (!hadTitle && willHaveTitle) {
      setStudents((prev) =>
        prev.map((r) =>
          r.homeworkStatus === "NA" ? { ...r, homeworkStatus: "PENDING" } : r,
        ),
      );
    } else if (hadTitle && !willHaveTitle) {
      setStudents((prev) => prev.map((r) => ({ ...r, homeworkStatus: "NA" })));
    }
  };

  const handleMarkAllPresent = () => {
    if (isReadOnly) return;
    setStudents((prev) =>
      prev.map((row) => ({
        ...row,
        attendanceStatus: "PRESENT",
        absentReason: null,
      })),
    );
  };

  const handleMarkAllHwComplete = () => {
    if (isReadOnly) return;
    setStudents((prev) =>
      prev.map((row) => ({ ...row, homeworkStatus: "COMPLETE" })),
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

  const toggleSubTopic = (subTopicId: string, parentTopicId: string) => {
    if (isReadOnly) return;
    setTaughtSubTopicIds((prev) =>
      prev.includes(subTopicId)
        ? prev.filter((id) => id !== subTopicId)
        : [...prev, subTopicId],
    );
    setTaughtTopicIds((prev) =>
      prev.includes(parentTopicId) ? prev : [...prev, parentTopicId],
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
        "Please enter valid Max Marks for the Daily Quiz in the Daily Quiz tab.",
      );
      setTab("QUIZ");
      return;
    }

    try {
      await saveMutation.mutateAsync({
        teacherId: data?.log.teacherId ?? null,
        portionStatus,
        topicNote: topicNote.trim() || null,
        taughtTopicIds,
        taughtSubTopicIds,
        homeworkTitle: homeworkTitle.trim() || null,
        homeworkDueDate: homeworkDueDate.trim() || null,
        hasDailyQuiz,
        quizTitle: hasDailyQuiz
          ? quizTitle.trim() || `${data?.session.subjectName ?? ""} Quiz`
          : null,
        quizMaxMarks: hasDailyQuiz ? parsedMax : null,
        notes: notes.trim() || null,
        markSessionCompleted,
        records: students.map((st) => ({
          enrollmentId: st.enrollmentId,
          attendanceStatus: st.attendanceStatus,
          absentReason:
            st.attendanceStatus === "PRESENT" ? null : (st.absentReason ?? null),
          homeworkStatus: homeworkTitle.trim() ? st.homeworkStatus : "NA",
          homeworkRemark: st.homeworkRemark ?? null,
          disciplineTag: st.disciplineTag ?? null,
          teacherRemark: st.teacherRemark ?? null,
          quizMarks: hasDailyQuiz ? st.quizMarks : null,
          quizAttendance: hasDailyQuiz ? st.quizAttendance : null,
        })),
      });
      Alert.alert(
        markSessionCompleted ? "Class Pad Submitted" : "Draft Saved",
        "Attendance, syllabus portion, and homework log saved successfully.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    } catch (err) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not save Class Pad.",
      );
    }
  };

  const hasCurrentHw = homeworkTitle.trim().length > 0;
  const dueReminders = data?.dueHomeworkReminders ?? [];
  const quizMaxNum = Number(quizMaxMarks) || 0;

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
                ? `${data.session.standardName} · ${data.session.batchNames.join(" + ")} · ${data.session.startTime}–${data.session.endTime}`
                : "Loading lecture..."}
            </Text>
            {(data?.excludedOptOutCount ?? 0) > 0 ? (
              <Text style={[styles.optOutText, { color: theme.brandDeep }]}>
                {data!.excludedOptOutCount} opted-out student
                {data!.excludedOptOutCount === 1 ? "" : "s"} auto-hidden
              </Text>
            ) : null}
          </View>

          {lockHoursLeft !== null ? (
            <View
              style={[
                styles.countdownPill,
                { backgroundColor: theme.warningBg },
              ]}
            >
              <Clock size={11} color={theme.warningText} />
              <Text
                style={[styles.countdownText, { color: theme.warningText }]}
              >
                Locks {lockHoursLeft}h
              </Text>
            </View>
          ) : null}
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
                    {isReadOnly
                      ? " Read-only view."
                      : " Admin override active."}
                  </Text>
                </View>
              ) : null}

              {/* 3 ERP Segmented Tabs */}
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
                    size={14}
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
                    Attendance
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
                    size={14}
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
                    Portion & HW
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setTab("QUIZ")}
                  style={[
                    styles.segmentBtn,
                    tab === "QUIZ" && {
                      backgroundColor: theme.brandPrimary,
                    },
                  ]}
                >
                  <ClipboardList
                    size={14}
                    color={
                      tab === "QUIZ"
                        ? theme.onBrandPrimary
                        : theme.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          tab === "QUIZ"
                            ? theme.onBrandPrimary
                            : theme.textSecondary,
                      },
                    ]}
                  >
                    Daily Quiz
                  </Text>
                </Pressable>
              </View>

              {/* TAB 1: ATTENDANCE & DUE HW REMINDERS */}
              {tab === "STUDENTS" ? (
                <>
                  {/* Previous Lecture Due Homework Reminders */}
                  {dueReminders.length > 0 ? (
                    <View
                      style={[
                        styles.reminderCard,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.brandBorder,
                        },
                      ]}
                    >
                      <View style={styles.reminderHeader}>
                        <BookCheck size={15} color={theme.brandDeep} />
                        <Text
                          style={[
                            styles.reminderTitle,
                            { color: theme.brandDeep },
                          ]}
                        >
                          Previous Homework Check Reminders
                        </Text>
                      </View>
                      {dueReminders.map((rem) => (
                        <View
                          key={rem.sessionId}
                          style={[
                            styles.remRow,
                            {
                              backgroundColor: rem.isDueTodayOrOverdue
                                ? theme.warningBg
                                : theme.canvas,
                              borderColor: rem.isDueTodayOrOverdue
                                ? "rgba(217, 119, 6, 0.25)"
                                : theme.brandBorder,
                            },
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text
                              numberOfLines={1}
                              style={[styles.remHwTitle, { color: theme.text }]}
                            >
                              {rem.subjectName ? `${rem.subjectName}: ` : ""}
                              {rem.homeworkTitle}
                            </Text>
                            <Text
                              style={[
                                styles.remMeta,
                                { color: theme.textSecondary },
                              ]}
                            >
                              {rem.completedCount}/{rem.totalCount} checked
                              {rem.pendingCount > 0
                                ? ` · ${rem.pendingCount} pending`
                                : ""}
                              {rem.homeworkDueDate
                                ? ` · Due ${rem.homeworkDueDate}`
                                : ""}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => setQuickHwSessionId(rem.sessionId)}
                            style={[
                              styles.quickCheckBtn,
                              { backgroundColor: theme.brandPrimary },
                            ]}
                          >
                            <CheckSquare
                              size={12}
                              color={theme.onBrandPrimary}
                            />
                            <Text
                              style={[
                                styles.quickCheckText,
                                { color: theme.onBrandPrimary },
                              ]}
                            >
                              Quick Check
                            </Text>
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {/* This Lecture HW Status Strip */}
                  {hasCurrentHw ? (
                    <View
                      style={[
                        styles.hwStatusCard,
                        {
                          backgroundColor: theme.successBg,
                          borderColor: "rgba(5, 150, 105, 0.25)",
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.hwBannerTitle,
                            { color: theme.successText },
                          ]}
                        >
                          This Lecture HW: {homeworkTitle}
                        </Text>
                        <Text
                          style={[
                            styles.hwBannerSub,
                            { color: theme.textSecondary },
                          ]}
                        >
                          {homeworkDueDate ? `Due ${homeworkDueDate} · ` : ""}
                          {counts.hwDone}/{counts.hwCountable} done
                        </Text>
                      </View>
                      {!isReadOnly ? (
                        <Pressable
                          onPress={handleMarkAllHwComplete}
                          style={[
                            styles.hwBannerBtn,
                            { backgroundColor: theme.surface },
                          ]}
                        >
                          <Text
                            style={[
                              styles.hwBannerBtnText,
                              { color: theme.successText },
                            ]}
                          >
                            All HW Done
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => setTab("LESSON")}
                      style={[
                        styles.hwEmptyBanner,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.brandBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.hwEmptyText,
                          { color: theme.textSecondary },
                        ]}
                      >
                        No homework assigned yet (students stay N/A).
                      </Text>
                      <Text
                        style={[
                          styles.hwAssignLink,
                          { color: theme.brandDeep },
                        ]}
                      >
                        + Assign HW
                      </Text>
                    </Pressable>
                  )}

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
                          style={[
                            styles.countVal,
                            { color: theme.successText },
                          ]}
                        >
                          {counts.present}
                        </Text>
                        <Text
                          style={[
                            styles.countLbl,
                            { color: theme.textSecondary },
                          ]}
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
                          style={[
                            styles.countLbl,
                            { color: theme.textSecondary },
                          ]}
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
                          style={[
                            styles.countLbl,
                            { color: theme.textSecondary },
                          ]}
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

                  {filteredStudents.map((st) => {
                    const needsReason = st.attendanceStatus !== "PRESENT";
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
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.studentName,
                                { color: theme.text },
                              ]}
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
                              {st.grNo ? ` · GR ${st.grNo}` : ""}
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
                                      opt.code === "PRESENT"
                                        ? null
                                        : st.absentReason,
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

                        {/* Absent / Late / Leave Reason */}
                        {needsReason ? (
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
                              Absent / Late Reason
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
                              placeholder="Type absent reason (optional)..."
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

                        {/* Homework Pills (shown cleanly when HW assigned, or compact toggle) */}
                        {hasCurrentHw ? (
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
                        ) : null}

                        {/* Optional Remark, HW Note & Discipline Tag */}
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
                                ? "Hide Remark & Notes"
                                : st.teacherRemark ||
                                    st.disciplineTag ||
                                    st.homeworkRemark
                                  ? "Edit Remark / HW Note"
                                  : "+ Add Remark / HW Note"}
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

                            {data.teacherRemarkOptions.length > 0 ? (
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.presetRow}
                              >
                                {data.teacherRemarkOptions.map((rem) => {
                                  const selected = st.teacherRemark === rem;
                                  return (
                                    <Pressable
                                      key={rem}
                                      disabled={isReadOnly}
                                      onPress={() =>
                                        updateStudent(st.enrollmentId, {
                                          teacherRemark: selected ? null : rem,
                                        })
                                      }
                                      style={[
                                        styles.presetChip,
                                        {
                                          backgroundColor: selected
                                            ? theme.brandSoft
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
                                              ? theme.brandDeep
                                              : theme.textSecondary,
                                          },
                                        ]}
                                      >
                                        {rem}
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

                            {hasCurrentHw ? (
                              <TextInput
                                editable={!isReadOnly}
                                value={st.homeworkRemark ?? ""}
                                onChangeText={(txt) =>
                                  updateStudent(st.enrollmentId, {
                                    homeworkRemark: txt.trim() ? txt : null,
                                  })
                                }
                                placeholder="Homework remark (e.g. Forgot notebook)..."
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
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}

                  {/* Absentee Parent Follow-Up Tray (matching ERP ClassPadAttendanceTab) */}
                  {absentees.length > 0 ? (
                    <View
                      style={[
                        styles.followUpCard,
                        {
                          backgroundColor: theme.warningBg,
                          borderColor: "rgba(217, 119, 6, 0.28)",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.followUpTitle,
                          { color: theme.warningText },
                        ]}
                      >
                        Absentee Parent Follow-Up ({absentees.length})
                      </Text>
                      {absentees.map((a) => {
                        const msg = `Dear Parent, your ward ${a.fullName} is ${a.attendanceStatus === "SICK_LEAVE" ? "on sick leave" : "absent"} today for ${data.session.subjectName} (${data.session.sessionDate}, ${data.session.startTime}).`;
                        return (
                          <View key={a.enrollmentId} style={styles.followUpRow}>
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.followUpName,
                                  { color: theme.text },
                                ]}
                              >
                                {a.fullName}
                              </Text>
                              {a.absentReason ? (
                                <Text
                                  style={[
                                    styles.followUpReason,
                                    { color: theme.warningText },
                                  ]}
                                >
                                  {a.absentReason}
                                </Text>
                              ) : null}
                            </View>
                            <View style={styles.followUpBtns}>
                              {a.fatherPhone ? (
                                <>
                                  <Pressable
                                    onPress={() =>
                                      void Linking.openURL(
                                        `tel:${a.fatherPhone!.replace(/\s+/g, "")}`,
                                      )
                                    }
                                    style={[
                                      styles.contactBtn,
                                      { backgroundColor: theme.surface },
                                    ]}
                                  >
                                    <Phone size={12} color={theme.text} />
                                    <Text
                                      style={[
                                        styles.contactBtnText,
                                        { color: theme.text },
                                      ]}
                                    >
                                      Father
                                    </Text>
                                  </Pressable>
                                  <Pressable
                                    onPress={() =>
                                      void Linking.openURL(
                                        formatWhatsAppUrl(a.fatherPhone!, msg),
                                      )
                                    }
                                    style={[
                                      styles.contactBtn,
                                      { backgroundColor: theme.successText },
                                    ]}
                                  >
                                    <MessageCircle size={12} color="#FFFFFF" />
                                    <Text
                                      style={[
                                        styles.contactBtnText,
                                        { color: "#FFFFFF" },
                                      ]}
                                    >
                                      WA
                                    </Text>
                                  </Pressable>
                                </>
                              ) : a.motherPhone ? (
                                <>
                                  <Pressable
                                    onPress={() =>
                                      void Linking.openURL(
                                        `tel:${a.motherPhone!.replace(/\s+/g, "")}`,
                                      )
                                    }
                                    style={[
                                      styles.contactBtn,
                                      { backgroundColor: theme.surface },
                                    ]}
                                  >
                                    <Phone size={12} color={theme.text} />
                                    <Text
                                      style={[
                                        styles.contactBtnText,
                                        { color: theme.text },
                                      ]}
                                    >
                                      Mother
                                    </Text>
                                  </Pressable>
                                  <Pressable
                                    onPress={() =>
                                      void Linking.openURL(
                                        formatWhatsAppUrl(a.motherPhone!, msg),
                                      )
                                    }
                                    style={[
                                      styles.contactBtn,
                                      { backgroundColor: theme.successText },
                                    ]}
                                  >
                                    <MessageCircle size={12} color="#FFFFFF" />
                                    <Text
                                      style={[
                                        styles.contactBtnText,
                                        { color: "#FFFFFF" },
                                      ]}
                                    >
                                      WA
                                    </Text>
                                  </Pressable>
                                </>
                              ) : (
                                <Text
                                  style={{
                                    fontSize: 11,
                                    color: theme.warningText,
                                  }}
                                >
                                  No phone
                                </Text>
                              )}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                </>
              ) : null}

              {/* TAB 2: PORTION / SYLLABUS TAUGHT & HOMEWORK QUICK BUILDER */}
              {tab === "LESSON" ? (
                <View style={styles.lessonWrap}>
                  {/* Portion / Chapter Taught Today */}
                  <View
                    style={[
                      styles.formCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.brandBorder,
                      },
                    ]}
                  >
                    <View style={styles.portionHeaderRow}>
                      <Text style={[styles.formLabel, { color: theme.text }]}>
                        Portion / Chapter Taught Today
                      </Text>
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: "/(app)/syllabus",
                            params: {
                              standardId: data.session.standardId,
                              batchId: data.session.batchIds[0] ?? "",
                              branchId: data.session.branchId,
                            },
                          } as any)
                        }
                      >
                        <Text
                          style={[
                            styles.viewAllLink,
                            { color: theme.brandDeep },
                          ]}
                        >
                          Full Syllabus →
                        </Text>
                      </Pressable>
                    </View>

                    {/* Match ERP: In Progress vs Completed */}
                    <View style={styles.portionRow}>
                      {(
                        [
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

                    {data.subjectTopics.length === 0 ? (
                      <Text
                        style={[
                          styles.emptyTopicHint,
                          { color: theme.textMuted },
                        ]}
                      >
                        No chapters added in Topics Master for{" "}
                        {data.session.subjectName} yet. Enter a topic note
                        below.
                      </Text>
                    ) : (
                      <View style={styles.topicsList}>
                        {data.subjectTopics.map((topic) => {
                          const checked = taughtTopicIds.includes(topic.id);
                          return (
                            <View
                              key={topic.id}
                              style={[
                                styles.topicCard,
                                {
                                  backgroundColor: checked
                                    ? theme.brandSoft
                                    : theme.canvas,
                                  borderColor: checked
                                    ? theme.brandPrimary
                                    : theme.brandBorder,
                                },
                              ]}
                            >
                              <Pressable
                                disabled={isReadOnly}
                                onPress={() => toggleTopic(topic.id)}
                                style={styles.topicCardTop}
                              >
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={[
                                      styles.topicTitle,
                                      {
                                        color: checked
                                          ? theme.brandDeep
                                          : theme.text,
                                      },
                                    ]}
                                  >
                                    {topic.chapterNo
                                      ? `${topic.chapterNo} · `
                                      : ""}
                                    {topic.name}
                                  </Text>
                                  <Text
                                    style={[
                                      styles.topicStats,
                                      { color: theme.textSecondary },
                                    ]}
                                  >
                                    {topic.actualLectures}/
                                    {topic.plannedLectures} lectures ·{" "}
                                    {topic.progressStatus.replace("_", " ")}
                                    {topic.targetCycleName
                                      ? ` · ${topic.targetCycleName}`
                                      : ""}
                                  </Text>
                                </View>
                              </Pressable>

                              {topic.subTopics.length > 0 ? (
                                <View style={styles.subTopicsWrap}>
                                  {topic.subTopics.map((st) => {
                                    const subChecked =
                                      taughtSubTopicIds.includes(st.id);
                                    return (
                                      <Pressable
                                        key={st.id}
                                        disabled={isReadOnly}
                                        onPress={() =>
                                          toggleSubTopic(st.id, topic.id)
                                        }
                                        style={[
                                          styles.subTopicChip,
                                          {
                                            backgroundColor: subChecked
                                              ? theme.brandPrimary
                                              : theme.surface,
                                            borderColor: subChecked
                                              ? theme.brandPrimary
                                              : theme.brandBorder,
                                          },
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            styles.subTopicText,
                                            {
                                              color: subChecked
                                                ? theme.onBrandPrimary
                                                : theme.textSecondary,
                                            },
                                          ]}
                                        >
                                          {st.name}
                                        </Text>
                                      </Pressable>
                                    );
                                  })}
                                </View>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    )}

                    <Text
                      style={[
                        styles.formLabel,
                        { color: theme.text, marginTop: 6 },
                      ]}
                    >
                      Additional Portion / Topic Note
                    </Text>
                    <TextInput
                      editable={!isReadOnly}
                      value={topicNote}
                      onChangeText={setTopicNote}
                      placeholder="e.g., Ex 1.1 Q1–4 + Revision"
                      placeholderTextColor={theme.textMuted}
                      multiline
                      style={[
                        styles.textArea,
                        { color: theme.text, borderColor: theme.brandBorder },
                      ]}
                    />
                  </View>

                  {/* Homework Quick Builder (Full ERP Parity) */}
                  <View
                    style={[
                      styles.formCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.brandBorder,
                      },
                    ]}
                  >
                    <View style={styles.portionHeaderRow}>
                      <View style={styles.iconTitleRow}>
                        <Sparkles size={15} color={theme.brandDeep} />
                        <Text style={[styles.formLabel, { color: theme.text }]}>
                          Homework Assignment
                        </Text>
                      </View>
                      {hasCurrentHw && !isReadOnly ? (
                        <Pressable
                          onPress={() => {
                            handleHomeworkTitleChange("");
                            setHomeworkDueDate("");
                          }}
                          style={[
                            styles.clearHwBtn,
                            { backgroundColor: theme.dangerBg },
                          ]}
                        >
                          <X size={12} color={theme.dangerText} />
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: "700",
                              color: theme.dangerText,
                            }}
                          >
                            Clear HW
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>

                    <TextInput
                      editable={!isReadOnly}
                      value={homeworkTitle}
                      onChangeText={handleHomeworkTitleChange}
                      placeholder="Type homework or tap Quick Presets below..."
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.textInput,
                        { color: theme.text, borderColor: theme.brandBorder },
                      ]}
                    />

                    {/* Quick Presets */}
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.presetRow}
                    >
                      {HW_TASK_TYPES.map((taskType) => {
                        const active = parsedHw.task === taskType;
                        return (
                          <Pressable
                            key={taskType}
                            disabled={isReadOnly}
                            onPress={() =>
                              handleHomeworkTitleChange(
                                composeHwTitle(
                                  active ? "" : taskType,
                                  selectedSubLabels,
                                  parsedHw.note,
                                ),
                              )
                            }
                            style={[
                              styles.presetChip,
                              {
                                backgroundColor: active
                                  ? theme.brandPrimary
                                  : theme.canvas,
                                borderColor: active
                                  ? theme.brandPrimary
                                  : theme.brandBorder,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.presetChipText,
                                {
                                  color: active
                                    ? theme.onBrandPrimary
                                    : theme.textSecondary,
                                },
                              ]}
                            >
                              {taskType}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>

                    {/* Sub-Topic Quick Append for Homework */}
                    {activeHwTopic && activeHwTopic.subTopics.length > 0 ? (
                      <View style={{ gap: 6 }}>
                        <Text
                          style={[
                            styles.miniLabel,
                            { color: theme.textSecondary },
                          ]}
                        >
                          Quick Append Sub-Topics (
                          {activeHwTopic.chapterNo
                            ? `${activeHwTopic.chapterNo} · `
                            : ""}
                          {activeHwTopic.name}):
                        </Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.presetRow}
                        >
                          {activeHwTopic.subTopics.map((st) => {
                            const picked = taughtSubTopicIds.includes(st.id);
                            return (
                              <Pressable
                                key={st.id}
                                disabled={isReadOnly}
                                onPress={() => {
                                  toggleSubTopic(st.id, activeHwTopic.id);
                                  const nextLabels = picked
                                    ? selectedSubLabels.filter(
                                        (l) => l !== st.name,
                                      )
                                    : Array.from(
                                        new Set([
                                          ...selectedSubLabels,
                                          st.name,
                                        ]),
                                      );
                                  handleHomeworkTitleChange(
                                    composeHwTitle(
                                      parsedHw.task ||
                                        (parsedHw.note.trim()
                                          ? ""
                                          : "Solve Sums"),
                                      nextLabels,
                                      parsedHw.note,
                                    ),
                                  );
                                }}
                                style={[
                                  styles.presetChip,
                                  {
                                    backgroundColor: picked
                                      ? theme.brandSoft
                                      : theme.canvas,
                                    borderColor: picked
                                      ? theme.brandPrimary
                                      : theme.brandBorder,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.presetChipText,
                                    {
                                      color: picked
                                        ? theme.brandDeep
                                        : theme.textSecondary,
                                    },
                                  ]}
                                >
                                  {st.name}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                      </View>
                    ) : null}

                    {/* Due Date + Presets */}
                    <Text
                      style={[
                        styles.formLabel,
                        { color: theme.text, marginTop: 4 },
                      ]}
                    >
                      Due Date
                    </Text>
                    <View style={styles.dueRow}>
                      <DatePickerButton
                        value={homeworkDueDate || undefined}
                        onChange={(d) =>
                          !isReadOnly && setHomeworkDueDate(d ?? "")
                        }
                        placeholder="Select Date"
                      />
                      {[
                        { label: "Tomorrow", days: 1 },
                        { label: "+2 Days", days: 2 },
                        { label: "+7 Days", days: 7 },
                      ].map((preset) => {
                        const dt = new Date();
                        dt.setDate(dt.getDate() + preset.days);
                        const val = dt.toISOString().slice(0, 10);
                        const active = homeworkDueDate === val;
                        return (
                          <Pressable
                            key={preset.label}
                            disabled={isReadOnly}
                            onPress={() => setHomeworkDueDate(val)}
                            style={[
                              styles.duePresetPill,
                              {
                                backgroundColor: active
                                  ? theme.warningBg
                                  : theme.canvas,
                                borderColor: active
                                  ? theme.warningText
                                  : theme.brandBorder,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 11.5,
                                fontWeight: "700",
                                color: active
                                  ? theme.warningText
                                  : theme.textSecondary,
                              }}
                            >
                              {preset.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>
              ) : null}

              {/* TAB 3: DAILY QUIZ & NOTES (matching ERP ClassPadQuizTab) */}
              {tab === "QUIZ" ? (
                <View style={styles.lessonWrap}>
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
                        Conducted Daily Quiz / Oral Test?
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
                          placeholder={`e.g. ${data.session.subjectName} Short Test`}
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
                          placeholder="Max Marks Out Of (e.g. 20)"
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

                  {hasDailyQuiz ? (
                    <View style={{ gap: 8 }}>
                      {students.map((st) => {
                        const isAbs =
                          st.attendanceStatus === "ABSENT" ||
                          st.attendanceStatus === "SICK_LEAVE";
                        const pct =
                          quizMaxNum > 0 && st.quizMarks != null
                            ? Math.round((st.quizMarks / quizMaxNum) * 1000) / 10
                            : null;
                        return (
                          <View
                            key={st.enrollmentId}
                            style={[
                              styles.quizStudentCard,
                              {
                                backgroundColor: theme.surface,
                                borderColor: theme.brandBorder,
                              },
                            ]}
                          >
                            <View style={{ flex: 1 }}>
                              <Text
                                style={[
                                  styles.studentName,
                                  { color: theme.text },
                                ]}
                              >
                                {st.fullName}
                              </Text>
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: "600",
                                  color: isAbs
                                    ? theme.dangerText
                                    : theme.successText,
                                }}
                              >
                                {st.attendanceStatus}
                                {pct !== null ? ` · ${pct}%` : ""}
                              </Text>
                            </View>
                            <TextInput
                              editable={!isReadOnly && !isAbs}
                              keyboardType="numeric"
                              value={
                                isAbs
                                  ? ""
                                  : st.quizMarks != null
                                    ? String(st.quizMarks)
                                    : ""
                              }
                              onChangeText={(txt) => {
                                const cleaned = txt.replace(/[^0-9.]/g, "");
                                const num =
                                  cleaned === "" ? null : Number(cleaned);
                                updateStudent(st.enrollmentId, {
                                  quizMarks:
                                    num !== null && !Number.isNaN(num)
                                      ? num
                                      : null,
                                  quizAttendance:
                                    num !== null ? "PRESENT" : null,
                                });
                              }}
                              placeholder={
                                isAbs ? "Absent" : `/ ${quizMaxMarks || "?"}`
                              }
                              placeholderTextColor={theme.textMuted}
                              style={[
                                styles.quizMarksInput,
                                {
                                  backgroundColor: isAbs
                                    ? theme.canvas
                                    : theme.surface,
                                  color: theme.text,
                                  borderColor:
                                    st.quizMarks != null &&
                                    quizMaxNum > 0 &&
                                    st.quizMarks > quizMaxNum
                                      ? theme.dangerText
                                      : theme.brandBorder,
                                },
                              ]}
                            />
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              ) : null}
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
                    style={[
                      styles.footerMetaText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Live:{" "}
                    <Text style={{ color: theme.successText, fontWeight: "800" }}>
                      {counts.present} Present
                    </Text>{" "}
                    ·{" "}
                    <Text style={{ color: theme.dangerText, fontWeight: "800" }}>
                      {counts.absent} Absent
                    </Text>
                    {hasCurrentHw
                      ? ` · ${counts.hwDone}/${counts.hwCountable} HW`
                      : ""}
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

      {/* Previous Lecture Quick Homework Check Modal */}
      <QuickHomeworkCheckModal
        visible={Boolean(quickHwSessionId)}
        sessionId={quickHwSessionId}
        onClose={() => {
          setQuickHwSessionId(null);
          void refetch();
        }}
      />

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
  optOutText: { fontSize: 11, fontWeight: "700", marginTop: 1 },
  countdownPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  countdownText: { fontSize: 11, fontWeight: "800" },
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
  lockBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  lockBannerText: { flex: 1, fontSize: 12.5, fontWeight: "700" },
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
    gap: 5,
    paddingVertical: 9,
    borderRadius: 12,
  },
  segmentText: { fontSize: 12, fontWeight: "700" },
  reminderCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  reminderHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  reminderTitle: { fontSize: 12.5, fontWeight: "800" },
  remRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 13,
    borderWidth: 1,
    padding: 10,
  },
  remHwTitle: { fontSize: 13, fontWeight: "700" },
  remMeta: { fontSize: 11.5, marginTop: 2 },
  quickCheckBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  quickCheckText: { fontSize: 11.5, fontWeight: "700" },
  hwStatusCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  hwBannerTitle: { fontSize: 13, fontWeight: "800" },
  hwBannerSub: { fontSize: 11.5, marginTop: 1 },
  hwBannerBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  hwBannerBtnText: { fontSize: 11.5, fontWeight: "800" },
  hwEmptyBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  hwEmptyText: { flex: 1, fontSize: 12 },
  hwAssignLink: { fontSize: 12.5, fontWeight: "800" },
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
  quickActionRow: { flexDirection: "row", gap: 8 },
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
  studentTop: { flexDirection: "row", alignItems: "center" },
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
  absentReasonBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  absentReasonLabel: { fontSize: 12, fontWeight: "700" },
  presetRow: { gap: 6 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  presetChipText: { fontSize: 11.5, fontWeight: "700" },
  absentInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 13,
  },
  remarkToggleRow: { flexDirection: "row", justifyContent: "flex-end" },
  remarkToggleText: { fontSize: 12, fontWeight: "700" },
  remarkEditor: { gap: 8 },
  followUpCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  followUpTitle: { fontSize: 13, fontWeight: "800" },
  followUpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  followUpName: { fontSize: 13, fontWeight: "700" },
  followUpReason: { fontSize: 11.5 },
  followUpBtns: { flexDirection: "row", gap: 6 },
  contactBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  contactBtnText: { fontSize: 11.5, fontWeight: "700" },
  lessonWrap: { gap: 12 },
  formCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  portionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  iconTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  formLabel: { fontSize: 13.5, fontWeight: "800" },
  viewAllLink: { fontSize: 12, fontWeight: "700" },
  portionRow: { flexDirection: "row", gap: 8 },
  portionPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: "center",
  },
  portionPillText: { fontSize: 12.5, fontWeight: "700" },
  emptyTopicHint: { fontSize: 12, lineHeight: 17 },
  topicsList: { gap: 8 },
  topicCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
    gap: 8,
  },
  topicCardTop: { flexDirection: "row", alignItems: "center" },
  topicTitle: { fontSize: 13.5, fontWeight: "700" },
  topicStats: { fontSize: 11.5, marginTop: 2 },
  subTopicsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  subTopicChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  subTopicText: { fontSize: 11.5, fontWeight: "700" },
  clearHwBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  miniLabel: { fontSize: 11.5, fontWeight: "600" },
  dueRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  duePresetPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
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
  quizStudentCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  quizMarksInput: {
    width: 74,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
  },
  footerWrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  footerMeta: { alignItems: "center" },
  footerMetaText: { fontSize: 12, fontWeight: "600" },
  footer: { flexDirection: "row", gap: 10 },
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
