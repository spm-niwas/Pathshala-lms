import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  Lock,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { INDIA_STATES_AND_UTS } from '../constants';
import {
  createGoogleMeetLiveSpace,
  createWebexLiveMeeting,
  fetchWebexServerStatus,
  WebexServerStatusResponse,
} from '../services/conferencingService';
import {
  deleteParticipant,
  deleteRegistrationRequest,
  deleteTeacher,
  enrollParticipantInCourse,
  listAllCourses,
  listCourseEnrollments,
  listLiveHostAccounts,
  listParticipants,
  listPendingRegistrations,
  listTeachers,
  removeParticipantFromCourse,
  updateCourseContentAndProfile,
  upsertParticipant,
  upsertTeacher,
} from '../services/firestoreService';
import {
  ChapterType,
  CourseChapter,
  CourseDetails,
  CourseModule,
  CourseRecord,
  EnrollmentRecord,
  LiveHostAccount,
  ParticipantRecord,
  RegistrationRequest,
  TeacherRecord,
  ToastType,
  UserRole,
} from '../types';
import {
  compressImageFileToDataUrl,
  countWordsFromHtml,
  formatDateDDMMYYYY,
  formatMobileWithSeparator,
  isValidGoogleEmail,
  normalizeIndianMobile,
  sanitizeRichHtml,
  toSentenceCase,
  toTitleCaseWords,
} from '../utils/helpers';

interface AssistantWorkspaceProps {
  user: User;
  actualRole: UserRole;
  onPreviewCourseAsStudent: (courseId: string) => void;
  showToast: (msg: string, type?: ToastType) => void;
}

const STANDARD_RANKS = ['Professor', 'Assistant Professor', 'Associate Professor'];

