import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  ExternalLink,
  FileText,
  GraduationCap,
  Lock,
  Menu,
  MessageSquarePlus,
  Printer,
  X,
} from 'lucide-react';
import { DEFAULT_FINAL_EXAM_QUESTIONS } from '../constants';
import {
  createStudentDoubt,
  listAllCourses,
  listDoubtsForStudent,
  listEnrolledCoursesForStudent,
  loadStudentProgress,
  saveStudentProgress,
} from '../services/firestoreService';
import {
  CourseRecord,
  StudentActiveView,
  StudentDoubt,
  StudentExamState,
  ToastType,
  UserRole,
} from '../types';
import {
  extractYouTubeVideoId,
  formatDateDDMMYYYY,
  formatTime,
  hasVisibleHtmlText,
  parseGoogleDrivePdfUrl,
  sanitizeRichHtml,
} from '../utils/helpers';
import { PortalLogo } from './PortalLogo';

interface StudentWorkspaceProps {
  user: User;
  actualRole: UserRole;
  logoDataUrl?: string;
  initialCourseId?: string;
  unlockAllPreview?: boolean;
  showToast: (msg: string, type?: ToastType) => void;
}

const DEFAULT_EXAM_STATE: StudentExamState = {
  completed: false,
  passed: false,
  scorePercent: 0,
  correctCount: 0,
  violations: 0,
  completedDate: null,
  certificateId: null,
};

