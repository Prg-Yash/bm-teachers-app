import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { teacherApiFetch } from "@/lib/api/client";
import { useTeacherAuthStore } from "@/store/authStore";
import type {
  ClassPadDetailResponse,
  InchargeStudentsResponse,
  TeacherDashboardResponse,
  TeacherExamDetailResponse,
  TeacherExamSchedule,
  TeacherNotificationItem,
  TeacherTimetableResponse,
} from "@/types/teacher";

function useBrandScope() {
  const brandId = useTeacherAuthStore((s) => s.activeBrandId);
  const academicYearId = useTeacherAuthStore((s) => s.selectedAcademicYearId);
  return { brandId, academicYearId };
}

export function useTeacherDashboard() {
  const { brandId, academicYearId } = useBrandScope();
  return useQuery({
    queryKey: ["teacher", "dashboard", brandId, academicYearId],
    enabled: Boolean(brandId && academicYearId),
    staleTime: 60 * 1000,
    queryFn: () =>
      teacherApiFetch<TeacherDashboardResponse>(
        `/api/teacher/v1/brands/${brandId}/dashboard?academicYearId=${encodeURIComponent(academicYearId!)}`,
      ),
  });
}

export function useTeacherTimetable(
  fromDate: string,
  toDate: string,
  filters?: { standardId?: string; batchId?: string },
) {
  const { brandId, academicYearId } = useBrandScope();
  const qs = new URLSearchParams({
    academicYearId: academicYearId || "",
    fromDate,
    toDate,
  });
  if (filters?.standardId) qs.set("standardId", filters.standardId);
  if (filters?.batchId) qs.set("batchId", filters.batchId);

  return useQuery({
    queryKey: [
      "teacher",
      "timetable",
      brandId,
      academicYearId,
      fromDate,
      toDate,
      filters?.standardId ?? "all",
      filters?.batchId ?? "all",
    ],
    enabled: Boolean(brandId && academicYearId && fromDate && toDate),
    staleTime: 60 * 1000,
    queryFn: () =>
      teacherApiFetch<TeacherTimetableResponse>(
        `/api/teacher/v1/brands/${brandId}/timetable?${qs.toString()}`,
      ),
  });
}

export function useClassPadDetail(sessionId: string) {
  const { brandId } = useBrandScope();
  return useQuery({
    queryKey: ["teacher", "class-pad", brandId, sessionId],
    enabled: Boolean(brandId && sessionId),
    queryFn: () =>
      teacherApiFetch<ClassPadDetailResponse>(
        `/api/teacher/v1/brands/${brandId}/class-pad/${sessionId}`,
      ),
  });
}

export function useSaveClassPad(sessionId: string) {
  const { brandId } = useBrandScope();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      teacherApiFetch(`/api/teacher/v1/brands/${brandId}/class-pad/${sessionId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher", "class-pad", brandId, sessionId] });
      qc.invalidateQueries({ queryKey: ["teacher", "dashboard", brandId] });
      qc.invalidateQueries({ queryKey: ["teacher", "timetable", brandId] });
    },
  });
}

export function useCopyClassPadAttendance(sessionId: string) {
  const { brandId } = useBrandScope();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sourceSessionId: string) =>
      teacherApiFetch(
        `/api/teacher/v1/brands/${brandId}/class-pad/${sessionId}/copy-attendance`,
        {
          method: "POST",
          body: JSON.stringify({ sourceSessionId }),
        },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher", "class-pad", brandId, sessionId] });
      qc.invalidateQueries({ queryKey: ["teacher", "dashboard", brandId] });
    },
  });
}

export function useTeacherExams() {
  const { brandId, academicYearId } = useBrandScope();
  return useQuery({
    queryKey: ["teacher", "exams", brandId, academicYearId],
    enabled: Boolean(brandId && academicYearId),
    staleTime: 2 * 60 * 1000,
    queryFn: () =>
      teacherApiFetch<{ exams: TeacherExamSchedule[] }>(
        `/api/teacher/v1/brands/${brandId}/exams?academicYearId=${encodeURIComponent(academicYearId!)}`,
      ),
  });
}

export function useTeacherExamDetail(examId: string) {
  const { brandId } = useBrandScope();
  return useQuery({
    queryKey: ["teacher", "exam-detail", brandId, examId],
    enabled: Boolean(brandId && examId),
    queryFn: () =>
      teacherApiFetch<TeacherExamDetailResponse>(
        `/api/teacher/v1/brands/${brandId}/exams/${examId}`,
      ),
  });
}

export function useSavePaperMarks(examId: string) {
  const { brandId } = useBrandScope();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      paperId: string;
      entries: Array<{
        enrollmentId: string;
        attendanceStatus: "PRESENT" | "ABSENT" | "EXEMPT";
        marksObtained?: number | null;
        retestMarks?: number | null;
        remarks?: string | null;
      }>;
    }) =>
      teacherApiFetch(`/api/teacher/v1/brands/${brandId}/exams/${examId}/marks`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher", "exam-detail", brandId, examId] });
      qc.invalidateQueries({ queryKey: ["teacher", "exams", brandId] });
      qc.invalidateQueries({ queryKey: ["teacher", "dashboard", brandId] });
    },
  });
}

export function useInchargeStudents(batchId?: string) {
  const { brandId, academicYearId } = useBrandScope();
  const qs = new URLSearchParams({ academicYearId: academicYearId || "" });
  if (batchId) qs.set("batchId", batchId);

  return useQuery({
    queryKey: ["teacher", "incharge-students", brandId, academicYearId, batchId ?? "default"],
    enabled: Boolean(brandId && academicYearId),
    staleTime: 2 * 60 * 1000,
    queryFn: () =>
      teacherApiFetch<InchargeStudentsResponse>(
        `/api/teacher/v1/brands/${brandId}/incharge/students?${qs.toString()}`,
      ),
  });
}

export function useTeacherNotifications() {
  return useQuery({
    queryKey: ["teacher", "notifications"],
    staleTime: 30 * 1000,
    queryFn: () =>
      teacherApiFetch<{
        unreadCount: number;
        notifications: TeacherNotificationItem[];
      }>("/api/teacher/v1/notifications"),
  });
}

export function useMarkTeacherNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      teacherApiFetch(`/api/teacher/v1/notifications/${id}/read`, {
        method: "PATCH",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher", "notifications"] });
      qc.invalidateQueries({ queryKey: ["teacher", "dashboard"] });
    },
  });
}

export function useMarkAllTeacherNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      teacherApiFetch("/api/teacher/v1/notifications", { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher", "notifications"] });
      qc.invalidateQueries({ queryKey: ["teacher", "dashboard"] });
    },
  });
}
