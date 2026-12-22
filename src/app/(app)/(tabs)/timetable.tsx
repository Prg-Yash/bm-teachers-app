import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  MapPin,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BrandHeader } from "@/components/brand/BrandHeader";
import {
  DatePickerButton,
  type DateDotTone,
} from "@/components/ui/DatePickerModal";
import { useTeacherTimetable } from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";

function getMonday(d: Date): Date {
  const copy = new Date(d);
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function formatYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatShortRange(fromYmd: string, toYmd: string): string {
  const [, m1, d1] = fromYmd.split("-").map(Number);
  const [, m2, d2] = toYmd.split("-").map(Number);
  if (m1 === m2) return `${d1} – ${d2} ${MONTHS[m1 - 1]}`;
  return `${d1} ${MONTHS[m1 - 1]} – ${d2} ${MONTHS[m2 - 1]}`;
}

function formatReadableDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()];
  return `${weekday}, ${d} ${MONTHS[m - 1]}`;
}

export default function TeacherTimetableScreen() {
  const theme = useTeacherTheme();
  const activeBrand = useTeacherAuthStore(
    (s) => s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const todayStr = useMemo(() => formatYMD(new Date()), []);
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => formatYMD(new Date()));
  const [stdFilter, setStdFilter] = useState<string>("ALL");
  const [batchFilter, setBatchFilter] = useState<string>("ALL");
  const [filterOpen, setFilterOpen] = useState(false);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + idx);
      return {
        ymd: formatYMD(d),
        dayName: DAY_LABELS[idx],
        dayNum: d.getDate(),
      };
    });
  }, [weekStart]);

  const fromDate = weekDays[0].ymd;
  const toDate = weekDays[6].ymd;
  const { data, isLoading, isRefetching, refetch } = useTeacherTimetable(
    fromDate,
    toDate,
    {
      standardId: stdFilter !== "ALL" ? stdFilter : undefined,
      batchId: batchFilter !== "ALL" ? batchFilter : undefined,
    },
  );

  const shiftWeek = (deltaDays: number) => {
    const next = new Date(weekStart);
    next.setDate(weekStart.getDate() + deltaDays);
    setWeekStart(next);
    setSelectedDate(formatYMD(next));
  };

  const jumpToDate = (dateStr: string | undefined) => {
    if (!dateStr) {
      const now = new Date();
      setWeekStart(getMonday(now));
      setSelectedDate(formatYMD(now));
      return;
    }
    const [y, m, d] = dateStr.split("-").map(Number);
    const target = new Date(y, m - 1, d);
    setWeekStart(getMonday(target));
    setSelectedDate(dateStr);
  };

  const markedDates = useMemo(() => {
    const map: Record<string, DateDotTone> = {};
    for (const s of data?.sessions ?? []) {
      map[s.date] = s.isSubmitted ? "success" : "brand";
    }
    return map;
  }, [data?.sessions]);

  const daySessions = (data?.sessions ?? []).filter(
    (s) => s.date === selectedDate,
  );
  const dayHolidays = (data?.holidays ?? []).filter(
    (h) => h.date === selectedDate,
  );

  const visibleBatches = useMemo(() => {
    const allBatches = activeBrand?.assignedBatches ?? [];
    if (stdFilter === "ALL") return allBatches;

    const mapped = allBatches.filter(
      (b) => Array.isArray(b.standardIds) && b.standardIds.includes(stdFilter),
    );
    if (mapped.length > 0) return mapped;

    // Fallback: if batch.standardIds is not populated on legacy records,
    // keep batches that appear in sessions for the selected standard.
    const sessionBatchNames = new Set(
      (data?.sessions ?? [])
        .filter((s) => s.standardId === stdFilter)
        .flatMap((s) => s.batchNames),
    );
    if (sessionBatchNames.size > 0) {
      return allBatches.filter((b) => sessionBatchNames.has(b.name));
    }
    return allBatches.filter(
      (b) => !b.standardIds || b.standardIds.length === 0,
    );
  }, [activeBrand?.assignedBatches, stdFilter, data?.sessions]);

  const handleSelectStandard = (nextStd: string) => {
    setStdFilter(nextStd);
    if (nextStd !== "ALL" && batchFilter !== "ALL") {
      const selected = (activeBrand?.assignedBatches ?? []).find(
        (b) => b.id === batchFilter,
      );
      if (
        selected?.standardIds &&
        selected.standardIds.length > 0 &&
        !selected.standardIds.includes(nextStd)
      ) {
        setBatchFilter("ALL");
      }
    }
  };

  const hasFilterOptions =
    (activeBrand?.assignedStandards.length ?? 0) > 1 ||
    visibleBatches.length > 1;
  const activeFilterCount =
    (stdFilter !== "ALL" ? 1 : 0) + (batchFilter !== "ALL" ? 1 : 0);

  const activeStdName = activeBrand?.assignedStandards.find(
    (s) => s.id === stdFilter,
  )?.name;
  const activeBatchName = activeBrand?.assignedBatches.find(
    (b) => b.id === batchFilter,
  )?.name;

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.32, 0.72]}
      style={{ flex: 1 }}
    >
      <BrandHeader title="Schedule" />

      {/* Compact Week Calendar Card */}
      <View style={styles.topSection}>
        <View
          style={[
            styles.calendarCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.brandBorder,
            },
          ]}
        >
          <View style={styles.weekNav}>
            <Pressable
              onPress={() => shiftWeek(-7)}
              style={[styles.iconBtn, { backgroundColor: theme.canvas }]}
            >
              <ChevronLeft size={17} color={theme.text} />
            </Pressable>

            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={[styles.weekRange, { color: theme.text }]}>
                {formatShortRange(fromDate, toDate)}
              </Text>
              {(data?.activeCycles?.length ?? 0) > 0 ? (
                <Text
                  numberOfLines={1}
                  style={[styles.cycleSub, { color: theme.brandDeep }]}
                >
                  {data!
                    .activeCycles!.map(
                      (c) =>
                        `${c.standardNames?.length ? `${c.standardNames.join("/")}: ` : ""}${c.name} Wk ${c.weekNo}`,
                    )
                    .join(" · ")}
                </Text>
              ) : data?.activeCycle ? (
                <Text style={[styles.cycleSub, { color: theme.brandDeep }]}>
                  {data.activeCycle.name} · Week {data.activeCycle.weekNo}
                </Text>
              ) : null}
            </View>

            <View style={styles.navRight}>
              <DatePickerButton
                value={selectedDate !== todayStr ? selectedDate : undefined}
                onChange={jumpToDate}
                placeholder="Date"
                markedDates={markedDates}
              />
              {hasFilterOptions ? (
                <Pressable
                  onPress={() => setFilterOpen(true)}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor:
                        activeFilterCount > 0
                          ? theme.brandPrimary
                          : theme.canvas,
                    },
                  ]}
                >
                  <SlidersHorizontal
                    size={15}
                    color={
                      activeFilterCount > 0
                        ? theme.onBrandPrimary
                        : theme.text
                    }
                  />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => shiftWeek(7)}
                style={[styles.iconBtn, { backgroundColor: theme.canvas }]}
              >
                <ChevronRight size={17} color={theme.text} />
              </Pressable>
            </View>
          </View>

          <View style={styles.daysRow}>
            {weekDays.map((day) => {
              const active = day.ymd === selectedDate;
              const isToday = day.ymd === todayStr;
              const hasClasses = (data?.sessions ?? []).some(
                (s) => s.date === day.ymd,
              );
              return (
                <Pressable
                  key={day.ymd}
                  onPress={() => setSelectedDate(day.ymd)}
                  style={[
                    styles.dayPill,
                    {
                      backgroundColor: active
                        ? theme.brandPrimary
                        : isToday
                          ? theme.brandSoft
                          : "transparent",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayName,
                      {
                        color: active
                          ? theme.onBrandPrimary
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {day.dayName}
                  </Text>
                  <Text
                    style={[
                      styles.dayNum,
                      {
                        color: active
                          ? theme.onBrandPrimary
                          : isToday
                            ? theme.brandDeep
                            : theme.text,
                      },
                    ]}
                  >
                    {day.dayNum}
                  </Text>
                  <View
                    style={[
                      styles.classDot,
                      {
                        opacity: hasClasses ? 1 : 0,
                        backgroundColor: active
                          ? theme.onBrandPrimary
                          : theme.brandPrimary,
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Day Heading & Active Filter Summary */}
        <View style={styles.daySubRow}>
          <Text style={[styles.dayHeading, { color: theme.text }]}>
            {selectedDate === todayStr
              ? `Today · ${formatReadableDate(selectedDate)}`
              : formatReadableDate(selectedDate)}
          </Text>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {selectedDate !== todayStr ? (
              <Pressable
                onPress={() => jumpToDate(undefined)}
                style={[
                  styles.smallChip,
                  { backgroundColor: theme.brandSoft },
                ]}
              >
                <Text style={[styles.smallChipText, { color: theme.brandDeep }]}>
                  Today
                </Text>
              </Pressable>
            ) : null}

            {activeFilterCount > 0 ? (
              <Pressable
                onPress={() => {
                  setStdFilter("ALL");
                  setBatchFilter("ALL");
                }}
                style={[
                  styles.smallChip,
                  { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.brandBorder },
                ]}
              >
                <Text style={[styles.smallChipText, { color: theme.textSecondary }]}>
                  {[activeStdName, activeBatchName].filter(Boolean).join(" · ")}{" "}
                  ✕
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      {isLoading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.brandPrimary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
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
          {dayHolidays.map((h) => (
            <View
              key={h.id}
              style={[styles.holidayCard, { backgroundColor: theme.warningBg }]}
            >
              <Sparkles size={15} color={theme.warningText} />
              <Text style={[styles.holidayText, { color: theme.warningText }]}>
                {h.entryType}: {h.name}
              </Text>
            </View>
          ))}

          {daySessions.length === 0 ? (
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
                No lectures scheduled
              </Text>
              <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                {activeFilterCount > 0
                  ? "No lectures match your active Standard/Batch filter."
                  : "Pick another day in the week strip above."}
              </Text>
            </View>
          ) : (
            <View style={styles.timelineList}>
              {daySessions.map((s) => {
                const isCancelled = s.sessionStatus === "CANCELLED";
                const accentColor = isCancelled
                  ? theme.dangerText
                  : s.isSubmitted
                    ? theme.successText
                    : theme.brandPrimary;
                const badgeBg = isCancelled
                  ? theme.dangerBg
                  : s.isSubmitted
                    ? theme.successBg
                    : theme.warningBg;
                const badgeText = isCancelled
                  ? theme.dangerText
                  : s.isSubmitted
                    ? theme.successText
                    : theme.warningText;

                return (
                  <Pressable
                    key={s.sessionId}
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/class-pad/[sessionId]",
                        params: { sessionId: s.sessionId },
                      })
                    }
                    style={({ pressed }) => [
                      styles.timelineRow,
                      { opacity: pressed ? 0.9 : 1 },
                    ]}
                  >
                    {/* Left Time Column */}
                    <View style={styles.timeCol}>
                      <Text style={[styles.startTime, { color: theme.text }]}>
                        {s.startTime}
                      </Text>
                      <Text
                        style={[styles.endTime, { color: theme.textMuted }]}
                      >
                        {s.endTime}
                      </Text>
                    </View>

                    {/* Accent Bar + Lecture Card */}
                    <View
                      style={[
                        styles.lectureCard,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.brandBorder,
                          borderLeftColor: accentColor,
                        },
                      ]}
                    >
                      <View style={styles.cardTop}>
                        <Text
                          numberOfLines={1}
                          style={[styles.subject, { color: theme.text }]}
                        >
                          {s.subjectName}
                        </Text>

                        <View
                          style={[
                            styles.statusPill,
                            { backgroundColor: badgeBg },
                          ]}
                        >
                          {s.isLocked ? (
                            <Lock size={10} color={badgeText} />
                          ) : null}
                          <Text
                            style={[styles.statusText, { color: badgeText }]}
                          >
                            {isCancelled
                              ? "Cancelled"
                              : s.isSubmitted
                                ? "Submitted"
                                : "Pending"}
                          </Text>
                        </View>
                      </View>

                      <Text
                        numberOfLines={1}
                        style={[styles.batches, { color: theme.brandDeep }]}
                      >
                        {s.standardName} · {s.batchNames.join(", ")}
                      </Text>

                      {s.substituteForName || s.isInchargeOnly ? (
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          {s.substituteForName ? (
                            <View
                              style={{
                                backgroundColor: theme.brandSoft,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: 999,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: "700",
                                  color: theme.brandPrimary,
                                }}
                              >
                                Sub for {s.substituteForName}
                              </Text>
                            </View>
                          ) : null}
                          {s.isInchargeOnly ? (
                            <View
                              style={{
                                backgroundColor: "#EEF2FF",
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: 999,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: "700",
                                  color: "#4338CA",
                                }}
                              >
                                Incharge View
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ) : null}

                      <View style={styles.cardBottom}>
                        <View style={styles.locRow}>
                          <MapPin size={12} color={theme.textMuted} />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.locText,
                              { color: theme.textSecondary },
                            ]}
                          >
                            {s.classroomName} · {s.branchName}
                          </Text>
                        </View>

                        <ChevronRight size={15} color={theme.textMuted} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* Filter Bottom Sheet */}
      <Modal
        visible={filterOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterOpen(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setFilterOpen(false)}
        >
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>
                Filter Schedule
              </Text>
              <Pressable
                onPress={() => setFilterOpen(false)}
                style={[styles.closeBtn, { backgroundColor: theme.canvas }]}
              >
                <X size={18} color={theme.text} />
              </Pressable>
            </View>

            {(activeBrand?.assignedStandards.length ?? 0) > 1 ? (
              <View style={styles.filterGroup}>
                <Text style={[styles.filterLabel, { color: theme.textSecondary }]}>
                  Standard
                </Text>
                <View style={styles.wrapChips}>
                  <Pressable
                    onPress={() => handleSelectStandard("ALL")}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor:
                          stdFilter === "ALL"
                            ? theme.brandPrimary
                            : theme.canvas,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        {
                          color:
                            stdFilter === "ALL"
                              ? theme.onBrandPrimary
                              : theme.text,
                        },
                      ]}
                    >
                      All Standards
                    </Text>
                  </Pressable>
                  {activeBrand!.assignedStandards.map((st) => {
                    const active = stdFilter === st.id;
                    return (
                      <Pressable
                        key={st.id}
                        onPress={() =>
                          handleSelectStandard(active ? "ALL" : st.id)
                        }
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor: active
                              ? theme.brandPrimary
                              : theme.canvas,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            {
                              color: active
                                ? theme.onBrandPrimary
                                : theme.text,
                            },
                          ]}
                        >
                          {st.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {visibleBatches.length > 0 ? (
              <View style={styles.filterGroup}>
                <Text style={[styles.filterLabel, { color: theme.textSecondary }]}>
                  Batch{activeStdName ? ` (${activeStdName})` : ""}
                </Text>
                <View style={styles.wrapChips}>
                  <Pressable
                    onPress={() => setBatchFilter("ALL")}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor:
                          batchFilter === "ALL"
                            ? theme.brandDeep
                            : theme.canvas,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        {
                          color:
                            batchFilter === "ALL" ? "#FFFFFF" : theme.text,
                        },
                      ]}
                    >
                      All Batches
                    </Text>
                  </Pressable>
                  {visibleBatches.map((bt) => {
                    const active = batchFilter === bt.id;
                    return (
                      <Pressable
                        key={bt.id}
                        onPress={() => setBatchFilter(active ? "ALL" : bt.id)}
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor: active
                              ? theme.brandDeep
                              : theme.canvas,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            { color: active ? "#FFFFFF" : theme.text },
                          ]}
                        >
                          {bt.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.sheetActions}>
              <Pressable
                onPress={() => {
                  setStdFilter("ALL");
                  setBatchFilter("ALL");
                }}
                style={[styles.resetBtn, { borderColor: theme.brandBorder }]}
              >
                <Text
                  style={[styles.resetBtnText, { color: theme.textSecondary }]}
                >
                  Reset
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setFilterOpen(false)}
                style={[
                  styles.applyBtn,
                  { backgroundColor: theme.brandPrimary },
                ]}
              >
                <Text
                  style={[
                    styles.applyBtnText,
                    { color: theme.onBrandPrimary },
                  ]}
                >
                  Done
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  topSection: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 10,
  },
  calendarCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  weekNav: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  navRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  weekRange: { fontSize: 14, fontWeight: "800" },
  cycleSub: { fontSize: 11, fontWeight: "700", marginTop: 1 },
  daysRow: {
    flexDirection: "row",
    gap: 4,
  },
  dayPill: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 7,
    borderRadius: 14,
    gap: 3,
  },
  dayName: { fontSize: 10.5, fontWeight: "700" },
  dayNum: { fontSize: 14.5, fontWeight: "800" },
  classDot: { width: 5, height: 5, borderRadius: 2.5 },
  daySubRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  dayHeading: { fontSize: 15, fontWeight: "800" },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  smallChipText: { fontSize: 11.5, fontWeight: "700" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 116,
    gap: 10,
  },
  holidayCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
  },
  holidayText: { fontSize: 12.5, fontWeight: "700", flex: 1 },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: "700" },
  emptySub: { fontSize: 13, textAlign: "center", lineHeight: 18 },
  timelineList: { gap: 10 },
  timelineRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  timeCol: {
    width: 48,
    paddingTop: 14,
    alignItems: "flex-end",
  },
  startTime: { fontSize: 13, fontWeight: "800" },
  endTime: { fontSize: 11, fontWeight: "600", marginTop: 2 },
  lectureCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 13,
    gap: 5,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  subject: { flex: 1, fontSize: 15, fontWeight: "800" },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: { fontSize: 10.5, fontWeight: "700" },
  batches: { fontSize: 12.5, fontWeight: "700" },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  locRow: { flexDirection: "row", alignItems: "center", gap: 4, flex: 1 },
  locText: { fontSize: 11.5, fontWeight: "500" },
  attMini: { fontSize: 11.5, fontWeight: "700" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    gap: 16,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitle: { fontSize: 17, fontWeight: "800" },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  filterGroup: { gap: 8 },
  filterLabel: { fontSize: 12.5, fontWeight: "700" },
  wrapChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  filterChipText: { fontSize: 12.5, fontWeight: "700" },
  sheetActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  resetBtn: {
    flex: 0.35,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  resetBtnText: { fontSize: 13.5, fontWeight: "700" },
  applyBtn: {
    flex: 0.65,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  applyBtnText: { fontSize: 14, fontWeight: "800" },
});
