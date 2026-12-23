export interface TeacherBrandSummary {
  brandId: string;
  name: string;
  code: string;
  logoUrl: string | null;
  primaryColor: string;
  role: string | null;
  teacherId: string | null;
  teacherName: string | null;
  facultyType: string | null;
  visitingExpired: boolean;
  isAdminLike: boolean;
  allowedBranches: Array<{ id: string; name: string }>;
  assignedStandards: Array<{ id: string; name: string }>;
  assignedBatches: Array<{ id: string; name: string; standardIds?: string[] }>;
  inchargeBatches: Array<{ id: string; name: string }>;
  academicYears: Array<{ id: string; name: string; status: string }>;
}

export interface TeacherUserInfo {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

export interface TeacherAuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: TeacherUserInfo;
  brands: TeacherBrandSummary[];
}

export interface TeacherActiveCycle {
  id: string;
  name: string;
  weekNo: number;
  startDate: string;
  endDate: string;
  standardIds?: string[];
  standardNames?: string[];
}

export interface ClassPadDaySession {
  sessionId: string;
  branchId: string;
  branchName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionMode: string;
  standardId: string;
  standardName: string;
  subjectId: string;
  subjectName: string;
  lectureTypeName: string | null;
  classroomName: string;
  batchIds: string[];
  batchNames: string[];
  sessionStatus: string;
  plannedTopicLabel: string | null;
  topicNote: string | null;
  isSubmitted: boolean;
  presentCount: number;
  absentCount: number;
  totalEligibleCount: number;
}

export interface ClassPadDayTest {
  paperId: string;
  examId: string;
  examName: string;
  examCategory: string;
  standardName: string;
  subjectName: string;
  batchNames: string[];
  examDate: string;
  startTime: string | null;
  endTime: string | null;
  maxMarks: number;
  isPublished: boolean;
  enteredCount: number;
}

export interface TeacherDashboardResponse {
  today: string;
  brand?: {
    brandId: string;
    name: string;
    code: string;
    logoUrl: string | null;
    primaryColor: string;
  } | null;
  activeCycle: TeacherActiveCycle | null;
  activeCycles?: TeacherActiveCycle[];
  todaySessions: ClassPadDaySession[];
  todayTests: ClassPadDayTest[];
  copySources: Array<{
    sessionId: string;
    startTime: string;
    endTime: string;
    subjectName: string;
    batchNames: string[];
  }>;
  counts: {
    todayLectures: number;
    todaySubmitted: number;
    pendingClassPads: number;
    pendingMarksExams: number;
    totalAssignedExams: number;
  };
  unreadNotifications: number;
}

export interface TeacherTimetableSession {
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
  sessionMode: string;
  sessionStatus: string;
  cancelReason: string | null;
  branchName: string;
  boardName: string;
  standardId: string;
  standardName: string;
  subjectId: string;
  subjectName: string;
  lectureTypeName: string | null;
  classroomName: string;
  batchIds: string[];
  batchNames: string[];
  substituteForName: string | null;
  plannedTopic: string | null;
  homeworkTitle: string | null;
  portionStatus: string | null;
  isSubmitted: boolean;
  isLocked: boolean;
  lockReason: string | null;
  isInchargeOnly: boolean;
}

export interface TeacherTimetableResponse {
  fromDate: string;
  toDate: string;
  activeCycle: TeacherActiveCycle | null;
  activeCycles?: TeacherActiveCycle[];
  sessions: TeacherTimetableSession[];
  holidays: Array<{
    id: string;
    date: string;
    name: string;
    entryType: string;
  }>;
}

export type AttendanceCode = "PRESENT" | "ABSENT" | "LATE" | "SICK_LEAVE" | "EXEMPT";
export type HomeworkCode = "COMPLETE" | "INCOMPLETE" | "PENDING" | "NA";

export interface ClassPadStudentRow {
  enrollmentId: string;
  studentId: string;
  grNo: string | null;
  rollNo: string | null;
  fullName: string;
  batchId: string | null;
  batchName: string | null;
  fatherPhone: string | null;
  motherPhone: string | null;
  attendanceStatus: AttendanceCode;
  absentReason: string | null;
  homeworkStatus: HomeworkCode;
  homeworkRemark: string | null;
  disciplineTag: string | null;
  teacherRemark: string | null;
  quizMarks: number | null;
  quizAttendance: "PRESENT" | "ABSENT" | "EXEMPT" | null;
}

