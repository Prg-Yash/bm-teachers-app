import { CheckCheck, CheckSquare, Search, X } from "lucide-react-native";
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
import {
  useClassPadDetail,
  useSaveLectureHomework,
} from "@/lib/query/hooks";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";
import type { ClassPadStudentRow, HomeworkCode } from "@/types/teacher";

const HW_OPTIONS: Array<{ code: HomeworkCode; label: string }> = [
  { code: "COMPLETE", label: "Done" },
  { code: "INCOMPLETE", label: "Partial" },
  { code: "PENDING", label: "Pending" },
  { code: "NA", label: "N/A" },
];

export function QuickHomeworkCheckModal({
  visible,
  sessionId,
  onClose,
}: {
  visible: boolean;
  sessionId: string | null;
  onClose: () => void;
}) {
  const theme = useTeacherTheme();
  const detailQuery = useClassPadDetail(visible && sessionId ? sessionId : "");
  const saveHw = useSaveLectureHomework();

  const [rows, setRows] = useState<ClassPadStudentRow[]>([]);
  const [search, setSearch] = useState("");
  const [pendingOnly, setPendingOnly] = useState(false);

  useEffect(() => {
    if (detailQuery.data?.students) {
      setRows(detailQuery.data.students);
    }
  }, [detailQuery.data?.students]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (
        pendingOnly &&
        r.homeworkStatus !== "PENDING" &&
        r.homeworkStatus !== "INCOMPLETE"
      ) {
        return false;
      }
      if (!q) return true;
      return `${r.fullName} ${r.rollNo ?? ""} ${r.grNo ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, search, pendingOnly]);

  const counts = useMemo(() => {
    const done = rows.filter((r) => r.homeworkStatus === "COMPLETE").length;
    const partial = rows.filter((r) => r.homeworkStatus === "INCOMPLETE").length;
    const pending = rows.filter((r) => r.homeworkStatus === "PENDING").length;
    return { done, partial, pending, total: rows.length };
  }, [rows]);

  const updateRow = (
    enrollmentId: string,
    patch: Partial<ClassPadStudentRow>,
  ) => {
    setRows((prev) =>
      prev.map((r) =>
        r.enrollmentId === enrollmentId ? { ...r, ...patch } : r,
      ),
    );
  };

  const handleSave = async () => {
    if (!detailQuery.data || !sessionId) return;
    try {
      await saveHw.mutateAsync({
        sessionId,
        taughtSubTopicIds: detailQuery.data.log.taughtSubTopicIds ?? [],
        homeworkTitle: detailQuery.data.log.homeworkTitle?.trim() || null,
        homeworkDueDate: detailQuery.data.log.homeworkDueDate ?? null,
        records: rows.map((r) => ({
          enrollmentId: r.enrollmentId,
          homeworkStatus: r.homeworkStatus,
          homeworkRemark: r.homeworkRemark ?? null,
        })),
      });
      Alert.alert("Homework Updated", "Previous lecture homework check saved.");
      onClose();
    } catch (err) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not save homework check.",
      );
    }
  };

  const detail = detailQuery.data;

  return (
    <Modal
      visible={visible && Boolean(sessionId)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, borderColor: theme.brandBorder },
          ]}
        >
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>
                Quick Homework Check
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.sub, { color: theme.textSecondary }]}
              >
                {detail
                  ? `${detail.session.subjectName} · ${detail.session.sessionDate}`
                  : "Loading lecture..."}
              </Text>
              {detail?.log.homeworkTitle ? (
                <Text
                  numberOfLines={2}
                  style={[styles.hwLabel, { color: theme.brandDeep }]}
                >
                  HW: {detail.log.homeworkTitle}
                  {detail.log.homeworkDueDate
                    ? ` (Due ${detail.log.homeworkDueDate})`
                    : ""}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.canvas }]}
            >
              <X size={18} color={theme.text} />
            </Pressable>
          </View>

          {detailQuery.isLoading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator color={theme.brandPrimary} />
            </View>
          ) : (
            <>
              <View style={styles.toolbar}>
                <View
                  style={[
                    styles.searchBox,
                    {
                      backgroundColor: theme.canvas,
                      borderColor: theme.brandBorder,
                    },
                  ]}
                >
                  <Search size={14} color={theme.textMuted} />
                  <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Search student..."
                    placeholderTextColor={theme.textMuted}
                    style={[styles.searchInput, { color: theme.text }]}
                  />
                </View>

                <Pressable
                  onPress={() => setPendingOnly((p) => !p)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: pendingOnly
                        ? theme.warningBg
                        : theme.canvas,
                      borderColor: pendingOnly
                        ? theme.warningText
                        : theme.brandBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      {
                        color: pendingOnly
                          ? theme.warningText
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    Pending ({counts.pending + counts.partial})
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    setRows((prev) =>
                      prev.map((r) => ({ ...r, homeworkStatus: "COMPLETE" })),
                    )
                  }
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: theme.successBg,
                      borderColor: "rgba(5, 150, 105, 0.25)",
                    },
                  ]}
                >
                  <CheckCheck size={13} color={theme.successText} />
                  <Text
                    style={[styles.filterText, { color: theme.successText }]}
                  >
                    All Done
                  </Text>
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 380 }}>
                <View style={{ gap: 8 }}>
                  {filteredRows.map((st) => (
                    <View
                      key={st.enrollmentId}
                      style={[
                        styles.rowCard,
                        {
                          backgroundColor: theme.canvas,
                          borderColor: theme.brandBorder,
                        },
                      ]}
                    >
                      <Text style={[styles.stName, { color: theme.text }]}>
                        {st.fullName}
                        {st.rollNo ? ` (Roll ${st.rollNo})` : ""}
                      </Text>
                      <View style={styles.pillRow}>
                        {HW_OPTIONS.map((opt) => {
                          const active = st.homeworkStatus === opt.code;
                          return (
                            <Pressable
                              key={opt.code}
                              onPress={() =>
                                updateRow(st.enrollmentId, {
                                  homeworkStatus: opt.code,
                                })
                              }
                              style={[
                                styles.hwPill,
                                {
                                  backgroundColor: active
                                    ? opt.code === "COMPLETE"
                                      ? theme.successText
                                      : opt.code === "PENDING"
                                        ? theme.dangerText
                                        : opt.code === "INCOMPLETE"
                                          ? theme.warningText
                                          : theme.textSecondary
                                    : theme.surface,
                                  borderColor: theme.brandBorder,
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: "700",
                                  color: active
                                    ? "#FFFFFF"
                                    : theme.textSecondary,
                                }}
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <TextInput
                        value={st.homeworkRemark ?? ""}
                        onChangeText={(txt) =>
                          updateRow(st.enrollmentId, {
                            homeworkRemark: txt.trim() ? txt : null,
                          })
                        }
                        placeholder="Optional HW note..."
                        placeholderTextColor={theme.textMuted}
                        style={[
                          styles.noteInput,
                          {
                            backgroundColor: theme.surface,
                            color: theme.text,
                            borderColor: theme.brandBorder,
                          },
                        ]}
                      />
                    </View>
                  ))}
                </View>
              </ScrollView>

              <Pressable
                disabled={saveHw.isPending}
                onPress={handleSave}
                style={[
                  styles.saveBtn,
                  { backgroundColor: theme.brandPrimary },
                ]}
              >
                {saveHw.isPending ? (
                  <ActivityIndicator color={theme.onBrandPrimary} />
                ) : (
                  <View style={styles.saveInner}>
                    <CheckSquare size={16} color={theme.onBrandPrimary} />
                    <Text
                      style={[
                        styles.saveText,
                        { color: theme.onBrandPrimary },
                      ]}
                    >
                      Save HW Check ({counts.done}/{counts.total} Done)
                    </Text>
                  </View>
                )}
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.48)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  title: { fontSize: 17, fontWeight: "800" },
  sub: { fontSize: 12, fontWeight: "500", marginTop: 2 },
  hwLabel: { fontSize: 12.5, fontWeight: "700", marginTop: 4 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  loaderBox: { paddingVertical: 40, alignItems: "center" },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  searchBox: {
    flex: 1,
    minWidth: 140,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 36,
  },
  searchInput: { flex: 1, fontSize: 12.5, paddingVertical: 0 },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    height: 36,
  },
  filterText: { fontSize: 11.5, fontWeight: "700" },
  rowCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
    gap: 7,
  },
  stName: { fontSize: 13.5, fontWeight: "700" },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  hwPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    borderWidth: 1,
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    height: 34,
    fontSize: 12,
  },
  saveBtn: {
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  saveInner: { flexDirection: "row", alignItems: "center", gap: 8 },
  saveText: { fontSize: 14, fontWeight: "800" },
});
