import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Info, AlertTriangle, XCircle } from 'lucide-react';
import { auth, googleProvider, setWorkspaceAccessToken } from './firebase';
import { AdminWorkspace } from './components/AdminWorkspace';
import { AssistantWorkspace } from './components/AssistantWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { LoginScreen, PortalSelectableRole } from './components/LoginScreen';
import { StudentWorkspace } from './components/StudentWorkspace';
import { SuperAdminWorkspace } from './components/SuperAdminWorkspace';
import { TeacherWorkspace } from './components/TeacherWorkspace';
import { SUPER_ADMIN_EMAIL } from './constants';
import {
  fetchPortalSettings,
  resolveUserRole,
  submitRegistrationRequest,
} from './services/firestoreService';
import { RegistrationRequest, ToastMessage, ToastType, UserRole } from './types';

const PREVIEW_ROLES: { role: PortalSelectableRole; label: string }[] = [
  { role: 'student', label: 'Participant' },
  { role: 'assistant', label: 'Assistant' },
  { role: 'teacher', label: 'Teacher' },
  { role: 'admin', label: 'Admin' },
  { role: 'superadmin', label: 'Super Admin' },
];

const DESIGN_PREVIEW_USER = {
  uid: 'design_preview_uid',
  email: SUPER_ADMIN_EMAIL,
  displayName: 'Director (Design Preview)',
  emailVerified: true,
} as User;

const isDesignEnvironment = (): boolean => {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host.startsWith('ais-dev-');
};