export interface DueHomeworkReminder {
  sessionId: string;
  sessionDate: string;
  subjectName?: string;
  homeworkTitle: string;
  homeworkDueDate: string | null;
  isDueTodayOrOverdue: boolean;
  completedCount: number;
  pendingCount: number;
  totalCount: number;
}

export interface ClassPadDetailResponse {
  session: {
    sessionId: string;
    branchId: string;
    branchName: string;
    sessionDate: string;
    startTime: string;
    endTime: string;
    sessionMode: string;
    boardName: string;
    standardId: string;
    standardName: string;
    subjectId: string;
    subjectName: string;
    lectureTypeName: string | null;
    classroomName: string;
    batchIds: string[];
    batchNames: string[];
    teacherNames: string[];
    plannedTopicLabel: string | null;
    isSubmitted: boolean;
    presentCount: number;
    absentCount: number;
    totalEligibleCount: number;
  };
  excludedOptOutCount?: number;
  log: {
    id: string | null;
    teacherId: string | null;
    portionStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    topicNote: string | null;
    taughtTopicIds: string[];
    taughtSubTopicIds: string[];
    homeworkTitle: string | null;
    homeworkDueDate: string | null;
    hasDailyQuiz: boolean;
    quizTitle: string | null;
    quizMaxMarks: number | null;
    notes: string | null;
    isLocked: boolean;
    autoLockedAfter48h: boolean;
    lockReason: string | null;
    canOverrideLock: boolean;
    submittedAt: string | null;
  };
  students: ClassPadStudentRow[];
  dueHomeworkReminders?: DueHomeworkReminder[];
  subjectTopics: Array<{
    id: string;
    chapterNo: string | null;
    name: string;
    plannedLectures: number;
    actualLectures: number;
    progressStatus: string;
    targetCycleName?: string | null;
    subTopics: Array<{ id: string; name: string }>;
  }>;
  disciplineOptions: string[];
  teacherRemarkOptions: string[];
}

export interface TeacherExamSchedule {
  id: string;
  name: string;
  examCategory: string;
  standardId: string;
  standardName: string;
  boardName: string;
  branchName: string;
  cycleName: string | null;
  testTypeName: string;
  batchNames: string[];
  isPublished: boolean;
  papers: Array<{
    id: string;
    paperNo: number;
    subjectName: string;
    examDate: string;
    startTime: string | null;
    endTime: string | null;
    maxMarks: number;
    passingMarks: number;
    topicLabel: string | null;
    enteredCount: number;
  }>;
}

export interface ExamPaperStudentMarkRow {
  enrollmentId: string;
  studentId: string;
  grNo: string | null;
  rollNo: string | null;
  fullName: string;
  batchId: string | null;
  batchName: string | null;
  attendanceStatus: "PRESENT" | "ABSENT" | "EXEMPT";
  marksObtained: number | null;
  retestMarks: number | null;
  remarks: string | null;
  percentage: number | null;
  ratingLabel: string | null;
}

export interface TeacherExamDetailResponse {
  exam: TeacherExamSchedule;
  marksByPaper: Record<string, ExamPaperStudentMarkRow[]>;
}

export interface ExamAttendanceCopySource {
  sourceType: "SESSION" | "PAPER";
  sourceId: string;
  label: string;
  subLabel: string;
  startTime: string | null;
  endTime: string | null;
  presentCount: number;
  absentCount: number;
  exemptCount: number;
  totalCount: number;
}

export interface BatchSyllabusTopicItem {
  topicId: string;
  subjectId: string;
  subjectName: string;
  chapterNo: string | null;
  topicName: string;
  plannedLectures: number;
  plannedHours: number;
  actualLectures: number;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  lastTaughtDate: string | null;
  targetCycleName: string | null;
}

export interface TeacherBatchSyllabusResponse {
  branchId: string;
  boardId: string;
  syllabusTopics: BatchSyllabusTopicItem[];
}

export interface InchargeStudentsResponse {
  batches: Array<{ id: string; name: string }>;
  selectedBatchId: string | null;
  students: Array<{
    enrollmentId: string;
    studentId: string;
    fullName: string;
    grNo: string | null;
    rollNo: string | null;
    fatherName: string | null;
    fatherPhone: string | null;
    motherName: string | null;
    motherPhone: string | null;
    totalLectures: number;
    presentCount: number;
    attendancePct: number | null;
    hwTotal: number;
    hwIncomplete: number;
  }>;
}

export interface TeacherNotificationItem {
  id: string;
  category: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  brand: { id: string; name: string; primaryColor: string };
  isRead: boolean;
  createdAt: string;
}
