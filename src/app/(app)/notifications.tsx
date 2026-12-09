import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ArrowLeft, Bell, CheckCheck } from "lucide-react-native";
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
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useMarkAllTeacherNotificationsRead,
  useMarkTeacherNotificationRead,
  useTeacherNotifications,
} from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import type { TeacherNotificationItem } from "@/types/teacher";

function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function TeacherNotificationsScreen() {
  const theme = useTeacherTheme();
  const { data, isLoading, isRefetching, refetch } = useTeacherNotifications();
  const markRead = useMarkTeacherNotificationRead();
  const markAllRead = useMarkAllTeacherNotificationsRead();

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const handlePressItem = (item: TeacherNotificationItem) => {
    if (!item.isRead) {
      markRead.mutate(item.id);
    }
    const payload = item.data ?? {};
    if (typeof payload.sessionId === "string" && payload.sessionId) {
      router.push(`/(app)/class-pad/${payload.sessionId}`);
    } else if (typeof payload.examId === "string" && payload.examId) {
      router.push(`/(app)/marks/${payload.examId}`);
    }
  };

  return (
    <LinearGradient
      colors={[theme.gradientTop, theme.gradientMid, theme.canvas]}
      locations={[0, 0.3, 0.72]}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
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
              Notifications
            </Text>
            <Text style={[styles.headerSub, { color: theme.textSecondary }]}>
              {unreadCount > 0
                ? `${unreadCount} unread alert${unreadCount === 1 ? "" : "s"}`
                : "All caught up"}
            </Text>
          </View>

          {unreadCount > 0 ? (
            <Pressable
              disabled={markAllRead.isPending}
              onPress={() => markAllRead.mutate()}
              style={[
                styles.markAllBtn,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.brandBorder,
                },
              ]}
            >
              <CheckCheck size={14} color={theme.brandDeep} />
              <Text style={[styles.markAllText, { color: theme.brandDeep }]}>
                Read All
              </Text>
            </Pressable>
          ) : null}
        </View>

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
          {isLoading ? (
            <View style={styles.center}>
              <ActivityIndicator color={theme.brandPrimary} />
            </View>
          ) : notifications.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.brandBorder,
                },
              ]}
            >
              <Bell size={32} color={theme.brandPrimary} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No notifications yet
              </Text>
              <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                Lecture reminders, 48-hour Class Pad lock warnings, and exam
                schedules will appear here.
              </Text>
            </View>
          ) : (
            notifications.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => handlePressItem(item)}
                style={[
                  styles.card,
                  {
                    backgroundColor: item.isRead
                      ? theme.surface
                      : theme.surfaceTranslucent,
                    borderColor: item.isRead
                      ? theme.brandBorder
                      : theme.brandPrimary,
                  },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.brandTag}>
                    <View
                      style={[
                        styles.brandDot,
                        { backgroundColor: item.brand.primaryColor },
                      ]}
                    />
                    <Text
                      style={[
                        styles.brandName,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {item.brand.name}
                    </Text>
                  </View>

                  <View style={styles.timeWrap}>
                    {!item.isRead ? (
                      <View
                        style={[
                          styles.unreadDot,
                          { backgroundColor: theme.brandPrimary },
                        ]}
                      />
                    ) : null}
                    <Text style={[styles.timeText, { color: theme.textMuted }]}>
                      {formatTimeAgo(item.createdAt)}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.title, { color: theme.text }]}>
                  {item.title}
                </Text>
                <Text style={[styles.body, { color: theme.textSecondary }]}>
                  {item.body}
                </Text>
              </Pressable>
            ))
          )}
        </ScrollView>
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
  markAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  markAllText: { fontSize: 12, fontWeight: "700" },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 32,
    gap: 10,
  },
  center: { paddingVertical: 48, alignItems: "center" },
  emptyCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    gap: 10,
    marginTop: 16,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  emptySub: { fontSize: 13, textAlign: "center", lineHeight: 19 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 6,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandTag: { flexDirection: "row", alignItems: "center", gap: 6 },
  brandDot: { width: 8, height: 8, borderRadius: 4 },
  brandName: { fontSize: 11.5, fontWeight: "700" },
  timeWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  timeText: { fontSize: 11.5, fontWeight: "600" },
  title: { fontSize: 14.5, fontWeight: "700" },
  body: { fontSize: 13, lineHeight: 18.5 },
});
