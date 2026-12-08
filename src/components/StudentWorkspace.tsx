import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Lock,
  Mail,
  Maximize2,
  Menu,
  Minimize2,
  Pause,
  Play,
  Printer,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildSignedInGoogleMeetUrl,
  buildSignedInWebexUrl,
  formatScheduleLabel,
} from '../services/conferencingService';
import {
  sendCourseCompletionCertificateEmail,
  SendCertificateEmailResult,
} from '../services/emailService';
import {
  listAllCourses,
  listEnrolledCoursesForStudent,
  listStudentProgressForUser,
  loadStudentProgress,
  saveStudentProgress,
} from '../services/firestoreService';
import {
  CourseChapter,
  CourseRecord,
  StudentActiveView,
  StudentExamState,
  StudentProgress,
  ToastType,
  UserRole,
} from '../types';
import { downloadCertificatePng } from '../utils/certificateRenderer';
import {
  extractYouTubeVideoId,
  formatDateDDMMYYYY,
  formatTime,
  hasVisibleHtmlText,
  parseGoogleDrivePdfUrl,
  sanitizeRichHtml,
} from '../utils/helpers';
import { PortalLogo } from './PortalLogo';

interface YTPlayerInstance {
  destroy: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setPlaybackRate: (suggestedRate: number) => void;
  getPlaybackRate: () => number;
  getCurrentTime: () => number;
  getDuration: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onPlaybackRateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function ensureYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevCallback) prevCallback();
      if (window.YT) resolve(window.YT);
    };
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

interface StudentWorkspaceProps {
  user: User;
  actualRole: UserRole;
  logoDataUrl?: string;
  initialCourseId?: string;
  unlockAllPreview?: boolean;
  showToast: (msg: string, type?: ToastType) => void;
}

const NORMAL_WORDS_PER_MINUTE = 200;
const SECONDS_PER_PDF_PAGE = 150; // ~2.5 mins per page at normal reading speed
const DEFAULT_PDF_SECONDS = 300; // 5 mins fallback when PDF page count is not specified
const DEFAULT_YOUTUBE_FALLBACK_SECONDS = 600; // 10 mins fallback before video metadata loads

function countWordsInTextOrHtml(value?: string): number {
  if (!value) return 0;
  const plain = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return 0;
  return plain.split(' ').filter(Boolean).length;
}

function getChapterDurationSeconds(ch: CourseChapter, detectedMediaSec?: number): number {
  const chType = ch.type || 'URL';
  const descWords = countWordsInTextOrHtml(ch.description);
  const descReadSec = Math.round((descWords / NORMAL_WORDS_PER_MINUTE) * 60);

  if (chType === 'YouTube') {
    if (detectedMediaSec && detectedMediaSec > 0) return Math.round(detectedMediaSec);
    if (ch.durationSeconds && ch.durationSeconds > 0) return Math.round(ch.durationSeconds);
    if (ch.estimatedMinutes && ch.estimatedMinutes > 0) return Math.round(ch.estimatedMinutes * 60);
    return DEFAULT_YOUTUBE_FALLBACK_SECONDS;
  }

  if (chType === 'PDF') {
    if (ch.pdfPages && ch.pdfPages > 0) {
      return Math.max(60, Math.round(ch.pdfPages * SECONDS_PER_PDF_PAGE + descReadSec));
    }
    if (ch.estimatedMinutes && ch.estimatedMinutes > 0) {
      return Math.max(60, Math.round(ch.estimatedMinutes * 60));
    }
    return Math.max(180, DEFAULT_PDF_SECONDS + descReadSec);
  }

  if (chType === 'URL') {
    if (ch.estimatedMinutes && ch.estimatedMinutes > 0) {
      return Math.max(60, Math.round(ch.estimatedMinutes * 60));
    }
    return Math.max(180, 120 + descReadSec);
  }

  if (chType === 'Webex' || chType === 'GoogleMeet') {
    if (ch.estimatedMinutes && ch.estimatedMinutes > 0) {
      return Math.max(60, Math.round(ch.estimatedMinutes * 60));
    }
    return 2700; // Default 45 mins for live sessions
  }

  // Quiz or Other
  const contentWords = countWordsInTextOrHtml(ch.content);
  const totalReadSec = Math.round(((descWords + contentWords) / NORMAL_WORDS_PER_MINUTE) * 60);
  if (ch.estimatedMinutes && ch.estimatedMinutes > 0) {
    return Math.max(60, Math.round(ch.estimatedMinutes * 60));
  }
  return Math.max(120, totalReadSec);
}

function formatCompactDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const totalMins = Math.round(safe / 60);
  if (totalMins < 60) return `${totalMins}m`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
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

  const [progressByCourseId, setProgressByCourseId] = useState<Record<string, StudentProgress>>({});
  const [completedChapters, setCompletedChapters] = useState<string[]>([]);
  const [examState, setExamState] = useState<StudentExamState>(DEFAULT_EXAM_STATE);
  const [activeView, setActiveView] = useState<StudentActiveView>({
    type: 'chapter',
    modIndex: 0,
    chIndex: 0,
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [progressExpanded, setProgressExpanded] = useState(false);

  // Course completion confetti, prompt & certificate email dispatch state
  const [showConfetti, setShowConfetti] = useState(false);
  const [showCompletionPrompt, setShowCompletionPrompt] = useState(false);
  const [sendingCertEmail, setSendingCertEmail] = useState(false);
  const [certEmailResult, setCertEmailResult] = useState<SendCertificateEmailResult | null>(null);

  // Per-video duration cache (seconds) and full-playback verification map
  const [youtubeDurations, setYoutubeDurations] = useState<Record<string, number>>({});
  const [fullyPlayedChapters, setFullyPlayedChapters] = useState<Record<string, boolean>>({});
  const ytProbeHostRef = useRef<HTMLDivElement>(null);

  // Load courses & all participant progress records for Home completion badges
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoadingCourses(true);
      try {
        const email = (user.email || '').toLowerCase();
        const isStaffPreview =
          actualRole === 'superadmin' || actualRole === 'admin' || actualRole === 'assistant';
        const [fetched, allProgress] = await Promise.all([
          isStaffPreview ? listAllCourses() : listEnrolledCoursesForStudent(email),
          listStudentProgressForUser(user.uid),
        ]);

        if (!mounted) return;
        setCourses(fetched);
        const map: Record<string, StudentProgress> = {};
        allProgress.forEach((p) => {
          if (p.courseId) map[p.courseId] = p;
        });
        setProgressByCourseId(map);

        if (initialCourseId && fetched.some((c) => c.id === initialCourseId)) {
          setActiveCourseId(initialCourseId);
        } else {
          setActiveCourseId('');
        }
      } finally {
        if (mounted) setLoadingCourses(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [user.email, user.uid, actualRole, initialCourseId]);

  const activeCourse = useMemo(
    () => (activeCourseId ? courses.find((c) => c.id === activeCourseId) || null : null),
    [courses, activeCourseId]
  );

  // Load Participant Progress for Active Course
  useEffect(() => {
    if (!activeCourse) return;
    let mounted = true;
    const fetchProgress = async () => {
      setCertEmailResult(null);
      setShowCompletionPrompt(false);
      setShowConfetti(false);
      const progress = await loadStudentProgress(user.uid, activeCourse.id);
      if (!mounted) return;
      const doneList = progress?.completedChapters || [];
      if (progress) {
        setCompletedChapters(doneList);
        setExamState(progress.exam || DEFAULT_EXAM_STATE);
        setProgressByCourseId((prev) => ({ ...prev, [activeCourse.id]: progress }));
      } else {
        setCompletedChapters([]);
        setExamState(DEFAULT_EXAM_STATE);
      }

      const mods = activeCourse.modules || [];
      if (mods.length === 0) {
        setActiveView({ type: 'profile' });
        return;
      }

      // Land on first incomplete chapter for midway courses, or Module 1 Ch 1 for fresh/complete
      let targetMod = 0;
      let targetCh = 0;
      let foundIncomplete = false;
      for (let m = 0; m < mods.length && !foundIncomplete; m += 1) {
        const chs = mods[m]?.chapters || [];
        for (let c = 0; c < chs.length; c += 1) {
          if (!doneList.includes(`m${m}_c${c}`)) {
            targetMod = m;
            targetCh = c;
            foundIncomplete = true;
            break;
          }
        }
      }
      setActiveView({ type: 'chapter', modIndex: targetMod, chIndex: targetCh });
    };
    fetchProgress();
    return () => {
      mounted = false;
    };
  }, [activeCourse?.id, user.uid]);

  const modules = activeCourse?.modules || [];
  const chapterKey = (mIdx: number, cIdx: number) => `m${mIdx}_c${cIdx}`;

  const allCourseChapterKeys = useMemo(() => {
    const keys: string[] = [];
    modules.forEach((m, mIdx) => {
      (m.chapters || []).forEach((_, cIdx) => {
        keys.push(chapterKey(mIdx, cIdx));
      });
    });
    return keys;
  }, [modules]);

  const areAllChaptersCompleted = useMemo(
    () =>
      allCourseChapterKeys.length > 0 &&
      allCourseChapterKeys.every((k) => completedChapters.includes(k)),
    [allCourseChapterKeys, completedChapters]
  );

  const isChapterDone = (mIdx: number, cIdx: number) =>
    unlockAllPreview || completedChapters.includes(chapterKey(mIdx, cIdx));

  const isStepUnlocked = (view: StudentActiveView): boolean => {
    if (unlockAllPreview) return true;
    if (view.type === 'profile') return true;
    if (modules.length === 0) {
      return view.type !== 'certificate' || Boolean(examState.passed || examState.completed);
    }

    if (view.type === 'chapter') {
      const { modIndex, chIndex } = view;
      if (modIndex === 0 && chIndex === 0) return true;
      if (chIndex > 0) return isChapterDone(modIndex, chIndex - 1);
      const prevChapters = modules[modIndex - 1]?.chapters || [];
      if (prevChapters.length === 0) return true;
      return isChapterDone(modIndex - 1, prevChapters.length - 1);
    }

    if (view.type === 'certificate') {
      return Boolean(examState.passed || examState.completed || areAllChaptersCompleted);
    }
    return false;
  };

  const progressMetrics = useMemo(() => {
    let totalSeconds = 0;
    let completedSeconds = 0;
    let totalChapters = 0;
    let completedCount = 0;

    modules.forEach((m, mIdx) => {
      (m.chapters || []).forEach((ch, cIdx) => {
        totalChapters += 1;
        const vid = (ch.type || 'URL') === 'YouTube' ? extractYouTubeVideoId(ch.content || '') : '';
        const dur = getChapterDurationSeconds(ch, vid ? youtubeDurations[vid] : undefined);
        totalSeconds += dur;
        if (completedChapters.includes(chapterKey(mIdx, cIdx))) {
          completedSeconds += dur;
          completedCount += 1;
        }
      });
    });

    const percent =
      totalChapters > 0 && totalSeconds > 0
        ? Math.min(100, Math.round((completedSeconds / totalSeconds) * 100))
        : examState.passed
          ? 100
          : 0;

    return {
      percent,
      totalSeconds,
      completedSeconds,
      totalChapters,
      completedCount,
    };
  }, [modules, completedChapters, youtubeDurations, examState.passed]);

  const progressPercent = progressMetrics.percent;

  // Hydrate cached full-playback flags & YouTube durations, and probe any uncached video durations
  useEffect(() => {
    if (!activeCourse) return;
    let cancelled = false;

    const cachedDurations: Record<string, number> = {};
    const playedFlags: Record<string, boolean> = {};
    const missingVideoIds: string[] = [];

    (activeCourse.modules || []).forEach((m, mIdx) => {
      (m.chapters || []).forEach((ch, cIdx) => {
        const key = chapterKey(mIdx, cIdx);
        try {
          if (localStorage.getItem(`pathshala_yt_done_${user.uid}_${activeCourse.id}_${key}`) === '1') {
            playedFlags[key] = true;
          }
        } catch {
          // Ignore storage error
        }

        if ((ch.type || 'URL') === 'YouTube') {
          const vid = extractYouTubeVideoId(ch.content || '');
          if (vid) {
            let foundDur = 0;
            try {
              const stored = Number(localStorage.getItem(`pathshala_yt_dur_${vid}`) || '0');
              if (Number.isFinite(stored) && stored > 0) foundDur = stored;
            } catch {
              foundDur = 0;
            }
            if (foundDur > 0) {
              cachedDurations[vid] = foundDur;
            } else if (!missingVideoIds.includes(vid)) {
              missingVideoIds.push(vid);
            }
          }
        }
      });
    });

    setFullyPlayedChapters(playedFlags);
    if (Object.keys(cachedDurations).length > 0) {
      setYoutubeDurations((prev) => ({ ...prev, ...cachedDurations }));
    }

    if (missingVideoIds.length === 0) return;

    const probeMissing = async () => {
      try {
        const YT = await ensureYouTubeApi();
        for (const vid of missingVideoIds) {
          if (cancelled || !ytProbeHostRef.current) break;
          const dur = await new Promise<number>((resolve) => {
            let settled = false;
            let probePlayer: YTPlayerInstance | null = null;
            const finish = (val: number) => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timeoutId);
              try {
                probePlayer?.destroy();
              } catch {
                // Ignore cleanup error
              }
              resolve(val);
            };
            const timeoutId = window.setTimeout(() => finish(0), 5000);

            try {
              ytProbeHostRef.current!.innerHTML = '';
              const el = document.createElement('div');
              ytProbeHostRef.current!.appendChild(el);
              probePlayer = new YT.Player(el, {
                videoId: vid,
                width: 1,
                height: 1,
                playerVars: { controls: 0, autoplay: 0, playsinline: 1, origin: window.location.origin },
                events: {
                  onReady: (ev) => {
                    const d = Number(ev.target.getDuration?.() || 0);
                    finish(d > 0 ? d : 0);
                  },
                },
              });
            } catch {
              finish(0);
            }
          });

          if (!cancelled && dur > 0) {
            try {
              localStorage.setItem(`pathshala_yt_dur_${vid}`, String(Math.round(dur)));
            } catch {
              // Ignore storage quota error
            }
            setYoutubeDurations((prev) => ({ ...prev, [vid]: Math.round(dur) }));
          }
        }
      } catch {
        // Ignore probe failures
      }
    };

    void probeMissing();
    return () => {
      cancelled = true;
    };
  }, [activeCourse?.id, user.uid]);

  const buildUpdatedExamForCompletion = useCallback(
    (ensureCertificateId: boolean): StudentExamState => {
      if (!activeCourse) return examState;
      const todayIso = new Date().toISOString().slice(0, 10);
      const nextCertId =
        ensureCertificateId && !examState.certificateId
          ? `NIWAS-B${activeCourse.batchNumber}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
          : examState.certificateId;
      return {
        ...examState,
        completed: true,
        passed: true,
        completedDate: examState.completedDate || todayIso,
        certificateId: nextCertId,
      };
    },
    [activeCourse, examState]
  );

  const handleSelectStep = (view: StudentActiveView) => {
    if (!isStepUnlocked(view)) {
      showToast('Please complete the preceding chapter first to unlock this section.', 'warning');
      return;
    }
    if (view.type === 'certificate' && activeCourse && !examState.certificateId) {
      const updatedExam = buildUpdatedExamForCompletion(true);
      setExamState(updatedExam);
      const nextProg: StudentProgress = {
        uid: user.uid,
        email: (user.email || '').toLowerCase(),
        courseId: activeCourse.id,
        completedChapters,
        exam: updatedExam,
      };
      setProgressByCourseId((prev) => ({ ...prev, [activeCourse.id]: nextProg }));
      void saveStudentProgress(nextProg);
    }
    setActiveView(view);
    setMobileDrawerOpen(false);
  };

  const handleVideoFullyPlayed = useCallback(
    (mIdx: number, cIdx: number) => {
      if (!activeCourse) return;
      const key = chapterKey(mIdx, cIdx);
      try {
        localStorage.setItem(`pathshala_yt_done_${user.uid}_${activeCourse.id}_${key}`, '1');
      } catch {
        // Ignore storage error
      }
      setFullyPlayedChapters((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    },
    [activeCourse, user.uid]
  );

  const handleVideoDurationDetected = useCallback((videoId: string, durationSec: number) => {
    if (!videoId || durationSec <= 0) return;
    const rounded = Math.round(durationSec);
    try {
      localStorage.setItem(`pathshala_yt_dur_${videoId}`, String(rounded));
    } catch {
      // Ignore storage quota error
    }
    setYoutubeDurations((prev) => (prev[videoId] === rounded ? prev : { ...prev, [videoId]: rounded }));
  }, []);

  const handleSendCertificateEmail = useCallback(
    async (courseRec: CourseRecord, certExamState: StudentExamState) => {
      const certId = certExamState.certificateId || `NIWAS-B${courseRec.batchNumber}-VERIFIED`;
      const issueFormatted = formatDateDDMMYYYY(
        certExamState.completedDate || new Date().toISOString().slice(0, 10)
      );
      setSendingCertEmail(true);
      try {
        const result = await sendCourseCompletionCertificateEmail({
          participantName: user.displayName || user.email || 'Participant',
          participantEmail: user.email || '',
          courseName: courseRec.name,
          batchNumber: courseRec.batchNumber,
          issueDateFormatted: issueFormatted,
          certificateId: certId,
          logoDataUrl,
        });
        setCertEmailResult(result);
        if (result.status === 'sent') {
          showToast(result.message, 'success');
        } else if (result.status === 'simulated') {
          showToast(result.message, 'info');
        } else {
          showToast(result.message, 'warning');
        }
      } finally {
        setSendingCertEmail(false);
      }
    },
    [user.displayName, user.email, logoDataUrl, showToast]
  );

  const handleConfirmGenerateAndEmailCertificate = useCallback(async () => {
    if (!activeCourse) return;
    const nextExam = buildUpdatedExamForCompletion(true);
    setExamState(nextExam);
    const nextProg: StudentProgress = {
      uid: user.uid,
      email: (user.email || '').toLowerCase(),
      courseId: activeCourse.id,
      completedChapters,
      exam: nextExam,
    };
    setProgressByCourseId((prev) => ({ ...prev, [activeCourse.id]: nextProg }));
    await saveStudentProgress(nextProg);

    setShowCompletionPrompt(false);
    setActiveView({ type: 'certificate' });
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    await handleSendCertificateEmail(activeCourse, nextExam);
  }, [
    activeCourse,
    buildUpdatedExamForCompletion,
    user.uid,
    user.email,
    completedChapters,
    handleSendCertificateEmail,
  ]);

  const handleMarkCompleteAndGoNext = useCallback(() => {
    if (!activeCourse || activeView.type !== 'chapter') return;
    const { modIndex, chIndex } = activeView;
    const key = chapterKey(modIndex, chIndex);
    const ch = modules[modIndex]?.chapters?.[chIndex];
    if (!ch || completedChapters.includes(key)) return;

    if ((ch.type || 'URL') === 'YouTube' && !fullyPlayedChapters[key] && !unlockAllPreview) {
      showToast('Please play the complete video before marking this chapter complete.', 'warning');
      return;
    }

    const updatedList = completedChapters.includes(key)
      ? completedChapters
      : [...completedChapters, key];
    const allDoneNow =
      allCourseChapterKeys.length > 0 &&
      allCourseChapterKeys.every((k) => updatedList.includes(k));

    const nextExamState = allDoneNow
      ? buildUpdatedExamForCompletion(false)
      : examState;

    setCompletedChapters(updatedList);
    if (allDoneNow) {
      setExamState(nextExamState);
    }

    const nextProg: StudentProgress = {
      uid: user.uid,
      email: (user.email || '').toLowerCase(),
      courseId: activeCourse.id,
      completedChapters: updatedList,
      exam: nextExamState,
    };
    setProgressByCourseId((prev) => ({ ...prev, [activeCourse.id]: nextProg }));
    void saveStudentProgress(nextProg);

    if (allDoneNow) {
      setShowConfetti(true);
      setShowCompletionPrompt(true);
      setMobileDrawerOpen(false);
      return;
    }

    let nextView: StudentActiveView | null = null;
    const currentModChapters = modules[modIndex]?.chapters || [];
    if (chIndex + 1 < currentModChapters.length) {
      nextView = { type: 'chapter', modIndex, chIndex: chIndex + 1 };
    } else {
      for (let m = modIndex + 1; m < modules.length; m += 1) {
        if ((modules[m]?.chapters || []).length > 0) {
          nextView = { type: 'chapter', modIndex: m, chIndex: 0 };
          break;
        }
      }
    }

    if (nextView) {
      setActiveView(nextView);
    }
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    activeCourse,
    activeView,
    modules,
    completedChapters,
    allCourseChapterKeys,
    fullyPlayedChapters,
    unlockAllPreview,
    showToast,
    buildUpdatedExamForCompletion,
    examState,
    user.uid,
    user.email,
  ]);

  if (loadingCourses) {
    return (
      <div className="max-w-3xl mx-auto my-12 bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading your courses...
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <div className="max-w-2xl mx-auto my-10 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-3">
        <h2 className="text-lg font-extrabold text-[#0B2545]">No Enrolled Courses Yet</h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Your email (<strong>{user.email}</strong>) is registered, but you have not been added to an active course classroom yet. Please contact your Course Assistant.
        </p>
      </div>
    );
  }

  if (!activeCourse) {
    const userEmail = user.email || '';
    const userDisplayName = user.displayName || '';

    interface LiveSessionEntry {
      key: string;
      platform: 'Webex' | 'GoogleMeet';
      courseId: string;
      courseName: string;
      batchNumber: string;
      title: string;
      scheduleLabel: string;
      joinUrl: string;
    }

    const upcomingLiveSessions: LiveSessionEntry[] = [];
    courses.forEach((c) => {
      if (c.details?.webexRoomUrl) {
        upcomingLiveSessions.push({
          key: `${c.id}_batch_webex`,
          platform: 'Webex',
          courseId: c.id,
          courseName: c.name,
          batchNumber: c.batchNumber,
          title: `Batch ${c.batchNumber} Live Classroom (Webex)`,
          scheduleLabel: 'Recurring Live Room',
          joinUrl: buildSignedInWebexUrl(c.details.webexRoomUrl, userEmail, userDisplayName),
        });
      }
      if (c.details?.googleMeetUrl) {
        upcomingLiveSessions.push({
          key: `${c.id}_batch_meet`,
          platform: 'GoogleMeet',
          courseId: c.id,
          courseName: c.name,
          batchNumber: c.batchNumber,
          title: `Batch ${c.batchNumber} Live Classroom (Google Meet)`,
          scheduleLabel: 'Recurring Live Room',
          joinUrl: buildSignedInGoogleMeetUrl(c.details.googleMeetUrl, userEmail),
        });
      }
      (c.modules || []).forEach((m, mIdx) => {
        (m.chapters || []).forEach((ch, cIdx) => {
          const t = ch.type || 'URL';
          const rawUrl = (ch.content || '').trim();
          if ((t === 'Webex' || t === 'GoogleMeet') && rawUrl) {
            upcomingLiveSessions.push({
              key: `${c.id}_m${mIdx}_c${cIdx}`,
              platform: t,
              courseId: c.id,
              courseName: c.name,
              batchNumber: c.batchNumber,
              title: ch.name || `Live Session ${cIdx + 1}`,
              scheduleLabel: ch.meetingSchedule
                ? formatScheduleLabel(ch.meetingSchedule)
                : 'Live Class Chapter',
              joinUrl:
                t === 'GoogleMeet'
                  ? buildSignedInGoogleMeetUrl(rawUrl, userEmail)
                  : buildSignedInWebexUrl(rawUrl, userEmail, userDisplayName),
            });
          }
        });
      });
    });

    return (
      <main className="flex-1 px-3.5 py-6 sm:p-6 lg:p-8 pb-24 w-full">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-1.5">
            <div className="text-xs font-bold text-teal-700">Participant Portal</div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2545]">
                My Enrolled Courses
              </h2>
              <span className="text-xs font-extrabold text-slate-500">
                Enrolled Courses ({courses.length})
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Select a course card to open its curriculum, or join a live Webex / Google Meet class directly signed in as{' '}
              <strong className="text-slate-700">{userEmail}</strong>.
            </p>
          </div>

          {upcomingLiveSessions.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-teal-700 shrink-0" />
                  <h3 className="text-sm font-extrabold text-[#0B2545]">
                    Live Classes — Webex &amp; Google Meet
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  Opens externally signed in as {userEmail}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {upcomingLiveSessions.slice(0, 6).map((sess) => (
                  <div
                    key={sess.key}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                      sess.platform === 'Webex'
                        ? 'border-sky-200 bg-sky-50/50'
                        : 'border-emerald-200 bg-emerald-50/50'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-[11px] font-extrabold">
                        <span
                          className={
                            sess.platform === 'Webex' ? 'text-sky-800' : 'text-emerald-800'
                          }
                        >
                          {sess.platform === 'Webex' ? 'Cisco Webex' : 'Google Meet'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500 truncate">Batch {sess.batchNumber}</span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold text-[#0B2545] truncate">
                        {sess.title}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate tabular-nums">
                        {sess.scheduleLabel}
                      </div>
                    </div>

                    <a
                      href={sess.joinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-white text-xs font-extrabold shadow-xs inline-flex items-center gap-1.5 shrink-0 transition ${
                        sess.platform === 'Webex'
                          ? 'bg-sky-700 hover:bg-sky-800'
                          : 'bg-emerald-700 hover:bg-emerald-800'
                      }`}
                    >
                      <span>Join</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {courses.map((c) => {
              const prog = progressByCourseId[c.id];
              const cKeys: string[] = [];
              (c.modules || []).forEach((m, mIdx) => {
                (m.chapters || []).forEach((_, cIdx) => {
                  cKeys.push(`m${mIdx}_c${cIdx}`);
                });
              });
              const doneChaptersForCourse = prog?.completedChapters || [];
              const allChDone =
                cKeys.length > 0 && cKeys.every((k) => doneChaptersForCourse.includes(k));
              const isCompleted = Boolean(prog && (prog.exam?.passed || prog.exam?.completed || allChDone));
              const completedDateStr = prog?.exam?.completedDate
                ? formatDateDDMMYYYY(prog.exam.completedDate)
                : '';

              const webexJoinUrl = c.details?.webexRoomUrl
                ? buildSignedInWebexUrl(c.details.webexRoomUrl, userEmail, userDisplayName)
                : '';
              const meetJoinUrl = c.details?.googleMeetUrl
                ? buildSignedInGoogleMeetUrl(c.details.googleMeetUrl, userEmail)
                : '';

              return (
                <div
                  key={c.id}
                  className={`group rounded-2xl border bg-white p-4 sm:p-5 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-3 ${
                    isCompleted
                      ? 'border-emerald-300/90 hover:border-emerald-500 hover:bg-emerald-50/25'
                      : 'border-slate-200 hover:bg-teal-50/40 hover:border-teal-400'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveCourseId(c.id)}
                    className="w-full text-left flex-1 flex flex-col gap-3 focus:outline-none"
                  >
                    <div className="w-full flex items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-teal-800">Batch {c.batchNumber}</span>
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            {completedDateStr ? `Completed · ${completedDateStr}` : 'Completed'}
                          </span>
                        </span>
                      ) : (
                        <span
                          className={`font-bold ${
                            c.status === 'Active' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {c.status}
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#0B2545] group-hover:text-teal-800 leading-snug">
                        {c.name}
                      </h3>
                      {(c.details?.startDate || c.details?.endDate) && (
                        <div className="text-xs text-slate-500 mt-1.5 font-medium tabular-nums">
                          {c.details.startDate ? formatDateDDMMYYYY(c.details.startDate) : ''}
                          {c.details.startDate && c.details.endDate ? ' to ' : ''}
                          {c.details.endDate ? formatDateDDMMYYYY(c.details.endDate) : ''}
                        </div>
                      )}
                    </div>
                  </button>

                  {(webexJoinUrl || meetJoinUrl) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {webexJoinUrl && (
                        <a
                          href={webexJoinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-extrabold inline-flex items-center gap-1.5 transition"
                        >
                          <Video className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                          <span>Join Webex</span>
                          <ExternalLink className="w-3 h-3 text-sky-600" />
                        </a>
                      )}
                      {meetJoinUrl && (
                        <a
                          href={meetJoinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-extrabold inline-flex items-center gap-1.5 transition"
                        >
                          <Video className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span>Join Google Meet</span>
                          <ExternalLink className="w-3 h-3 text-emerald-600" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      {c.details?.sector || 'Water'} · {c.details?.courseType || 'Certificate Course'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCourseId(c.id)}
                      className="font-bold text-teal-700 group-hover:translate-x-0.5 transition-transform"
                    >
                      {isCompleted ? 'Review →' : 'Open →'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  const activeMobileLabel =
    activeView.type === 'profile'
      ? 'Course Profile'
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

      {(activeCourse.details?.webexRoomUrl || activeCourse.details?.googleMeetUrl) && (
        <div className="px-3 py-2 border-b border-slate-200 bg-white flex flex-wrap gap-1.5 shrink-0">
          {activeCourse.details.webexRoomUrl && (
            <a
              href={buildSignedInWebexUrl(
                activeCourse.details.webexRoomUrl,
                user.email || '',
                user.displayName || ''
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[115px] min-h-[34px] px-2.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span>Join Webex</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          )}
          {activeCourse.details.googleMeetUrl && (
            <a
              href={buildSignedInGoogleMeetUrl(
                activeCourse.details.googleMeetUrl,
                user.email || ''
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[115px] min-h-[34px] px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span>Google Meet</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          )}
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-3 space-y-3 pb-24 lg:pb-10">
        <button
          type="button"
          onClick={() => setProgressExpanded((prev) => !prev)}
          aria-expanded={progressExpanded}
          className="w-full text-left rounded-xl bg-[#0B2545] border border-blue-900/80 text-white overflow-hidden transition hover:border-teal-500/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
        >
          <div className="relative px-3 py-2.5 overflow-hidden">
            {/* Left-to-right injection fill */}
            <div
              className={`absolute inset-y-0 left-0 bg-gradient-to-r from-teal-600/85 via-teal-500/80 to-emerald-400/85 transition-all duration-500 ease-out pointer-events-none ${
                progressPercent > 0 && progressPercent < 100 ? 'border-r-2 border-teal-200/90' : ''
              }`}
              style={{ width: `${progressPercent}%` }}
            />
            <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-extrabold">
              <span className="drop-shadow-xs">Course Completion</span>
              <span className="text-teal-200 tabular-nums drop-shadow-xs">{progressPercent}%</span>
            </div>
          </div>

          {progressExpanded && (
            <div className="px-3 py-2.5 bg-slate-900/90 border-t border-blue-900/80 space-y-1 text-[11px] text-blue-100 tabular-nums">
              {progressMetrics.totalSeconds > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-blue-200">Completed time</span>
                  <span className="font-bold text-white">
                    {formatCompactDuration(progressMetrics.completedSeconds)} /{' '}
                    {formatCompactDuration(progressMetrics.totalSeconds)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-blue-200">Chapters completed</span>
                <span className="font-bold text-white">
                  {progressMetrics.completedCount} / {progressMetrics.totalChapters}
                </span>
              </div>
            </div>
          )}
        </button>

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
                  const chVid =
                    (ch.type || 'URL') === 'YouTube'
                      ? extractYouTubeVideoId(ch.content || '')
                      : '';
                  const chSec = getChapterDurationSeconds(
                    ch,
                    chVid ? youtubeDurations[chVid] : undefined
                  );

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
                      <span className="leading-snug break-words min-w-0 flex-1">
                        {cIdx + 1}. {ch.name || `Chapter ${cIdx + 1}`}
                      </span>
                      <span className="shrink-0 mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-semibold tabular-nums ${
                            isActive ? 'text-blue-200' : 'text-slate-400'
                          }`}
                        >
                          {formatCompactDuration(chSec)}
                        </span>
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
              userEmail={user.email || ''}
              userDisplayName={user.displayName || ''}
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
              userId={user.uid}
              userEmail={user.email || ''}
              userDisplayName={user.displayName || ''}
              course={activeCourse}
              modIndex={activeView.modIndex}
              chIndex={activeView.chIndex}
              isCompleted={completedChapters.includes(
                chapterKey(activeView.modIndex, activeView.chIndex)
              )}
              isVideoFullyPlayed={Boolean(
                fullyPlayedChapters[chapterKey(activeView.modIndex, activeView.chIndex)]
              )}
              unlockAllPreview={unlockAllPreview}
              onDurationDetected={handleVideoDurationDetected}
              onVideoFullyPlayed={() =>
                handleVideoFullyPlayed(activeView.modIndex, activeView.chIndex)
              }
              onMarkCompleteAndNext={handleMarkCompleteAndGoNext}
              showToast={showToast}
            />
          )}

          {activeView.type === 'certificate' && (
            <CertificateView
              user={user}
              course={activeCourse}
              examState={examState}
              logoDataUrl={logoDataUrl}
              sendingEmail={sendingCertEmail}
              emailResult={certEmailResult}
              onEmailCertificate={() => void handleSendCertificateEmail(activeCourse, examState)}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Confetti Burst on Course Completion */}
      {showConfetti && <ConfettiBurst onDone={() => setShowConfetti(false)} />}

      {/* Congratulations & Certificate Confirmation Modal */}
      {showCompletionPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-complete-title"
          className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shadow-inner">
              <Award className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-teal-700">
                100% Curriculum Completed
              </div>
              <h2 id="course-complete-title" className="text-xl sm:text-2xl font-extrabold text-[#0B2545]">
                Congratulations!
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                You have successfully completed <strong>{activeCourse.name}</strong> (Batch{' '}
                {activeCourse.batchNumber}).
              </p>
            </div>

            <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-4 space-y-1.5">
              <div className="text-sm font-extrabold text-[#0B2545]">
                Would you like a Course Completion Certificate?
              </div>
              <p className="text-xs text-slate-600">
                Choosing Yes will display your certificate for download and automatically email a copy to{' '}
                <strong className="text-teal-900">{user.email}</strong>.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowCompletionPrompt(false)}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold transition"
              >
                Not Now
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmGenerateAndEmailCertificate()}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center justify-center gap-1.5 transition"
              >
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>Yes, Get Certificate</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden YouTube metadata probe container for accurate aggregate course duration */}
      <div
        ref={ytProbeHostRef}
        aria-hidden="true"
        className="fixed -left-[9999px] -top-[9999px] w-px h-px opacity-0 pointer-events-none overflow-hidden"
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Sub-Views
// ---------------------------------------------------------------------------
const CourseProfileView: React.FC<{
  course: CourseRecord;
  userEmail: string;
  userDisplayName: string;
  onGoToModules: () => void;
}> = ({ course, userEmail, userDisplayName, onGoToModules }) => {
  const d = course.details;
  const startStr = d?.startDate ? formatDateDDMMYYYY(d.startDate) : '—';
  const endStr = d?.endDate ? formatDateDDMMYYYY(d.endDate) : '—';
  const syllabusInfo = parseGoogleDrivePdfUrl(d?.syllabusUrl || '');
  const webexJoinUrl = d?.webexRoomUrl
    ? buildSignedInWebexUrl(d.webexRoomUrl, userEmail, userDisplayName)
    : '';
  const meetJoinUrl = d?.googleMeetUrl
    ? buildSignedInGoogleMeetUrl(d.googleMeetUrl, userEmail)
    : '';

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

      {(webexJoinUrl || meetJoinUrl) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B2545]">
              <Video className="w-4 h-4 text-teal-700" />
              <span>Live Classes &amp; Virtual Classrooms</span>
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Opens outside signed in as <strong className="text-slate-700">{userEmail}</strong>
            </span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {webexJoinUrl && (
              <a
                href={webexJoinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-2 transition"
              >
                <Video className="w-4 h-4 shrink-0" />
                <span>Join Webex Live Class</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
            {meetJoinUrl && (
              <a
                href={meetJoinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-2 transition"
              >
                <Video className="w-4 h-4 shrink-0" />
                <span>Join Google Meet</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
          </div>
        </div>
      )}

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

const ALLOWED_YOUTUBE_SPEEDS = [0.75, 1, 1.25, 1.5] as const;

const GuardedYouTubePlayer: React.FC<{
  videoId: string;
  title: string;
  storageKey: string;
  onDurationDetected?: (videoId: string, durationSec: number) => void;
  onVideoFullyPlayed?: () => void;
}> = ({ videoId, title, storageKey, onDurationDetected, onVideoFullyPlayed }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const playerHostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const completedSentRef = useRef(false);
  const maxWatchedRef = useRef<number>(0);
  const lastKnownTimeRef = useRef<number>(0);
  const isPlayingRef = useRef(false);
  const pendingResumeTimeRef = useRef<number>(0);
  const shouldAutoResumeRef = useRef(false);
  const pausedByVisibilityRef = useRef(false);

  const onDurationDetectedRef = useRef(onDurationDetected);
  onDurationDetectedRef.current = onDurationDetected;
  const onVideoFullyPlayedRef = useRef(onVideoFullyPlayed);
  onVideoFullyPlayedRef.current = onVideoFullyPlayed;

  const [ready, setReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [maxWatched, setMaxWatched] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [seekNotice, setSeekNotice] = useState(false);

  const persistKey = `pathshala_yt_watched_${storageKey}`;
  const posPersistKey = `pathshala_yt_pos_${storageKey}`;
  const playingPersistKey = `pathshala_yt_playing_${storageKey}`;

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement === wrapperRef.current));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    let pollId: number | null = null;
    let lastPersistTime = 0;
    let reportedDuration = 0;

    completedSentRef.current = false;
    pausedByVisibilityRef.current = false;
    isPlayingRef.current = false;

    let initialWatched = 0;
    let initialPos = 0;
    let wasPlaying = false;
    try {
      const savedMax = Number(localStorage.getItem(persistKey) || '0');
      if (Number.isFinite(savedMax) && savedMax > 0) initialWatched = savedMax;
      const savedPos = Number(localStorage.getItem(posPersistKey) || '0');
      if (Number.isFinite(savedPos) && savedPos > 0) initialPos = savedPos;
      wasPlaying = sessionStorage.getItem(playingPersistKey) === '1';
    } catch {
      initialWatched = 0;
      initialPos = 0;
      wasPlaying = false;
    }

    const effectiveMax = Math.max(initialWatched, initialPos);
    maxWatchedRef.current = effectiveMax;
    lastKnownTimeRef.current = initialPos;
    pendingResumeTimeRef.current = initialPos > 0.5 ? initialPos : 0;
    shouldAutoResumeRef.current = wasPlaying;

    setMaxWatched(effectiveMax);
    setCurrentTime(initialPos);
    setDuration(0);
    setIsPlaying(false);
    setPlaybackRate(1);
    setReady(false);
    setSeekNotice(false);

    const saveWatched = (val: number) => {
      try {
        localStorage.setItem(persistKey, String(Math.floor(val * 10) / 10));
      } catch {
        // Ignore storage quota issues
      }
    };

    const savePosition = (val: number, playingFlag?: boolean) => {
      try {
        localStorage.setItem(posPersistKey, String(Math.floor(Math.max(0, val) * 10) / 10));
        if (typeof playingFlag === 'boolean') {
          sessionStorage.setItem(playingPersistKey, playingFlag ? '1' : '0');
        }
      } catch {
        // Ignore storage quota issues
      }
    };

    const reportDuration = (d: number) => {
      if (d > 0 && Math.abs(d - reportedDuration) >= 1) {
        reportedDuration = d;
        onDurationDetectedRef.current?.(videoId, d);
      }
    };

    const handleVisibilityChange = () => {
      const p = playerRef.current;
      if (document.hidden) {
        let exactTime = lastKnownTimeRef.current;
        try {
          const liveT = Number(p?.getCurrentTime?.());
          if (Number.isFinite(liveT) && liveT >= 0) exactTime = liveT;
        } catch {
          // Fallback to lastKnownTimeRef
        }
        const currentlyPlaying = isPlayingRef.current;
        savePosition(exactTime, currentlyPlaying);
        saveWatched(Math.max(maxWatchedRef.current, exactTime));
        if (currentlyPlaying) {
          pausedByVisibilityRef.current = true;
          try {
            p?.pauseVideo?.();
          } catch {
            // Ignore pause error
          }
        }
      } else if (pausedByVisibilityRef.current && p) {
        pausedByVisibilityRef.current = false;
        const resumeAt = lastKnownTimeRef.current;
        try {
          if (resumeAt > 0.5) p.seekTo(resumeAt, true);
          p.playVideo();
        } catch {
          // Ignore resume error
        }
      }
    };

    const handlePageHide = () => {
      let exactTime = lastKnownTimeRef.current;
      try {
        const liveT = Number(playerRef.current?.getCurrentTime?.());
        if (Number.isFinite(liveT) && liveT >= 0) exactTime = liveT;
      } catch {
        // Ignore
      }
      savePosition(exactTime, isPlayingRef.current);
      saveWatched(Math.max(maxWatchedRef.current, exactTime));
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    ensureYouTubeApi().then((YT) => {
      if (cancelled || !playerHostRef.current) return;
      playerHostRef.current.innerHTML = '';
      const mountEl = document.createElement('div');
      mountEl.className = 'w-full h-full';
      playerHostRef.current.appendChild(mountEl);

      const player = new YT.Player(mountEl, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          controls: 0,
          disablekb: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          fs: 0,
          iv_load_policy: 3,
          ...(initialPos >= 1 ? { start: Math.floor(initialPos) } : {}),
          origin: window.location.origin,
        },
        events: {
          onReady: (ev) => {
            if (cancelled) return;
            const d = Number(ev.target.getDuration() || 0);
            if (d > 0) {
              setDuration(d);
              reportDuration(d);
            }
            ev.target.setPlaybackRate(1);
            if (pendingResumeTimeRef.current > 0.5) {
              const targetResume =
                d > 2 ? Math.min(pendingResumeTimeRef.current, d - 0.5) : pendingResumeTimeRef.current;
              pendingResumeTimeRef.current = targetResume;
              ev.target.seekTo(targetResume, true);
              setCurrentTime(targetResume);
              lastKnownTimeRef.current = targetResume;
            }
            setReady(true);
            if (shouldAutoResumeRef.current) {
              shouldAutoResumeRef.current = false;
              ev.target.playVideo();
            }
          },
          onPlaybackRateChange: (ev) => {
            const rate = Number(ev.data || 1);
            if (rate > 1.5) {
              ev.target.setPlaybackRate(1.5);
              setPlaybackRate(1.5);
            } else {
              setPlaybackRate(rate);
            }
          },
          onStateChange: (ev) => {
            const playingState = YT.PlayerState?.PLAYING ?? 1;
            const pausedState = YT.PlayerState?.PAUSED ?? 2;
            const endedState = YT.PlayerState?.ENDED ?? 0;

            const nowPlaying = ev.data === playingState;
            isPlayingRef.current = nowPlaying;
            setIsPlaying(nowPlaying);

            if (nowPlaying && pendingResumeTimeRef.current > 0.5) {
              const target = pendingResumeTimeRef.current;
              pendingResumeTimeRef.current = 0;
              const liveT = Number(ev.target.getCurrentTime?.() || 0);
              if (Math.abs(liveT - target) > 1.5) {
                ev.target.seekTo(target, true);
                setCurrentTime(target);
                lastKnownTimeRef.current = target;
              }
            }

            if (ev.data === pausedState && !pausedByVisibilityRef.current) {
              const liveT = Number(ev.target.getCurrentTime?.() || lastKnownTimeRef.current);
              lastKnownTimeRef.current = liveT;
              savePosition(liveT, false);
            }

            if (ev.data === endedState) {
              isPlayingRef.current = false;
              const d = Number(ev.target.getDuration() || 0);
              if (d > 0) {
                reportDuration(d);
                maxWatchedRef.current = Math.max(maxWatchedRef.current, d);
                setMaxWatched(maxWatchedRef.current);
                setCurrentTime(d);
                lastKnownTimeRef.current = d;
                saveWatched(maxWatchedRef.current);
                savePosition(0, false);
              }
              if (!completedSentRef.current) {
                completedSentRef.current = true;
                onVideoFullyPlayedRef.current?.();
              }
            }
          },
        },
      });

      playerRef.current = player;

      pollId = window.setInterval(() => {
        const p = playerRef.current;
        if (!p) return;
        try {
          const d = Number(p.getDuration?.() || 0);
          const t = Number(p.getCurrentTime?.() || 0);
          const rate = Number(p.getPlaybackRate?.() || 1);

          if (d > 0) {
            setDuration(d);
            reportDuration(d);
          }
          if (rate > 1.5) {
            p.setPlaybackRate(1.5);
            setPlaybackRate(1.5);
          }

          // Guard against skipping ahead past played duration
          if (pendingResumeTimeRef.current <= 0 && t > maxWatchedRef.current + 2.5) {
            p.seekTo(maxWatchedRef.current, true);
            setCurrentTime(maxWatchedRef.current);
            lastKnownTimeRef.current = maxWatchedRef.current;
            setSeekNotice(true);
            return;
          }

          setCurrentTime(t);
          lastKnownTimeRef.current = t;
          if (t > maxWatchedRef.current) {
            maxWatchedRef.current = t;
            setMaxWatched(t);
          }

          const now = Date.now();
          if (now - lastPersistTime > 1200) {
            lastPersistTime = now;
            saveWatched(maxWatchedRef.current);
            if (!(d > 5 && t >= d - 1)) {
              savePosition(t, isPlayingRef.current);
            }
          }

          if (d > 5 && t >= d - 1 && !completedSentRef.current) {
            completedSentRef.current = true;
            maxWatchedRef.current = d;
            setMaxWatched(d);
            saveWatched(d);
            savePosition(0, false);
            onVideoFullyPlayedRef.current?.();
          }
        } catch {
          // Player may be unmounting
        }
      }, 250);
    });

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      if (pollId !== null) window.clearInterval(pollId);

      let finalTime = lastKnownTimeRef.current;
      try {
        const liveT = Number(playerRef.current?.getCurrentTime?.());
        if (Number.isFinite(liveT) && liveT >= 0) finalTime = liveT;
      } catch {
        // Ignore read error during unmount
      }
      saveWatched(Math.max(maxWatchedRef.current, finalTime));
      if (!completedSentRef.current && finalTime > 0) {
        savePosition(finalTime, isPlayingRef.current || pausedByVisibilityRef.current);
      }

      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore cleanup failure
      }
      playerRef.current = null;
    };
  }, [videoId, persistKey, posPersistKey, playingPersistKey]);

  useEffect(() => {
    if (!seekNotice) return;
    const t = window.setTimeout(() => setSeekNotice(false), 2600);
    return () => window.clearTimeout(t);
  }, [seekNotice]);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (isPlaying) {
      p.pauseVideo();
      try {
        sessionStorage.setItem(playingPersistKey, '0');
      } catch {
        // Ignore
      }
    } else {
      p.playVideo();
      try {
        sessionStorage.setItem(playingPersistKey, '1');
      } catch {
        // Ignore
      }
    }
  };

  const toggleMute = () => {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (p.isMuted()) {
      p.unMute();
      setIsMuted(false);
    } else {
      p.mute();
      setIsMuted(true);
    }
  };

  const handleSpeedSelect = (rate: number) => {
    const capped = Math.min(1.5, rate);
    playerRef.current?.setPlaybackRate(capped);
    setPlaybackRate(capped);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const requested = Number(e.target.value);
    const allowedMax = maxWatchedRef.current;
    if (requested > allowedMax + 0.5) {
      setSeekNotice(true);
    }
    const clamped = Math.min(requested, allowedMax);
    playerRef.current?.seekTo(clamped, true);
    lastKnownTimeRef.current = clamped;
    setCurrentTime(clamped);
    try {
      localStorage.setItem(posPersistKey, String(Math.floor(clamped * 10) / 10));
    } catch {
      // Ignore storage quota issues
    }
  };

  const toggleFullscreen = () => {
    if (!wrapperRef.current) return;
    if (document.fullscreenElement === wrapperRef.current) {
      void document.exitFullscreen();
    } else {
      void wrapperRef.current.requestFullscreen?.();
    }
  };

  const safeDuration = Math.max(duration, 1);
  const currentPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));
  const unlockedPct = Math.min(100, Math.max(0, (maxWatched / safeDuration) * 100));

  return (
    <div
      ref={wrapperRef}
      className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 shadow-inner flex flex-col"
    >
      <div className="relative aspect-video bg-slate-950 w-full select-none">
        <div
          ref={playerHostRef}
          aria-label={title}
          className="w-full h-full pointer-events-none"
        />
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause video' : 'Play video'}
          className="absolute inset-0 w-full h-full flex items-center justify-center bg-transparent focus:outline-none group"
        >
          {!isPlaying && (
            <span className="w-14 h-14 rounded-full bg-[#0B2545]/85 group-hover:bg-teal-600 text-white shadow-xl border border-white/25 flex items-center justify-center transition">
              <Play className="w-6 h-6 ml-0.5 fill-current" />
            </span>
          )}
        </button>

        {seekNotice && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-slate-900/90 text-amber-200 text-xs font-bold border border-amber-400/40 shadow-lg pointer-events-none whitespace-nowrap">
            Play bar can only be dragged up to the watched time
          </div>
        )}
      </div>

      {/* Guarded Custom Control Bar */}
      <div className="bg-slate-900 text-white px-3.5 py-2.5 space-y-2 border-t border-slate-800">
        {/* Scrub Track */}
        <div className="relative flex items-center h-4">
          <div className="absolute inset-x-0 h-1.5 rounded-full bg-slate-700 overflow-hidden pointer-events-none">
            <div
              className="h-full bg-slate-400/60"
              style={{ width: `${unlockedPct}%` }}
            />
          </div>
          <div
            className="absolute left-0 h-1.5 rounded-full bg-teal-400 pointer-events-none"
            style={{ width: `${currentPct}%` }}
          />
          <input
            type="range"
            min={0}
            max={safeDuration}
            step={0.25}
            value={Math.min(currentTime, safeDuration)}
            onChange={handleSeek}
            disabled={!ready}
            aria-label="Video playback progress"
            className="relative z-10 w-full h-4 opacity-0 cursor-pointer disabled:cursor-not-allowed"
          />
        </div>

        {/* Actions Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              disabled={!ready}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 flex items-center justify-center transition"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              disabled={!ready}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 flex items-center justify-center transition"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <span className="font-mono text-[11px] sm:text-xs text-slate-200 tabular-nums pl-1">
              {formatTime(Math.floor(currentTime))} / {formatTime(Math.floor(duration))}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div
              className="inline-flex items-center rounded-lg bg-slate-800 p-0.5 border border-slate-700"
              role="group"
              aria-label="Playback speed (max 1.5x)"
            >
              {ALLOWED_YOUTUBE_SPEEDS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => handleSpeedSelect(spd)}
                  disabled={!ready}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold tabular-nums transition ${
                    playbackRate === spd
                      ? 'bg-teal-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center transition"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ChapterContentView: React.FC<{
  userId: string;
  userEmail: string;
  userDisplayName: string;
  course: CourseRecord;
  modIndex: number;
  chIndex: number;
  isCompleted: boolean;
  isVideoFullyPlayed: boolean;
  unlockAllPreview: boolean;
  onDurationDetected: (videoId: string, durationSec: number) => void;
  onVideoFullyPlayed: () => void;
  onMarkCompleteAndNext: () => void;
  showToast: (msg: string, type?: ToastType) => void;
}> = ({
  userId,
  userEmail,
  userDisplayName,
  course,
  modIndex,
  chIndex,
  isCompleted,
  isVideoFullyPlayed,
  unlockAllPreview,
  onDurationDetected,
  onVideoFullyPlayed,
  onMarkCompleteAndNext,
  showToast,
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
  const isVideoLocked = chType === 'YouTube' && !isVideoFullyPlayed && !unlockAllPreview;
  const isButtonDeactivated = isCompleted || isVideoLocked;

  const signedInWebexUrl =
    chType === 'Webex' && chContent
      ? buildSignedInWebexUrl(chContent, userEmail, userDisplayName)
      : '';
  const signedInMeetUrl =
    chType === 'GoogleMeet' && chContent
      ? buildSignedInGoogleMeetUrl(chContent, userEmail)
      : '';

  const handleCopyMeetingLink = (urlToCopy: string) => {
    if (!urlToCopy) return;
    navigator.clipboard
      ?.writeText(urlToCopy)
      .then(() => showToast('Meeting link copied to clipboard.', 'success'))
      .catch(() => showToast('Could not copy link automatically.', 'info'));
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-5">
      <div className="space-y-1 border-b border-slate-100 pb-3">
        <div className="text-xs text-slate-500 font-medium">
          Module {modIndex + 1} · Chapter {chIndex + 1} ·{' '}
          {chType === 'GoogleMeet' ? 'Google Meet' : chType}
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
        <GuardedYouTubePlayer
          videoId={extractYouTubeVideoId(chContent)}
          title={ch.name || 'Video Lecture'}
          storageKey={`${userId}_${course.id}_m${modIndex}_c${chIndex}`}
          onDurationDetected={onDurationDetected}
          onVideoFullyPlayed={onVideoFullyPlayed}
        />
      )}

      {chType === 'Webex' && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-900">
                <Video className="w-4 h-4 text-sky-700" />
                <span>Cisco Webex Live Class</span>
              </div>
              {ch.meetingSchedule && (
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0B2545] tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-sky-700" />
                  <span>Scheduled: {formatScheduleLabel(ch.meetingSchedule)}</span>
                </div>
              )}
              <div className="text-xs text-slate-600">
                Opens in Webex outside this portal signed in as{' '}
                <strong className="text-sky-950">{userEmail}</strong>
                {userDisplayName ? ` (${userDisplayName})` : ''}.
              </div>
            </div>

            {signedInWebexUrl && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyMeetingLink(signedInWebexUrl)}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-sky-200 text-sky-900 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
                <a
                  href={signedInWebexUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-1.5"
                >
                  <span>Join Webex Meeting</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          {signedInWebexUrl ? (
            <div className="px-3 py-2 rounded-xl bg-white/80 border border-sky-200/80 text-[11px] font-medium text-slate-600 break-all">
              {chContent}
            </div>
          ) : (
            <div className="text-xs text-amber-800 font-semibold">
              No Webex meeting URL has been attached to this chapter yet.
            </div>
          )}
        </div>
      )}

      {chType === 'GoogleMeet' && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                <Video className="w-4 h-4 text-emerald-700" />
                <span>Google Meet Live Class</span>
              </div>
              {ch.meetingSchedule && (
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0B2545] tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Scheduled: {formatScheduleLabel(ch.meetingSchedule)}</span>
                </div>
              )}
              <div className="text-xs text-slate-600">
                Opens externally in Google Meet pre-selected for your account{' '}
                <strong className="text-emerald-950">{userEmail}</strong>.
              </div>
            </div>

            {signedInMeetUrl && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyMeetingLink(signedInMeetUrl)}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-emerald-200 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
                <a
                  href={signedInMeetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-1.5"
                >
                  <span>Join Google Meet</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          {signedInMeetUrl ? (
            <div className="px-3 py-2 rounded-xl bg-white/80 border border-emerald-200/80 text-[11px] font-medium text-slate-600 break-all">
              {chContent}
            </div>
          ) : (
            <div className="text-xs text-amber-800 font-semibold">
              No Google Meet link has been attached to this chapter yet.
            </div>
          )}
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
            {chContent || 'Review the module concepts to continue.'}
          </div>
        </div>
      )}

      {chType === 'Other' && chContent && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
          {chContent}
        </div>
      )}

      {/* Chapter Description */}
      {safeDescHtml && (
        <div
          className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2 [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:text-[#0B2545] [&_a]:text-teal-700 [&_a]:underline"
          dangerouslySetInnerHTML={{ __html: safeDescHtml }}
        />
      )}

      {/* Right-Aligned Action below chapter */}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
        {isCompleted ? (
          <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            Completed
          </span>
        ) : isVideoLocked ? (
          <span className="text-xs font-medium text-amber-700">
            Play the complete video to mark complete
          </span>
        ) : null}

        <button
          type="button"
          onClick={onMarkCompleteAndNext}
          disabled={isButtonDeactivated}
          className={`min-h-[42px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition inline-flex items-center justify-center gap-1.5 ${
            isButtonDeactivated
              ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed shadow-none'
              : 'bg-teal-600 hover:bg-teal-700 text-white shadow'
          }`}
        >
          {isCompleted && <Check className="w-4 h-4" />}
          <span>Mark complete and go to NEXT</span>
        </button>
      </div>
    </div>
  );
};

const ConfettiBurst: React.FC<{ onDone?: () => void }> = ({ onDone }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#0D9488', '#0B2545', '#F59E0B', '#10B981', '#06B6D4', '#E11D48', '#6366F1'];
    interface Piece {
      x: number;
      y: number;
      vx: number;
      vy: number;
      w: number;
      h: number;
      color: string;
      rot: number;
      vRot: number;
      opacity: number;
    }

    const pieces: Piece[] = [];
    const spawnBurst = (originX: number, originY: number, angleCenterDeg: number, spreadDeg: number, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const angle = ((angleCenterDeg + (Math.random() - 0.5) * spreadDeg) * Math.PI) / 180;
        const speed = 7 + Math.random() * 13;
        pieces.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: 7 + Math.random() * 7,
          h: 4 + Math.random() * 5,
          color: colors[Math.floor(Math.random() * colors.length)],
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.28,
          opacity: 1,
        });
      }
    };

    const w = canvas.width;
    const h = canvas.height;
    spawnBurst(w * 0.18, h * 0.85, -62, 55, 60);
    spawnBurst(w * 0.82, h * 0.85, -118, 55, 60);
    spawnBurst(w * 0.5, h * 0.55, -90, 120, 50);

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = pieces.length - 1; i >= 0; i -= 1) {
        const p = pieces[i];
        p.vy += 0.28;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (elapsed > 2600) {
          p.opacity = Math.max(0, 1 - (elapsed - 2600) / 1400);
        }

        if (p.opacity <= 0 || p.y > canvas.height + 60) {
          pieces.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (elapsed < 4100 && pieces.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        onDoneRef.current?.();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[80] pointer-events-none no-print"
    />
  );
};

const CertificateView: React.FC<{
  user: User;
  course: CourseRecord;
  examState: StudentExamState;
  logoDataUrl?: string;
  sendingEmail: boolean;
  emailResult: SendCertificateEmailResult | null;
  onEmailCertificate: () => void;
  showToast: (msg: string, type?: ToastType) => void;
}> = ({
  user,
  course,
  examState,
  logoDataUrl,
  sendingEmail,
  emailResult,
  onEmailCertificate,
  showToast,
}) => {
  const [downloading, setDownloading] = useState(false);
  const issueDate = formatDateDDMMYYYY(
    examState.completedDate || new Date().toISOString().slice(0, 10)
  );
  const certId = examState.certificateId || `NIWAS-B${course.batchNumber}-${new Date().getFullYear()}-VERIFIED`;

  const handleDownloadCertificate = async () => {
    setDownloading(true);
    try {
      await downloadCertificatePng({
        participantName: user.displayName || user.email || 'Participant',
        participantEmail: user.email || '',
        courseName: course.name,
        batchNumber: course.batchNumber,
        issueDateFormatted: issueDate,
        certificateId: certId,
        logoDataUrl,
      });
      showToast('Certificate image downloaded.', 'success');
    } catch {
      showToast('Could not generate certificate download.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div>
          {emailResult && (
            <div
              className={`text-xs font-semibold px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 ${
                emailResult.status === 'sent'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : emailResult.status === 'simulated'
                    ? 'bg-teal-50 border-teal-200 text-teal-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>{emailResult.message}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onEmailCertificate}
            disabled={sendingEmail}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-60 text-slate-800 text-xs sm:text-sm font-extrabold shadow-2xs inline-flex items-center gap-2"
          >
            <Mail className="w-4 h-4 text-teal-700" />
            <span>{sendingEmail ? 'Sending Email...' : 'Email Certificate'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadCertificate()}
            disabled={downloading}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? 'Preparing...' : 'Download Certificate'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
        </div>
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
            has successfully completed all prescribed modules and chapters of the capacity building
            program on <strong>{course.name}</strong> (Batch {course.batchNumber}).
          </p>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="text-left space-y-0.5">
            <div>
              <strong>Certificate ID:</strong> <span className="font-mono">{certId}</span>
            </div>
            <div>
              <strong>Date of Completion:</strong> <span className="tabular-nums">{issueDate}</span>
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
