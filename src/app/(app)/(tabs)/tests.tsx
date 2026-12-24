import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Search,
  X,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BrandHeader } from "@/components/brand/BrandHeader";
import {
  DatePickerButton,
  type DateDotTone,
} from "@/components/ui/DatePickerModal";
import { useTeacherExams } from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";
import type { TeacherExamSchedule } from "@/types/teacher";

type StatusFilter = "ALL" | "PENDING" | "ENTERED" | "PUBLISHED";

export default function TeacherTestsScreen() {
  const theme = useTeacherTheme();
  const activeBrand = useTeacherAuthStore(
    (s) => s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const { data, isLoading, isRefetching, refetch } = useTeacherExams();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [stdFilter, setStdFilter] = useState<string>("ALL");
  const [selectedDate, setSelectedDate] = useState<string>("");

  const exams = data?.exams ?? [];

  const standards = useMemo(() => {
    const map = new Map<string, string>();
    for (const ex of exams) {
      map.set(ex.standardId, ex.standardName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [exams]);

  const markedDates = useMemo(() => {
    const marks: Record<string, DateDotTone> = {};
    for (const ex of exams) {
      for (const p of ex.papers) {
        if (p.examDate) {
          marks[p.examDate] = p.enteredCount > 0 ? "success" : "brand";
        }
      }
    }
    return marks;
  }, [exams]);

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams.filter((ex) => {
      if (stdFilter !== "ALL" && ex.standardId !== stdFilter) return false;
      if (selectedDate && !ex.papers.some((p) => p.examDate === selectedDate)) {
        return false;
      }

      const allEntered =
        ex.papers.length > 0 && ex.papers.every((p) => p.enteredCount > 0);
      if (statusFilter === "PENDING" && (ex.isPublished || allEntered)) {
        return false;
      }
      if (statusFilter === "ENTERED" && (ex.isPublished || !allEntered)) {
        return false;
      }
      if (statusFilter === "PUBLISHED" && !ex.isPublished) return false;

      if (!q) return true;
      const hay = [
        ex.name,
        ex.standardName,
        ex.testTypeName,
        ex.cycleName ?? "",
        ...ex.batchNames,
        ...ex.papers.map((p) => `${p.subjectName} ${p.topicLabel ?? ""}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [exams, stdFilter, selectedDate, statusFilter, search]);

  const renderExamCard = (exam: TeacherExamSchedule) => {
    const enteredPapers = exam.papers.filter((p) => p.enteredCount > 0).length;
    const allEntered =
      exam.papers.length > 0 && enteredPapers === exam.papers.length;

    return (
      <Pressable
        key={exam.id}
        onPress={() => router.push(`/(app)/marks/${exam.id}`)}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.brandBorder,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.badgesRow}>
            <View
              style={[
                styles.typeBadge,
                { backgroundColor: theme.brandSoft },
              ]}
            >
              <Text style={[styles.typeBadgeText, { color: theme.brandDeep }]}>
                {exam.testTypeName}
              </Text>
            </View>
            {exam.cycleName ? (
              <View
                style={[
                  styles.neutralBadge,
                  { backgroundColor: "rgba(15, 23, 42, 0.05)" },
                ]}
              >
                <Text
                  style={[
                    styles.neutralBadgeText,
                    { color: theme.textSecondary },
                  ]}
                >
                  {exam.cycleName}
                </Text>
              </View>
            ) : null}
          </View>

          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: exam.isPublished
                  ? theme.successBg
                  : allEntered
                    ? theme.brandSoft
                    : theme.warningBg,
              },
            ]}
          >
            {exam.isPublished || allEntered ? (
              <CheckCircle2
                size={12}
                color={exam.isPublished ? theme.successText : theme.brandDeep}
              />
            ) : null}
            <Text
              style={[
                styles.statusBadgeText,
                {
                  color: exam.isPublished
                    ? theme.successText
                    : allEntered
                      ? theme.brandDeep
                      : theme.warningText,
                },
              ]}
            >
              {exam.isPublished
                ? "Published"
                : allEntered
                  ? "Marks Ready"
                  : `${enteredPapers}/${exam.papers.length} Entered`}
            </Text>
          </View>
        </View>

        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.examTitle, { color: theme.text }]}>
              {exam.name}
            </Text>
            <Text style={[styles.examSub, { color: theme.textSecondary }]}>
              {exam.standardName} ·{" "}
              {exam.batchNames.length > 0
                ? exam.batchNames.join(", ")
                : "All Batches"}
            </Text>
          </View>
          <ChevronRight size={18} color={theme.textMuted} />
        </View>

        <View style={styles.papersList}>
          {exam.papers.map((paper) => (
            <View
              key={paper.id}
              style={[
                styles.paperRow,
                {
                  backgroundColor: "rgba(248, 250, 252, 0.9)",
                  borderColor: "rgba(15, 23, 42, 0.06)",
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.paperSubject, { color: theme.text }]}>
                  {paper.subjectName}
                </Text>
                <View style={styles.paperMetaRow}>
                  <Calendar size={12} color={theme.textMuted} />
                  <Text
                    style={[styles.paperMeta, { color: theme.textSecondary }]}
                  >
                    {paper.examDate}
                    {paper.startTime ? ` · ${paper.startTime}` : ""}
                  </Text>
                </View>
                {paper.topicLabel ? (
                  <Text
                    numberOfLines={1}
                    style={[styles.paperTopic, { color: theme.textMuted }]}
                  >
                    {paper.topicLabel}
                  </Text>
                ) : null}
              </View>

              <View style={styles.paperRight}>
                <Text style={[styles.paperMarks, { color: theme.brandDeep }]}>
                  {paper.maxMarks} M
                </Text>
                <Text
                  style={[
                    styles.paperCount,
                    {
                      color:
                        paper.enteredCount > 0
                          ? theme.successText
                          : theme.warningText,
                    },
                  ]}
                >
                  {paper.enteredCount > 0
                    ? `${paper.enteredCount} saved`
                    : "Pending"}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Pressable>
    );
  };

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.32, 0.72]}
      style={{ flex: 1 }}
    >
      <BrandHeader title="Assigned Tests" />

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
        {/* Search + Date Picker */}
        <View style={styles.filterBar}>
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
              placeholder="Search exam, subject, batch..."
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.text }]}
            />
            {search.length > 0 ? (
              <Pressable onPress={() => setSearch("")} hitSlop={8}>
                <X size={15} color={theme.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <DatePickerButton
            value={selectedDate || undefined}
            onChange={(d) => setSelectedDate(d ?? "")}
            placeholder="Pick Date"
            markedDates={markedDates}
          />
        </View>

        {selectedDate ? (
          <View style={styles.activeDateRow}>
            <Text style={[styles.activeDateText, { color: theme.brandDeep }]}>
              Showing papers on {selectedDate}
            </Text>
            <Pressable
              onPress={() => setSelectedDate("")}
              style={[styles.clearChip, { backgroundColor: theme.brandSoft }]}
            >
              <Text style={[styles.clearChipText, { color: theme.brandDeep }]}>
                Clear Date
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Status Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {(
            [
              { key: "ALL", label: "All Exams" },
              { key: "PENDING", label: "Marks Pending" },
              { key: "ENTERED", label: "Marks Ready" },
              { key: "PUBLISHED", label: "Published" },
            ] as const
          ).map((item) => {
            const active = statusFilter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setStatusFilter(item.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.brandPrimary : theme.surface,
                    borderColor: active ? theme.brandPrimary : theme.brandBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? theme.onBrandPrimary : theme.textSecondary },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Standard Filter if multiple standards */}
        {standards.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            <Pressable
              onPress={() => setStdFilter("ALL")}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    stdFilter === "ALL" ? theme.brandDeep : theme.surface,
                  borderColor:
                    stdFilter === "ALL" ? theme.brandDeep : theme.brandBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color:
                      stdFilter === "ALL" ? "#FFFFFF" : theme.textSecondary,
                  },
                ]}
              >
                All Standards
              </Text>
            </Pressable>
            {standards.map((std) => {
              const active = stdFilter === std.id;
              return (
                <Pressable
                  key={std.id}
                  onPress={() => setStdFilter(std.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.brandDeep : theme.surface,
                      borderColor: active ? theme.brandDeep : theme.brandBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? "#FFFFFF" : theme.textSecondary },
                    ]}
                  >
                    {std.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={theme.brandPrimary} />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              Loading your assigned tests...
            </Text>
          </View>
        ) : filteredExams.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <ClipboardCheck size={34} color={theme.brandPrimary} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              No matching exams found
            </Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              {exams.length === 0
                ? "Exam papers assigned to you for this brand will appear here."
                : "Try clearing your search or date filter to view all assigned tests."}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            <View style={styles.summaryStrip}>
              <Award size={15} color={theme.brandDeep} />
              <Text style={[styles.summaryText, { color: theme.brandDeep }]}>
                {filteredExams.length} exam schedule
                {filteredExams.length === 1 ? "" : "s"} · Tap any exam to enter
                marks
              </Text>
            </View>
            {filteredExams.map(renderExamCard)}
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
  filterBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchBox: {
    flex: 1,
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
  activeDateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  activeDateText: { fontSize: 12.5, fontWeight: "600" },
  clearChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  clearChipText: { fontSize: 12, fontWeight: "700" },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 12.5, fontWeight: "700" },
  summaryStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  summaryText: { fontSize: 12.5, fontWeight: "600" },
  list: { gap: 12 },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  badgesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  typeBadgeText: { fontSize: 11, fontWeight: "700" },
  neutralBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  neutralBadgeText: { fontSize: 11, fontWeight: "600" },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: { fontSize: 11, fontWeight: "700" },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  examTitle: { fontSize: 16, fontWeight: "800" },
  examSub: { fontSize: 12.5, fontWeight: "500", marginTop: 2 },
  papersList: { gap: 8 },
  paperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  paperSubject: { fontSize: 13.5, fontWeight: "700" },
  paperMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  paperMeta: { fontSize: 11.5, fontWeight: "500" },
  paperTopic: { fontSize: 11, marginTop: 1 },
  paperRight: { alignItems: "flex-end", gap: 2 },
  paperMarks: { fontSize: 13, fontWeight: "800" },
  paperCount: { fontSize: 11, fontWeight: "700" },
  loadingBox: {
    paddingVertical: 48,
    alignItems: "center",
    gap: 10,
  },
  loadingText: { fontSize: 13, fontWeight: "500" },
  emptyCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  emptySub: { fontSize: 13, textAlign: "center", lineHeight: 19 },
});
