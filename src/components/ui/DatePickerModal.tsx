import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTeacherTheme } from "@/lib/theme/BrandThemeProvider";

export type DateDotTone = "brand" | "danger" | "success";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatYMD(year: number, monthIdx: number, day: number): string {
  return `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function DatePickerButton({
  value,
  onChange,
  placeholder = "Date",
  markedDates,
}: {
  value?: string;
  onChange: (dateStr: string | undefined) => void;
  placeholder?: string;
  markedDates?: Record<string, DateDotTone>;
}) {
  const theme = useTeacherTheme();
  const [open, setOpen] = useState(false);

  const initialDate = useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split("-").map(Number);
      return { year: y, monthIdx: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), monthIdx: now.getMonth() };
  }, [value]);

  const [cursor, setCursor] = useState(initialDate);

  const todayStr = useMemo(() => {
    const now = new Date();
    return formatYMD(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const cells = useMemo(() => {
    const firstDay = new Date(cursor.year, cursor.monthIdx, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(cursor.year, cursor.monthIdx + 1, 0).getDate();

    const list: Array<{ day: number | null; ymd?: string }> = [];
    for (let i = 0; i < startOffset; i++) list.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ day: d, ymd: formatYMD(cursor.year, cursor.monthIdx, d) });
    }
    return list;
  }, [cursor]);

  const shiftMonth = (delta: number) => {
    const d = new Date(cursor.year, cursor.monthIdx + delta, 1);
    setCursor({ year: d.getFullYear(), monthIdx: d.getMonth() });
  };

  return (
    <>
      <View style={styles.btnGroup}>
        <Pressable
          onPress={() => {
            setCursor(initialDate);
            setOpen(true);
          }}
          style={[
            styles.triggerBtn,
            {
              backgroundColor: value ? theme.brandSoft : theme.surface,
              borderColor: value ? theme.brandPrimary : theme.brandBorder,
            },
          ]}
        >
          <Calendar
            size={14}
            color={value ? theme.brandPrimary : theme.textSecondary}
          />
          <Text
            style={[
              styles.triggerText,
              { color: value ? theme.brandPrimary : theme.text },
            ]}
          >
            {value || placeholder}
          </Text>
        </Pressable>

        {value ? (
          <Pressable
            onPress={() => onChange(undefined)}
            style={[
              styles.clearChip,
              { backgroundColor: theme.surface, borderColor: theme.brandBorder },
            ]}
          >
            <X size={13} color={theme.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      <Modal
        visible={open}
        animationType="slide"
        transparent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>
                Select Date
              </Text>
              <Pressable
                onPress={() => setOpen(false)}
                style={[styles.closeBtn, { backgroundColor: theme.canvas }]}
              >
                <X size={18} color={theme.text} />
              </Pressable>
            </View>

            <View style={styles.monthStepper}>
              <Pressable
                onPress={() => shiftMonth(-1)}
                style={[styles.stepBtn, { backgroundColor: theme.canvas }]}
              >
                <ChevronLeft size={18} color={theme.text} />
              </Pressable>
              <Text style={[styles.monthTitle, { color: theme.text }]}>
                {MONTH_NAMES[cursor.monthIdx]} {cursor.year}
              </Text>
              <Pressable
                onPress={() => shiftMonth(1)}
                style={[styles.stepBtn, { backgroundColor: theme.canvas }]}
              >
                <ChevronRight size={18} color={theme.text} />
              </Pressable>
            </View>

            <View style={styles.weekHeader}>
              {WEEKDAYS.map((w) => (
                <Text
                  key={w}
                  style={[styles.weekLabel, { color: theme.textMuted }]}
                >
                  {w}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {cells.map((cell, idx) => {
                if (!cell.day || !cell.ymd) {
                  return <View key={`empty-${idx}`} style={styles.cell} />;
                }
                const isSelected = cell.ymd === value;
                const isToday = cell.ymd === todayStr;
                const dotTone = markedDates?.[cell.ymd];
                const dotColor =
                  dotTone === "danger"
                    ? theme.dangerText
                    : dotTone === "success"
                      ? theme.successText
                      : theme.brandPrimary;

                return (
                  <Pressable
                    key={cell.ymd}
                    onPress={() => {
                      onChange(cell.ymd);
                      setOpen(false);
                    }}
                    style={[
                      styles.cell,
                      isSelected && {
                        backgroundColor: theme.brandPrimary,
                        borderRadius: 14,
                      },
                      !isSelected &&
                        isToday && {
                          backgroundColor: theme.brandSoft,
                          borderRadius: 14,
                        },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cellNum,
                        {
                          color: isSelected
                            ? theme.onBrandPrimary
                            : isToday
                              ? theme.brandPrimary
                              : theme.text,
                        },
                      ]}
                    >
                      {cell.day}
                    </Text>
                    {dotTone ? (
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: isSelected
                              ? theme.onBrandPrimary
                              : dotColor,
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

            <View style={styles.footerRow}>
              <Pressable
                onPress={() => {
                  onChange(undefined);
                  setOpen(false);
                }}
                style={[
                  styles.footerBtn,
                  { backgroundColor: theme.canvas, borderColor: theme.brandBorder },
                ]}
              >
                <Text style={[styles.footerBtnText, { color: theme.text }]}>
                  Clear
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onChange(todayStr);
                  setOpen(false);
                }}
                style={[
                  styles.footerBtn,
                  { backgroundColor: theme.brandPrimary, borderColor: theme.brandPrimary },
                ]}
              >
                <Text
                  style={[styles.footerBtnText, { color: theme.onBrandPrimary }]}
                >
                  Today
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  btnGroup: { flexDirection: "row", alignItems: "center", gap: 6 },
  triggerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  triggerText: { fontSize: 12, fontWeight: "700" },
  clearChip: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
    gap: 14,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitle: { fontSize: 18, fontWeight: "700" },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  monthStepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  monthTitle: { fontSize: 16, fontWeight: "700" },
  weekHeader: { flexDirection: "row" },
  weekLabel: {
    width: "14.285%",
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: {
    width: "14.285%",
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  cellNum: { fontSize: 14, fontWeight: "600" },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  footerRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  footerBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  footerBtnText: { fontSize: 14, fontWeight: "700" },
});
