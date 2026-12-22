import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckSquare,
  Layers,
  Search,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useBatchSyllabusProgress,
  useUpdateBatchTopicProgress,
} from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";
import type { BatchSyllabusTopicItem } from "@/types/teacher";

type TopicStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

const STATUS_META: Record<
  TopicStatus,
  { label: string; short: string; bg: string; text: string }
> = {
  NOT_STARTED: {
    label: "Not Started",
    short: "Pending",
    bg: "#F1F5F9",
    text: "#475569",
  },
  IN_PROGRESS: {
    label: "In Progress",
    short: "In Progress",
    bg: "#FEF3C7",
    text: "#92400E",
  },
  COMPLETED: {
    label: "Completed",
    short: "Completed",
    bg: "#DCFCE7",
    text: "#166534",
  },
};

export default function TeacherSyllabusScreen() {
  const theme = useTeacherTheme();
  const activeBrand = useTeacherAuthStore(
    (s) => s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );

  const standards = activeBrand?.assignedStandards ?? [];

  const allBatches = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; standardIds?: string[] }
    >();
    for (const b of activeBrand?.assignedBatches ?? []) {
      map.set(b.id, b);
    }
    for (const b of activeBrand?.inchargeBatches ?? []) {
      if (!map.has(b.id)) {
        map.set(b.id, { id: b.id, name: b.name });
      }
    }
    return Array.from(map.values());
  }, [activeBrand]);

  const [selectedStdId, setSelectedStdId] = useState<string>(
    standards[0]?.id ?? "",
  );

  useEffect(() => {
    if (!standards.length) {
      setSelectedStdId("");
      return;
    }
    if (!standards.some((s) => s.id === selectedStdId)) {
      setSelectedStdId(standards[0].id);
    }
  }, [standards, selectedStdId]);

  const scopedBatches = useMemo(() => {
    if (!selectedStdId) return allBatches;
    const filtered = allBatches.filter(
      (b) => !b.standardIds?.length || b.standardIds.includes(selectedStdId),
    );
    return filtered.length > 0 ? filtered : allBatches;
  }, [allBatches, selectedStdId]);

  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    scopedBatches[0]?.id ?? "",
  );

  useEffect(() => {
    if (!scopedBatches.length) {
      setSelectedBatchId("");
      return;
    }
    if (!scopedBatches.some((b) => b.id === selectedBatchId)) {
      setSelectedBatchId(scopedBatches[0].id);
    }
  }, [scopedBatches, selectedBatchId]);

  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<TopicStatus | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTopicIds, setSelectedTopicIds] = useState<Set<string>>(
    new Set(),
  );

  const { data, isLoading, isRefetching, refetch, error } =
    useBatchSyllabusProgress({
      standardId: selectedStdId || undefined,
      batchId: selectedBatchId || undefined,
    });

  const updateProgress = useUpdateBatchTopicProgress();

  useEffect(() => {
    setSelectedTopicIds(new Set());
    setSubjectFilter("ALL");
  }, [selectedStdId, selectedBatchId]);

  const topics = data?.syllabusTopics ?? [];

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of topics) {
      if (!map.has(t.subjectId)) {
        map.set(t.subjectId, t.subjectName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [topics]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((t) => {
      if (subjectFilter !== "ALL" && t.subjectId !== subjectFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (q) {
        const matchTopic = t.topicName.toLowerCase().includes(q);
        const matchChapter = (t.chapterNo ?? "").toLowerCase().includes(q);
        const matchSubject = t.subjectName.toLowerCase().includes(q);
        if (!matchTopic && !matchChapter && !matchSubject) return false;
      }
      return true;
    });
  }, [topics, subjectFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const source =
      subjectFilter === "ALL"
        ? topics
        : topics.filter((t) => t.subjectId === subjectFilter);
    const total = source.length;
    const completed = source.filter((t) => t.status === "COMPLETED").length;
    const inProgress = source.filter((t) => t.status === "IN_PROGRESS").length;
    const notStarted = total - completed - inProgress;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const actualLectures = source.reduce((acc, t) => acc + t.actualLectures, 0);
    const plannedLectures = source.reduce(
      (acc, t) => acc + t.plannedLectures,
      0,
    );
    return {
      total,
      completed,
      inProgress,
      notStarted,
      pct,
      actualLectures,
      plannedLectures,
    };
  }, [topics, subjectFilter]);

  const toggleSelectTopic = (topicId: string) => {
    setSelectedTopicIds((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  };

  const applyStatusUpdate = async (topicIds: string[], status: TopicStatus) => {
    if (!data?.branchId || !selectedBatchId || topicIds.length === 0) return;
    try {
      await updateProgress.mutateAsync({
        branchId: data.branchId,
        batchId: selectedBatchId,
        topicIds,
        status,
      });
      setSelectedTopicIds(new Set());
    } catch (err) {
      Alert.alert(
        "Update Failed",
        err instanceof Error ? err.message : "Could not update topic status.",
      );
    }
  };

  const handleBulkSelectVisible = () => {
    if (
      filteredTopics.length > 0 &&
      filteredTopics.every((t) => selectedTopicIds.has(t.topicId))
    ) {
      setSelectedTopicIds(new Set());
    } else {
      setSelectedTopicIds(new Set(filteredTopics.map((t) => t.topicId)));
    }
  };

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.28, 0.7]}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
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
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              Syllabus &amp; Portion
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.headerSub, { color: theme.textSecondary }]}
            >
              {activeBrand?.name ?? "Brand"} · Batch progress tracker
            </Text>
          </View>
          {filteredTopics.length > 0 ? (
            <Pressable
              onPress={handleBulkSelectVisible}
              style={[
                styles.selectAllBtn,
                {
                  backgroundColor:
                    selectedTopicIds.size > 0
                      ? theme.brandPrimary
                      : theme.surface,
                  borderColor: theme.brandBorder,
                },
              ]}
            >
              <CheckSquare
                size={14}
                color={selectedTopicIds.size > 0 ? "#FFFFFF" : theme.text}
              />
              <Text
                style={[
                  styles.selectAllText,
                  {
                    color:
                      selectedTopicIds.size > 0 ? "#FFFFFF" : theme.text,
                  },
                ]}
              >
                {selectedTopicIds.size > 0
                  ? `${selectedTopicIds.size}`
                  : "Select"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Standard & Batch Selectors */}
        <View style={styles.pickerBlock}>
          {standards.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {standards.map((std) => {
                const active = std.id === selectedStdId;
                return (
                  <Pressable
                    key={std.id}
                    onPress={() => setSelectedStdId(std.id)}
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
                        { color: active ? "#FFFFFF" : theme.text },
                      ]}
                    >
                      {std.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {scopedBatches.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {scopedBatches.map((b) => {
                const active = b.id === selectedBatchId;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => setSelectedBatchId(b.id)}
                    style={[
                      styles.batchChip,
                      {
                        backgroundColor: active
                          ? theme.brandSoft
                          : theme.surface,
                        borderColor: active
                          ? theme.brandPrimary
                          : theme.brandBorder,
                      },
                    ]}
                  >
                    <Layers
                      size={12}
                      color={active ? theme.brandPrimary : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.batchChipText,
                        {
                          color: active ? theme.brandPrimary : theme.text,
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
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            selectedTopicIds.size > 0 ? { paddingBottom: 110 } : null,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {!selectedStdId || !selectedBatchId ? (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.brandBorder,
                },
              ]}
            >
              <BookOpen size={24} color={theme.brandPrimary} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No Standard / Batch Assigned
              </Text>
              <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                Ask your coordinator to map batches or standards to your faculty
                profile.
              </Text>
            </View>
          ) : isLoading ? (
            <ActivityIndicator
              size="large"
              color={theme.brandPrimary}
              style={{ marginTop: 40 }}
            />
          ) : error ? (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.brandBorder,
                },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                Unable to load syllabus
              </Text>
              <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                {error instanceof Error ? error.message : "Please try again."}
              </Text>
            </View>
          ) : (
            <>
              {/* Summary Progress Card */}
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
                    <Text
                      style={[styles.summaryLabel, { color: theme.textSecondary }]}
                    >
                      Syllabus Completion
                    </Text>
                    <Text style={[styles.summaryPct, { color: theme.text }]}>
                      {stats.pct}%{" "}
                      <Text
                        style={[
                          styles.summaryFraction,
                          { color: theme.textSecondary },
                        ]}
                      >
                        ({stats.completed}/{stats.total} chapters)
                      </Text>
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.lectureBadge,
                      { backgroundColor: theme.brandSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.lectureBadgeText,
                        { color: theme.brandPrimary },
                      ]}
                    >
                      {stats.actualLectures}/{stats.plannedLectures} Lec
                    </Text>
                  </View>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${stats.pct}%`,
                        backgroundColor: theme.brandPrimary,
                      },
                    ]}
                  />
                </View>

                <View style={styles.statusMiniRow}>
                  <Pressable
                    onPress={() =>
                      setStatusFilter(
                        statusFilter === "COMPLETED" ? "ALL" : "COMPLETED",
                      )
                    }
                    style={[
                      styles.statusMiniPill,
                      {
                        backgroundColor:
                          statusFilter === "COMPLETED" ? "#16A34A" : "#DCFCE7",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusMiniText,
                        {
                          color:
                            statusFilter === "COMPLETED" ? "#FFFFFF" : "#166534",
                        },
                      ]}
                    >
                      {stats.completed} Done
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      setStatusFilter(
                        statusFilter === "IN_PROGRESS" ? "ALL" : "IN_PROGRESS",
                      )
                    }
                    style={[
                      styles.statusMiniPill,
                      {
                        backgroundColor:
                          statusFilter === "IN_PROGRESS"
                            ? "#D97706"
                            : "#FEF3C7",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusMiniText,
                        {
                          color:
                            statusFilter === "IN_PROGRESS"
                              ? "#FFFFFF"
                              : "#92400E",
                        },
                      ]}
                    >
                      {stats.inProgress} Ongoing
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      setStatusFilter(
                        statusFilter === "NOT_STARTED" ? "ALL" : "NOT_STARTED",
                      )
                    }
                    style={[
                      styles.statusMiniPill,
                      {
                        backgroundColor:
                          statusFilter === "NOT_STARTED"
                            ? "#475569"
                            : "#F1F5F9",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusMiniText,
                        {
                          color:
                            statusFilter === "NOT_STARTED"
                              ? "#FFFFFF"
                              : "#475569",
                        },
                      ]}
                    >
                      {stats.notStarted} Pending
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Subject Filter + Search */}
              {subjects.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  <Pressable
                    onPress={() => setSubjectFilter("ALL")}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          subjectFilter === "ALL"
                            ? theme.brandPrimary
                            : theme.surface,
                        borderColor:
                          subjectFilter === "ALL"
                            ? theme.brandPrimary
                            : theme.brandBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            subjectFilter === "ALL" ? "#FFFFFF" : theme.text,
                        },
                      ]}
                    >
                      All Subjects
                    </Text>
                  </Pressable>
                  {subjects.map((sub) => {
                    const active = subjectFilter === sub.id;
                    return (
                      <Pressable
                        key={sub.id}
                        onPress={() => setSubjectFilter(sub.id)}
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
                            { color: active ? "#FFFFFF" : theme.text },
                          ]}
                        >
                          {sub.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              <View
                style={[
                  styles.searchBox,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.brandBorder,
                  },
                ]}
              >
                <Search size={15} color={theme.textMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search chapter name or number..."
                  placeholderTextColor={theme.textMuted}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>

              {/* Topic List */}
              {filteredTopics.length === 0 ? (
                <View
                  style={[
                    styles.emptyCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                >
                  <Text style={[styles.emptyTitle, { color: theme.text }]}>
                    No matching chapters
                  </Text>
                  <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                    Try clearing the search or status filter.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {filteredTopics.map((topic: BatchSyllabusTopicItem) => {
                    const selected = selectedTopicIds.has(topic.topicId);
                    const meta = STATUS_META[topic.status];
                    return (
                      <View
                        key={topic.topicId}
                        style={[
                          styles.topicCard,
                          {
                            backgroundColor: theme.surface,
                            borderColor: selected
                              ? theme.brandPrimary
                              : theme.brandBorder,
                          },
                        ]}
                      >
                        <View style={styles.topicTop}>
                          <Pressable
                            onPress={() => toggleSelectTopic(topic.topicId)}
                            style={[
                              styles.checkbox,
                              {
                                backgroundColor: selected
                                  ? theme.brandPrimary
                                  : "transparent",
                                borderColor: selected
                                  ? theme.brandPrimary
                                  : theme.textMuted,
                              },
                            ]}
                          >
                            {selected ? (
                              <Check size={12} color="#FFFFFF" />
                            ) : null}
                          </Pressable>

                          <View style={{ flex: 1, gap: 2 }}>
                            <View style={styles.topicMetaRow}>
                              <Text
                                style={[
                                  styles.subjectTag,
                                  { color: theme.brandPrimary },
                                ]}
                              >
                                {topic.subjectName}
                                {topic.chapterNo
                                  ? ` · Ch ${topic.chapterNo}`
                                  : ""}
                              </Text>
                              <View
                                style={[
                                  styles.topicStatusBadge,
                                  { backgroundColor: meta.bg },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.topicStatusText,
                                    { color: meta.text },
                                  ]}
                                >
                                  {meta.short}
                                </Text>
                              </View>
                            </View>

                            <Text
                              style={[styles.topicTitle, { color: theme.text }]}
                            >
                              {topic.topicName}
                            </Text>

                            <Text
                              style={[
                                styles.topicStatsText,
                                { color: theme.textSecondary },
                              ]}
                            >
                              {topic.actualLectures}/{topic.plannedLectures} lectures
                              {topic.targetCycleName
                                ? ` · ${topic.targetCycleName}`
                                : ""}
                              {topic.lastTaughtDate
                                ? ` · Last: ${topic.lastTaughtDate}`
                                : ""}
                            </Text>
                          </View>
                        </View>

                        {/* 1-tap quick status switch */}
                        <View style={styles.quickActionRow}>
                          {(
                            [
                              "NOT_STARTED",
                              "IN_PROGRESS",
                              "COMPLETED",
                            ] as TopicStatus[]
                          ).map((st) => {
                            const isCurrent = topic.status === st;
                            const stMeta = STATUS_META[st];
                            return (
                              <Pressable
                                key={st}
                                disabled={isCurrent || updateProgress.isPending}
                                onPress={() =>
                                  applyStatusUpdate([topic.topicId], st)
                                }
                                style={[
                                  styles.quickActionPill,
                                  {
                                    backgroundColor: isCurrent
                                      ? stMeta.bg
                                      : theme.canvas,
                                    borderColor: isCurrent
                                      ? stMeta.text
                                      : theme.brandBorder,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.quickActionText,
                                    {
                                      color: isCurrent
                                        ? stMeta.text
                                        : theme.textSecondary,
                                    },
                                  ]}
                                >
                                  {stMeta.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </ScrollView>

        {/* Bulk Action Bar */}
        {selectedTopicIds.size > 0 ? (
          <View
            style={[
              styles.bulkBar,
              {
                backgroundColor: theme.surface,
                borderTopColor: theme.brandBorder,
              },
            ]}
          >
            <Text style={[styles.bulkCount, { color: theme.text }]}>
              {selectedTopicIds.size} selected · Bulk update:
            </Text>
            <View style={styles.bulkButtons}>
              {(
                ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"] as TopicStatus[]
              ).map((st) => {
                const stMeta = STATUS_META[st];
                return (
                  <Pressable
                    key={st}
                    disabled={updateProgress.isPending}
                    onPress={() =>
                      applyStatusUpdate(Array.from(selectedTopicIds), st)
                    }
                    style={[
                      styles.bulkBtn,
                      {
                        backgroundColor:
                          st === "COMPLETED" ? theme.brandPrimary : stMeta.bg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.bulkBtnText,
                        {
                          color: st === "COMPLETED" ? "#FFFFFF" : stMeta.text,
                        },
                      ]}
                    >
                      {stMeta.short}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "800" },
  headerSub: { fontSize: 12, fontWeight: "500" },
  selectAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  selectAllText: { fontSize: 12, fontWeight: "700" },
  pickerBlock: { gap: 8, paddingBottom: 8 },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: "700" },
  batchChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  batchChipText: { fontSize: 12, fontWeight: "700" },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 12,
  },
  summaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  summaryLabel: { fontSize: 12, fontWeight: "600" },
  summaryPct: { fontSize: 22, fontWeight: "800", marginTop: 2 },
  summaryFraction: { fontSize: 13, fontWeight: "600" },
  lectureBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  lectureBadgeText: { fontSize: 12, fontWeight: "800" },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.08)",
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 999 },
  statusMiniRow: { flexDirection: "row", gap: 8 },
  statusMiniPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusMiniText: { fontSize: 11, fontWeight: "700" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 13, fontWeight: "500" },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700" },
  emptySub: { fontSize: 12, textAlign: "center" },
  topicCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  topicTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  topicMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  subjectTag: { fontSize: 11, fontWeight: "800" },
  topicStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  topicStatusText: { fontSize: 10, fontWeight: "800" },
  topicTitle: { fontSize: 14, fontWeight: "700", lineHeight: 19 },
  topicStatsText: { fontSize: 11, fontWeight: "500", marginTop: 2 },
  quickActionRow: {
    flexDirection: "row",
    gap: 6,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(15,23,42,0.08)",
  },
  quickActionPill: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  quickActionText: { fontSize: 11, fontWeight: "700" },
  bulkBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  bulkCount: { fontSize: 12, fontWeight: "700" },
  bulkButtons: { flexDirection: "row", gap: 8 },
  bulkBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: 10,
  },
  bulkBtnText: { fontSize: 12, fontWeight: "800" },
});
