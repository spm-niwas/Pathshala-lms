import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { SUPER_ADMIN_EMAIL } from '../constants';
import {
  AdminUser,
  AssistantUser,
  CourseRecord,
  EnrollmentRecord,
  LiveHostAccount,
  ParticipantRecord,
  PortalSettings,
  RegistrationRequest,
  StudentDoubt,
  StudentProgress,
  TeacherRecord,
  UserRole,
} from '../types';
import { slugId } from '../utils/helpers';
import {
  buildRichSampleStore,
  designStore,
  resetDesignStoreToSampleData,
  saveDesignStore,
} from './designStore';

const isLiveSession = (): boolean =>
  Boolean(auth.currentUser && auth.currentUser.emailVerified);

// ---------------------------------------------------------------------------
// Portal Branding Settings
// ---------------------------------------------------------------------------
export async function fetchPortalSettings(): Promise<PortalSettings | null> {
  if (!isLiveSession()) {
    return designStore.portalSettings;
  }
  const path = 'settings/portal';
  try {
    const snap = await getDoc(doc(db, 'settings', 'portal'));
    if (!snap.exists()) return null;
    return snap.data() as PortalSettings;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function savePortalLogoSetting(logoDataUrl: string, updatedBy: string): Promise<void> {
  if (!isLiveSession()) {
    designStore.portalSettings = {
      logoDataUrl: logoDataUrl.slice(0, 260000),
      updatedBy: updatedBy.toLowerCase().slice(0, 128),
    };
    saveDesignStore();
    return;
  }
  const path = 'settings/portal';
  try {
    await setDoc(doc(db, 'settings', 'portal'), {
      logoDataUrl: logoDataUrl.slice(0, 260000),
      updatedBy: updatedBy.toLowerCase().slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Role Resolution (Verified Email -> Firestore Lookup)
// ---------------------------------------------------------------------------
export async function resolveUserRole(emailRaw: string): Promise<UserRole> {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return 'unassigned';
  if (email === SUPER_ADMIN_EMAIL) return 'superadmin';

  try {
    const adminSnap = await getDoc(doc(db, 'admins', email));
    if (adminSnap.exists() && adminSnap.data().status === 'Active') return 'admin';

    const assistantSnap = await getDoc(doc(db, 'assistants', email));
    if (assistantSnap.exists() && assistantSnap.data().status === 'Active') return 'assistant';

    const teacherSnap = await getDoc(doc(db, 'teachers', email));
    if (teacherSnap.exists() && teacherSnap.data().status === 'Active') return 'teacher';

    // Check participant master OR any active enrollment
    const participantSnap = await getDoc(doc(db, 'participants', email));
    if (participantSnap.exists() && participantSnap.data().status === 'Active') return 'student';

    const enrollQuery = query(
      collectionGroup(db, 'enrollments'),
      where('email', '==', email),
      limit(1)
    );
    const enrollSnaps = await getDocs(enrollQuery);
    if (!enrollSnaps.empty) return 'student';
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `role_lookup/${email}`);
  }

  return 'unassigned';
}

// ---------------------------------------------------------------------------
// Admins CRUD (Super Admin Only)
// ---------------------------------------------------------------------------
export async function listAdmins(): Promise<AdminUser[]> {
  if (!isLiveSession()) {
    return [...designStore.admins].sort((a, b) => a.name.localeCompare(b.name));
  }
  const path = 'admins';
  try {
    const q = query(collection(db, path), orderBy('name'), limit(100));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => d.data() as AdminUser);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAdmin(name: string, emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    const next: AdminUser = { name: name.trim().slice(0, 120), email, status: 'Active' };
    designStore.admins = [...designStore.admins.filter((a) => a.email !== email), next];
    saveDesignStore();
    return;
  }
  const path = `admins/${email}`;
  try {
    await setDoc(doc(db, 'admins', email), {
      name: name.trim().slice(0, 120),
      email,
      status: 'Active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAdmin(
  emailRaw: string,
  updates: { name: string; status: 'Active' | 'Suspended' }
): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    designStore.admins = designStore.admins.map((a) =>
      a.email === email ? { ...a, name: updates.name.trim().slice(0, 120), status: updates.status } : a
    );
    saveDesignStore();
    return;
  }
  const path = `admins/${email}`;
  try {
    await updateDoc(doc(db, 'admins', email), {
      name: updates.name.trim().slice(0, 120),
      status: updates.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAdmin(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    designStore.admins = designStore.admins.filter((a) => a.email !== email);
    saveDesignStore();
    return;
  }
  const path = `admins/${email}`;
  try {
    await deleteDoc(doc(db, 'admins', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Assistants CRUD (Super Admin & Admin)
// ---------------------------------------------------------------------------
export async function listAssistants(): Promise<AssistantUser[]> {
  if (!isLiveSession()) {
    return [...designStore.assistants].sort((a, b) => a.name.localeCompare(b.name));
  }
  const path = 'assistants';
  try {
    const q = query(collection(db, path), orderBy('name'), limit(100));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => d.data() as AssistantUser);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAssistant(name: string, emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    const next: AssistantUser = { name: name.trim().slice(0, 120), email, status: 'Active' };
    designStore.assistants = [...designStore.assistants.filter((a) => a.email !== email), next];
    saveDesignStore();
    return;
  }
  const path = `assistants/${email}`;
  try {
    await setDoc(doc(db, 'assistants', email), {
      name: name.trim().slice(0, 120),
      email,
      status: 'Active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAssistant(
  emailRaw: string,
  updates: { name: string; status: 'Active' | 'Suspended' }
): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    designStore.assistants = designStore.assistants.map((a) =>
      a.email === email ? { ...a, name: updates.name.trim().slice(0, 120), status: updates.status } : a
    );
    saveDesignStore();
    return;
  }
  const path = `assistants/${email}`;
  try {
    await updateDoc(doc(db, 'assistants', email), {
      name: updates.name.trim().slice(0, 120),
      status: updates.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAssistant(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    designStore.assistants = designStore.assistants.filter((a) => a.email !== email);
    saveDesignStore();
    return;
  }
  const path = `assistants/${email}`;
  try {
    await deleteDoc(doc(db, 'assistants', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Teachers CRUD (Staff)
// ---------------------------------------------------------------------------
export async function listTeachers(): Promise<TeacherRecord[]> {
  if (!isLiveSession()) {
    return [...designStore.teachers].sort((a, b) => a.name.localeCompare(b.name));
  }
  const path = 'teachers';
  try {
    const q = query(collection(db, path), orderBy('name'), limit(200));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => d.data() as TeacherRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertTeacher(
  record: Omit<TeacherRecord, 'createdAt' | 'updatedAt'>,
  isEdit: boolean
): Promise<void> {
  const email = record.email.trim().toLowerCase();
  if (!isLiveSession()) {
    const next: TeacherRecord = {
      name: record.name.trim().slice(0, 120),
      email,
      mobile: record.mobile,
      rank: record.rank.trim().slice(0, 80),
      organisation: record.organisation.trim().slice(0, 160),
      photo: (record.photo || '').slice(0, 220000),
      cvUrl: (record.cvUrl || '').slice(0, 500),
      cvFileName: (record.cvFileName || '').slice(0, 160),
      status: record.status || 'Active',
    };
    designStore.teachers = [...designStore.teachers.filter((t) => t.email !== email), next];
    saveDesignStore();
    return;
  }
  const path = `teachers/${email}`;
  try {
    if (isEdit) {
      await updateDoc(doc(db, 'teachers', email), {
        name: record.name.trim().slice(0, 120),
        mobile: record.mobile,
        rank: record.rank.trim().slice(0, 80),
        organisation: record.organisation.trim().slice(0, 160),
        photo: (record.photo || '').slice(0, 220000),
        cvUrl: (record.cvUrl || '').slice(0, 500),
        cvFileName: (record.cvFileName || '').slice(0, 160),
        status: record.status || 'Active',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'teachers', email), {
        name: record.name.trim().slice(0, 120),
        email,
        mobile: record.mobile,
        rank: record.rank.trim().slice(0, 80),
        organisation: record.organisation.trim().slice(0, 160),
        photo: (record.photo || '').slice(0, 220000),
        cvUrl: (record.cvUrl || '').slice(0, 500),
        cvFileName: (record.cvFileName || '').slice(0, 160),
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTeacher(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    designStore.teachers = designStore.teachers.filter((t) => t.email !== email);
    saveDesignStore();
    return;
  }
  const path = `teachers/${email}`;
  try {
    await deleteDoc(doc(db, 'teachers', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Participants Master CRUD (Staff)
// ---------------------------------------------------------------------------
export async function listParticipants(): Promise<ParticipantRecord[]> {
  if (!isLiveSession()) {
    return [...designStore.participants].sort((a, b) => a.name.localeCompare(b.name));
  }
  const path = 'participants';
  try {
    const q = query(collection(db, path), orderBy('name'), limit(500));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => d.data() as ParticipantRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertParticipant(
  record: Omit<ParticipantRecord, 'createdAt' | 'updatedAt'>
): Promise<'created' | 'updated'> {
  const email = record.email.trim().toLowerCase();
  if (!isLiveSession()) {
    const exists = designStore.participants.some((p) => p.email === email);
    const next: ParticipantRecord = {
      name: record.name.trim().slice(0, 120),
      email,
      mobile: record.mobile,
      stateUt: record.stateUt.trim().slice(0, 80),
      sector: record.sector,
      organisation: record.organisation.trim().slice(0, 160),
      designation: record.designation.trim().slice(0, 120),
      status: record.status || 'Active',
    };
    designStore.participants = [...designStore.participants.filter((p) => p.email !== email), next];
    saveDesignStore();
    return exists ? 'updated' : 'created';
  }
  const path = `participants/${email}`;
  try {
    const ref = doc(db, 'participants', email);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: record.name.trim().slice(0, 120),
        mobile: record.mobile,
        stateUt: record.stateUt.trim().slice(0, 80),
        sector: record.sector,
        organisation: record.organisation.trim().slice(0, 160),
        designation: record.designation.trim().slice(0, 120),
        status: record.status || 'Active',
        updatedAt: serverTimestamp(),
      });
      return 'updated';
    } else {
      await setDoc(ref, {
        name: record.name.trim().slice(0, 120),
        email,
        mobile: record.mobile,
        stateUt: record.stateUt.trim().slice(0, 80),
        sector: record.sector,
        organisation: record.organisation.trim().slice(0, 160),
        designation: record.designation.trim().slice(0, 120),
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return 'created';
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteParticipant(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    designStore.participants = designStore.participants.filter((p) => p.email !== email);
    saveDesignStore();
    return;
  }
  const path = `participants/${email}`;
  try {
    await deleteDoc(doc(db, 'participants', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Self-Registration Requests (/registrations/{email})
// ---------------------------------------------------------------------------
export async function lookupParticipantRegistrationByEmail(
  emailRaw: string
): Promise<
  | { source: 'participant'; record: ParticipantRecord }
  | { source: 'registration'; record: RegistrationRequest }
  | null
> {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return null;

  if (!isLiveSession()) {
    const existingP = designStore.participants.find((p) => p.email.toLowerCase() === email);
    if (existingP) {
      return { source: 'participant', record: existingP };
    }
    const existingR = designStore.registrations.find((r) => r.email.toLowerCase() === email);
    if (existingR) {
      return { source: 'registration', record: existingR };
    }
    return null;
  }

  const signedInEmail = auth.currentUser?.email?.trim().toLowerCase() || '';
  if (!auth.currentUser?.emailVerified || signedInEmail !== email) {
    return null;
  }

  try {
    const pSnap = await getDoc(doc(db, 'participants', email));
    if (pSnap.exists()) {
      return { source: 'participant', record: pSnap.data() as ParticipantRecord };
    }
    const rSnap = await getDoc(doc(db, 'registrations', email));
    if (rSnap.exists()) {
      return { source: 'registration', record: rSnap.data() as RegistrationRequest };
    }
  } catch {
    return null;
  }
  return null;
}

export async function submitRegistrationRequest(
  record: Omit<RegistrationRequest, 'status' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const email = record.email.trim().toLowerCase();
  if (!isLiveSession()) {
    const req: RegistrationRequest = {
      name: record.name.trim().slice(0, 120),
      email,
      mobile: record.mobile,
      stateUt: record.stateUt.trim().slice(0, 80),
      sector: record.sector,
      organisation: record.organisation.trim().slice(0, 160),
      designation: record.designation.trim().slice(0, 120),
      status: 'Pending',
    };
    designStore.registrations = [
      req,
      ...designStore.registrations.filter((r) => r.email !== email),
    ];
    saveDesignStore();
    return;
  }
  const path = `registrations/${email}`;
  try {
    const ref = doc(db, 'registrations', email);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await deleteDoc(ref);
    }
    await setDoc(ref, {
      name: record.name.trim().slice(0, 120),
      email,
      mobile: record.mobile,
      stateUt: record.stateUt.trim().slice(0, 80),
      sector: record.sector,
      organisation: record.organisation.trim().slice(0, 160),
      designation: record.designation.trim().slice(0, 120),
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listPendingRegistrations(): Promise<RegistrationRequest[]> {
  if (!isLiveSession()) {
    return [...designStore.registrations];
  }
  const path = 'registrations';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => d.data() as RegistrationRequest);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteRegistrationRequest(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    designStore.registrations = designStore.registrations.filter((r) => r.email !== email);
    saveDesignStore();
    return;
  }
  const path = `registrations/${email}`;
  try {
    await deleteDoc(doc(db, 'registrations', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Courses & Enrollments
// ---------------------------------------------------------------------------
export async function listAllCourses(): Promise<CourseRecord[]> {
  if (!isLiveSession()) {
    return [...designStore.courses];
  }
  const path = 'courses';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => ({ ...(d.data() as Omit<CourseRecord, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listEnrolledCoursesForStudent(emailRaw: string): Promise<CourseRecord[]> {
  if (!isLiveSession()) {
    return [...designStore.courses];
  }
  const email = emailRaw.trim().toLowerCase();
  try {
    const enrollQ = query(
      collectionGroup(db, 'enrollments'),
      where('email', '==', email),
      limit(50)
    );
    const enrollSnaps = await getDocs(enrollQ);
    const courseIds = new Set<string>();
    enrollSnaps.docs.forEach((d) => {
      const parentCourse = d.ref.parent.parent;
      if (parentCourse) courseIds.add(parentCourse.id);
    });
    const results: CourseRecord[] = [];
    for (const cid of courseIds) {
      try {
        const cSnap = await getDoc(doc(db, 'courses', cid));
        if (cSnap.exists()) {
          results.push({ ...(cSnap.data() as Omit<CourseRecord, 'id'>), id: cSnap.id });
        }
      } catch {
        // Ignore single course fetch failure
      }
    }
    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `enrollments/${email}`);
  }
}

export async function createCourse(input: {
  name: string;
  batchNumber: string;
  taggedAssistantEmail: string;
}): Promise<string> {
  const id = slugId('course');
  if (!isLiveSession()) {
    const next: CourseRecord = {
      id,
      name: input.name.trim().slice(0, 200),
      batchNumber: input.batchNumber.trim().slice(0, 10),
      taggedAssistantEmail: input.taggedAssistantEmail.trim().toLowerCase(),
      status: 'Active',
      details: {
        startDate: '',
        endDate: '',
        coordinatorName: '',
        sector: 'Water',
        courseType: 'Certificate Course',
        objectives: '',
        outcomes: '',
        syllabusUrl: '',
        syllabusFileName: '',
      },
      modules: [],
    };
    designStore.courses = [next, ...designStore.courses];
    saveDesignStore();
    return id;
  }
  const path = `courses/${id}`;
  try {
    await setDoc(doc(db, 'courses', id), {
      name: input.name.trim().slice(0, 200),
      batchNumber: input.batchNumber.trim().slice(0, 10),
      taggedAssistantEmail: input.taggedAssistantEmail.trim().toLowerCase(),
      status: 'Active',
      details: {
        startDate: '',
        endDate: '',
        coordinatorName: '',
        sector: 'Water',
        courseType: 'Certificate Course',
        objectives: '',
        outcomes: '',
        syllabusUrl: '',
        syllabusFileName: '',
      },
      modules: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCourseAdminFields(
  courseId: string,
  updates: Partial<Pick<CourseRecord, 'name' | 'batchNumber' | 'taggedAssistantEmail' | 'status'>>
): Promise<void> {
  if (!isLiveSession()) {
    designStore.courses = designStore.courses.map((c) =>
      c.id === courseId ? { ...c, ...updates } : c
    );
    saveDesignStore();
    return;
  }
  const path = `courses/${courseId}`;
  try {
    await updateDoc(doc(db, 'courses', courseId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateCourseContentAndProfile(
  courseId: string,
  updates: Partial<Pick<CourseRecord, 'details' | 'modules' | 'status' | 'finalExamQuestions'>>
): Promise<void> {
  if (!isLiveSession()) {
    designStore.courses = designStore.courses.map((c) =>
      c.id === courseId ? { ...c, ...updates } : c
    );
    saveDesignStore();
    return;
  }
  const path = `courses/${courseId}`;
  try {
    await updateDoc(doc(db, 'courses', courseId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCourse(courseId: string): Promise<void> {
  if (!isLiveSession()) {
    designStore.courses = designStore.courses.filter((c) => c.id !== courseId);
    saveDesignStore();
    return;
  }
  const path = `courses/${courseId}`;
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listCourseEnrollments(courseId: string): Promise<EnrollmentRecord[]> {
  if (!isLiveSession()) {
    return [...(designStore.enrollmentsByCourse[courseId] || [])].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }
  const path = `courses/${courseId}/enrollments`;
  try {
    const q = query(collection(db, 'courses', courseId, 'enrollments'), orderBy('name'), limit(500));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => d.data() as EnrollmentRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function enrollParticipantInCourse(
  courseId: string,
  participant: ParticipantRecord,
  enrolledBy: string
): Promise<void> {
  const email = participant.email.trim().toLowerCase();
  if (!isLiveSession()) {
    const existing = designStore.enrollmentsByCourse[courseId] || [];
    const next: EnrollmentRecord = {
      email,
      name: participant.name.slice(0, 120),
      organisation: (participant.organisation || '').slice(0, 160),
      stateUt: (participant.stateUt || '').slice(0, 80),
      enrolledBy: enrolledBy.toLowerCase().slice(0, 128),
    };
    designStore.enrollmentsByCourse[courseId] = [
      ...existing.filter((e) => e.email !== email),
      next,
    ];
    saveDesignStore();
    return;
  }
  const path = `courses/${courseId}/enrollments/${email}`;
  try {
    await setDoc(doc(db, 'courses', courseId, 'enrollments', email), {
      email,
      name: participant.name.slice(0, 120),
      organisation: (participant.organisation || '').slice(0, 160),
      stateUt: (participant.stateUt || '').slice(0, 80),
      enrolledBy: enrolledBy.toLowerCase().slice(0, 128),
      enrolledAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeParticipantFromCourse(courseId: string, emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!isLiveSession()) {
    const existing = designStore.enrollmentsByCourse[courseId] || [];
    designStore.enrollmentsByCourse[courseId] = existing.filter((e) => e.email !== email);
    saveDesignStore();
    return;
  }
  const path = `courses/${courseId}/enrollments/${email}`;
  try {
    await deleteDoc(doc(db, 'courses', courseId, 'enrollments', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Student Progress & Certificates
// ---------------------------------------------------------------------------
export async function listStudentProgressForUser(uid: string): Promise<StudentProgress[]> {
  if (!uid) return [];
  if (!isLiveSession()) {
    return Object.values(designStore.progressByKey).filter((p) => p.uid === uid);
  }
  const path = 'progress';
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(50));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => d.data() as StudentProgress);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadStudentProgress(uid: string, courseId: string): Promise<StudentProgress | null> {
  const progressId = `${uid}_${courseId}`;
  if (!isLiveSession()) {
    return designStore.progressByKey[progressId] || null;
  }
  const path = `progress/${progressId}`;
  try {
    const snap = await getDoc(doc(db, 'progress', progressId));
    if (!snap.exists()) return null;
    return snap.data() as StudentProgress;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveStudentProgress(progress: Omit<StudentProgress, 'updatedAt'>): Promise<void> {
  const progressId = `${progress.uid}_${progress.courseId}`;
  if (!isLiveSession()) {
    designStore.progressByKey[progressId] = {
      ...progress,
      email: progress.email.toLowerCase(),
      completedChapters: progress.completedChapters.slice(0, 250),
    };
    saveDesignStore();
    return;
  }
  const path = `progress/${progressId}`;
  try {
    await setDoc(
      doc(db, 'progress', progressId),
      {
        uid: progress.uid,
        email: progress.email.toLowerCase(),
        courseId: progress.courseId,
        completedChapters: progress.completedChapters.slice(0, 250),
        exam: progress.exam,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Doubts & Academic Forum
// ---------------------------------------------------------------------------
export async function listDoubtsForStaffOrTeacher(): Promise<StudentDoubt[]> {
  if (!isLiveSession()) {
    return [...designStore.doubts];
  }
  const path = 'doubts';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => ({ ...(d.data() as Omit<StudentDoubt, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listDoubtsForStudent(uid: string): Promise<StudentDoubt[]> {
  if (!isLiveSession()) {
    return designStore.doubts.filter((d) => d.studentUid === uid);
  }
  const path = 'doubts';
  try {
    const q = query(
      collection(db, path),
      where('studentUid', '==', uid),
      limit(50)
    );
    const snaps = await getDocs(q);
    const list = snaps.docs.map((d) => ({ ...(d.data() as Omit<StudentDoubt, 'id'>), id: d.id }));
    return list.sort((a, b) => {
      const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      return bSec - aSec;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createStudentDoubt(input: {
  courseId: string;
  courseName: string;
  moduleLabel: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  question: string;
}): Promise<string> {
  const id = slugId('doubt');
  if (!isLiveSession()) {
    const next: StudentDoubt = {
      id,
      courseId: input.courseId,
      courseName: input.courseName.slice(0, 200),
      moduleLabel: input.moduleLabel.slice(0, 160),
      studentUid: input.studentUid,
      studentName: input.studentName.slice(0, 160),
      studentEmail: input.studentEmail.trim().toLowerCase(),
      question: input.question.trim().slice(0, 2000),
      status: 'Open',
      reply: '',
    };
    designStore.doubts = [next, ...designStore.doubts];
    saveDesignStore();
    return id;
  }
  const path = `doubts/${id}`;
  try {
    await setDoc(doc(db, 'doubts', id), {
      courseId: input.courseId,
      courseName: input.courseName.slice(0, 200),
      moduleLabel: input.moduleLabel.slice(0, 160),
      studentUid: input.studentUid,
      studentName: input.studentName.slice(0, 160),
      studentEmail: input.studentEmail.trim().toLowerCase(),
      question: input.question.trim().slice(0, 2000),
      status: 'Open',
      reply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function replyToStudentDoubt(
  doubtId: string,
  reply: string,
  repliedBy: string,
  repliedByEmail: string
): Promise<void> {
  if (!isLiveSession()) {
    designStore.doubts = designStore.doubts.map((d) =>
      d.id === doubtId
        ? {
            ...d,
            status: 'Resolved',
            reply: reply.trim().slice(0, 2000),
            repliedBy: repliedBy.slice(0, 160),
            repliedByEmail: repliedByEmail.trim().toLowerCase(),
          }
        : d
    );
    saveDesignStore();
    return;
  }
  const path = `doubts/${doubtId}`;
  try {
    await updateDoc(doc(db, 'doubts', doubtId), {
      status: 'Resolved',
      reply: reply.trim().slice(0, 2000),
      repliedBy: repliedBy.slice(0, 160),
      repliedByEmail: repliedByEmail.trim().toLowerCase(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Live Conferencing Host Accounts (Super Admin Managed)
// ---------------------------------------------------------------------------
export async function listLiveHostAccounts(): Promise<LiveHostAccount[]> {
  if (!isLiveSession()) {
    return [...designStore.liveHostAccounts];
  }
  const path = 'liveHostAccounts';
  try {
    const q = query(collection(db, path), limit(50));
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => d.data() as LiveHostAccount);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function ensureDefaultLiveHostAccounts(actorEmail: string): Promise<LiveHostAccount[]> {
  const existing = await listLiveHostAccounts();
  if (existing.length > 0) return existing;

  const cleanActor = (actorEmail || 'director@spmniwas.in').trim().toLowerCase() || 'director@spmniwas.in';
  const defaults: LiveHostAccount[] = [
    {
      id: 'meet_director_spmniwas',
      platform: 'GoogleMeet',
      label: 'SPM NIWAS Director (Default)',
      email: 'director@spmniwas.in',
      defaultRoomUrl: '',
      isDefault: true,
      status: 'Active',
      updatedBy: cleanActor,
    },
    {
      id: 'webex_primary',
      platform: 'Webex',
      label: 'SPM NIWAS Webex Host (Primary)',
      email: 'director@spmniwas.in',
      defaultRoomUrl: '',
      isDefault: true,
      status: 'Active',
      updatedBy: cleanActor,
    },
  ];

  if (!isLiveSession()) {
    designStore.liveHostAccounts = defaults;
    saveDesignStore();
    return defaults;
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();
  for (const item of defaults) {
    batch.set(doc(db, 'liveHostAccounts', item.id), {
      id: item.id,
      platform: item.platform,
      label: item.label,
      email: item.email,
      ...(item.defaultRoomUrl ? { defaultRoomUrl: item.defaultRoomUrl } : {}),
      isDefault: item.isDefault,
      status: item.status,
      updatedBy: cleanActor,
      createdAt: now,
      updatedAt: now,
    });
  }
  try {
    await batch.commit();
    return defaults;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'liveHostAccounts');
  }
}

export async function upsertLiveHostAccount(
  account: Omit<LiveHostAccount, 'createdAt' | 'updatedAt'>,
  isEdit: boolean
): Promise<LiveHostAccount> {
  const cleanId = account.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanEmail = account.email.trim().toLowerCase();
  const cleanLabel = account.label.trim().slice(0, 120);
  const cleanRoomUrl = (account.defaultRoomUrl || '').trim().slice(0, 500);
  const cleanUpdatedBy = (account.updatedBy || 'director@spmniwas.in').trim().toLowerCase().slice(0, 128);

  const normalized: LiveHostAccount = {
    id: cleanId,
    platform: account.platform,
    label: cleanLabel,
    email: cleanEmail,
    ...(cleanRoomUrl ? { defaultRoomUrl: cleanRoomUrl } : {}),
    isDefault: Boolean(account.isDefault),
    status: account.status,
    updatedBy: cleanUpdatedBy,
  };

  if (!isLiveSession()) {
    let next = [...designStore.liveHostAccounts];
    if (normalized.isDefault) {
      next = next.map((h) =>
        h.platform === normalized.platform && h.id !== normalized.id ? { ...h, isDefault: false } : h
      );
    }
    const idx = next.findIndex((h) => h.id === normalized.id);
    if (idx >= 0) next[idx] = normalized;
    else next.push(normalized);
    designStore.liveHostAccounts = next;
    saveDesignStore();
    return normalized;
  }

  const path = `liveHostAccounts/${cleanId}`;
  try {
    if (normalized.isDefault) {
      const all = await listLiveHostAccounts();
      const siblings = all.filter((h) => h.platform === normalized.platform && h.id !== cleanId && h.isDefault);
      if (siblings.length > 0) {
        const batch = writeBatch(db);
        for (const sib of siblings) {
          batch.update(doc(db, 'liveHostAccounts', sib.id), {
            isDefault: false,
            updatedBy: cleanUpdatedBy,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    }

    if (isEdit) {
      await updateDoc(doc(db, 'liveHostAccounts', cleanId), {
        platform: normalized.platform,
        label: normalized.label,
        email: normalized.email,
        defaultRoomUrl: cleanRoomUrl,
        isDefault: normalized.isDefault,
        status: normalized.status,
        updatedBy: cleanUpdatedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'liveHostAccounts', cleanId), {
        id: cleanId,
        platform: normalized.platform,
        label: normalized.label,
        email: normalized.email,
        defaultRoomUrl: cleanRoomUrl,
        isDefault: normalized.isDefault,
        status: normalized.status,
        updatedBy: cleanUpdatedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return normalized;
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteLiveHostAccount(accountId: string): Promise<void> {
  if (!isLiveSession()) {
    designStore.liveHostAccounts = designStore.liveHostAccounts.filter((h) => h.id !== accountId);
    saveDesignStore();
    return;
  }
  const path = `liveHostAccounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'liveHostAccounts', accountId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Explicit Sample Data Seeder (Persisted locally in Design Mode or batch-written in Firestore)
// ---------------------------------------------------------------------------
export async function seedStarterSpmNiwasCourse(actorEmail: string): Promise<void> {
  if (!isLiveSession()) {
    resetDesignStoreToSampleData();
    return;
  }

  const sample = buildRichSampleStore();
  const batch = writeBatch(db);
  const now = serverTimestamp();

  for (const admin of sample.admins) {
    batch.set(doc(db, 'admins', admin.email.toLowerCase()), {
      name: admin.name,
      email: admin.email.toLowerCase(),
      status: admin.status,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const assistant of sample.assistants) {
    batch.set(doc(db, 'assistants', assistant.email.toLowerCase()), {
      name: assistant.name,
      email: assistant.email.toLowerCase(),
      status: assistant.status,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const teacher of sample.teachers) {
    batch.set(doc(db, 'teachers', teacher.email.toLowerCase()), {
      name: teacher.name,
      email: teacher.email.toLowerCase(),
      mobile: teacher.mobile,
      rank: teacher.rank,
      organisation: teacher.organisation,
      photo: teacher.photo || '',
      cvUrl: teacher.cvUrl || '',
      cvFileName: teacher.cvFileName || '',
      status: teacher.status,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const participant of sample.participants) {
    batch.set(doc(db, 'participants', participant.email.toLowerCase()), {
      name: participant.name,
      email: participant.email.toLowerCase(),
      mobile: participant.mobile,
      stateUt: participant.stateUt,
      sector: participant.sector,
      organisation: participant.organisation,
      designation: participant.designation,
      status: participant.status,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const course of sample.courses) {
    batch.set(doc(db, 'courses', course.id), {
      name: course.name,
      batchNumber: course.batchNumber,
      taggedAssistantEmail: course.taggedAssistantEmail.toLowerCase(),
      status: course.status,
      details: course.details,
      modules: course.modules,
      ...(course.finalExamQuestions ? { finalExamQuestions: course.finalExamQuestions } : {}),
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const host of sample.liveHostAccounts) {
    batch.set(doc(db, 'liveHostAccounts', host.id), {
      id: host.id,
      platform: host.platform,
      label: host.label,
      email: host.email.toLowerCase(),
      defaultRoomUrl: host.defaultRoomUrl || '',
      isDefault: host.isDefault,
      status: host.status,
      updatedBy: actorEmail.trim().toLowerCase() || 'director@spmniwas.in',
      createdAt: now,
      updatedAt: now,
    });
  }

  await batch.commit();

  const enrollBatch = writeBatch(db);
  for (const [courseId, enrollList] of Object.entries(sample.enrollmentsByCourse)) {
    for (const enroll of enrollList) {
      enrollBatch.set(doc(db, 'courses', courseId, 'enrollments', enroll.email.toLowerCase()), {
        email: enroll.email.toLowerCase(),
        name: enroll.name,
        organisation: enroll.organisation || '',
        stateUt: enroll.stateUt || '',
        enrolledBy: actorEmail.toLowerCase(),
        enrolledAt: serverTimestamp(),
      });
    }
  }
  await enrollBatch.commit();

  const currentUid = auth.currentUser?.uid;
  const currentEmail = auth.currentUser?.email?.trim().toLowerCase();
  if (currentUid && currentEmail) {
    // Seed midway & complete progress states for testing in live Firestore
    const progressSeeds = [
      {
        courseId: 'batch_16_odf_plus',
        data: sample.progressByKey.design_preview_uid_batch_16_odf_plus,
      },
      {
        courseId: 'batch_15_vwsc_om',
        data: sample.progressByKey.design_preview_uid_batch_15_vwsc_om,
      },
    ];
    for (const item of progressSeeds) {
      if (!item.data) continue;
      await setDoc(doc(db, 'progress', `${currentUid}_${item.courseId}`), {
        uid: currentUid,
        email: currentEmail,
        courseId: item.courseId,
        completedChapters: item.data.completedChapters,
        exam: item.data.exam,
        updatedAt: serverTimestamp(),
      });
    }

    if (sample.doubts.length > 0) {
      const firstDoubt = sample.doubts[0];
      await setDoc(doc(db, 'doubts', 'doubt_sample_1'), {
        courseId: firstDoubt.courseId,
        courseName: firstDoubt.courseName,
        moduleLabel: firstDoubt.moduleLabel,
        studentUid: currentUid,
        studentName: auth.currentUser?.displayName || firstDoubt.studentName,
        studentEmail: currentEmail,
        question: firstDoubt.question,
        status: 'Open',
        reply: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }
}
