export type UserRole = 'superadmin' | 'admin' | 'assistant' | 'teacher' | 'student' | 'unassigned';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

export interface PortalSettings {
  logoDataUrl: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface AdminUser {
  name: string;
  email: string;
  status: 'Active' | 'Suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssistantUser {
  name: string;
  email: string;
  status: 'Active' | 'Suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherRecord {
  name: string;
  email: string;
  mobile: string;
  rank: string;
  organisation: string;
  photo?: string;
  cvUrl?: string;
  cvFileName?: string;
  status: 'Active' | 'Inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParticipantRecord {
  name: string;
  email: string;
  mobile: string;
  stateUt: string;
  sector: 'Water' | 'Sanitation';
  organisation: string;
  designation: string;
  status: 'Active' | 'Inactive';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RegistrationRequest {
  name: string;
  email: string;
  mobile: string;
  stateUt: string;
  sector: 'Water' | 'Sanitation';
  organisation: string;
  designation: string;
  status: 'Pending';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ChapterType = 'URL' | 'PDF' | 'YouTube' | 'Quiz' | 'Webex' | 'GoogleMeet' | 'Other';

export interface CourseChapter {
  number: number;
  name: string;
  type: ChapterType;
  content: string;
  durationSeconds?: number;
  estimatedMinutes?: number;
  pdfPages?: number;
  meetingSchedule?: string;
  teacherEmail?: string;
  teacherName?: string;
  teacherRank?: string;
  teacherOrg?: string;
  teacherPhoto?: string;
  description?: string;
  isCollapsed?: boolean;
}

export interface CourseModule {
  number: number;
  name: string;
  chapters: CourseChapter[];
}

export interface CourseDetails {
  startDate: string;
  endDate: string;
  coordinatorName: string;
  sector: 'Water' | 'Sanitation';
  courseType: 'Certificate Course' | 'Other';
  objectives: string;
  outcomes: string;
  syllabusUrl?: string;
  syllabusFileName?: string;
  webexRoomUrl?: string;
  googleMeetUrl?: string;
}

export type LiveHostPlatform = 'Webex' | 'GoogleMeet';

export interface LiveHostAccount {
  id: string;
  platform: LiveHostPlatform;
  label: string;
  email: string;
  defaultRoomUrl?: string;
  isDefault: boolean;
  status: 'Active' | 'Inactive';
  updatedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FinalExamQuestion {
  id: number;
  module: string;
  q: string;
  options: string[];
  answer: number;
}

export interface CourseRecord {
  id: string;
  name: string;
  batchNumber: string;
  taggedAssistantEmail: string;
  status: 'Active' | 'Upcoming' | 'Completed';
  details: CourseDetails;
  modules: CourseModule[];
  finalExamQuestions?: FinalExamQuestion[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EnrollmentRecord {
  email: string;
  name: string;
  organisation?: string;
  stateUt?: string;
  enrolledBy: string;
  enrolledAt?: unknown;
}

export interface StudentExamState {
  completed: boolean;
  passed: boolean;
  scorePercent: number;
  correctCount: number;
  violations: number;
  completedDate: string | null;
  certificateId: string | null;
}

export interface StudentProgress {
  uid: string;
  email: string;
  courseId: string;
  completedChapters: string[];
  exam: StudentExamState;
  updatedAt?: unknown;
}

export interface StudentDoubt {
  id: string;
  courseId: string;
  courseName: string;
  moduleLabel: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  question: string;
  status: 'Open' | 'Resolved';
  reply: string;
  repliedBy?: string;
  repliedByEmail?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StudentActiveView =
  | { type: 'profile' }
  | { type: 'chapter'; modIndex: number; chIndex: number }
  | { type: 'certificate' };