export const AssistantWorkspace: React.FC<AssistantWorkspaceProps> = ({
  user,
  actualRole,
  onPreviewCourseAsStudent,
  showToast,
}) => {
  const [tab, setTab] = useState<'manageCourse' | 'teachers' | 'participants'>('manageCourse');
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [pendingRegistrations, setPendingRegistrations] = useState<RegistrationRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected course state
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [courseEditTab, setCourseEditTab] = useState<
    'profile' | 'classroom' | 'live' | 'content'
  >('profile');
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);

  // Course Profile Draft
  const [profileDraft, setProfileDraft] = useState<CourseDetails>({
    startDate: '',
    endDate: '',
    coordinatorName: '',
    sector: 'Water',
    courseType: 'Certificate Course',
    objectives: '',
    outcomes: '',
    syllabusUrl: '',
    syllabusFileName: '',
    webexRoomUrl: '',
    googleMeetUrl: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // Live Conferencing (Webex & Google Meet Tab)
  const [liveWebexUrl, setLiveWebexUrl] = useState('');
  const [liveMeetUrl, setLiveMeetUrl] = useState('');
  const [savingLiveRooms, setSavingLiveRooms] = useState(false);
  const [newLiveModIndex, setNewLiveModIndex] = useState(0);
  const [newLivePlatform, setNewLivePlatform] = useState<'Webex' | 'GoogleMeet'>('Webex');
  const [newLiveTitle, setNewLiveTitle] = useState('');
  const [newLiveUrl, setNewLiveUrl] = useState('');
  const [newLiveSchedule, setNewLiveSchedule] = useState('');
  const [newLiveDuration, setNewLiveDuration] = useState('60');
  const [liveHosts, setLiveHosts] = useState<LiveHostAccount[]>([]);
  const [webexServerStatus, setWebexServerStatus] = useState<WebexServerStatusResponse>({
    oauthConfigured: false,
    callbackUrl: '',
    hosts: [],
  });
  const [selectedWebexHostId, setSelectedWebexHostId] = useState('');
  const [selectedMeetHostId, setSelectedMeetHostId] = useState('');
  const [generatingMeetingKey, setGeneratingMeetingKey] = useState<string | null>(null);

  // Classroom Search
  const [classroomSearch, setClassroomSearch] = useState('');
  const [selectedCandidateEmail, setSelectedCandidateEmail] = useState('');

  // Content Modules & Chapters
  const [modulesDraft, setModulesDraft] = useState<CourseModule[]>([]);
  const [draftModuleOpen, setDraftModuleOpen] = useState(false);
  const [draftModuleName, setDraftModuleName] = useState('');
  const [chapterTeacherSearch, setChapterTeacherSearch] = useState<Record<string, string>>({});
  const [linkModalTarget, setLinkModalTarget] = useState<{
    mIdx: number;
    cIdx: number;
    selectedText: string;
  } | null>(null);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  // Teachers Tab
  const [teacherSearch, setTeacherSearch] = useState('');
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [teacherModalStep, setTeacherModalStep] = useState<'lookup' | 'duplicate' | 'form'>('lookup');
  const [teacherLookupMatch, setTeacherLookupMatch] = useState<TeacherRecord | null>(null);
  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(null);
  const [deletingTeacher, setDeletingTeacher] = useState<TeacherRecord | null>(null);
  const [tName, setTName] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tMobile, setTMobile] = useState('');
  const [tOrg, setTOrg] = useState('');
  const [tRank, setTRank] = useState('Professor');
  const [tOtherRank, setTOtherRank] = useState('');
  const [tPhoto, setTPhoto] = useState('');
  const [tCvUrl, setTCvUrl] = useState('');

  // Participants Tab
  const [participantSearch, setParticipantSearch] = useState('');
  const [participantModalOpen, setParticipantModalOpen] = useState(false);
  const [participantModalStep, setParticipantModalStep] = useState<'lookup' | 'duplicate' | 'form'>(
    'lookup'
  );
  const [participantLookupMatch, setParticipantLookupMatch] = useState<
    | { source: 'participant'; record: ParticipantRecord }
    | { source: 'registration'; record: RegistrationRequest }
    | null
  >(null);
  const [approvingPendingEmail, setApprovingPendingEmail] = useState<string | null>(null);
  const [editingParticipant, setEditingParticipant] = useState<ParticipantRecord | null>(null);
  const [deletingParticipant, setDeletingParticipant] = useState<ParticipantRecord | null>(null);
  const [pEmail, setPEmail] = useState('');
  const [pName, setPName] = useState('');
  const [pMobile, setPMobile] = useState('');
  const [pStateUt, setPStateUt] = useState('');
  const [pSector, setPSector] = useState<'Water' | 'Sanitation'>('Water');
  const [pOrg, setPOrg] = useState('');
  const [pDesignation, setPDesignation] = useState('');
  const [pAutoMatchNote, setPAutoMatchNote] = useState('');

  // Bulk Upload
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkFileName, setBulkFileName] = useState('');
  const bulkFileRef = useRef<File | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [crs, tch, part, regs, hosts, srvWebex] = await Promise.all([
        listAllCourses(),
        listTeachers(),
        listParticipants(),
        listPendingRegistrations(),
        listLiveHostAccounts().catch(() => [] as LiveHostAccount[]),
        fetchWebexServerStatus(),
      ]);
      setCourses(crs);
      setTeachers(tch);
      setParticipants(part);
      setPendingRegistrations(regs);
      setLiveHosts(hosts);
      setWebexServerStatus(srvWebex);

      const activeWebex = hosts.filter((h) => h.platform === 'Webex' && h.status === 'Active');
      const activeMeet = hosts.filter((h) => h.platform === 'GoogleMeet' && h.status === 'Active');
      const defaultWebex = activeWebex.find((h) => h.isDefault) || activeWebex[0];
      const defaultMeet =
        activeMeet.find((h) => h.isDefault) ||
        activeMeet.find((h) => h.email === 'director@spmniwas.in') ||
        activeMeet[0];
      setSelectedWebexHostId((prev) =>
        prev && activeWebex.some((h) => h.id === prev) ? prev : defaultWebex?.id || ''
      );
      setSelectedMeetHostId((prev) =>
        prev && activeMeet.some((h) => h.id === prev) ? prev : defaultMeet?.id || ''
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const assignedCourses = useMemo(() => {
    const email = (user.email || '').trim().toLowerCase();
    if (actualRole === 'superadmin' || actualRole === 'admin') return courses;
    return courses.filter((c) => (c.taggedAssistantEmail || '').toLowerCase() === email);
  }, [courses, user.email, actualRole]);

  const selectedCourse = useMemo(
    () => assignedCourses.find((c) => c.id === selectedCourseId) || null,
    [assignedCourses, selectedCourseId]
  );

  useEffect(() => {
    if (!selectedCourse) return;
    const d = selectedCourse.details;
    setProfileDraft({
      startDate: d?.startDate || '',
      endDate: d?.endDate || '',
      coordinatorName: d?.coordinatorName || '',
      sector: d?.sector || 'Water',
      courseType: d?.courseType || 'Certificate Course',
      objectives: d?.objectives || '',
      outcomes: d?.outcomes || '',
      syllabusUrl: d?.syllabusUrl || '',
      syllabusFileName: d?.syllabusFileName || '',
      webexRoomUrl: d?.webexRoomUrl || '',
      googleMeetUrl: d?.googleMeetUrl || '',
    });
    setLiveWebexUrl(d?.webexRoomUrl || '');
    setLiveMeetUrl(d?.googleMeetUrl || '');
    setNewLiveModIndex(0);
    setNewLiveTitle('');
    setNewLiveUrl('');
    setNewLiveSchedule('');
    setNewLiveDuration('60');
    const saved = Boolean(
      (d?.startDate || '').trim() &&
        (d?.endDate || '').trim() &&
        (d?.coordinatorName || '').trim() &&
        (d?.sector || '').trim() &&
        (d?.courseType || '').trim() &&
        (d?.objectives || '').trim() &&
        (d?.outcomes || '').trim()
    );
    setIsEditingProfile(!saved);
    setModulesDraft(
      (selectedCourse.modules || []).map((m, mIdx) => ({
        number: mIdx + 1,
        name: m.name || '',
        chapters: (m.chapters || []).map((c, cIdx) => ({
          ...c,
          number: cIdx + 1,
          isCollapsed: true,
        })),
      }))
    );
    listCourseEnrollments(selectedCourse.id).then(setEnrollments);
  }, [selectedCourse?.id]);

  const isProfileComplete = useMemo(() => {
    if (!selectedCourse) return false;
    const d = selectedCourse.details;
    return Boolean(
      (d?.startDate || '').trim() &&
        (d?.endDate || '').trim() &&
        (d?.coordinatorName || '').trim() &&
        (d?.sector || '').trim() &&
        (d?.courseType || '').trim() &&
        (d?.objectives || '').trim() &&
        (d?.outcomes || '').trim()
    );
  }, [selectedCourse]);

  // -------------------------------------------------------------------------
  // Course Profile & Content Actions
  // -------------------------------------------------------------------------
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    setSavingProfile(true);
    try {
      const cleaned: CourseDetails = {
        ...profileDraft,
        coordinatorName: toTitleCaseWords(profileDraft.coordinatorName.trim()),
        objectives: profileDraft.objectives.trim(),
        outcomes: profileDraft.outcomes.trim(),
        syllabusUrl: (profileDraft.syllabusUrl || '').trim(),
        syllabusFileName: (profileDraft.syllabusFileName || '').trim(),
        webexRoomUrl: selectedCourse.details?.webexRoomUrl || liveWebexUrl.trim() || '',
        googleMeetUrl: selectedCourse.details?.googleMeetUrl || liveMeetUrl.trim() || '',
      };
      await updateCourseContentAndProfile(selectedCourse.id, { details: cleaned });
      setCourses((prev) =>
        prev.map((c) => (c.id === selectedCourse.id ? { ...c, details: cleaned } : c))
      );
      setProfileDraft(cleaned);
      setIsEditingProfile(false);
      showToast('Course Profile saved. Manage Content is now active.', 'success');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveLiveRooms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    setSavingLiveRooms(true);
    try {
      const baseDetails: CourseDetails = selectedCourse.details || {
        startDate: profileDraft.startDate || '',
        endDate: profileDraft.endDate || '',
        coordinatorName: profileDraft.coordinatorName || '',
        sector: profileDraft.sector || 'Water',
        courseType: profileDraft.courseType || 'Certificate Course',
        objectives: profileDraft.objectives || '',
        outcomes: profileDraft.outcomes || '',
        syllabusUrl: profileDraft.syllabusUrl || '',
        syllabusFileName: profileDraft.syllabusFileName || '',
      };
      const cleaned: CourseDetails = {
        ...baseDetails,
        webexRoomUrl: liveWebexUrl.trim(),
        googleMeetUrl: liveMeetUrl.trim(),
      };
      await updateCourseContentAndProfile(selectedCourse.id, { details: cleaned });
      setCourses((prev) =>
        prev.map((c) => (c.id === selectedCourse.id ? { ...c, details: cleaned } : c))
      );
      setProfileDraft((p) => ({
        ...p,
        webexRoomUrl: cleaned.webexRoomUrl,
        googleMeetUrl: cleaned.googleMeetUrl,
      }));
      showToast('Webex & Google Meet classroom links saved.', 'success');
    } finally {
      setSavingLiveRooms(false);
    }
  };

  const handleAddLiveSessionChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    if (modulesDraft.length === 0) {
      showToast('Create Module 1 inside Manage Content first before adding session chapters.', 'warning');
      return;
    }
    const targetModIdx = Math.min(Math.max(0, newLiveModIndex), modulesDraft.length - 1);
    const titleClean = toSentenceCase(newLiveTitle.trim());
    const urlClean = newLiveUrl.trim();
    if (!titleClean || !urlClean) {
      showToast('Please enter both a Session Title and Meeting Link.', 'warning');
      return;
    }
    const mins = Number(newLiveDuration);
    const nextModules = modulesDraft.map((m, idx) => {
      if (idx !== targetModIdx) return m;
      const existingChs = m.chapters || [];
      const newCh: CourseChapter = {
        number: existingChs.length + 1,
        name: titleClean,
        type: newLivePlatform,
        content: urlClean,
        ...(newLiveSchedule ? { meetingSchedule: newLiveSchedule } : {}),
        ...(mins > 0 ? { estimatedMinutes: Math.round(mins) } : { estimatedMinutes: 60 }),
        description: '',
        isCollapsed: true,
      };
      return { ...m, chapters: [...existingChs, newCh] };
    });
    setModulesDraft(nextModules);
    setNewLiveTitle('');
    setNewLiveUrl('');
    setNewLiveSchedule('');
    setNewLiveDuration('60');
    await persistModules(
      nextModules,
      `Added ${newLivePlatform === 'Webex' ? 'Webex' : 'Google Meet'} session to Module ${targetModIdx + 1}.`
    );
  };

  const activeWebexHosts = useMemo(
    () => liveHosts.filter((h) => h.platform === 'Webex' && h.status === 'Active'),
    [liveHosts]
  );

  const activeMeetHosts = useMemo(
    () => liveHosts.filter((h) => h.platform === 'GoogleMeet' && h.status === 'Active'),
    [liveHosts]
  );

  const selectedMeetHost = useMemo(
    () => activeMeetHosts.find((h) => h.id === selectedMeetHostId) || activeMeetHosts[0] || null,
    [activeMeetHosts, selectedMeetHostId]
  );

  const selectedWebexHost = useMemo(
    () => activeWebexHosts.find((h) => h.id === selectedWebexHostId) || activeWebexHosts[0] || null,
    [activeWebexHosts, selectedWebexHostId]
  );

  const handleUseSavedHostRoom = (
    platform: 'Webex' | 'GoogleMeet',
    target:
      | { type: 'profile' }
      | { type: 'newLive' }
      | { type: 'chapter'; mIdx: number; cIdx: number }
  ) => {
    const host = platform === 'Webex' ? selectedWebexHost : selectedMeetHost;
    const url = host?.defaultRoomUrl?.trim();
    if (!url) {
      showToast(
        `No saved room URL on ${host?.email || 'selected host'}. Click Generate to create a new link.`,
        'info'
      );
      return;
    }
    if (target.type === 'profile') {
      if (platform === 'Webex') setLiveWebexUrl(url);
      else setLiveMeetUrl(url);
    } else if (target.type === 'newLive') {
      setNewLiveUrl(url);
    } else {
      updateChapterField(target.mIdx, target.cIdx, { content: url });
    }
    showToast(`Applied ${host?.email || platform} host room URL.`, 'success');
  };

  const handleGenerateGoogleMeet = async (
    target:
      | { type: 'profile' }
      | { type: 'newLive' }
      | { type: 'chapter'; mIdx: number; cIdx: number }
  ) => {
    const key =
      target.type === 'profile'
        ? 'profile_meet'
        : target.type === 'newLive'
          ? 'new_live_meet'
          : `ch_meet_${target.mIdx}_${target.cIdx}`;
    setGeneratingMeetingKey(key);
    try {
      const res = await createGoogleMeetLiveSpace();
      if (!res.ok) {
        if (selectedMeetHost?.defaultRoomUrl) {
          handleUseSavedHostRoom('GoogleMeet', target);
          return;
        }
        showToast(res.error, 'warning');
        return;
      }
      if (target.type === 'profile') {
        setLiveMeetUrl(res.meetingUri);
      } else if (target.type === 'newLive') {
        setNewLiveUrl(res.meetingUri);
      } else {
        updateChapterField(target.mIdx, target.cIdx, { content: res.meetingUri });
      }
      showToast(
        res.simulated
          ? `Google Meet link ready (${res.meetingCode}).`
          : `Live Google Meet room created (${res.meetingCode}).`,
        'success'
      );
    } finally {
      setGeneratingMeetingKey(null);
    }
  };

  const handleCreateWebexMeetingForTarget = async (
    target:
      | { type: 'profile' }
      | { type: 'newLive' }
      | { type: 'chapter'; mIdx: number; cIdx: number }
  ) => {
    const key =
      target.type === 'profile'
        ? 'profile_webex'
        : target.type === 'newLive'
          ? 'new_live_webex'
          : `ch_webex_${target.mIdx}_${target.cIdx}`;
    setGeneratingMeetingKey(key);
    try {
      const ch =
        target.type === 'chapter'
          ? modulesDraft[target.mIdx]?.chapters?.[target.cIdx]
          : undefined;
      const title =
        target.type === 'chapter' && ch?.name
          ? `${selectedCourse?.name || 'Course'} - ${ch.name}`
          : target.type === 'newLive' && newLiveTitle.trim()
            ? `${selectedCourse?.name || 'Course'} - ${newLiveTitle.trim()}`
            : `${selectedCourse?.name || 'SPM NIWAS'} Live Class`;
      const res = await createWebexLiveMeeting({
        hostId: selectedWebexHost?.id || undefined,
        title,
        startIso:
          target.type === 'newLive' ? newLiveSchedule || undefined : ch?.meetingSchedule,
        durationMinutes:
          target.type === 'newLive'
            ? Number(newLiveDuration) || 60
            : ch?.estimatedMinutes || 60,
      });
      if (!res.ok) {
        showToast(res.error, 'warning');
        return;
      }
      if (target.type === 'profile') {
        setLiveWebexUrl(res.webLink);
      } else if (target.type === 'newLive') {
        setNewLiveUrl(res.webLink);
      } else {
        updateChapterField(target.mIdx, target.cIdx, { content: res.webLink });
      }
      showToast('Webex live meeting created and linked.', 'success');
    } finally {
      setGeneratingMeetingKey(null);
    }
  };

  const persistModules = async (nextModules: CourseModule[], toastMsg?: string) => {
    if (!selectedCourse) return;
    const cleanModules = nextModules.map((m, mIdx) => ({
      number: mIdx + 1,
      name: m.name,
      chapters: (m.chapters || []).map((ch, cIdx) => ({
        number: cIdx + 1,
        name: ch.name || '',
        type: ch.type || 'URL',
        content: ch.content || '',
        ...(ch.durationSeconds && ch.durationSeconds > 0
          ? { durationSeconds: ch.durationSeconds }
          : {}),
        ...(ch.estimatedMinutes && ch.estimatedMinutes > 0
          ? { estimatedMinutes: ch.estimatedMinutes }
          : {}),
        ...(ch.pdfPages && ch.pdfPages > 0 ? { pdfPages: ch.pdfPages } : {}),
        ...(ch.meetingSchedule ? { meetingSchedule: ch.meetingSchedule } : {}),
        teacherEmail: ch.teacherEmail || '',
        teacherName: ch.teacherName || '',
        teacherRank: ch.teacherRank || '',
        teacherOrg: ch.teacherOrg || '',
        teacherPhoto: ch.teacherPhoto || '',
        description: sanitizeRichHtml(ch.description || ''),
        isCollapsed: true,
      })),
    }));
    await updateCourseContentAndProfile(selectedCourse.id, { modules: cleanModules });
    setCourses((prev) =>
      prev.map((c) => (c.id === selectedCourse.id ? { ...c, modules: cleanModules } : c))
    );
    if (toastMsg) showToast(toastMsg, 'success');
  };

  const handleConfirmAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = toSentenceCase(draftModuleName.trim());
    if (!cleanName) return;
    const next: CourseModule[] = [
      ...modulesDraft,
      { number: modulesDraft.length + 1, name: cleanName, chapters: [] },
    ];
    setModulesDraft(next);
    setDraftModuleName('');
    setDraftModuleOpen(false);
    await persistModules(next, `Added Module ${next.length}.`);
  };

  const handleDeleteModule = async (mIdx: number) => {
    const next = modulesDraft
      .filter((_, idx) => idx !== mIdx)
      .map((m, idx) => ({ ...m, number: idx + 1 }));
    setModulesDraft(next);
    await persistModules(next, 'Module removed.');
  };

  const handleAddChapter = (mIdx: number) => {
    setModulesDraft((prev) =>
      prev.map((m, idx) => {
        if (idx !== mIdx) return m;
        const chs = m.chapters || [];
        const newCh: CourseChapter = {
          number: chs.length + 1,
          name: '',
          type: 'YouTube',
          content: '',
          description: '',
          isCollapsed: false,
        };
        return { ...m, chapters: [...chs, newCh] };
      })
    );
  };

  const updateChapterField = (
    mIdx: number,
    cIdx: number,
    patch: Partial<CourseChapter>
  ) => {
    setModulesDraft((prev) =>
      prev.map((m, idx) => {
        if (idx !== mIdx) return m;
        return {
          ...m,
          chapters: (m.chapters || []).map((ch, j) =>
            j === cIdx ? { ...ch, ...patch } : ch
          ),
        };
      })
    );
  };

  const handleSaveChapter = async (mIdx: number, cIdx: number) => {
    const next = modulesDraft.map((m, idx) => {
      if (idx !== mIdx) return m;
      return {
        ...m,
        chapters: (m.chapters || []).map((ch, j) =>
          j === cIdx ? { ...ch, isCollapsed: true } : ch
        ),
      };
    });
    setModulesDraft(next);
    await persistModules(next, `Saved Chapter ${cIdx + 1}.`);
  };

  const handleDeleteChapter = async (mIdx: number, cIdx: number) => {
    const next = modulesDraft.map((m, idx) => {
      if (idx !== mIdx) return m;
      const filtered = (m.chapters || [])
        .filter((_, j) => j !== cIdx)
        .map((ch, j) => ({ ...ch, number: j + 1 }));
      return { ...m, chapters: filtered };
    });
    setModulesDraft(next);
    await persistModules(next, 'Chapter deleted.');
  };

  const execDescFormat = (
    cmd: 'bold' | 'header' | 'normal',
    mIdx: number,
    cIdx: number
  ) => {
    const el = document.getElementById(`chapter-desc-editor-${mIdx}-${cIdx}`);
    if (!el) return;
    el.focus();
    if (cmd === 'bold') {
      document.execCommand('bold', false);
    } else if (cmd === 'header') {
      document.execCommand('formatBlock', false, 'H3');
    } else {
      document.execCommand('formatBlock', false, 'P');
      document.execCommand('removeFormat', false);
    }
    updateChapterField(mIdx, cIdx, { description: el.innerHTML });
  };

  const handleConfirmDescLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkModalTarget) return;
    const { mIdx, cIdx } = linkModalTarget;
    const el = document.getElementById(`chapter-desc-editor-${mIdx}-${cIdx}`);
    if (el && linkText.trim() && linkUrl.trim()) {
      el.innerHTML += ` <a href="${linkUrl.trim()}" target="_blank" rel="noopener noreferrer">${linkText.trim()}</a> `;
      updateChapterField(mIdx, cIdx, { description: el.innerHTML });
    }
    setLinkModalTarget(null);
    setLinkText('');
    setLinkUrl('');
  };

  // -------------------------------------------------------------------------
  // Classroom Actions
  // -------------------------------------------------------------------------
  const classroomMatches = useMemo(() => {
    const tokens = classroomSearch.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];
    const enrolledSet = new Set(enrollments.map((e) => e.email.toLowerCase()));
    return participants
      .filter((p) => !enrolledSet.has(p.email.toLowerCase()))
      .filter((p) => {
        const hay = [
          p.name,
          p.email,
          p.mobile,
          formatMobileWithSeparator(p.mobile),
          p.stateUt,
          p.sector,
          p.organisation,
          p.designation,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return tokens.every((tok) => hay.includes(tok));
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [classroomSearch, participants, enrollments]);

  const handleAddToClassroom = async (p: ParticipantRecord) => {
    if (!selectedCourse) return;
    await enrollParticipantInCourse(selectedCourse.id, p, user.email || '');
    const refreshed = await listCourseEnrollments(selectedCourse.id);
    setEnrollments(refreshed);
    setClassroomSearch('');
    setSelectedCandidateEmail('');
    showToast(`${p.name} added to classroom.`, 'success');
  };

  const handleRemoveFromClassroom = async (email: string) => {
    if (!selectedCourse) return;
    await removeParticipantFromCourse(selectedCourse.id, email);
    const refreshed = await listCourseEnrollments(selectedCourse.id);
    setEnrollments(refreshed);
    showToast('Removed participant from classroom.', 'info');
  };

  // -------------------------------------------------------------------------
  // Teachers CRUD
  // -------------------------------------------------------------------------
  const filteredTeachers = useMemo(() => {
    const tokens = teacherSearch.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return teachers;
    return teachers.filter((t) => {
      const hay = [
        t.name,
        t.email,
        t.mobile,
        formatMobileWithSeparator(t.mobile),
        t.rank,
        t.organisation,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [teachers, teacherSearch]);

  const openTeacherModal = (teacher?: TeacherRecord) => {
    setTeacherLookupMatch(null);
    if (teacher) {
      setEditingTeacher(teacher);
      setTName(teacher.name);
      setTEmail(teacher.email);
      setTMobile(formatMobileWithSeparator(teacher.mobile));
      setTOrg(teacher.organisation);
      const isStd = STANDARD_RANKS.includes(teacher.rank);
      setTRank(isStd ? teacher.rank : 'Other');
      setTOtherRank(isStd ? '' : teacher.rank);
      setTPhoto(teacher.photo || '');
      setTCvUrl(teacher.cvUrl || '');
      setTeacherModalStep('form');
    } else {
      setEditingTeacher(null);
      setTName('');
      setTEmail('');
      setTMobile('');
      setTOrg('');
      setTRank('Professor');
      setTOtherRank('');
      setTPhoto('');
      setTCvUrl('');
      setTeacherModalStep('lookup');
    }
    setTeacherModalOpen(true);
  };

  const handleCheckTeacherEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = tEmail.trim().toLowerCase();
    if (!isValidGoogleEmail(cleanEmail)) {
      showToast('Please enter a valid Google or Google Workspace email.', 'error');
      return;
    }
    setTEmail(cleanEmail);
    const existing = teachers.find((t) => t.email.toLowerCase() === cleanEmail);
    if (existing) {
      setTeacherLookupMatch(existing);
      setTeacherModalStep('duplicate');
      return;
    }
    setTeacherLookupMatch(null);
    setTName('');
    setTMobile('');
    setTOrg('');
    setTRank('Professor');
    setTOtherRank('');
    setTPhoto('');
    setTCvUrl('');
    setTeacherModalStep('form');
  };

  const handleTeacherPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, 200, 100000);
      setTPhoto(compressed);
      showToast('Photo compressed and attached.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to process photo.', 'error');
    }
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = toTitleCaseWords(tName.trim());
    const cleanEmail = tEmail.trim().toLowerCase();
    const mobileDigits = normalizeIndianMobile(tMobile);
    const finalRank = tRank === 'Other' ? toTitleCaseWords(tOtherRank.trim()) : tRank;
    const cleanOrg = toTitleCaseWords(tOrg.trim());

    if (!cleanName || !isValidGoogleEmail(cleanEmail)) {
      showToast('Please enter a valid Teacher Name and Google email.', 'error');
      return;
    }
    if (!mobileDigits) {
      showToast('Please enter a valid 10-digit Indian mobile number starting with 6-9.', 'error');
      return;
    }
    if (!finalRank || !cleanOrg) {
      showToast('Please enter Rank and Organisation.', 'error');
      return;
    }

    await upsertTeacher(
      {
        name: cleanName,
        email: cleanEmail,
        mobile: mobileDigits,
        rank: finalRank,
        organisation: cleanOrg,
        photo: tPhoto,
        cvUrl: tCvUrl.trim(),
        cvFileName: tCvUrl.trim() ? 'Google Drive CV' : '',
        status: editingTeacher?.status || 'Active',
      },
      Boolean(editingTeacher)
    );
    setTeacherModalOpen(false);
    await loadAll();
    showToast(
      editingTeacher ? `Updated teacher ${cleanName}.` : `Added teacher ${cleanName}.`,
      'success'
    );
  };

  const handleConfirmDeleteTeacher = async () => {
    if (!deletingTeacher) return;
    await deleteTeacher(deletingTeacher.email);
    const name = deletingTeacher.name;
    setDeletingTeacher(null);
    await loadAll();
    showToast(`Removed ${name} from Teachers.`, 'info');
  };

  // -------------------------------------------------------------------------
  // Participants CRUD & Bulk Excel Upload
  // -------------------------------------------------------------------------
  const filteredParticipants = useMemo(() => {
    const tokens = participantSearch.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return participants;
    return participants.filter((p) => {
      const hay = [
        p.name,
        p.email,
        p.mobile,
        formatMobileWithSeparator(p.mobile),
        p.stateUt,
        p.sector,
        p.organisation,
        p.designation,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [participants, participantSearch]);

  const openParticipantModal = (p?: ParticipantRecord) => {
    setPAutoMatchNote('');
    setParticipantLookupMatch(null);
    setApprovingPendingEmail(null);
    if (p) {
      setEditingParticipant(p);
      setPEmail(p.email);
      setPName(p.name);
      setPMobile(formatMobileWithSeparator(p.mobile));
      setPStateUt(p.stateUt);
      setPSector(p.sector);
      setPOrg(p.organisation);
      setPDesignation(p.designation);
      setParticipantModalStep('form');
    } else {
      setEditingParticipant(null);
      setPEmail('');
      setPName('');
      setPMobile('');
      setPStateUt('');
      setPSector('Water');
      setPOrg('');
      setPDesignation('');
      setParticipantModalStep('lookup');
    }
    setParticipantModalOpen(true);
  };

  const handleCheckParticipantEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = pEmail.trim().toLowerCase();
    if (!isValidGoogleEmail(cleanEmail)) {
      showToast('Please enter a valid Google or Google Workspace email.', 'error');
      return;
    }
    setPEmail(cleanEmail);
    setPAutoMatchNote('');

    const existingP = participants.find((p) => p.email.toLowerCase() === cleanEmail);
    if (existingP) {
      setParticipantLookupMatch({ source: 'participant', record: existingP });
      setParticipantModalStep('duplicate');
      return;
    }

    const existingReg = pendingRegistrations.find((r) => r.email.toLowerCase() === cleanEmail);
    if (existingReg) {
      setParticipantLookupMatch({ source: 'registration', record: existingReg });
      setParticipantModalStep('duplicate');
      return;
    }

    setParticipantLookupMatch(null);
    const existingT = teachers.find((t) => t.email.toLowerCase() === cleanEmail);
    if (existingT) {
      setPName(existingT.name);
      setPMobile(formatMobileWithSeparator(existingT.mobile));
      setPStateUt('');
      setPSector('Water');
      setPOrg(existingT.organisation);
      setPDesignation(existingT.rank);
      setPAutoMatchNote(`Auto-filled from Teacher Master: ${existingT.name}`);
    } else {
      setPName('');
      setPMobile('');
      setPStateUt('');
      setPSector('Water');
      setPOrg('');
      setPDesignation('');
    }
    setParticipantModalStep('form');
  };

  const handleEditMatchedParticipant = () => {
    if (!participantLookupMatch) return;
    const rec = participantLookupMatch.record;
    setPEmail(rec.email);
    setPName(rec.name);
    setPMobile(formatMobileWithSeparator(rec.mobile));
    setPStateUt(rec.stateUt);
    setPSector(rec.sector);
    setPOrg(rec.organisation);
    setPDesignation(rec.designation);
    if (participantLookupMatch.source === 'participant') {
      setEditingParticipant(participantLookupMatch.record);
      setApprovingPendingEmail(null);
    } else {
      setEditingParticipant(null);
      setApprovingPendingEmail(rec.email);
      setPAutoMatchNote('Editing pending self-registration. Saving will approve into Participants Master.');
    }
    setParticipantModalStep('form');
  };

  const handleSaveParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = pEmail.trim().toLowerCase();
    const cleanName = toTitleCaseWords(pName.trim());
    const mobileDigits = normalizeIndianMobile(pMobile);
    const cleanOrg = toTitleCaseWords(pOrg.trim());
    const cleanDesig = toTitleCaseWords(pDesignation.trim());

    if (!cleanName || !isValidGoogleEmail(cleanEmail)) {
      showToast('Please enter a valid Name and Google email.', 'error');
      return;
    }
    if (!mobileDigits) {
      showToast('Please enter a valid 10-digit Indian mobile number starting with 6-9.', 'error');
      return;
    }
    if (!pStateUt || !cleanOrg || !cleanDesig) {
      showToast('Please fill in State/UT, Organisation, and Designation.', 'error');
      return;
    }

    const result = await upsertParticipant({
      name: cleanName,
      email: cleanEmail,
      mobile: mobileDigits,
      stateUt: pStateUt,
      sector: pSector,
      organisation: cleanOrg,
      designation: cleanDesig,
      status: editingParticipant?.status || 'Active',
    });
    if (approvingPendingEmail && approvingPendingEmail.toLowerCase() === cleanEmail) {
      await deleteRegistrationRequest(cleanEmail);
      setApprovingPendingEmail(null);
    }
    setParticipantModalOpen(false);
    await loadAll();
    showToast(
      result === 'updated' ? `Updated participant ${cleanName}.` : `Added participant ${cleanName}.`,
      'success'
    );
  };

  const handleConfirmDeleteParticipant = async () => {
    if (!deletingParticipant) return;
    await deleteParticipant(deletingParticipant.email);
    const name = deletingParticipant.name;
    setDeletingParticipant(null);
    await loadAll();
    showToast(`Removed ${name} from Participants.`, 'info');
  };

  const downloadParticipantTemplate = () => {
    const rows = [
      ['Name', 'Gmail', 'Mobile', 'State / UT', 'Sector', 'Organisation', 'Designation'],
      [
        'Er. Rajeshwari Sharma',
        'rajeshwari.sharma@gmail.com',
        '9829012345',
        'Rajasthan',
        'Water',
        'PHED Rajasthan',
        'Assistant Engineer',
      ],
      [
        'Shri Debashis Chatterjee',
        'debashis.phe@gmail.com',
        '9830154321',
        'West Bengal',
        'Sanitation',
        'PHE Directorate West Bengal',
        'Executive Engineer',
      ],
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SPM_NIWAS_Participants_Template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded sample Excel/CSV template.', 'success');
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const file = bulkFileRef.current;
    if (!file) {
      showToast('Please select an Excel or CSV file first.', 'error');
      return;
    }
    setBulkUploading(true);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<string[]>(firstSheet, { header: 1 });

      let added = 0;
      let updated = 0;
      let skipped = 0;

      for (let i = 1; i < rows.length; i += 1) {
        const cols = rows[i];
        if (!Array.isArray(cols) || cols.length < 7) {
          if (cols && cols.some((c) => String(c || '').trim())) skipped += 1;
          continue;
        }
        const name = toTitleCaseWords(String(cols[0] || '').trim());
        const email = String(cols[1] || '').trim().toLowerCase();
        const mobile = normalizeIndianMobile(String(cols[2] || ''));
        const stateUt = String(cols[3] || '').trim();
        const sector: 'Water' | 'Sanitation' =
          String(cols[4] || '').trim().toLowerCase() === 'sanitation' ? 'Sanitation' : 'Water';
        const organisation = toTitleCaseWords(String(cols[5] || '').trim());
        const designation = toTitleCaseWords(String(cols[6] || '').trim());

        if (!name || !isValidGoogleEmail(email) || !mobile || !stateUt || !organisation || !designation) {
          skipped += 1;
          continue;
        }

        const res = await upsertParticipant({
          name,
          email,
          mobile,
          stateUt,
          sector,
          organisation,
          designation,
          status: 'Active',
        });
        if (res === 'created') added += 1;
        else updated += 1;
      }

      await loadAll();
      setBulkUploadOpen(false);
      setBulkFileName('');
      bulkFileRef.current = null;
      showToast(
        `Bulk upload complete: ${added} added, ${updated} updated${
          skipped ? `, ${skipped} invalid skipped` : ''
        }.`,
        added + updated > 0 ? 'success' : 'warning'
      );
    } finally {
      setBulkUploading(false);
    }
  };

  // -------------------------------------------------------------------------
  // Layout State
  // -------------------------------------------------------------------------
  const isManageContentFullScreen = Boolean(
    tab === 'manageCourse' && selectedCourse && courseEditTab === 'content' && isProfileComplete
  );
  const showBackBtn = Boolean(selectedCourse || bulkUploadOpen);

  const handleBack = () => {
    if (selectedCourse) {
      setSelectedCourseId(null);
      return;
    }
    if (bulkUploadOpen) {
      setBulkUploadOpen(false);
    }
  };

  return (
    <div
      className={
        isManageContentFullScreen
          ? 'w-full min-h-[calc(100vh-140px)] space-y-4'
          : 'max-w-4xl mx-auto space-y-4'
      }
    >
      <div
        className={`bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4 ${
          isManageContentFullScreen ? 'min-h-[calc(100vh-140px)] flex flex-col' : ''
        }`}
      >
        {/* Settings Header */}
        <div className="border-b border-slate-200 pb-4 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545] tracking-tight flex items-center gap-2.5">
              <Settings className="w-6 h-6 sm:w-7 sm:h-7 text-teal-600 shrink-0" />
              <span>Settings</span>
            </h3>
            {showBackBtn && (
              <button
                type="button"
                onClick={handleBack}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            )}
          </div>

          {!isManageContentFullScreen && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setTab('manageCourse');
                    setBulkUploadOpen(false);
                  }}
                  className={`min-h-[40px] px-4 sm:px-5 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                    tab === 'manageCourse'
                      ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manage Course
                </button>
              </div>

              {!selectedCourse && !bulkUploadOpen && (
                <div className="inline-flex flex-wrap items-center rounded-xl bg-slate-100 p-1 border border-slate-200 gap-0.5 sm:ml-auto">
                  <button
                    type="button"
                    onClick={() => setTab('teachers')}
                    className={`min-h-[40px] px-4 sm:px-5 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                      tab === 'teachers'
                        ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Teachers
                  </button>
                  <span aria-hidden="true" className="h-6 w-px bg-slate-300/80 mx-1" />
                  <button
                    type="button"
                    onClick={() => setTab('participants')}
                    className={`min-h-[40px] px-4 sm:px-5 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                      tab === 'participants'
                        ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Participants
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: MANAGE COURSE */}
        {tab === 'manageCourse' && !selectedCourse && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-500">
                Assigned Courses ({assignedCourses.length})
              </span>
              <span className="text-slate-500">Click a course card to edit</span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading courses...</div>
            ) : assignedCourses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                No courses assigned yet. Ask an Admin to create and tag a course to your email.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {assignedCourses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const d = c.details;
                      const saved = Boolean(
                        (d?.startDate || '').trim() &&
                          (d?.endDate || '').trim() &&
                          (d?.coordinatorName || '').trim() &&
                          (d?.sector || '').trim() &&
                          (d?.courseType || '').trim() &&
                          (d?.objectives || '').trim() &&
                          (d?.outcomes || '').trim()
                      );
                      setSelectedCourseId(c.id);
                      setCourseEditTab(saved ? 'content' : 'profile');
                    }}
                    className="text-left group rounded-2xl border border-slate-200 bg-white hover:bg-teal-50/40 hover:border-teal-400 p-4 sm:p-5 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-3"
                  >
                    <div className="w-full flex items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-teal-800">Batch {c.batchNumber}</span>
                      <span
                        className={`font-bold ${
                          c.status === 'Active' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <div>
                      <h4 className="text-base sm:text-lg font-extrabold text-[#0B2545] group-hover:text-teal-800 leading-snug">
                        {c.name}
                      </h4>
                      {(c.details?.startDate || c.details?.endDate) && (
                        <div className="text-xs text-slate-500 mt-1.5 font-medium tabular-nums">
                          {c.details.startDate ? formatDateDDMMYYYY(c.details.startDate) : ''}
                          {c.details.startDate && c.details.endDate ? ' to ' : ''}
                          {c.details.endDate ? formatDateDDMMYYYY(c.details.endDate) : ''}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SELECTED COURSE EDITOR */}
        {tab === 'manageCourse' && selectedCourse && (
          <div className={isManageContentFullScreen ? 'flex-1 flex flex-col space-y-4' : 'space-y-4'}>
            <div
              className={`rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4 ${
                isManageContentFullScreen ? 'flex-1 flex flex-col' : ''
              }`}
            >
              <div className="pb-3 border-b border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-teal-800">
                    Batch {selectedCourse.batchNumber}
                  </span>
                  <span className="font-bold text-slate-600">{selectedCourse.status}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <h4 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
                    {selectedCourse.name}
                  </h4>
                </div>
              </div>

              <div className="inline-flex flex-wrap items-center rounded-xl bg-slate-100 p-1 border border-slate-200 gap-0.5 self-start">
                <button
                  type="button"
                  onClick={() => {
                    if (!isProfileComplete) {
                      showToast(
                        'Please complete and save all mandatory Course Profile details first.',
                        'warning'
                      );
                      return;
                    }
                    setCourseEditTab('content');
                  }}
                  className={`min-h-[38px] px-4 sm:px-5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition whitespace-nowrap inline-flex items-center gap-1.5 ${
                    !isProfileComplete
                      ? 'text-slate-400 cursor-not-allowed'
                      : courseEditTab === 'content'
                        ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {!isProfileComplete && <Lock className="w-3.5 h-3.5" />}
                  <span>Manage Content</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCourseEditTab('profile')}
                  className={`min-h-[38px] px-4 sm:px-5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition whitespace-nowrap ${
                    courseEditTab === 'profile'
                      ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Course Profile
                </button>
                <button
                  type="button"
                  onClick={() => setCourseEditTab('classroom')}
                  className={`min-h-[38px] px-4 sm:px-5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition whitespace-nowrap ${
                    courseEditTab === 'classroom'
                      ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manage Classroom
                </button>
                <button
                  type="button"
                  onClick={() => setCourseEditTab('live')}
                  className={`min-h-[38px] px-4 sm:px-5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition whitespace-nowrap inline-flex items-center gap-1.5 ${
                    courseEditTab === 'live'
                      ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Video className="w-3.5 h-3.5 text-teal-700" />
                  <span>Live Classes</span>
                </button>
              </div>

              {/* SUB-TAB: COURSE PROFILE */}
              {courseEditTab === 'profile' && !isEditingProfile && (
                <div className="space-y-4 text-sm">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                      <div>
                        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                          Saved Course Profile
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Read-only summary. Click the pencil icon to modify details.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const d = selectedCourse.details;
                          setProfileDraft({
                            startDate: d?.startDate || '',
                            endDate: d?.endDate || '',
                            coordinatorName: d?.coordinatorName || '',
                            sector: d?.sector || 'Water',
                            courseType: d?.courseType || 'Certificate Course',
                            objectives: d?.objectives || '',
                            outcomes: d?.outcomes || '',
                            syllabusUrl: d?.syllabusUrl || '',
                            syllabusFileName: d?.syllabusFileName || '',
                          });
                          setIsEditingProfile(true);
                        }}
                        title="Edit Course Profile"
                        aria-label="Edit Course Profile"
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-300 text-[#0B2545] shadow-2xs inline-flex items-center justify-center transition"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[11px] font-bold text-slate-500">Start Date</div>
                        <div className="font-bold text-slate-900 mt-0.5 tabular-nums">
                          {formatDateDDMMYYYY(selectedCourse.details?.startDate || '') || '—'}
                        </div>
                      </div>
                      <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[11px] font-bold text-slate-500">End Date</div>
                        <div className="font-bold text-slate-900 mt-0.5 tabular-nums">
                          {formatDateDDMMYYYY(selectedCourse.details?.endDate || '') || '—'}
                        </div>
                      </div>
                      <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[11px] font-bold text-slate-500">Sector</div>
                        <div className="font-bold text-slate-900 mt-0.5">
                          {selectedCourse.details?.sector || '—'}
                        </div>
                      </div>
                      <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[11px] font-bold text-slate-500">Type of Course</div>
                        <div className="font-bold text-slate-900 mt-0.5">
                          {selectedCourse.details?.courseType || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                      <div className="text-[11px] font-bold text-slate-500">
                        Course Coordinator Name
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {selectedCourse.details?.coordinatorName || '—'}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1">
                        <div className="text-[11px] font-bold text-slate-500">Course Objectives</div>
                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {selectedCourse.details?.objectives || '—'}
                        </p>
                      </div>
                      <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-1">
                        <div className="text-[11px] font-bold text-slate-500">Course Outcomes</div>
                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {selectedCourse.details?.outcomes || '—'}
                        </p>
                      </div>
                    </div>

                    {(selectedCourse.details?.syllabusUrl ||
                      selectedCourse.details?.syllabusFileName) && (
                      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-bold text-slate-500">Syllabus PDF</div>
                          <div className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                            {selectedCourse.details?.syllabusFileName || 'Course Syllabus Document'}
                          </div>
                        </div>
                        {selectedCourse.details?.syllabusUrl && (
                          <a
                            href={selectedCourse.details.syllabusUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[34px] px-3.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-extrabold whitespace-nowrap transition"
                          >
                            Open Link
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectedCourseId(null)}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold"
                    >
                      Back to Courses
                    </button>
                  </div>
                </div>
              )}

              {courseEditTab === 'profile' && isEditingProfile && (
                <form onSubmit={handleSaveProfile} className="space-y-4 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Start Date <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={profileDraft.startDate}
                        onChange={(e) =>
                          setProfileDraft((p) => ({ ...p, startDate: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        End Date <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={profileDraft.endDate}
                        onChange={(e) =>
                          setProfileDraft((p) => ({ ...p, endDate: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Course Coordinator Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={profileDraft.coordinatorName}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          coordinatorName: toTitleCaseWords(e.target.value),
                        }))
                      }
                      placeholder="e.g., Dr. A. K. Sharma"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white capitalize"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Sector <span className="text-rose-600">*</span>
                      </label>
                      <select
                        required
                        value={profileDraft.sector}
                        onChange={(e) =>
                          setProfileDraft((p) => ({
                            ...p,
                            sector: e.target.value as 'Water' | 'Sanitation',
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value="Water">Water</option>
                        <option value="Sanitation">Sanitation</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Type of Course <span className="text-rose-600">*</span>
                      </label>
                      <select
                        required
                        value={profileDraft.courseType}
                        onChange={(e) =>
                          setProfileDraft((p) => ({
                            ...p,
                            courseType: e.target.value as 'Certificate Course' | 'Other',
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value="Certificate Course">Certificate Course</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Course Objectives <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={profileDraft.objectives}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, objectives: e.target.value }))
                      }
                      placeholder="Enter key learning objectives..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Course Outcomes <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={profileDraft.outcomes}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, outcomes: e.target.value }))
                      }
                      placeholder="Enter expected participant outcomes..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="text-xs font-bold text-slate-700">
                      Syllabus PDF (Google Drive Link from director@spmniwas.in)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="url"
                        value={profileDraft.syllabusUrl || ''}
                        onChange={(e) =>
                          setProfileDraft((p) => ({ ...p, syllabusUrl: e.target.value }))
                        }
                        placeholder="https://drive.google.com/file/d/.../view"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                      />
                      <input
                        type="text"
                        value={profileDraft.syllabusFileName || ''}
                        onChange={(e) =>
                          setProfileDraft((p) => ({ ...p, syllabusFileName: e.target.value }))
                        }
                        placeholder="Display title (e.g., Batch 16 Syllabus.pdf)"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isProfileComplete) {
                          const d = selectedCourse.details;
                          setProfileDraft({
                            startDate: d?.startDate || '',
                            endDate: d?.endDate || '',
                            coordinatorName: d?.coordinatorName || '',
                            sector: d?.sector || 'Water',
                            courseType: d?.courseType || 'Certificate Course',
                            objectives: d?.objectives || '',
                            outcomes: d?.outcomes || '',
                            syllabusUrl: d?.syllabusUrl || '',
                            syllabusFileName: d?.syllabusFileName || '',
                            webexRoomUrl: d?.webexRoomUrl || '',
                            googleMeetUrl: d?.googleMeetUrl || '',
                          });
                          setIsEditingProfile(false);
                        } else {
                          setSelectedCourseId(null);
                        }
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="min-h-[40px] px-6 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold shadow"
                    >
                      {savingProfile ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </form>
              )}

              {/* SUB-TAB: MANAGE CLASSROOM */}
              {courseEditTab === 'classroom' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <label className="block text-xs font-extrabold text-slate-700">
                      Search Participant from Organisational Master
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={classroomSearch}
                        onChange={(e) => setClassroomSearch(e.target.value)}
                        placeholder="Search by name, gmail, mobile, state/UT, sector, organisation..."
                        className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                      />
                      {classroomSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setClassroomSearch('');
                            setSelectedCandidateEmail('');
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {classroomSearch.trim() && (
                      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                        {classroomMatches.length === 0 ? (
                          <div className="py-4 px-3.5 text-center text-xs text-slate-500">
                            No available participants match "{classroomSearch}".
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                            {classroomMatches.map((m) => {
                              const selected = selectedCandidateEmail === m.email.toLowerCase();
                              return (
                                <div
                                  key={m.email}
                                  onClick={() =>
                                    setSelectedCandidateEmail(
                                      selected ? '' : m.email.toLowerCase()
                                    )
                                  }
                                  className={`p-3 sm:px-4 flex flex-wrap items-center justify-between gap-2.5 cursor-pointer transition ${
                                    selected ? 'bg-teal-50/90' : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-bold text-sm text-slate-900">
                                        {m.name}
                                      </span>
                                      <span className="text-xs text-slate-500">{m.email}</span>
                                    </div>
                                    <div className="text-xs text-slate-600 mt-0.5">
                                      {formatMobileWithSeparator(m.mobile)} · {m.stateUt} · {m.sector}{' '}
                                      · {m.organisation} ({m.designation})
                                    </div>
                                  </div>
                                  {selected && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleAddToClassroom(m);
                                      }}
                                      className="min-h-[34px] px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow shrink-0"
                                    >
                                      + Add to Classroom
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-700">
                        Classroom Participants ({enrollments.length})
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        Sorted Alphabetically
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                            <th className="py-2 px-3 w-16">S. No.</th>
                            <th className="py-2 px-3">Participant</th>
                            <th className="py-2 px-2.5">Organisation &amp; State</th>
                            <th className="py-2 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {enrollments.length === 0 ? (
                            <tr>
                              <td
                                colSpan={4}
                                className="py-7 px-4 text-center text-sm text-slate-500"
                              >
                                No participants added to this classroom yet. Search above to enroll.
                              </td>
                            </tr>
                          ) : (
                            enrollments.map((enr, idx) => (
                              <tr key={enr.email} className="hover:bg-slate-50/70">
                                <td className="py-2 px-3 font-extrabold text-slate-700 tabular-nums">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-3">
                                  <div className="font-bold text-slate-900">{enr.name}</div>
                                  <div className="text-xs text-slate-500">{enr.email}</div>
                                </td>
                                <td className="py-2 px-2.5 text-xs text-slate-600">
                                  {enr.organisation || '—'} · {enr.stateUt || '—'}
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveFromClassroom(enr.email)}
                                    title="Remove from Classroom"
                                    className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 transition inline-flex items-center justify-center"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB: LIVE CLASSES (WEBEX & GOOGLE MEET) */}
              {courseEditTab === 'live' && (
                <div className="space-y-5">
                  {/* Section 1: Batch Recurring Rooms */}
                  <form
                    onSubmit={handleSaveLiveRooms}
                    className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5 space-y-4"
                  >
                    <div className="border-b border-slate-200 pb-3">
                      <h5 className="text-sm font-extrabold text-[#0B2545] flex items-center gap-2">
                        <Video className="w-4 h-4 text-teal-700 shrink-0" />
                        <span>Batch Live Conferencing (Webex &amp; Google Meet)</span>
                      </h5>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Create or assign live classroom links from Super Admin–configured host accounts so participants can join directly signed in.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-extrabold text-sky-900">
                            Cisco Webex Room / Meeting Link
                          </label>
                          <button
                            type="button"
                            onClick={() => void handleCreateWebexMeetingForTarget({ type: 'profile' })}
                            disabled={generatingMeetingKey === 'profile_webex'}
                            className="text-xs font-extrabold text-sky-700 hover:text-sky-900 disabled:opacity-50"
                          >
                            {generatingMeetingKey === 'profile_webex'
                              ? 'Creating...'
                              : '+ Create Webex Link'}
                          </button>
                        </div>

                        {activeWebexHosts.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={selectedWebexHost?.id || ''}
                              onChange={(e) => setSelectedWebexHostId(e.target.value)}
                              className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700"
                            >
                              {activeWebexHosts.map((h) => {
                                const connected = webexServerStatus.hosts.some(
                                  (srv) => srv.hostId === h.id && srv.connected
                                );
                                return (
                                  <option key={h.id} value={h.id}>
                                    {h.label} ({h.email}){connected ? ' · Connected' : ''}
                                  </option>
                                );
                              })}
                            </select>
                            {selectedWebexHost?.defaultRoomUrl && (
                              <button
                                type="button"
                                onClick={() => handleUseSavedHostRoom('Webex', { type: 'profile' })}
                                className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-bold shrink-0"
                              >
                                Use Host Room
                              </button>
                            )}
                          </div>
                        )}

                        <input
                          type="url"
                          value={liveWebexUrl}
                          onChange={(e) => setLiveWebexUrl(e.target.value)}
                          placeholder="https://spmniwas.webex.com/meet/classroom"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-slate-50/50 focus:bg-white"
                        />
                        {liveWebexUrl.trim() && (
                          <div className="flex justify-end">
                            <a
                              href={liveWebexUrl.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-extrabold text-sky-700 hover:underline inline-flex items-center gap-1"
                            >
                              <span>Test Webex Room</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-extrabold text-emerald-900">
                            Google Meet Room Link
                          </label>
                          <button
                            type="button"
                            onClick={() => void handleGenerateGoogleMeet({ type: 'profile' })}
                            disabled={generatingMeetingKey === 'profile_meet'}
                            className="text-xs font-extrabold text-emerald-700 hover:text-emerald-900 disabled:opacity-50"
                          >
                            {generatingMeetingKey === 'profile_meet'
                              ? 'Generating...'
                              : '+ Generate Google Meet'}
                          </button>
                        </div>

                        {activeMeetHosts.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={selectedMeetHost?.id || ''}
                              onChange={(e) => setSelectedMeetHostId(e.target.value)}
                              className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700"
                            >
                              {activeMeetHosts.map((h) => (
                                <option key={h.id} value={h.id}>
                                  {h.label} ({h.email}){h.isDefault ? ' · Default' : ''}
                                </option>
                              ))}
                            </select>
                            {selectedMeetHost?.defaultRoomUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUseSavedHostRoom('GoogleMeet', { type: 'profile' })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold shrink-0"
                              >
                                Use Host Room
                              </button>
                            )}
                          </div>
                        )}

                        <input
                          type="url"
                          value={liveMeetUrl}
                          onChange={(e) => setLiveMeetUrl(e.target.value)}
                          placeholder="https://meet.google.com/xxx-yyyy-zzz"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-slate-50/50 focus:bg-white"
                        />
                        {liveMeetUrl.trim() && (
                          <div className="flex justify-end">
                            <a
                              href={liveMeetUrl.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-extrabold text-emerald-700 hover:underline inline-flex items-center gap-1"
                            >
                              <span>Test Google Meet Room</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingLiveRooms}
                        className="min-h-[40px] px-5 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold shadow"
                      >
                        {savingLiveRooms ? 'Saving...' : 'Save Live Room Links'}
                      </button>
                    </div>
                  </form>

                  {/* Section 2: Scheduled Module Live Sessions (Webex & Google Meet Chapters) */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                    <div className="border-b border-slate-100 pb-3">
                      <h5 className="text-sm font-extrabold text-[#0B2545] flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-teal-700 shrink-0" />
                        <span>Scheduled Module Live Sessions</span>
                      </h5>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Create and manage Webex or Google Meet live class sessions linked to your course modules.
                      </p>
                    </div>

                    {modulesDraft.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center space-y-2">
                        <div className="text-xs font-bold text-slate-700">
                          No modules created yet in this course
                        </div>
                        <p className="text-xs text-slate-500">
                          Save the Course Profile and add Module 1 under Manage Content to attach scheduled live sessions to specific modules.
                        </p>
                      </div>
                    ) : (
                      <>
                        {/* Existing Webex / GoogleMeet Chapters across modules */}
                        {modulesDraft.some((m) =>
                          (m.chapters || []).some(
                            (ch) => ch.type === 'Webex' || ch.type === 'GoogleMeet'
                          )
                        ) && (
                          <div className="space-y-3">
                            {modulesDraft.map((mod, mIdx) =>
                              (mod.chapters || []).map((ch, cIdx) => {
                                if (ch.type !== 'Webex' && ch.type !== 'GoogleMeet') return null;
                                const isWebex = ch.type === 'Webex';
                                return (
                                  <div
                                    key={`live-ch-${mIdx}-${cIdx}`}
                                    className={`rounded-xl border p-3.5 space-y-3 ${
                                      isWebex
                                        ? 'border-sky-200 bg-sky-50/40'
                                        : 'border-emerald-200 bg-emerald-50/40'
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span
                                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${
                                            isWebex
                                              ? 'bg-sky-700 text-white'
                                              : 'bg-emerald-700 text-white'
                                          }`}
                                        >
                                          {isWebex ? 'Cisco Webex' : 'Google Meet'}
                                        </span>
                                        <span className="text-xs font-bold text-slate-700">
                                          Module {mIdx + 1} · Chapter {cIdx + 1}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        {isWebex ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleCreateWebexMeetingForTarget({
                                                type: 'chapter',
                                                mIdx,
                                                cIdx,
                                              })
                                            }
                                            disabled={
                                              generatingMeetingKey === `ch_webex_${mIdx}_${cIdx}`
                                            }
                                            className="px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-[11px] font-extrabold"
                                          >
                                            {generatingMeetingKey === `ch_webex_${mIdx}_${cIdx}`
                                              ? 'Creating Webex...'
                                              : '+ Create Webex Meeting'}
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleGenerateGoogleMeet({
                                                type: 'chapter',
                                                mIdx,
                                                cIdx,
                                              })
                                            }
                                            disabled={
                                              generatingMeetingKey === `ch_meet_${mIdx}_${cIdx}`
                                            }
                                            className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-[11px] font-extrabold"
                                          >
                                            {generatingMeetingKey === `ch_meet_${mIdx}_${cIdx}`
                                              ? 'Generating Meet...'
                                              : '+ Generate Google Meet'}
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteChapter(mIdx, cIdx)}
                                          title="Remove Live Session"
                                          className="min-h-[30px] min-w-[30px] p-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 inline-flex items-center justify-center"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                      <div>
                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                          Session Title
                                        </label>
                                        <input
                                          type="text"
                                          value={ch.name}
                                          onChange={(e) =>
                                            updateChapterField(mIdx, cIdx, {
                                              name: toSentenceCase(e.target.value),
                                            })
                                          }
                                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                          Meeting URL
                                        </label>
                                        <input
                                          type="url"
                                          value={ch.content}
                                          onChange={(e) =>
                                            updateChapterField(mIdx, cIdx, {
                                              content: e.target.value,
                                            })
                                          }
                                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                          Session Date &amp; Time (opt.)
                                        </label>
                                        <input
                                          type="datetime-local"
                                          value={ch.meetingSchedule || ''}
                                          onChange={(e) =>
                                            updateChapterField(mIdx, cIdx, {
                                              meetingSchedule: e.target.value,
                                            })
                                          }
                                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                          Duration (mins, opt.)
                                        </label>
                                        <input
                                          type="number"
                                          min={10}
                                          max={300}
                                          value={ch.estimatedMinutes || ''}
                                          onChange={(e) => {
                                            const val = Number(e.target.value);
                                            updateChapterField(mIdx, cIdx, {
                                              estimatedMinutes:
                                                val > 0 ? Math.round(val) : undefined,
                                            });
                                          }}
                                          placeholder="60"
                                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-white tabular-nums"
                                        />
                                      </div>
                                    </div>

                                    <div className="flex justify-end">
                                      <button
                                        type="button"
                                        onClick={() => void handleSaveChapter(mIdx, cIdx)}
                                        className="min-h-[34px] px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow-2xs"
                                      >
                                        Save Session
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}

                        {/* Add New Live Session Form */}
                        <form
                          onSubmit={handleAddLiveSessionChapter}
                          className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#0B2545]">
                              + Schedule New Live Session
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {newLivePlatform === 'GoogleMeet' && selectedMeetHost?.defaultRoomUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUseSavedHostRoom('GoogleMeet', { type: 'newLive' })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold"
                                >
                                  Use {selectedMeetHost.email} Room
                                </button>
                              )}
                              {newLivePlatform === 'Webex' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCreateWebexMeetingForTarget({ type: 'newLive' })
                                  }
                                  disabled={generatingMeetingKey === 'new_live_webex'}
                                  className="px-3 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-[11px] font-extrabold"
                                >
                                  {generatingMeetingKey === 'new_live_webex'
                                    ? 'Creating Webex...'
                                    : '+ Create Webex Meeting'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleGenerateGoogleMeet({ type: 'newLive' })
                                  }
                                  disabled={generatingMeetingKey === 'new_live_meet'}
                                  className="px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-[11px] font-extrabold"
                                >
                                  {generatingMeetingKey === 'new_live_meet'
                                    ? 'Generating Meet...'
                                    : '+ Generate Google Meet'}
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Target Module
                              </label>
                              <select
                                value={newLiveModIndex}
                                onChange={(e) => setNewLiveModIndex(Number(e.target.value))}
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                              >
                                {modulesDraft.map((m, idx) => (
                                  <option key={`live-mod-opt-${idx}`} value={idx}>
                                    Module {idx + 1}: {m.name || `Module ${idx + 1}`}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Conferencing Platform
                              </label>
                              <select
                                value={newLivePlatform}
                                onChange={(e) =>
                                  setNewLivePlatform(
                                    e.target.value as 'Webex' | 'GoogleMeet'
                                  )
                                }
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                              >
                                <option value="Webex">Cisco Webex</option>
                                <option value="GoogleMeet">Google Meet</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Session Title <span className="text-rose-600">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={newLiveTitle}
                                onChange={(e) => setNewLiveTitle(toSentenceCase(e.target.value))}
                                placeholder="e.g., Live Q&A on ODF Plus Guidelines"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Meeting Link <span className="text-rose-600">*</span>
                              </label>
                              <input
                                type="url"
                                required
                                value={newLiveUrl}
                                onChange={(e) => setNewLiveUrl(e.target.value)}
                                placeholder={
                                  newLivePlatform === 'Webex'
                                    ? 'https://spmniwas.webex.com/meet/classroom'
                                    : 'https://meet.google.com/xxx-yyyy-zzz'
                                }
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Date &amp; Time (opt.)
                              </label>
                              <input
                                type="datetime-local"
                                value={newLiveSchedule}
                                onChange={(e) => setNewLiveSchedule(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Duration (mins, opt.)
                              </label>
                              <input
                                type="number"
                                min={10}
                                max={300}
                                value={newLiveDuration}
                                onChange={(e) => setNewLiveDuration(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white tabular-nums"
                              />
                            </div>
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="submit"
                              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-1.5"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Add Live Session</span>
                            </button>
                          </div>
                        </form>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* SUB-TAB: MANAGE CONTENT (FULL-SCREEN) */}
              {courseEditTab === 'content' && isProfileComplete && (
                <div className="flex-1 flex flex-col space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div>
                      <div className="text-sm font-extrabold text-[#0B2545]">
                        Course Modules &amp; Chapters
                      </div>
                      <p className="text-xs text-slate-500">
                        Modules and chapters are numbered sequentially. Paste Google Drive PDF links for instant participant viewing.
                      </p>
                    </div>
                    <div className="inline-flex flex-wrap items-center gap-2">
                      {!draftModuleOpen && (
                        <button
                          type="button"
                          onClick={() => setDraftModuleOpen(true)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-1.5"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Module</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPreviewCourseAsStudent(selectedCourse.id)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Preview</span>
                      </button>
                    </div>
                  </div>

                  {draftModuleOpen && (
                    <form
                      onSubmit={handleConfirmAddModule}
                      className="rounded-2xl border-2 border-teal-400 bg-teal-50/40 p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 shadow-xs"
                    >
                      <span className="px-3 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs font-extrabold shrink-0 self-start sm:self-auto">
                        Module {modulesDraft.length + 1}
                      </span>
                      <input
                        type="text"
                        required
                        value={draftModuleName}
                        onChange={(e) => setDraftModuleName(toSentenceCase(e.target.value))}
                        placeholder={`Enter Module ${modulesDraft.length + 1} name...`}
                        className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white"
                      />
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        <button
                          type="submit"
                          className="min-h-[38px] px-5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-xs"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftModuleOpen(false);
                            setDraftModuleName('');
                          }}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {modulesDraft.length === 0 && !draftModuleOpen ? (
                    <div className="flex-1 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 flex flex-col items-center justify-center text-center space-y-2">
                      <div className="text-sm font-extrabold text-slate-700">
                        No modules added yet
                      </div>
                      <p className="text-xs text-slate-500 max-w-md">
                        Click <strong>Add Module</strong> to create Module 1, then add chapters inside it.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {modulesDraft.map((mod, mIdx) => (
                        <div
                          key={`edit-mod-${mIdx}`}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5 shadow-2xs"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                            <span className="px-3 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs font-extrabold shrink-0 self-start sm:self-auto">
                              Module {mIdx + 1}
                            </span>
                            <input
                              type="text"
                              value={mod.name}
                              onChange={(e) => {
                                const val = toSentenceCase(e.target.value);
                                setModulesDraft((prev) =>
                                  prev.map((m, idx) => (idx === mIdx ? { ...m, name: val } : m))
                                );
                              }}
                              onBlur={() => persistModules(modulesDraft)}
                              placeholder={`Enter Module ${mIdx + 1} name...`}
                              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleDeleteModule(mIdx)}
                              title={`Delete Module ${mIdx + 1}`}
                              className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition inline-flex items-center justify-center self-end sm:self-auto"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="pl-0 sm:pl-4 space-y-2.5">
                            {(mod.chapters || []).map((ch, cIdx) => {
                              if (ch.isCollapsed) {
                                return (
                                  <div
                                    key={`ch-${mIdx}-${cIdx}`}
                                    className="bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:border-teal-300 transition"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                      <span className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-extrabold shrink-0">
                                        Chapter {cIdx + 1}
                                      </span>
                                      <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                        {ch.name || 'Untitled Chapter'}
                                      </span>
                                      <span className="text-[11px] text-slate-400 shrink-0">
                                        {ch.type}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateChapterField(mIdx, cIdx, { isCollapsed: false })
                                        }
                                        className="min-h-[32px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-xs font-bold transition"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteChapter(mIdx, cIdx)}
                                        className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 inline-flex items-center justify-center"
                                      >
                                        <X className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              }

                              const teacherQueryKey = `${mIdx}_${cIdx}`;
                              const tSearch = chapterTeacherSearch[teacherQueryKey] || '';
                              const tTokens = tSearch
                                .toLowerCase()
                                .trim()
                                .split(/\s+/)
                                .filter(Boolean);
                              const matchedTeachers =
                                tTokens.length === 0
                                  ? []
                                  : teachers.filter((t) => {
                                      const hay = [
                                        t.name,
                                        t.email,
                                        t.mobile,
                                        t.rank,
                                        t.organisation,
                                      ]
                                        .filter(Boolean)
                                        .join(' ')
                                        .toLowerCase();
                                      return tTokens.every((tok) => hay.includes(tok));
                                    });

                              const wordCount = countWordsFromHtml(ch.description || '');

                              return (
                                <div
                                  key={`ch-${mIdx}-${cIdx}`}
                                  className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-3"
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                    <span className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs font-extrabold shrink-0 self-start sm:self-auto">
                                      Chapter {cIdx + 1}
                                    </span>
                                    <input
                                      type="text"
                                      value={ch.name}
                                      onChange={(e) =>
                                        updateChapterField(mIdx, cIdx, {
                                          name: toSentenceCase(e.target.value),
                                        })
                                      }
                                      placeholder={`Enter Chapter ${cIdx + 1} name...`}
                                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 bg-white"
                                    />
                                    {ch.type === 'Webex' || ch.type === 'GoogleMeet' ? (
                                      <span className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs sm:text-sm font-bold text-slate-700 bg-slate-100 shrink-0">
                                        {ch.type === 'Webex' ? 'Webex Live Class' : 'Google Meet Live Class'}
                                      </span>
                                    ) : (
                                      <select
                                        value={ch.type}
                                        onChange={(e) =>
                                          updateChapterField(mIdx, cIdx, {
                                            type: e.target.value as ChapterType,
                                            content: '',
                                          })
                                        }
                                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm font-bold text-slate-800 bg-slate-50 shrink-0"
                                      >
                                        <option value="URL">URL</option>
                                        <option value="PDF">PDF</option>
                                        <option value="YouTube">YouTube</option>
                                        <option value="Quiz">Quiz</option>
                                        <option value="Other">Other</option>
                                      </select>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteChapter(mIdx, cIdx)}
                                      className="min-h-[34px] min-w-[34px] p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 inline-flex items-center justify-center shrink-0 self-end sm:self-auto"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>

                                  <div className="pl-0 sm:pl-2">
                                    {ch.type === 'PDF' ? (
                                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                        <div className="sm:col-span-3">
                                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                            Google Drive PDF Share Link (from director@spmniwas.in)
                                          </label>
                                          <input
                                            type="url"
                                            value={ch.content}
                                            onChange={(e) =>
                                              updateChapterField(mIdx, cIdx, {
                                                content: e.target.value,
                                              })
                                            }
                                            placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-slate-50/60 focus:bg-white"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                            PDF Pages (opt.)
                                          </label>
                                          <input
                                            type="number"
                                            min={1}
                                            max={500}
                                            value={ch.pdfPages || ''}
                                            onChange={(e) => {
                                              const val = Number(e.target.value);
                                              updateChapterField(mIdx, cIdx, {
                                                pdfPages: val > 0 ? Math.round(val) : undefined,
                                              });
                                            }}
                                            placeholder="e.g. 5"
                                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-slate-50/60 focus:bg-white tabular-nums"
                                          />
                                        </div>
                                      </div>
                                    ) : ch.type === 'YouTube' ? (
                                      <div>
                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                          YouTube Video Link / Video ID
                                        </label>
                                        <input
                                          type="text"
                                          value={ch.content}
                                          onChange={(e) =>
                                            updateChapterField(mIdx, cIdx, {
                                              content: e.target.value,
                                            })
                                          }
                                          placeholder="https://www.youtube.com/watch?v=... or Video ID"
                                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-slate-50/60 focus:bg-white"
                                        />
                                      </div>
                                    ) : ch.type === 'Webex' || ch.type === 'GoogleMeet' ? (
                                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span className="font-semibold text-slate-700 inline-flex items-center gap-1.5">
                                          <Video className="w-3.5 h-3.5 text-teal-700" />
                                          <span>
                                            Managed in the <strong>Live Classes</strong> tab (
                                            {ch.type === 'Webex' ? 'Cisco Webex' : 'Google Meet'}).
                                          </span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => setCourseEditTab('live')}
                                          className="px-3 py-1 rounded-lg bg-[#0B2545] hover:bg-blue-900 text-white text-[11px] font-extrabold"
                                        >
                                          Open Live Classes Tab →
                                        </button>
                                      </div>
                                    ) : ch.type === 'URL' ? (
                                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                        <div className="sm:col-span-3">
                                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                            Web Resource URL
                                          </label>
                                          <input
                                            type="url"
                                            value={ch.content}
                                            onChange={(e) =>
                                              updateChapterField(mIdx, cIdx, {
                                                content: e.target.value,
                                              })
                                            }
                                            placeholder="https://example.gov.in/resource"
                                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-slate-50/60 focus:bg-white"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                            Read Mins (opt.)
                                          </label>
                                          <input
                                            type="number"
                                            min={1}
                                            max={240}
                                            value={ch.estimatedMinutes || ''}
                                            onChange={(e) => {
                                              const val = Number(e.target.value);
                                              updateChapterField(mIdx, cIdx, {
                                                estimatedMinutes:
                                                  val > 0 ? Math.round(val) : undefined,
                                              });
                                            }}
                                            placeholder="5"
                                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-slate-50/60 focus:bg-white tabular-nums"
                                          />
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="space-y-2">
                                        <div>
                                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                            {ch.type === 'Quiz'
                                              ? 'Quiz Prompt / Assessment Details'
                                              : 'Content Notes / Instructions'}
                                          </label>
                                          <textarea
                                            rows={2}
                                            value={ch.content}
                                            onChange={(e) =>
                                              updateChapterField(mIdx, cIdx, {
                                                content: e.target.value,
                                              })
                                            }
                                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-slate-50/60 focus:bg-white"
                                          />
                                        </div>
                                        <div className="max-w-[180px]">
                                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                            Est. Time (mins, opt.)
                                          </label>
                                          <input
                                            type="number"
                                            min={1}
                                            max={240}
                                            value={ch.estimatedMinutes || ''}
                                            onChange={(e) => {
                                              const val = Number(e.target.value);
                                              updateChapterField(mIdx, cIdx, {
                                                estimatedMinutes:
                                                  val > 0 ? Math.round(val) : undefined,
                                              });
                                            }}
                                            placeholder="Auto"
                                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-slate-50/60 focus:bg-white tabular-nums"
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  {/* Teacher Lookup */}
                                  <div className="pl-0 sm:pl-2 space-y-1.5">
                                    <label className="block text-[11px] font-bold text-slate-600">
                                      Teacher
                                    </label>
                                    {ch.teacherName ? (
                                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-teal-50/80 border border-teal-200 text-xs">
                                        <div className="min-w-0">
                                          <span className="font-extrabold text-[#0B2545]">
                                            {ch.teacherName}
                                          </span>
                                          <span className="text-slate-600 ml-1.5">
                                            · {ch.teacherRank || 'Faculty'},{' '}
                                            {ch.teacherOrg || ''}
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateChapterField(mIdx, cIdx, {
                                              teacherEmail: '',
                                              teacherName: '',
                                              teacherRank: '',
                                              teacherOrg: '',
                                              teacherPhoto: '',
                                            })
                                          }
                                          className="text-rose-600 hover:text-rose-800 font-extrabold text-[11px] shrink-0"
                                        >
                                          Change
                                        </button>
                                      </div>
                                    ) : (
                                      <div>
                                        <input
                                          type="text"
                                          value={tSearch}
                                          onChange={(e) =>
                                            setChapterTeacherSearch((prev) => ({
                                              ...prev,
                                              [teacherQueryKey]: e.target.value,
                                            }))
                                          }
                                          placeholder="Search teacher by name, email, mobile, rank, organisation..."
                                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm bg-slate-50/60 focus:bg-white"
                                        />
                                        {tTokens.length > 0 && (
                                          <div className="mt-1 rounded-lg border border-slate-200 bg-white shadow-sm max-h-40 overflow-y-auto divide-y divide-slate-100">
                                            {matchedTeachers.length === 0 ? (
                                              <div className="px-3 py-2 text-xs text-slate-500">
                                                No matching teachers in Teacher Master.
                                              </div>
                                            ) : (
                                              matchedTeachers.map((t) => (
                                                <button
                                                  key={t.email}
                                                  type="button"
                                                  onClick={() => {
                                                    updateChapterField(mIdx, cIdx, {
                                                      teacherEmail: t.email,
                                                      teacherName: t.name,
                                                      teacherRank: t.rank,
                                                      teacherOrg: t.organisation,
                                                      teacherPhoto: t.photo || '',
                                                    });
                                                    setChapterTeacherSearch((prev) => ({
                                                      ...prev,
                                                      [teacherQueryKey]: '',
                                                    }));
                                                  }}
                                                  className="w-full text-left px-3 py-2 hover:bg-teal-50/80 flex flex-wrap items-center justify-between gap-1 text-xs"
                                                >
                                                  <div>
                                                    <span className="font-bold text-slate-900">
                                                      {t.name}
                                                    </span>
                                                    <span className="text-slate-500 ml-1.5">
                                                      {t.email}
                                                    </span>
                                                  </div>
                                                  <span className="text-[11px] text-slate-600">
                                                    {t.rank} · {t.organisation}
                                                  </span>
                                                </button>
                                              ))
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  {/* Rich Description Editor */}
                                  <div className="pl-0 sm:pl-2 space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <label className="block text-[11px] font-bold text-slate-600">
                                        Description
                                      </label>
                                      <span
                                        className={`text-[11px] font-bold tabular-nums ${
                                          wordCount >= 200 ? 'text-rose-600' : 'text-slate-500'
                                        }`}
                                      >
                                        {wordCount} / 200 words
                                      </span>
                                    </div>
                                    <div className="rounded-lg border border-slate-300 bg-white overflow-hidden">
                                      <div className="px-2 py-1 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-1">
                                        <button
                                          type="button"
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            execDescFormat('bold', mIdx, cIdx);
                                          }}
                                          className="px-2 py-0.5 rounded bg-white hover:bg-teal-50 border border-slate-300 text-xs font-extrabold text-slate-800"
                                        >
                                          B
                                        </button>
                                        <button
                                          type="button"
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            execDescFormat('header', mIdx, cIdx);
                                          }}
                                          className="px-2 py-0.5 rounded bg-white hover:bg-teal-50 border border-slate-300 text-xs font-bold text-slate-800"
                                        >
                                          H
                                        </button>
                                        <button
                                          type="button"
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            execDescFormat('normal', mIdx, cIdx);
                                          }}
                                          className="px-2 py-0.5 rounded bg-white hover:bg-teal-50 border border-slate-300 text-xs font-semibold text-slate-800"
                                        >
                                          Normal
                                        </button>
                                        <button
                                          type="button"
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            const sel = window.getSelection()?.toString().trim() || '';
                                            setLinkText(sel);
                                            setLinkUrl('');
                                            setLinkModalTarget({ mIdx, cIdx, selectedText: sel });
                                          }}
                                          className="px-2 py-0.5 rounded bg-white hover:bg-teal-50 border border-slate-300 text-xs font-semibold text-teal-800"
                                        >
                                          Link
                                        </button>
                                      </div>
                                      <div
                                        id={`chapter-desc-editor-${mIdx}-${cIdx}`}
                                        contentEditable
                                        suppressContentEditableWarning
                                        onInput={(e) =>
                                          updateChapterField(mIdx, cIdx, {
                                            description: (e.target as HTMLDivElement).innerHTML,
                                          })
                                        }
                                        dangerouslySetInnerHTML={{
                                          __html: ch.description || '',
                                        }}
                                        className="min-h-[76px] max-h-44 overflow-y-auto px-3 py-2 text-xs sm:text-sm text-slate-800 focus:outline-none [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:text-[#0B2545] [&_a]:text-teal-700 [&_a]:underline"
                                      />
                                    </div>
                                  </div>

                                  <div className="pl-0 sm:pl-2 pt-1 flex justify-end">
                                    <button
                                      type="button"
                                      onClick={() => handleSaveChapter(mIdx, cIdx)}
                                      className="min-h-[34px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow-xs"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              );
                            })}

                            <div className="pt-0.5">
                              <button
                                type="button"
                                onClick={() => handleAddChapter(mIdx)}
                                className="min-h-[34px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-teal-50 border border-teal-300 text-teal-800 text-xs font-extrabold shadow-2xs inline-flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Chapter</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ADD TEACHERS */}
        {tab === 'teachers' && (
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder="Search teachers by name, email, mobile, rank, organisation..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                />
                {teacherSearch && (
                  <button
                    type="button"
                    onClick={() => setTeacherSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => openTeacherModal()}
                className="min-h-[38px] px-5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold shadow inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                      <th className="py-2 px-3">Teacher</th>
                      <th className="py-2 px-2.5">Mobile</th>
                      <th className="py-2 px-2.5">Rank &amp; Organisation</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredTeachers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 px-4 text-center text-sm text-slate-500">
                          No teachers found.
                        </td>
                      </tr>
                    ) : (
                      filteredTeachers.map((t) => (
                        <tr key={t.email} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2.5">
                              {t.photo ? (
                                <img
                                  src={t.photo}
                                  alt={t.name}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-full object-cover border border-teal-500 shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-full bg-[#0B2545] text-teal-300 font-bold text-xs flex items-center justify-center border border-teal-500 shrink-0">
                                  {t.name.charAt(0)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate">{t.name}</div>
                                <div className="text-xs text-slate-500 truncate">{t.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-2.5 text-slate-700 font-medium whitespace-nowrap tabular-nums">
                            {formatMobileWithSeparator(t.mobile)}
                          </td>
                          <td className="py-2 px-2.5">
                            <div className="font-semibold text-slate-800">{t.rank}</div>
                            <div className="text-xs text-slate-500">{t.organisation}</div>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openTeacherModal(t)}
                                title="Edit Teacher"
                                className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition inline-flex items-center justify-center"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingTeacher(t)}
                                title="Delete Teacher"
                                className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 transition inline-flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ADD PARTICIPANTS (ROSTER OR BULK UPLOAD) */}
        {tab === 'participants' && bulkUploadOpen && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-lg sm:text-xl font-extrabold text-[#0B2545]">
                  Bulk Upload Participants
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Upload an Excel sheet (.xlsx, .xls, or .csv) matching the exact 7-column structure below.
                </p>
              </div>
              <button
                type="button"
                onClick={downloadParticipantTemplate}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Sample Template</span>
              </button>
            </div>

            <form onSubmit={handleBulkSubmit} className="space-y-4 text-sm">
              <label className="block cursor-pointer p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 hover:border-teal-400 text-center space-y-2 transition">
                <Upload className="w-6 h-6 mx-auto text-teal-700" />
                <div className="text-xs sm:text-sm font-bold text-slate-800">
                  {bulkFileName || 'Click to select .xlsx, .xls, or .csv file'}
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    bulkFileRef.current = file;
                    setBulkFileName(file ? file.name : '');
                  }}
                  className="hidden"
                />
              </label>

              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-3.5 py-2.5 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-slate-700">
                    Required Excel Column Format (Row 1 Header)
                  </span>
                  <span className="font-bold text-teal-700">7 Columns in Exact Order</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-teal-50/70 border-b border-slate-200 font-extrabold text-[#0B2545]">
                        <th className="py-2 px-3 border-r border-slate-200">Col A: Name</th>
                        <th className="py-2 px-3 border-r border-slate-200">Col B: Gmail</th>
                        <th className="py-2 px-3 border-r border-slate-200">Col C: Mobile</th>
                        <th className="py-2 px-3 border-r border-slate-200">Col D: State / UT</th>
                        <th className="py-2 px-3 border-r border-slate-200">Col E: Sector</th>
                        <th className="py-2 px-3 border-r border-slate-200">
                          Col F: Organisation
                        </th>
                        <th className="py-2 px-3">Col G: Designation</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-white text-slate-700">
                        <td className="py-2 px-3 border-r border-slate-200">
                          Er. Rajeshwari Sharma
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200">
                          rajeshwari@gmail.com
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 tabular-nums">
                          9829012345
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200">Rajasthan</td>
                        <td className="py-2 px-3 border-r border-slate-200">Water</td>
                        <td className="py-2 px-3 border-r border-slate-200">PHED Rajasthan</td>
                        <td className="py-2 px-3">Assistant Engineer</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setBulkUploadOpen(false)}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkUploading}
                  className="min-h-[40px] px-6 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold shadow"
                >
                  {bulkUploading ? 'Importing...' : 'Upload & Import Participants'}
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === 'participants' && !bulkUploadOpen && (
          <div className="space-y-4">
            {pendingRegistrations.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm font-extrabold text-[#0B2545]">
                    Pending Trainee Registrations ({pendingRegistrations.length})
                  </div>
                  <span className="text-[11px] font-semibold text-amber-900">
                    Self-registered Google accounts awaiting roster approval
                  </span>
                </div>
                <div className="divide-y divide-amber-200/70 bg-white rounded-xl border border-amber-200 overflow-hidden">
                  {pendingRegistrations.map((req) => (
                    <div
                      key={req.email}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {req.name} · <span className="text-slate-500 font-medium">{req.email}</span>
                        </div>
                        <div className="text-slate-600 mt-0.5 truncate">
                          {req.designation}, {req.organisation} ({req.stateUt} · {req.sector}) · {formatMobileWithSeparator(req.mobile)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await upsertParticipant({
                              name: req.name,
                              email: req.email,
                              mobile: req.mobile,
                              stateUt: req.stateUt,
                              sector: req.sector,
                              organisation: req.organisation,
                              designation: req.designation,
                              status: 'Active',
                            });
                            await deleteRegistrationRequest(req.email);
                            showToast(`Approved ${req.name} into Participants Master.`, 'success');
                            await loadAll();
                          }}
                          className="min-h-[32px] px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold whitespace-nowrap"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteRegistrationRequest(req.email);
                            setPendingRegistrations((prev) => prev.filter((r) => r.email !== req.email));
                            showToast(`Dismissed registration for ${req.email}.`, 'info');
                          }}
                          className="min-h-[32px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold whitespace-nowrap"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={participantSearch}
                  onChange={(e) => setParticipantSearch(e.target.value)}
                  placeholder="Search participants by name, email, mobile, state, organisation..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                />
                {participantSearch && (
                  <button
                    type="button"
                    onClick={() => setParticipantSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="inline-flex items-center justify-end gap-2 shrink-0 sm:ml-auto">
                <button
                  type="button"
                  onClick={() => openParticipantModal()}
                  className="min-h-[38px] px-5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold shadow inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBulkUploadOpen(true)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold shadow inline-flex items-center gap-1.5"
                >
                  <Upload className="w-4 h-4" />
                  <span>Bulk Upload</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                      <th className="py-2 px-3">Participant</th>
                      <th className="py-2 px-2.5">Mobile &amp; State/UT</th>
                      <th className="py-2 px-2.5">Sector &amp; Organisation</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredParticipants.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 px-4 text-center text-sm text-slate-500">
                          No participants found.
                        </td>
                      </tr>
                    ) : (
                      filteredParticipants.map((u) => (
                        <tr key={u.email} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3">
                            <div className="font-bold text-slate-900">{u.name}</div>
                            <div className="text-xs text-slate-500">{u.email}</div>
                          </td>
                          <td className="py-2 px-2.5">
                            <div className="font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                              {formatMobileWithSeparator(u.mobile)}
                            </div>
                            <div className="text-xs text-slate-500">{u.stateUt}</div>
                          </td>
                          <td className="py-2 px-2.5">
                            <div className="text-xs font-semibold text-slate-800">
                              {u.sector} · {u.organisation}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">{u.designation}</div>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openParticipantModal(u)}
                                title="Edit Participant"
                                className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition inline-flex items-center justify-center"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingParticipant(u)}
                                title="Delete Participant"
                                className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 transition inline-flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Teacher Modal */}
      {teacherModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0B2545] text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">
                {editingTeacher
                  ? 'Edit Teacher'
                  : teacherModalStep === 'duplicate'
                    ? 'Teacher Already Registered'
                    : 'Add Teacher'}
              </h4>
              <button
                type="button"
                onClick={() => setTeacherModalOpen(false)}
                className="text-blue-200 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            {teacherModalStep === 'lookup' ? (
              <form onSubmit={handleCheckTeacherEmail} className="p-5 sm:p-6 space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Gmail (Unique ID) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    autoFocus
                    value={tEmail}
                    onChange={(e) => setTEmail(e.target.value)}
                    placeholder="teacher@gmail.com or faculty@gov.in"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
                  />
                  <p className="text-xs text-slate-500 mt-1.5">
                    Enter the teacher&apos;s Google email first to verify if they are already in Teacher Master.
                  </p>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setTeacherModalOpen(false)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-5 py-1.5 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs font-extrabold shadow"
                  >
                    Check &amp; Continue
                  </button>
                </div>
              </form>
            ) : teacherModalStep === 'duplicate' && teacherLookupMatch ? (
              <div className="p-5 sm:p-6 space-y-4 text-sm">
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#0B2545]">
                      This Gmail is already registered in Teacher Master
                    </span>
                    <span className="font-bold text-amber-800">{teacherLookupMatch.status}</span>
                  </div>
                  <div className="flex items-start gap-3 bg-white rounded-xl border border-amber-200/80 p-3.5">
                    {teacherLookupMatch.photo ? (
                      <img
                        src={teacherLookupMatch.photo}
                        alt={teacherLookupMatch.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border border-teal-500 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#0B2545] text-teal-300 font-bold text-sm flex items-center justify-center border border-teal-500 shrink-0">
                        {teacherLookupMatch.name.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0 text-xs space-y-0.5">
                      <div className="text-sm font-extrabold text-slate-900">
                        {teacherLookupMatch.name}
                      </div>
                      <div className="text-teal-800 font-semibold break-all">
                        {teacherLookupMatch.email}
                      </div>
                      <div className="text-slate-600 tabular-nums">
                        Mobile: {formatMobileWithSeparator(teacherLookupMatch.mobile)}
                      </div>
                      <div className="text-slate-700">
                        {teacherLookupMatch.rank} · {teacherLookupMatch.organisation}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setTeacherModalOpen(false)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherLookupMatch(null);
                      setTeacherModalStep('lookup');
                    }}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold"
                  >
                    Check Another Gmail
                  </button>
                  <button
                    type="button"
                    onClick={() => openTeacherModal(teacherLookupMatch)}
                    className="min-h-[38px] px-5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Teacher</span>
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSaveTeacher}
                className="p-5 sm:p-6 space-y-4 text-sm max-h-[82vh] overflow-y-auto"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Gmail (Unique ID) <span className="text-rose-600">*</span>
                      </label>
                      {!editingTeacher && (
                        <button
                          type="button"
                          onClick={() => setTeacherModalStep('lookup')}
                          className="text-[11px] font-bold text-teal-700 hover:text-teal-900"
                        >
                          Change Gmail
                        </button>
                      )}
                    </div>
                    <input
                      type="email"
                      required
                      disabled
                      value={tEmail}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-slate-100 text-slate-700 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={tName}
                      onChange={(e) => setTName(toTitleCaseWords(e.target.value))}
                      placeholder="e.g., Dr. A. K. Sharma"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mobile <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      maxLength={11}
                      value={tMobile}
                      onChange={(e) => setTMobile(formatMobileWithSeparator(e.target.value))}
                      placeholder="e.g., 98300 12345"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Organisation <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={tOrg}
                      onChange={(e) => setTOrg(toTitleCaseWords(e.target.value))}
                      placeholder="e.g., SPM NIWAS, Kolkata"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Rank <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={tRank}
                      onChange={(e) => setTRank(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="Professor">Professor</option>
                      <option value="Assistant Professor">Assistant Professor</option>
                      <option value="Associate Professor">Associate Professor</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  {tRank === 'Other' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Specify Rank <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={tOtherRank}
                        onChange={(e) => setTOtherRank(toTitleCaseWords(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      Photo (Optional, Auto-Compressed)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleTeacherPhotoUpload}
                      className="w-full text-xs text-slate-700"
                    />
                    {tPhoto && (
                      <div className="flex items-center gap-2 pt-1">
                        <img
                          src={tPhoto}
                          alt="Preview"
                          className="w-12 h-12 rounded-full object-cover border border-teal-500"
                        />
                        <button
                          type="button"
                          onClick={() => setTPhoto('')}
                          className="text-xs font-bold text-rose-600"
                        >
                          Remove Photo
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      CV Google Drive Link (Optional)
                    </label>
                    <input
                      type="url"
                      value={tCvUrl}
                      onChange={(e) => setTCvUrl(e.target.value)}
                      placeholder="https://drive.google.com/file/d/.../view"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setTeacherModalOpen(false)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Teacher Modal */}
      {deletingTeacher && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-rose-700 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Confirm Teacher Deletion</h4>
              <button
                type="button"
                onClick={() => setDeletingTeacher(null)}
                className="text-rose-100 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <p className="text-slate-700">
                Are you sure you want to remove <strong>{deletingTeacher.name}</strong> (
                {deletingTeacher.email})?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingTeacher(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteTeacher}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Participant Modal */}
      {participantModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0B2545] text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">
                {editingParticipant
                  ? 'Edit Participant'
                  : participantModalStep === 'duplicate'
                    ? 'Participant Already Registered'
                    : 'Add Participant'}
              </h4>
              <button
                type="button"
                onClick={() => setParticipantModalOpen(false)}
                className="text-blue-200 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            {participantModalStep === 'lookup' ? (
              <form onSubmit={handleCheckParticipantEmail} className="p-5 sm:p-6 space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Gmail (Unique ID) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    autoFocus
                    value={pEmail}
                    onChange={(e) => setPEmail(e.target.value)}
                    placeholder="name@gmail.com or officer@gov.in"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-600"
                  />
                  <p className="text-xs text-slate-500 mt-1.5">
                    Enter the participant&apos;s Google email first to check if they are already registered.
                  </p>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setParticipantModalOpen(false)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-5 py-1.5 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs font-extrabold shadow"
                  >
                    Check &amp; Continue
                  </button>
                </div>
              </form>
            ) : participantModalStep === 'duplicate' && participantLookupMatch ? (
              <div className="p-5 sm:p-6 space-y-4 text-sm">
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#0B2545]">
                      {participantLookupMatch.source === 'participant'
                        ? 'This Gmail is already registered in Participants Master'
                        : 'Pending self-registration found for this Gmail'}
                    </span>
                    <span className="font-bold text-amber-800">
                      {participantLookupMatch.record.status}
                    </span>
                  </div>
                  <div className="bg-white rounded-xl border border-amber-200/80 p-3.5 text-xs space-y-1">
                    <div className="text-sm font-extrabold text-slate-900">
                      {participantLookupMatch.record.name}
                    </div>
                    <div className="text-teal-800 font-semibold break-all">
                      {participantLookupMatch.record.email}
                    </div>
                    <div className="text-slate-600 tabular-nums">
                      Mobile: {formatMobileWithSeparator(participantLookupMatch.record.mobile)}
                    </div>
                    <div className="text-slate-700">
                      {participantLookupMatch.record.designation},{' '}
                      {participantLookupMatch.record.organisation}
                    </div>
                    <div className="text-slate-600">
                      {participantLookupMatch.record.stateUt} · {participantLookupMatch.record.sector}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setParticipantModalOpen(false)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setParticipantLookupMatch(null);
                      setParticipantModalStep('lookup');
                    }}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold"
                  >
                    Check Another Gmail
                  </button>
                  <button
                    type="button"
                    onClick={handleEditMatchedParticipant}
                    className="min-h-[38px] px-5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>
                      {participantLookupMatch.source === 'participant'
                        ? 'Edit Participant'
                        : 'Edit & Approve'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSaveParticipant}
                className="p-5 sm:p-6 space-y-4 text-sm max-h-[82vh] overflow-y-auto"
              >
                {pAutoMatchNote && (
                  <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs font-bold text-teal-900">
                    {pAutoMatchNote}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Gmail (Unique ID) <span className="text-rose-600">*</span>
                      </label>
                      {!editingParticipant && !approvingPendingEmail && (
                        <button
                          type="button"
                          onClick={() => setParticipantModalStep('lookup')}
                          className="text-[11px] font-bold text-teal-700 hover:text-teal-900"
                        >
                          Change Gmail
                        </button>
                      )}
                    </div>
                    <input
                      type="email"
                      required
                      disabled
                      value={pEmail}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-slate-100 text-slate-700 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={pName}
                      onChange={(e) => setPName(toTitleCaseWords(e.target.value))}
                      placeholder="e.g., Er. Rajeshwari Sharma"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mobile <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      maxLength={11}
                      value={pMobile}
                      onChange={(e) => setPMobile(formatMobileWithSeparator(e.target.value))}
                      placeholder="e.g., 98300 12345"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      State / UT <span className="text-rose-600">*</span>
                    </label>
                    <select
                      required
                      value={pStateUt}
                      onChange={(e) => setPStateUt(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="">-- Select State / UT --</option>
                      {INDIA_STATES_AND_UTS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Sector <span className="text-rose-600">*</span>
                    </label>
                    <select
                      required
                      value={pSector}
                      onChange={(e) => setPSector(e.target.value as 'Water' | 'Sanitation')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="Water">Water</option>
                      <option value="Sanitation">Sanitation</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Organisation <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={pOrg}
                      onChange={(e) => setPOrg(toTitleCaseWords(e.target.value))}
                      placeholder="e.g., PHED Rajasthan"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Designation <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={pDesignation}
                      onChange={(e) => setPDesignation(toTitleCaseWords(e.target.value))}
                      placeholder="e.g., Assistant Engineer"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setParticipantModalOpen(false)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Participant Modal */}
      {deletingParticipant && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-rose-700 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Confirm Participant Deletion</h4>
              <button
                type="button"
                onClick={() => setDeletingParticipant(null)}
                className="text-rose-100 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <p className="text-slate-700">
                Are you sure you want to remove <strong>{deletingParticipant.name}</strong> (
                {deletingParticipant.email})?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingParticipant(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteParticipant}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Insert Hyperlink Modal for Chapter Description */}
      {linkModalTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0B2545] text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Insert Hyperlink</h4>
              <button
                type="button"
                onClick={() => setLinkModalTarget(null)}
                className="text-blue-200 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmDescLink} className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Display Text</label>
                <input
                  type="text"
                  required
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder="e.g., SBM(G) Guidelines"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">URL</label>
                <input
                  type="url"
                  required
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.gov.in"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLinkModalTarget(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow"
                >
                  Insert Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
