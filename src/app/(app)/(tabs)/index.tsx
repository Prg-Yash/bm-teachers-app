import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Clock,
  MapPin,
  Sparkles,
} from "lucide-react-native";
import React from "react";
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
import { useTeacherDashboard } from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import { useTeacherAuthStore } from "@/store/authStore";

export default function TeacherHomeScreen() {
  const theme = useTeacherTheme();
  const user = useTeacherAuthStore((s) => s.user);
  const activeBrand = useTeacherAuthStore((s) =>
    s.brands.find((b) => b.brandId === s.activeBrandId) ?? s.brands[0],
  );
  const { data, isLoading, isRefetching, refetch } = useTeacherDashboard();

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.35, 0.72]}
      style={{ flex: 1 }}
    >
      <BrandHeader
        title="Command Center"
        unreadCount={data?.unreadNotifications ?? 0}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
          />
        }
      >
        {/* Hero Status Card */}
        <LinearGradient
          colors={[theme.brandPrimary, theme.brandDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTop}>
            <View style={styles.heroBadge}>
              <Sparkles size={13} color={theme.brandPrimary} />
              <Text style={[styles.heroBadgeText, { color: theme.text }]}>
                {activeBrand?.facultyType || activeBrand?.role || "FACULTY"}
              </Text>
            </View>
            {(data?.activeCycles?.length ?? 0) > 0 ? (
              <View style={styles.cyclePillsWrap}>
                {data!.activeCycles!.map((c) => (
                  <View key={c.id} style={styles.cycleMiniPill}>
                    <Text
                      style={[
                        styles.heroYear,
                        { color: theme.onBrandPrimary },
                      ]}
                    >
                      {c.standardNames && c.standardNames.length > 0
                        ? `Std ${c.standardNames.join("/")}: `
                        : ""}
                      {c.name} · Wk {c.weekNo}
                    </Text>
                  </View>
                ))}
              </View>
            ) : data?.activeCycle ? (
              <Text style={[styles.heroYear, { color: theme.onBrandPrimary }]}>
                {data.activeCycle.name} · Wk {data.activeCycle.weekNo}
              </Text>
            ) : null}
          </View>

          <Text style={[styles.heroName, { color: theme.onBrandPrimary }]}>
            {activeBrand?.teacherName || user?.name || "Faculty"}
          </Text>
          <Text
            style={[
              styles.heroSub,
              { color: theme.onBrandPrimary, opacity: 0.9 },
            ]}
          >
            {data
              ? `${data.counts.todaySubmitted} of ${data.counts.todayLectures} lectures submitted today`
              : `${activeBrand?.name || "Active Brand"}`}
          </Text>
        </LinearGradient>

        {activeBrand?.visitingExpired ? (
          <View
            style={[
              styles.alertCard,
              { backgroundColor: theme.dangerBg, borderColor: theme.dangerText },
            ]}
          >
            <AlertCircle size={16} color={theme.dangerText} />
            <Text style={[styles.alertText, { color: theme.dangerText }]}>
              Visiting contract expired for {activeBrand.name}. Read-only mode.
            </Text>
          </View>
        ) : null}

        {/* Action Stat Tiles */}
        <View style={styles.gridRow}>
          <Pressable
            onPress={() => router.push("/(app)/(tabs)/timetable")}
            style={[
              styles.statCard,
              {
                backgroundColor: theme.surfaceTranslucent,
                borderColor: theme.brandBorder,
              },
            ]}
          >
            <Text style={[styles.statMicro, { color: theme.textSecondary }]}>
              Pending Class Pads
            </Text>
            <Text
              style={[
                styles.statNum,
                {
                  color:
                    (data?.counts.pendingClassPads ?? 0) > 0
                      ? theme.warningText
                      : theme.text,
                },
              ]}
            >
              {data?.counts.pendingClassPads ?? 0}
            </Text>
            <Text style={[styles.statHint, { color: theme.textMuted }]}>
              Last 48h window
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(app)/(tabs)/tests")}
            style={[
              styles.statCard,
              {
                backgroundColor: theme.surfaceTranslucent,
                borderColor: theme.brandBorder,
              },
            ]}
          >
            <Text style={[styles.statMicro, { color: theme.textSecondary }]}>
              Marks Pending
            </Text>
            <Text
              style={[
                styles.statNum,
                {
                  color:
                    (data?.counts.pendingMarksExams ?? 0) > 0
                      ? theme.brandPrimary
                      : theme.text,
                },
              ]}
            >
              {data?.counts.pendingMarksExams ?? 0}
            </Text>
            <Text style={[styles.statHint, { color: theme.textMuted }]}>
              {data?.counts.totalAssignedExams ?? 0} total exams
            </Text>
          </Pressable>
        </View>

        {/* Syllabus & Portion Progress */}
        <Pressable
          onPress={() => router.push("/(app)/syllabus" as never)}
          style={[
            styles.syllabusBanner,
            {
              backgroundColor: theme.surfaceTranslucent,
              borderColor: theme.brandBorder,
            },
          ]}
        >
          <View
            style={[
              styles.syllabusIconWrap,
              { backgroundColor: theme.brandSoft },
            ]}
          >
            <BookOpen size={18} color={theme.brandPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.syllabusTitle, { color: theme.text }]}>
              Syllabus &amp; Portion Progress
            </Text>
            <Text
              style={[styles.syllabusSub, { color: theme.textSecondary }]}
            >
              Track &amp; bulk-update chapter completion by batch
            </Text>
          </View>
          <ArrowRight size={16} color={theme.brandPrimary} />
        </Pressable>

        {/* Today's Lectures */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Today&apos;s Lectures
          </Text>
          <Pressable onPress={() => router.push("/(app)/(tabs)/timetable")}>
            <Text style={[styles.seeAll, { color: theme.brandPrimary }]}>
              Full Schedule
            </Text>
          </Pressable>
        </View>

        {isLoading && !data ? (
          <ActivityIndicator color={theme.brandPrimary} />
        ) : (data?.todaySessions ?? []).length === 0 ? (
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
              No lectures scheduled today
            </Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              Open Schedule to view upcoming days or other batches.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {data!.todaySessions.map((s) => (
              <Pressable
                key={s.sessionId}
                onPress={() =>
                  router.push({
                    pathname: "/(app)/class-pad/[sessionId]",
                    params: { sessionId: s.sessionId },
                  })
                }
                style={[
                  styles.lectureCard,
                  {
                    backgroundColor: theme.surfaceTranslucent,
                    borderColor: theme.brandBorder,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.lectureSub, { color: theme.text }]}>
                      {s.subjectName}
                    </Text>
                    <Text
                      style={[
                        styles.lectureBatches,
                        { color: theme.brandPrimary },
                      ]}
                    >
                      {s.standardName} • {s.batchNames.join(", ")}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: s.isSubmitted
                          ? theme.successBg
                          : theme.warningBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color: s.isSubmitted
                            ? theme.successText
                            : theme.warningText,
                        },
                      ]}
                    >
                      {s.isSubmitted ? "SUBMITTED" : "PENDING"}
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

                <View style={styles.ctaFooter}>
                  <Text style={[styles.ctaLabel, { color: theme.text }]}>
                    {s.isSubmitted
                      ? `Attendance: ${s.presentCount}/${s.totalEligibleCount} Present`
                      : "Tap to Mark Attendance & Class Pad"}
                  </Text>
                  <ArrowRight size={15} color={theme.brandPrimary} />
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {/* Today's Assigned Tests */}
        {(data?.todayTests ?? []).length > 0 ? (
          <View style={{ gap: 10 }}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Today&apos;s Tests
            </Text>
            {data!.todayTests.map((t) => (
              <Pressable
                key={t.paperId}
                onPress={() =>
                  router.push({
                    pathname: "/(app)/marks/[examId]",
                    params: { examId: t.examId },
                  })
                }
                style={[
                  styles.lectureCard,
                  {
                    backgroundColor: theme.surfaceTranslucent,
                    borderColor: theme.brandBorder,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.lectureSub, { color: theme.text }]}>
                      {t.examName} — {t.subjectName}
                    </Text>
                    <Text
                      style={[
                        styles.lectureBatches,
                        { color: theme.brandPrimary },
                      ]}
                    >
                      {t.standardName} • {t.batchNames.join(", ")}
                    </Text>
                  </View>
                  <ClipboardCheck size={18} color={theme.brandPrimary} />
                </View>
                <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                  Max Marks: {t.maxMarks} • Marks Entered: {t.enteredCount}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 112,
    gap: 14,
  },
  heroCard: {
    borderRadius: 26,
    padding: 20,
    gap: 8,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 6,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroBadgeText: { fontSize: 10, fontWeight: "800" },
  heroYear: { fontSize: 11, fontWeight: "700" },
  cyclePillsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 5,
    flex: 1,
  },
  cycleMiniPill: {
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  heroName: { fontSize: 22, fontWeight: "800", marginTop: 4 },
  heroSub: { fontSize: 13, fontWeight: "600" },
  alertCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  alertText: { fontSize: 12, fontWeight: "600", flex: 1 },
  gridRow: { flexDirection: "row", gap: 12 },
  statCard: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 4,
  },
  statMicro: { fontSize: 12, fontWeight: "600" },
  statNum: { fontSize: 28, fontWeight: "800", marginTop: 2 },
  statHint: { fontSize: 11, fontWeight: "500" },
  syllabusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  syllabusIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  syllabusTitle: { fontSize: 14, fontWeight: "800" },
  syllabusSub: { fontSize: 11, fontWeight: "500", marginTop: 1 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionTitle: { fontSize: 17, fontWeight: "800" },
  seeAll: { fontSize: 13, fontWeight: "700" },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    gap: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700" },
  emptySub: { fontSize: 12, textAlign: "center" },
  lectureCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  lectureSub: { fontSize: 16, fontWeight: "700" },
  lectureBatches: { fontSize: 12, fontWeight: "700", marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: "800" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 12, fontWeight: "500", marginRight: 8 },
  ctaFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(15,23,42,0.08)",
  },
  ctaLabel: { fontSize: 12, fontWeight: "700" },
});