export default function App() {
  const designModeEnabled = isDesignEnvironment();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [actualRole, setActualRole] = useState<UserRole>('unassigned');
  const [previewRole, setPreviewRole] = useState<UserRole>('unassigned');
  const [designPreviewRole, setDesignPreviewRole] = useState<UserRole>(() =>
    designModeEnabled ? 'assistant' : 'unassigned'
  );
  const [workspaceResetKey, setWorkspaceResetKey] = useState(0);
  const [selectedLoginRole, setSelectedLoginRole] = useState<PortalSelectableRole>('student');
  const selectedLoginRoleRef = useRef<PortalSelectableRole>(selectedLoginRole);
  selectedLoginRoleRef.current = selectedLoginRole;
  const [previewCourseId, setPreviewCourseId] = useState<string | undefined>(undefined);
  const [roleLoading, setRoleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  useEffect(() => {
    fetchPortalSettings()
      .then((settings) => {
        if (settings?.logoDataUrl) {
          setLogoDataUrl(settings.logoDataUrl);
        }
      })
      .catch(() => {
        // Default emblem remains active if settings not initialized yet
      });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setPreviewCourseId(undefined);

      if (!currentUser || !currentUser.email || !currentUser.emailVerified) {
        setWorkspaceAccessToken(null);
        setActualRole('unassigned');
        setPreviewRole('unassigned');
        setAuthReady(true);
        return;
      }

      setRoleLoading(true);
      try {
        const resolved = await resolveUserRole(currentUser.email);
        setActualRole(resolved);
        setPreviewRole(resolved === 'superadmin' ? selectedLoginRoleRef.current : resolved);
      } catch (err) {
        console.error('Role resolution error:', err);
        setActualRole('unassigned');
        setPreviewRole('unassigned');
      } finally {
        setRoleLoading(false);
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        setWorkspaceAccessToken(null);
        showToast('Please sign in with a verified Google or Google Workspace email.', 'error');
        await signOut(auth);
      } else {
        const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
        setWorkspaceAccessToken(oauthCred?.accessToken || null);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (message.includes('auth/unauthorized-domain')) {
        const host = window.location.hostname;
        const helpMsg = `Domain "${host}" is not authorized yet in Firebase Auth. Open Firebase Console -> Authentication -> Settings -> Authorized domains and add "${host}".`;
        setAuthError(helpMsg);
        showToast('Add this domain in Firebase Auth Authorized domains.', 'warning');
      } else if (message.includes('auth/popup-blocked')) {
        const helpMsg =
          'Google Sign-In popup was blocked by the browser. Please allow popups or open the app in a new tab.';
        setAuthError(helpMsg);
        showToast(helpMsg, 'warning');
      } else if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
        showToast(message, 'error');
      }
    }
  };

  const handleSubmitRegistration = async (
    payload: Omit<RegistrationRequest, 'status' | 'createdAt' | 'updatedAt'>
  ): Promise<boolean> => {
    try {
      let emailToSave = payload.email.trim().toLowerCase();

      if (!designModeEnabled && (!auth.currentUser || !auth.currentUser.emailVerified)) {
        const cred = await signInWithPopup(auth, googleProvider);
        if (!cred.user.emailVerified || !cred.user.email) {
          showToast('Please verify with a valid Google or Workspace account to complete registration.', 'error');
          await signOut(auth);
          return false;
        }
        emailToSave = cred.user.email.trim().toLowerCase();
      } else if (auth.currentUser?.emailVerified && auth.currentUser.email) {
        emailToSave = auth.currentUser.email.trim().toLowerCase();
      }

      await submitRegistrationRequest({
        ...payload,
        email: emailToSave,
      });

      showToast(
        designModeEnabled
          ? `Registration submitted for ${payload.name}. Course Assistants can approve it in the Participants tab.`
          : `Registration submitted for ${emailToSave}. Pending Course Assistant approval.`,
        'success'
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not submit registration.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast(msg, 'error');
      }
      return false;
    }
  };

  const handleSignOut = async () => {
    setWorkspaceAccessToken(null);
    await signOut(auth);
    setActualRole('unassigned');
    setPreviewRole('unassigned');
    setDesignPreviewRole('unassigned');
    setPreviewCourseId(undefined);
    setAuthError(null);
    showToast('Signed out from Pathशाला.', 'info');
  };

  const isUnauthDesignPreview = Boolean(
    !user && designModeEnabled && designPreviewRole !== 'unassigned'
  );

  const effectiveRole: UserRole = user
    ? actualRole === 'superadmin'
      ? previewRole
      : previewCourseId && (actualRole === 'admin' || actualRole === 'assistant')
        ? 'student'
        : actualRole
    : isUnauthDesignPreview
      ? designPreviewRole
      : 'unassigned';

  const isLoginView = Boolean(
    authReady &&
      !roleLoading &&
      ((!user && !isUnauthDesignPreview) || (user && effectiveRole === 'unassigned'))
  );

  const workspaceUser = user || DESIGN_PREVIEW_USER;
  const workspaceActualRole: UserRole = user ? actualRole : 'superadmin';
  const showRoleSwitcher = Boolean(
    (authReady && !user && designModeEnabled) || (user && actualRole === 'superadmin')
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {/* Header & Top-Right Settings Gear are removed on the Login Page, and shown across all active roles */}
        {!isLoginView && (
          <Header
            user={user}
            effectiveRole={effectiveRole}
            actualRole={actualRole}
            isDesignPreview={isUnauthDesignPreview}
            onOpenLogin={() => {
              setPreviewCourseId(undefined);
              setDesignPreviewRole('unassigned');
            }}
            onGoogleSignIn={handleGoogleSignIn}
            onGoHome={() => {
              setPreviewCourseId(undefined);
              setWorkspaceResetKey((k) => k + 1);
            }}
            logoDataUrl={logoDataUrl}
            onSignOut={handleSignOut}
          />
        )}

        <div className="flex-1 flex flex-col w-full">
          {!authReady || roleLoading ? (
            <div className="max-w-md mx-auto my-14 bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500 shadow-xs">
              Verifying institutional credentials...
            </div>
          ) : isLoginView ? (
            <LoginScreen
              logoDataUrl={logoDataUrl}
              selectedRole={selectedLoginRole}
              onSelectRole={setSelectedLoginRole}
              onGoogleSignIn={handleGoogleSignIn}
              designModeEnabled={designModeEnabled}
              onSubmitRegistration={handleSubmitRegistration}
              unassignedEmail={user && effectiveRole === 'unassigned' ? user.email : null}
              authError={authError}
              onSignOut={handleSignOut}
              showToast={showToast}
            />
          ) : effectiveRole === 'student' ? (
            <div className="flex-1 flex flex-col">
              {previewCourseId && workspaceActualRole !== 'student' && (
                <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center justify-between gap-2 text-xs no-print">
                  <span className="font-bold text-amber-900">
                    Course Content Preview Mode (All chapters unlocked for review)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewCourseId(undefined);
                      setWorkspaceResetKey((k) => k + 1);
                      if (user && actualRole === 'superadmin') {
                        setPreviewRole('assistant');
                      } else if (!user) {
                        setDesignPreviewRole('assistant');
                      }
                    }}
                    className="min-h-[32px] px-3 py-1 rounded-lg bg-[#0B2545] hover:bg-blue-900 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Exit Preview</span>
                  </button>
                </div>
              )}
              <StudentWorkspace
                key={`student-${workspaceResetKey}`}
                user={workspaceUser}
                actualRole={workspaceActualRole}
                logoDataUrl={logoDataUrl}
                initialCourseId={previewCourseId}
                unlockAllPreview={Boolean(previewCourseId)}
                showToast={showToast}
              />
            </div>
          ) : (
            <main className="flex-1 px-3.5 py-6 sm:p-6 lg:p-8 pb-24 w-full">
              {effectiveRole === 'superadmin' && (
                <SuperAdminWorkspace
                  key={`superadmin-${workspaceResetKey}`}
                  user={workspaceUser}
                  logoDataUrl={logoDataUrl}
                  onLogoUpdated={setLogoDataUrl}
                  showToast={showToast}
                />
              )}

              {effectiveRole === 'admin' && (
                <AdminWorkspace
                  key={`admin-${workspaceResetKey}`}
                  showToast={showToast}
                />
              )}

              {effectiveRole === 'assistant' && (
                <AssistantWorkspace
                  key={`assistant-${workspaceResetKey}`}
                  user={workspaceUser}
                  actualRole={workspaceActualRole}
                  onPreviewCourseAsStudent={(courseId) => {
                    setPreviewCourseId(courseId);
                    if (user && actualRole === 'superadmin') {
                      setPreviewRole('student');
                    } else if (!user) {
                      setDesignPreviewRole('student');
                    }
                  }}
                  showToast={showToast}
                />
              )}

              {effectiveRole === 'teacher' && (
                <TeacherWorkspace
                  key={`teacher-${workspaceResetKey}`}
                  user={workspaceUser}
                  showToast={showToast}
                />
              )}
            </main>
          )}
        </div>

        {/* Bottom-Left Floating Role Switcher inside active workspaces (Design Mode or Super Admin) */}
        {showRoleSwitcher && (
          <div className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-[45] max-w-[calc(100vw-1.5rem)] no-print">
            <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl border border-slate-700/90 px-2.5 py-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-300 px-1.5">Role</span>
              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewCourseId(undefined);
                    setDesignPreviewRole('unassigned');
                  }}
                  className={`min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                    effectiveRole === 'unassigned'
                      ? 'bg-teal-400 text-slate-950 shadow-xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  Login
                </button>
              )}
              {PREVIEW_ROLES.map((item) => {
                const isActive = effectiveRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => {
                      setPreviewCourseId(undefined);
                      setWorkspaceResetKey((k) => k + 1);
                      if (!user) {
                        setDesignPreviewRole(item.role);
                      } else {
                        setPreviewRole(item.role);
                      }
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                      isActive
                        ? 'bg-teal-400 text-slate-950 shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Toast Stack */}
        {toasts.length > 0 && (
          <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-xs sm:max-w-sm w-full pointer-events-none px-2 no-print">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`pointer-events-auto rounded-xl px-4 py-3 shadow-xl border text-xs sm:text-sm font-semibold flex items-start gap-2.5 ${
                  t.type === 'success'
                    ? 'bg-emerald-950/95 text-emerald-100 border-emerald-700'
                    : t.type === 'error'
                      ? 'bg-rose-950/95 text-rose-100 border-rose-700'
                      : t.type === 'warning'
                        ? 'bg-amber-950/95 text-amber-100 border-amber-700'
                        : 'bg-slate-900/95 text-slate-100 border-slate-700'
                }`}
              >
                {t.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : t.type === 'error' ? (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                ) : t.type === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                )}
                <span className="leading-snug">{t.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