export const StudentWorkspace: React.FC<StudentWorkspaceProps> = ({
  user,
  actualRole,
  logoDataUrl,
  initialCourseId,
  unlockAllPreview = false,
  showToast,
}) => {
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [activeCourseId, setActiveCourseId] = useState<string>(initialCourseId || '');
  const [loadingCourses, setLoadingCourses] = useState(true);

  const [completedChapters, setCompletedChapters] = useState<string[]>([]);
  const [examState, setExamState] = useState<StudentExamState>(DEFAULT_EXAM_STATE);
  const [activeView, setActiveView] = useState<StudentActiveView>({
    type: 'chapter',
    modIndex: 0,
    chIndex: 0,
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Exam Runtime
  const [examRemainingSec, setExamRemainingSec] = useState(15 * 60);
  const [examAnswers, setExamAnswers] = useState<Record<number, number>>({});
  const [examInProgress, setExamInProgress] = useState(false);

  // Student Doubts
  const [myDoubts, setMyDoubts] = useState<StudentDoubt[]>([]);
  const [doubtOpen, setDoubtOpen] = useState(false);
  const [doubtText, setDoubtText] = useState('');
  const [submittingDoubt, setSubmittingDoubt] = useState(false);

  // Load courses (SuperAdmin/Admin/Assistant previewing Student sees all courses; Students see enrolled courses)
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoadingCourses(true);
      try {
        const email = (user.email || '').toLowerCase();
        const isStaffPreview =
          actualRole === 'superadmin' || actualRole === 'admin' || actualRole === 'assistant';
        const fetched = isStaffPreview
          ? await listAllCourses()
          : await listEnrolledCoursesForStudent(email);

        if (!mounted) return;
        setCourses(fetched);
        if (fetched.length > 0) {
          const preferred =
            initialCourseId && fetched.some((c) => c.id === initialCourseId)
              ? initialCourseId
              : fetched[0].id;
          setActiveCourseId(preferred);
        }
      } finally {
        if (mounted) setLoadingCourses(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [user.email, actualRole, initialCourseId]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === activeCourseId) || courses[0] || null,
    [courses, activeCourseId]
  );

  // Load Student Progress & Doubts for Active Course
  useEffect(() => {
    if (!activeCourse) return;
    let mounted = true;
    const fetchProgressAndDoubts = async () => {
      const [progress, doubts] = await Promise.all([
        loadStudentProgress(user.uid, activeCourse.id),
        listDoubtsForStudent(user.uid),
      ]);
      if (!mounted) return;
      if (progress) {
        setCompletedChapters(progress.completedChapters || []);
        setExamState(progress.exam || DEFAULT_EXAM_STATE);
      } else {
        setCompletedChapters([]);
        setExamState(DEFAULT_EXAM_STATE);
      }
      setMyDoubts(doubts.filter((d) => d.courseId === activeCourse.id));

      if (!activeCourse.modules || activeCourse.modules.length === 0) {
        setActiveView({ type: 'profile' });
      } else {
        setActiveView({ type: 'chapter', modIndex: 0, chIndex: 0 });
      }
    };
    fetchProgressAndDoubts();
    return () => {
      mounted = false;
    };
  }, [activeCourse?.id, user.uid]);

  const modules = activeCourse?.modules || [];
  const chapterKey = (mIdx: number, cIdx: number) => `m${mIdx}_c${cIdx}`;

  const isChapterDone = (mIdx: number, cIdx: number) =>
    unlockAllPreview || completedChapters.includes(chapterKey(mIdx, cIdx));

  const isStepUnlocked = (view: StudentActiveView): boolean => {
    if (unlockAllPreview) return true;
    if (view.type === 'profile') return true;
    if (modules.length === 0) return view.type !== 'certificate' || examState.passed;

    if (view.type === 'chapter') {
      const { modIndex, chIndex } = view;
      if (modIndex === 0 && chIndex === 0) return true;
      if (chIndex > 0) return isChapterDone(modIndex, chIndex - 1);
      const prevChapters = modules[modIndex - 1]?.chapters || [];
      if (prevChapters.length === 0) return true;
      return isChapterDone(modIndex - 1, prevChapters.length - 1);
    }

    if (view.type === 'exam') {
      return modules.every((m, mIdx) =>
        (m.chapters || []).every((_, cIdx) => isChapterDone(mIdx, cIdx))
      );
    }

    if (view.type === 'certificate') {
      return Boolean(examState.passed);
    }
    return false;
  };

  const progressPercent = useMemo(() => {
    let total = 1; // Final Exam
    let done = examState.passed ? 1 : 0;
    modules.forEach((m, mIdx) => {
      (m.chapters || []).forEach((_, cIdx) => {
        total += 1;
        if (completedChapters.includes(chapterKey(mIdx, cIdx))) done += 1;
      });
    });
    return Math.round((done / Math.max(1, total)) * 100);
  }, [modules, completedChapters, examState.passed]);

  // Exam Countdown & Proctoring Tab-Switch Monitor
  useEffect(() => {
    if (!examInProgress) return;
    const timer = setInterval(() => {
      setExamRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const handleVisibility = () => {
      if (document.hidden) {
        setExamState((prev) => ({ ...prev, violations: (prev.violations || 0) + 1 }));
        showToast('Tab switch recorded during proctored examination.', 'warning');
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [examInProgress, showToast]);

  const handleSelectStep = (view: StudentActiveView) => {
    if (!isStepUnlocked(view)) {
      showToast('Please complete the preceding chapter first to unlock this section.', 'warning');
      return;
    }
    setExamInProgress(view.type === 'exam' && !examState.passed);
    if (view.type === 'exam' && !examState.passed) {
      setExamRemainingSec(15 * 60);
      setExamAnswers({});
    }
    setActiveView(view);
    setMobileDrawerOpen(false);
  };

  const handleCompleteChapterAndProceed = async (mIdx: number, cIdx: number) => {
    if (!activeCourse) return;
    const key = chapterKey(mIdx, cIdx);
    const updatedList = completedChapters.includes(key)
      ? completedChapters
      : [...completedChapters, key];
    setCompletedChapters(updatedList);

    await saveStudentProgress({
      uid: user.uid,
      email: user.email || '',
      courseId: activeCourse.id,
      completedChapters: updatedList,
      exam: examState,
    });

    const curChapters = modules[mIdx]?.chapters || [];
    if (cIdx + 1 < curChapters.length) {
      setActiveView({ type: 'chapter', modIndex: mIdx, chIndex: cIdx + 1 });
    } else if (mIdx + 1 < modules.length) {
      setActiveView({ type: 'chapter', modIndex: mIdx + 1, chIndex: 0 });
    } else {
      setExamInProgress(!examState.passed);
      setExamRemainingSec(15 * 60);
      setActiveView({ type: 'exam' });
    }
  };

  const handleSubmitFinalExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse) return;
    const questions =
      activeCourse.finalExamQuestions && activeCourse.finalExamQuestions.length > 0
        ? activeCourse.finalExamQuestions
        : DEFAULT_FINAL_EXAM_QUESTIONS;

    let correct = 0;
    questions.forEach((q, idx) => {
      if (examAnswers[idx] === q.answer) correct += 1;
    });
    const pct = Math.round((correct / questions.length) * 100);
    const passed = pct >= 70;

    const nextExam: StudentExamState = {
      completed: true,
      passed,
      scorePercent: pct,
      correctCount: correct,
      violations: examState.violations || 0,
      completedDate: passed ? new Date().toISOString().slice(0, 10) : examState.completedDate,
      certificateId: passed
        ? examState.certificateId ||
          `NIWAS-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`
        : null,
    };

    setExamState(nextExam);
    setExamInProgress(false);

    await saveStudentProgress({
      uid: user.uid,
      email: user.email || '',
      courseId: activeCourse.id,
      completedChapters,
      exam: nextExam,
    });

    if (passed) {
      showToast(`Congratulations! You passed with ${pct}%.`, 'success');
      setActiveView({ type: 'certificate' });
    } else {
      showToast(`Scored ${pct}%. Minimum 70% required to earn the certificate.`, 'error');
    }
  };

  const handleSubmitDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !doubtText.trim()) return;
    setSubmittingDoubt(true);
    try {
      const modLabel =
        activeView.type === 'chapter'
          ? `Module ${activeView.modIndex + 1} · ${modules[activeView.modIndex]?.name || 'Lecture'}`
          : activeCourse.name;

      await createStudentDoubt({
        courseId: activeCourse.id,
        courseName: activeCourse.name,
        moduleLabel: modLabel,
        studentUid: user.uid,
        studentName: user.displayName || user.email || 'Participant',
        studentEmail: user.email || '',
        question: doubtText.trim(),
      });

      const refreshed = await listDoubtsForStudent(user.uid);
      setMyDoubts(refreshed.filter((d) => d.courseId === activeCourse.id));
      setDoubtText('');
      setDoubtOpen(false);
      showToast('Question submitted to Course Faculty.', 'success');
    } finally {
      setSubmittingDoubt(false);
    }
  };

  if (loadingCourses) {
    return (
      <div className="max-w-3xl mx-auto my-12 bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading your courses...
      </div>
    );
  }

  if (!activeCourse) {
    return (
      <div className="max-w-2xl mx-auto my-10 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-3">
        <h2 className="text-lg font-extrabold text-[#0B2545]">No Enrolled Courses Yet</h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Your email (<strong>{user.email}</strong>) is registered, but you have not been added to an active course classroom yet. Please contact your Course Assistant.
        </p>
      </div>
    );
  }

  const activeMobileLabel =
    activeView.type === 'profile'
      ? 'Course Profile'
      : activeView.type === 'exam'
        ? 'Final Exam'
        : activeView.type === 'certificate'
          ? 'Certificate'
          : `Module ${activeView.modIndex + 1} · Ch ${activeView.chIndex + 1}`;

  const sidebarContent = (
    <>
      <div className="p-2.5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectStep({ type: 'profile' })}
          className={`flex-1 min-w-0 text-left group rounded-xl p-2.5 sm:p-3 transition ${
            activeView.type === 'profile'
              ? 'bg-[#0B2545] text-white'
              : 'hover:bg-teal-50/80 text-slate-900'
          }`}
        >
          <div className="text-[11px] font-bold tracking-wide text-teal-600">
            Batch {activeCourse.batchNumber}
          </div>
          <h2
            className={`text-xs sm:text-sm font-extrabold mt-1 leading-snug break-words ${
              activeView.type === 'profile' ? 'text-white' : 'text-[#0B2545]'
            }`}
          >
            {activeCourse.name}
          </h2>
          <div className="mt-1 flex items-center justify-between text-[11px]">
            <span className={activeView.type === 'profile' ? 'text-blue-200' : 'text-slate-500'}>
              Course Profile
            </span>
            <span className={activeView.type === 'profile' ? 'text-teal-300' : 'text-teal-700'}>
              →
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-200 min-w-[36px] min-h-[36px] flex items-center justify-center shrink-0"
          aria-label="Close Curriculum"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {courses.length > 1 && (
        <div className="px-3 pt-2.5">
          <label className="block text-[11px] font-bold text-slate-500 mb-1">Switch Course</label>
          <select
            value={activeCourse.id}
            onChange={(e) => setActiveCourseId(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white text-slate-800"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                Batch {c.batchNumber} — {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-3 space-y-3 pb-24 lg:pb-10">
        <div className="p-3 rounded-xl bg-[#0B2545] text-white space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>Overall Progress</span>
            <span className="text-teal-300 tabular-nums">{progressPercent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-blue-950 overflow-hidden">
            <div
              className="h-full bg-teal-400 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {modules.map((mod, mIdx) => (
          <div
            key={`mod-${mIdx}`}
            className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden"
          >
            <div className="px-3 py-2 bg-slate-100/90 border-b border-slate-200">
              <div className="text-[11px] font-bold text-teal-800">Module {mIdx + 1}</div>
              <div className="text-xs font-bold text-slate-900 leading-snug break-words">
                {mod.name || `Module ${mIdx + 1}`}
              </div>
            </div>
            <div className="p-1.5 space-y-1">
              {(mod.chapters || []).length === 0 ? (
                <div className="px-2.5 py-2 text-[11px] text-slate-400">No chapters added</div>
              ) : (
                (mod.chapters || []).map((ch, cIdx) => {
                  const done = completedChapters.includes(chapterKey(mIdx, cIdx));
                  const unlocked = isStepUnlocked({
                    type: 'chapter',
                    modIndex: mIdx,
                    chIndex: cIdx,
                  });
                  const isActive =
                    activeView.type === 'chapter' &&
                    activeView.modIndex === mIdx &&
                    activeView.chIndex === cIdx;

                  return (
                    <button
                      key={`ch-${mIdx}-${cIdx}`}
                      type="button"
                      onClick={() =>
                        handleSelectStep({ type: 'chapter', modIndex: mIdx, chIndex: cIdx })
                      }
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-start justify-between gap-2 transition ${
                        isActive
                          ? 'bg-[#0B2545] text-white font-bold'
                          : unlocked
                            ? 'hover:bg-white text-slate-700 font-medium'
                            : 'text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <span className="leading-snug break-words">
                        {cIdx + 1}. {ch.name || `Chapter ${cIdx + 1}`}
                      </span>
                      <span className="shrink-0 mt-0.5">
                        {done ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : unlocked ? (
                          <span className="text-teal-500 font-bold">→</span>
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-300" />
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ))}

        <div className="pt-1 space-y-1.5">
          <button
            type="button"
            onClick={() => handleSelectStep({ type: 'exam' })}
            className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-between ${
              activeView.type === 'exam'
                ? 'bg-[#0B2545] text-white border-[#0B2545]'
                : isStepUnlocked({ type: 'exam' })
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
            }`}
          >
            <span>Proctored Final Exam</span>
            {examState.passed ? (
              <Check className="w-4 h-4 text-emerald-500" />
            ) : isStepUnlocked({ type: 'exam' }) ? (
              <span>→</span>
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSelectStep({ type: 'certificate' })}
            className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-between ${
              activeView.type === 'certificate'
                ? 'bg-[#0B2545] text-white border-[#0B2545]'
                : isStepUnlocked({ type: 'certificate' })
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300'
                  : 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
            }`}
          >
            <span>Completion Certificate</span>
            {isStepUnlocked({ type: 'certificate' }) ? (
              <GraduationCap className="w-4 h-4 text-emerald-700" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex-1 flex flex-col w-full">
      {/* Mobile Sticky Curriculum Bar */}
      <div className="lg:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-sm no-print">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs font-bold shadow-sm min-h-[40px]"
        >
          <Menu className="w-4 h-4 text-teal-300 shrink-0" />
          <span>Course Modules</span>
        </button>

        <div className="flex items-center gap-2 min-w-0 text-xs">
          <span className="font-semibold text-slate-600 truncate max-w-[140px]">
            {activeMobileLabel}
          </span>
          <span className="text-slate-300">·</span>
          <span className="font-extrabold text-teal-800 tabular-nums shrink-0">
            {progressPercent}% Done
          </span>
        </div>
      </div>

      {/* Mobile Drawer Backdrop */}
      {mobileDrawerOpen && (
        <div
          onClick={() => setMobileDrawerOpen(false)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-30 lg:hidden"
        />
      )}

      <div className="flex-1 flex relative pb-20 w-full min-w-0">
        {/* Left Sidebar */}
        <aside
          className={`fixed lg:sticky inset-y-0 lg:top-0 left-0 z-40 w-[85vw] max-w-[320px] lg:w-80 h-screen lg:h-[calc(100vh-82px)] max-h-screen lg:max-h-[calc(100vh-82px)] bg-white border-r border-slate-200 flex flex-col overflow-hidden transform ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0 transition-transform duration-200 ease-in-out shadow-2xl lg:shadow-none shrink-0 no-print`}
        >
          {sidebarContent}
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 overflow-y-auto px-3.5 py-5 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full">
          {activeView.type === 'profile' && (
            <CourseProfileView
              course={activeCourse}
              onGoToModules={() => {
                if (modules.length > 0 && (modules[0].chapters || []).length > 0) {
                  handleSelectStep({ type: 'chapter', modIndex: 0, chIndex: 0 });
                } else {
                  showToast('No chapters added to Module 1 yet.', 'info');
                }
              }}
            />
          )}

          {activeView.type === 'chapter' && (
            <ChapterContentView
              course={activeCourse}
              modIndex={activeView.modIndex}
              chIndex={activeView.chIndex}
              completed={completedChapters.includes(
                chapterKey(activeView.modIndex, activeView.chIndex)
              )}
              onComplete={() =>
                handleCompleteChapterAndProceed(activeView.modIndex, activeView.chIndex)
              }
              myDoubts={myDoubts}
              doubtOpen={doubtOpen}
              setDoubtOpen={setDoubtOpen}
              doubtText={doubtText}
              setDoubtText={setDoubtText}
              submittingDoubt={submittingDoubt}
              onSubmitDoubt={handleSubmitDoubt}
            />
          )}

          {activeView.type === 'exam' && (
            <FinalExamView
              course={activeCourse}
              examState={examState}
              remainingSec={examRemainingSec}
              answers={examAnswers}
              setAnswers={setExamAnswers}
              onSubmit={handleSubmitFinalExam}
              onViewCertificate={() => handleSelectStep({ type: 'certificate' })}
            />
          )}

          {activeView.type === 'certificate' && (
            <CertificateView
              user={user}
              course={activeCourse}
              examState={examState}
              logoDataUrl={logoDataUrl}
            />
          )}
        </main>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Sub-Views
// ---------------------------------------------------------------------------
const CourseProfileView: React.FC<{
  course: CourseRecord;
  onGoToModules: () => void;
}> = ({ course, onGoToModules }) => {
  const d = course.details;
  const startStr = d?.startDate ? formatDateDDMMYYYY(d.startDate) : '—';
  const endStr = d?.endDate ? formatDateDDMMYYYY(d.endDate) : '—';
  const syllabusInfo = parseGoogleDrivePdfUrl(d?.syllabusUrl || '');

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-5">
      <div className="bg-[#0B2545] text-white rounded-2xl p-4 sm:p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-teal-300">Batch {course.batchNumber}</span>
          <span className="text-blue-200 font-semibold">{course.status}</span>
        </div>
        <h1 className="text-lg sm:text-2xl font-extrabold leading-snug">{course.name}</h1>
        <p className="text-xs text-blue-200">Course Profile &amp; Academic Overview</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="text-xs font-bold text-slate-500">Course Duration</div>
          <div className="font-bold text-slate-900 mt-1 tabular-nums">
            {startStr} to {endStr}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="text-xs font-bold text-slate-500">Course Coordinator</div>
          <div className="font-bold text-slate-900 mt-1">{d?.coordinatorName || '—'}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="text-xs font-bold text-slate-500">Sector</div>
          <div className="font-bold text-slate-900 mt-1">{d?.sector || 'Water'}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="text-xs font-bold text-slate-500">Type of Course</div>
          <div className="font-bold text-slate-900 mt-1">
            {d?.courseType || 'Certificate Course'}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
          <h3 className="text-xs font-extrabold text-[#0B2545]">Course Objectives</h3>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {d?.objectives || 'Not specified.'}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
          <h3 className="text-xs font-extrabold text-[#0B2545]">Course Outcomes</h3>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {d?.outcomes || 'Not specified.'}
          </p>
        </div>
      </div>

      {(d?.syllabusUrl || d?.syllabusFileName) && (
        <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-bold text-teal-900 flex items-center gap-2">
            <FileText className="w-4 h-4 shrink-0" />
            <span>Syllabus: {d.syllabusFileName || 'Course Syllabus PDF'}</span>
          </div>
          {syllabusInfo.openUrl && (
            <a
              href={syllabusInfo.openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#0B2545] hover:bg-blue-900 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <span>Open Syllabus</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      <div className="pt-2 border-t border-slate-100 flex justify-end">
        <button
          type="button"
          onClick={onGoToModules}
          className="min-h-[42px] px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow"
        >
          Go to Module 1 →
        </button>
      </div>
    </div>
  );
};

const ChapterContentView: React.FC<{
  course: CourseRecord;
  modIndex: number;
  chIndex: number;
  completed: boolean;
  onComplete: () => void;
  myDoubts: StudentDoubt[];
  doubtOpen: boolean;
  setDoubtOpen: (val: boolean) => void;
  doubtText: string;
  setDoubtText: (val: string) => void;
  submittingDoubt: boolean;
  onSubmitDoubt: (e: React.FormEvent) => void;
}> = ({
  course,
  modIndex,
  chIndex,
  completed,
  onComplete,
  myDoubts,
  doubtOpen,
  setDoubtOpen,
  doubtText,
  setDoubtText,
  submittingDoubt,
  onSubmitDoubt,
}) => {
  const mod = course.modules?.[modIndex];
  const ch = mod?.chapters?.[chIndex];

  if (!mod || !ch) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
        No chapter content available yet for this module.
      </div>
    );
  }

  const chType = ch.type || 'URL';
  const chContent = (ch.content || '').trim();
  const hasDesc = hasVisibleHtmlText(ch.description);
  const safeDescHtml = hasDesc ? sanitizeRichHtml(ch.description || '') : '';
  const drivePdf = parseGoogleDrivePdfUrl(chContent);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-5">
      <div className="space-y-1 border-b border-slate-100 pb-3">
        <div className="text-xs text-slate-500 font-medium">
          Module {modIndex + 1} · Chapter {chIndex + 1} · {chType}
        </div>
        <h1 className="text-lg sm:text-2xl font-extrabold text-[#0B2545]">
          {ch.name || `Chapter ${chIndex + 1}`}
        </h1>
        {ch.teacherName && (
          <p className="text-xs sm:text-sm text-slate-600 font-semibold">
            {ch.teacherName}
            {ch.teacherRank ? ` · ${ch.teacherRank}` : ''}
            {ch.teacherOrg ? `, ${ch.teacherOrg}` : ''}
          </p>
        )}
      </div>

      {/* Chapter Artifact */}
      {chType === 'YouTube' && (
        <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 aspect-video shadow-inner">
          <iframe
            className="w-full h-full"
            src={`https://www.youtube.com/embed/${extractYouTubeVideoId(chContent)}?rel=0`}
            title={ch.name || 'Video Lecture'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {chType === 'PDF' && (
        <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100 shadow-inner">
          <div className="px-4 py-2.5 bg-slate-800 text-white flex items-center justify-between gap-2 text-xs">
            <span className="font-bold truncate">
              {ch.name || 'PDF Document'}
            </span>
            {drivePdf.openUrl && (
              <a
                href={drivePdf.openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg bg-teal-500 text-slate-900 font-extrabold shrink-0 hover:bg-teal-400 inline-flex items-center gap-1"
              >
                <span>Open in Drive</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          {drivePdf.previewUrl ? (
            <iframe
              src={drivePdf.previewUrl}
              title={ch.name || 'PDF Viewer'}
              className="w-full h-[540px] sm:h-[640px] bg-white border-0"
              allow="autoplay"
            />
          ) : (
            <div className="p-6 bg-white text-xs sm:text-sm text-slate-600">
              No Google Drive PDF link has been attached to this chapter yet.
            </div>
          )}
        </div>
      )}

      {chType === 'URL' && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-bold text-teal-800">External Learning Resource</div>
            <div className="text-xs sm:text-sm font-bold text-[#0B2545] break-all">
              {chContent || 'https://swachhbharatmission.ddws.gov.in'}
            </div>
          </div>
          <a
            href={chContent || 'https://swachhbharatmission.ddws.gov.in'}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <span>Open Resource</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {chType === 'Quiz' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5 space-y-2">
          <div className="text-xs font-extrabold text-amber-800">Module Checkpoint Assessment</div>
          <div className="text-xs sm:text-sm font-semibold text-slate-800 leading-relaxed whitespace-pre-wrap">
            {chContent || 'Review the module concepts and mark complete to proceed.'}
          </div>
        </div>
      )}

      {chType === 'Other' && chContent && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
          {chContent}
        </div>
      )}

      {/* Teacher Card (Non-PII display fields only) */}
      {ch.teacherName && (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
          {ch.teacherPhoto ? (
            <img
              src={ch.teacherPhoto}
              alt={ch.teacherName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border-2 border-teal-500 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#0B2545] text-teal-300 font-extrabold text-base flex items-center justify-center border-2 border-teal-500 shrink-0">
              {ch.teacherName.charAt(0)}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[#0B2545]">{ch.teacherName}</div>
            {(ch.teacherRank || ch.teacherOrg) && (
              <div className="text-xs text-slate-600 font-medium mt-0.5">
                {[ch.teacherRank, ch.teacherOrg].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rich Description */}
      {safeDescHtml && (
        <div
          className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2 [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:text-[#0B2545] [&_a]:text-teal-700 [&_a]:underline"
          dangerouslySetInnerHTML={{ __html: safeDescHtml }}
        />
      )}

      {/* Ask Faculty Doubt Section */}
      <div className="border-t border-slate-100 pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-600">
            Need clarification on this lecture?
          </span>
          <button
            type="button"
            onClick={() => setDoubtOpen(!doubtOpen)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-teal-700" />
            <span>{doubtOpen ? 'Hide Doubt Box' : 'Ask Faculty a Doubt'}</span>
          </button>
        </div>

        {doubtOpen && (
          <form onSubmit={onSubmitDoubt} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <textarea
              rows={2}
              required
              value={doubtText}
              onChange={(e) => setDoubtText(e.target.value)}
              placeholder="Write your question for the course faculty..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm bg-white"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingDoubt}
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#0B2545] hover:bg-blue-900 disabled:opacity-50 text-white text-xs font-extrabold"
              >
                {submittingDoubt ? 'Sending...' : 'Submit Doubt'}
              </button>
            </div>
          </form>
        )}

        {myDoubts.length > 0 && (
          <div className="space-y-2">
            {myDoubts.slice(0, 3).map((d) => (
              <div
                key={d.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">{d.moduleLabel}</span>
                  <span
                    className={`font-bold ${
                      d.status === 'Resolved' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
                <p className="text-slate-700">{d.question}</p>
                {d.reply && (
                  <p className="text-teal-900 bg-teal-50 border border-teal-200 rounded-lg p-2">
                    <strong>Faculty Reply:</strong> {d.reply}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completion Bar */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600">
          {completed
            ? 'Chapter completed. Proceed to the next chapter or assessment.'
            : 'Review the chapter material and click below to continue.'}
        </div>
        <button
          type="button"
          onClick={onComplete}
          className="min-h-[42px] px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow"
        >
          {completed ? 'Continue to Next →' : 'Mark Complete & Continue →'}
        </button>
      </div>
    </div>
  );
};

const FinalExamView: React.FC<{
  course: CourseRecord;
  examState: StudentExamState;
  remainingSec: number;
  answers: Record<number, number>;
  setAnswers: React.Dispatch<React.SetStateAction<Record<number, number>>>;
  onSubmit: (e: React.FormEvent) => void;
  onViewCertificate: () => void;
}> = ({ course, examState, remainingSec, answers, setAnswers, onSubmit, onViewCertificate }) => {
  const questions =
    course.finalExamQuestions && course.finalExamQuestions.length > 0
      ? course.finalExamQuestions
      : DEFAULT_FINAL_EXAM_QUESTIONS;

  if (examState.passed) {
    return (
      <div className="bg-white rounded-2xl border border-emerald-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
        <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl font-extrabold">
          ✓
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2545]">
          Final Certification Exam Passed
        </h2>
        <p className="text-sm text-slate-600">
          You scored <strong className="tabular-nums">{examState.scorePercent}%</strong> ({examState.correctCount}/{questions.length} correct).
        </p>
        <button
          type="button"
          onClick={onViewCertificate}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-sm font-extrabold shadow"
        >
          View &amp; Print Certificate →
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-5 exam-locked">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B2545] text-white p-4 rounded-xl">
        <div>
          <h1 className="text-base sm:text-xl font-extrabold">
            Proctored Final Certification Examination
          </h1>
          <p className="text-xs text-blue-200">
            Passing Criterion: 70% · {questions.length} Questions
          </p>
        </div>
        <div className="px-3.5 py-1.5 rounded-xl bg-teal-400 text-[#0B2545] font-extrabold text-sm font-mono tabular-nums">
          {formatTime(remainingSec)}
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        {questions.map((q, idx) => (
          <div
            key={q.id || idx}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
          >
            <div className="text-xs font-bold text-teal-700">{q.module}</div>
            <div className="font-bold text-sm text-slate-900">
              {idx + 1}. {q.q}
            </div>
            <div className="space-y-1.5">
              {q.options.map((opt, oIdx) => (
                <label
                  key={oIdx}
                  className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 hover:border-teal-400 cursor-pointer text-xs sm:text-sm"
                >
                  <input
                    type="radio"
                    name={`exam_q_${idx}`}
                    value={oIdx}
                    checked={answers[idx] === oIdx}
                    onChange={() => setAnswers((prev) => ({ ...prev, [idx]: oIdx }))}
                    required
                    className="accent-teal-600"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        ))}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold shadow"
          >
            Submit Final Exam
          </button>
        </div>
      </form>
    </div>
  );
};

const CertificateView: React.FC<{
  user: User;
  course: CourseRecord;
  examState: StudentExamState;
  logoDataUrl?: string;
}> = ({ user, course, examState, logoDataUrl }) => {
  const issueDate = formatDateDDMMYYYY(
    examState.completedDate || new Date().toISOString().slice(0, 10)
  );
  const certId = examState.certificateId || 'NIWAS-2026-VERIFIED';

  return (
    <div className="space-y-4">
      <div className="flex justify-end no-print">
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-2"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save Certificate PDF</span>
        </button>
      </div>

      <div
        id="certificate-printable"
        className="bg-white rounded-2xl border-4 border-[#0B2545] p-6 sm:p-10 shadow-xl text-center space-y-5"
      >
        <div className="flex flex-col items-center gap-2">
          <PortalLogo logoDataUrl={logoDataUrl} size="lg" />
          <div className="text-xs font-extrabold uppercase tracking-wider text-teal-700">
            Dr. Syama Prasad Mookerjee National Institute of Water and Sanitation (SPM-NIWAS)
          </div>
          <div className="text-xs text-slate-500">
            Department of Drinking Water &amp; Sanitation, Ministry of Jal Shakti, Govt. of India
          </div>
        </div>

        <div className="py-2">
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-[#0B2545]">
            Certificate of Completion
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-3">This is to certify that</p>
          <div className="text-xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            {user.displayName || user.email}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{user.email}</div>
          <p className="text-xs sm:text-sm text-slate-700 max-w-2xl mx-auto mt-3 leading-relaxed">
            has successfully completed the capacity building program on{' '}
            <strong>{course.name}</strong> (Batch {course.batchNumber}) with an aggregate assessment
            score of <strong className="tabular-nums">{examState.scorePercent}%</strong>.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="text-left space-y-0.5">
            <div>
              <strong>Certificate ID:</strong> <span className="font-mono">{certId}</span>
            </div>
            <div>
              <strong>Date of Issue:</strong> <span className="tabular-nums">{issueDate}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="font-extrabold text-[#0B2545]">Director, SPM-NIWAS</div>
            <div>Kolkata, West Bengal</div>
          </div>
        </div>
      </div>
    </div>
  );
};
