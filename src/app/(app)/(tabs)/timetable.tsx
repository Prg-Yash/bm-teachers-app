import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  MapPin,
  Sparkles,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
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

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function TeacherTimetableScreen() {
  const theme = useTeacherTheme();
  const activeBrand = useTeacherAuthStore((s) =>
    s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const todayStr = useMemo(() => formatYMD(new Date()), []);
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => formatYMD(new Date()));
  const [stdFilter, setStdFilter] = useState<string>("ALL");
  const [batchFilter, setBatchFilter] = useState<string>("ALL");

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

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.35, 0.72]}
      style={{ flex: 1 }}
    >
      <BrandHeader title="Schedule & Class Pad" />

      {/* Week Strip + Date Picker */}
      <View style={styles.weekContainer}>
        <View style={styles.weekNav}>
          <Pressable
            onPress={() => shiftWeek(-7)}
            style={[styles.navArrow, { backgroundColor: theme.surfaceTranslucent }]}
          >
            <ChevronLeft size={18} color={theme.text} />
          </Pressable>
          <View style={{ alignItems: "center" }}>
            <Text style={[styles.weekRange, { color: theme.text }]}>
              {fromDate} – {toDate}
            </Text>
            {data?.activeCycle ? (
              <Text
                style={[styles.cycleSubText, { color: theme.brandDeep }]}
              >
                {data.activeCycle.name} • Week {data.activeCycle.weekNo}
              </Text>
            ) : null}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <DatePickerButton
              value={selectedDate !== todayStr ? selectedDate : undefined}
              onChange={jumpToDate}
              placeholder="Date"
              markedDates={markedDates}
            />
            <Pressable
              onPress={() => shiftWeek(7)}
              style={[
                styles.navArrow,
                { backgroundColor: theme.surfaceTranslucent },
              ]}
            >
              <ChevronRight size={18} color={theme.text} />
            </Pressable>
          </View>
        </View>

        <View style={styles.daysRow}>
          {weekDays.map((day) => {
            const active = day.ymd === selectedDate;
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
                      : theme.surfaceTranslucent,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayName,
                    {
                      color: active ? theme.onBrandPrimary : theme.textSecondary,
                    },
                  ]}
                >
                  {day.dayName}
                </Text>
                <Text
                  style={[
                    styles.dayNum,
                    { color: active ? theme.onBrandPrimary : theme.text },
                  ]}
                >
                  {day.dayNum}
                </Text>
                {hasClasses ? (
                  <View
                    style={[
                      styles.classDot,
                      {
                        backgroundColor: active
                          ? theme.onBrandPrimary
                          : theme.brandPrimary,
                      },
                    ]}
                  />
                ) : (
                  <View style={{ height: 5 }} />
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Multi-Standard & Batch Filter Pills */}
        {(activeBrand?.assignedStandards.length ?? 0) > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ gap: 6 }}
          >
            <Pressable
              onPress={() => setStdFilter("ALL")}
              style={[
                styles.filterPill,
                {
                  backgroundColor:
                    stdFilter === "ALL"
                      ? theme.brandPrimary
                      : theme.surfaceTranslucent,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  {
                    color:
                      stdFilter === "ALL" ? theme.onBrandPrimary : theme.text,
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
                  onPress={() => setStdFilter(active ? "ALL" : st.id)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active
                        ? theme.brandPrimary
                        : theme.surfaceTranslucent,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      {
                        color: active ? theme.onBrandPrimary : theme.text,
                      },
                    ]}
                  >
                    {st.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {(activeBrand?.assignedBatches.length ?? 0) > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ gap: 6 }}
          >
            <Pressable
              onPress={() => setBatchFilter("ALL")}
              style={[
                styles.filterPill,
                {
                  backgroundColor:
                    batchFilter === "ALL"
                      ? theme.text
                      : theme.surfaceTranslucent,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: batchFilter === "ALL" ? "#FFFFFF" : theme.text },
                ]}
              >
                All Batches
              </Text>
            </Pressable>
            {activeBrand!.assignedBatches.map((bt) => {
              const active = batchFilter === bt.id;
              return (
                <Pressable
                  key={bt.id}
                  onPress={() => setBatchFilter(active ? "ALL" : bt.id)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active
                        ? theme.text
                        : theme.surfaceTranslucent,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      { color: active ? "#FFFFFF" : theme.text },
                    ]}
                  >
                    {bt.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {isLoading && !data ? (
        <View style={{ flex: 1, justifyContent: "center" }}>
          <ActivityIndicator size="large" color={theme.brandPrimary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
              }}
            />
          }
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
                  backgroundColor: theme.surfaceTranslucent,
                  borderColor: theme.brandBorder,
                },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No lectures on {selectedDate}
              </Text>
              <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                Select another date or adjust your Standard/Batch filters.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {daySessions.map((s) => (
                <Pressable
                  key={s.sessionId}
                  onPress={() =>
                    router.push({
                      pathname: "/(app)/class-pad/[sessionId]",
                      params: { sessionId: s.sessionId },
                    })
                  }
                  style={[
                    styles.card,
                    {
                      backgroundColor: theme.surfaceTranslucent,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.subject, { color: theme.text }]}>
                        {s.subjectName}
                      </Text>
                      <Text
                        style={[
                          styles.batches,
                          { color: theme.brandPrimary },
                        ]}
                      >
                        {s.standardName} • {s.batchNames.join(", ")} •{" "}
                        {s.branchName}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor:
                            s.sessionStatus === "CANCELLED"
                              ? theme.dangerBg
                              : s.isSubmitted
                                ? theme.successBg
                                : theme.warningBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          {
                            color:
                              s.sessionStatus === "CANCELLED"
                                ? theme.dangerText
                                : s.isSubmitted
                                  ? theme.successText
                                  : theme.warningText,
                          },
                        ]}
                      >
                        {s.sessionStatus === "CANCELLED"
                          ? "CANCELLED"
                          : s.isSubmitted
                            ? "SUBMITTED"
                            : "PENDING"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <Clock size={13} color={theme.textSecondary} />
                    <Text
                      style={[styles.metaText, { color: theme.textSecondary }]}
                    >
                      {s.startTime} – {s.endTime}
                    </Text>
                    <MapPin size={13} color={theme.textSecondary} />
                    <Text
                      style={[styles.metaText, { color: theme.textSecondary }]}
                    >
                      {s.classroomName}
                    </Text>
                  </View>

                  {s.substituteForName ? (
                    <Text
                      style={[styles.subNote, { color: theme.brandPrimary }]}
                    >
                      Substitute for {s.substituteForName}
                    </Text>
                  ) : null}

                  {s.isInchargeOnly ? (
                    <Text
                      style={[styles.subNote, { color: theme.textSecondary }]}
                    >
                      Visible via Class Incharge access
                    </Text>
                  ) : null}

                  {s.isLocked ? (
                    <View style={styles.lockRow}>
                      <Lock size={12} color={theme.textMuted} />
                      <Text style={[styles.lockText, { color: theme.textMuted }]}>
                        {s.lockReason || "Locked"}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  weekContainer: {
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 10,
  },
  weekNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  weekRange: { fontSize: 13, fontWeight: "700" },
  cycleSubText: { fontSize: 11, fontWeight: "700" },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  dayPill: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: 16,
    gap: 3,
  },
  dayName: { fontSize: 11, fontWeight: "600" },
  dayNum: { fontSize: 15, fontWeight: "800" },
  classDot: { width: 5, height: 5, borderRadius: 2.5 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  filterText: { fontSize: 12, fontWeight: "700" },
  scrollContent: {
    padding: 18,
    paddingBottom: 112,
    gap: 10,
  },
  holidayCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 14,
  },
  holidayText: { fontSize: 13, fontWeight: "700" },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    alignItems: "center",
    gap: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700" },
  emptySub: { fontSize: 12, textAlign: "center" },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 7,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  subject: { fontSize: 16, fontWeight: "700" },
  batches: { fontSize: 12, fontWeight: "700", marginTop: 2 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: "800" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 12, fontWeight: "500", marginRight: 8 },
  subNote: { fontSize: 11, fontWeight: "700" },
  lockRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  lockText: { fontSize: 11, fontWeight: "600" },
});
