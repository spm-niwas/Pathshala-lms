import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Power, Settings } from 'lucide-react';
import { UserRole } from '../types';
import { PortalLogo } from './PortalLogo';

interface HeaderProps {
  user: User | null;
  effectiveRole: UserRole;
  actualRole: UserRole;
  isDesignPreview?: boolean;
  onOpenLogin?: () => void;
  onGoogleSignIn?: () => void;
  onGoHome?: () => void;
  logoDataUrl?: string;
  onSignOut: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  superadmin: 'Super Administrator',
  admin: 'Batch Administrator',
  assistant: 'Course Assistant',
  teacher: 'Course Faculty / Teacher',
  student: 'Participant / Trainee Officer',
  unassigned: 'Institutional SSO',
};

const DESIGN_PROFILES: Record<UserRole, { name: string; email: string }> = {
  student: {
    name: 'Er. Rajeshwari Sharma',
    email: 'rajeshwari.sharma@gmail.com',
  },
  assistant: {
    name: 'Shri Tapas Mukherjee',
    email: 'tapas.niwas@gmail.com',
  },
  teacher: {
    name: 'Shri R. Venkataraman',
    email: 'venkataraman.niwas@gmail.com',
  },
  admin: {
    name: 'Dr. S. K. Roy',
    email: 'skroy.niwas@gmail.com',
  },
  superadmin: {
    name: 'Director, SPM NIWAS',
    email: 'director@spmniwas.in',
  },
  unassigned: {
    name: 'Guest / Visitor',
    email: 'Sign in with Google',
  },
};

export const Header: React.FC<HeaderProps> = ({
  user,
  effectiveRole,
  onGoHome,
  logoDataUrl,
  onSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPhotoError(false);
  }, [user?.photoURL]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, []);

  const designProfile = DESIGN_PROFILES[effectiveRole] || DESIGN_PROFILES.unassigned;
  const displayName = user ? user.displayName || user.email || 'Authenticated User' : designProfile.name;
  const displayEmail = user ? user.email || '' : designProfile.email;
  const displayRole = ROLE_LABELS[effectiveRole] || ROLE_LABELS.unassigned;
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'U';
  const photoUrl = user?.photoURL && !photoError ? user.photoURL : '';

  return (
    <header className="bg-[#0B2545] text-white shadow-md relative z-30 border-b border-blue-900 w-full no-print">
      <div className="max-w-full mx-auto px-3.5 sm:px-6 py-3 sm:py-3.5 min-h-[82px] flex flex-wrap sm:grid sm:grid-cols-[auto_1fr_auto] items-center justify-between gap-y-2.5 gap-x-3">
        {/* Left: App Emblem + Pathशाला Brand */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Go to Home Screen"
          className="flex items-center gap-2.5 sm:gap-3 order-1 shrink-0 text-left rounded-xl py-1 pr-2 -ml-1 hover:bg-blue-950/50 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
        >
          <PortalLogo logoDataUrl={logoDataUrl} size="sm" />
          <div className="inline-flex items-baseline select-none leading-none">
            <span className="font-display font-extrabold tracking-tight text-[24px] sm:text-[28px] text-white leading-none">
              Path
            </span>
            <span className="font-hindi font-bold text-[22px] sm:text-[26px] leading-none bg-gradient-to-r from-amber-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent ml-[1px] relative -top-[1px]">
              शाला
            </span>
          </div>
        </button>

        {/* Center: SPM NIWAS Institutional Title */}
        <div className="w-full sm:w-auto order-3 sm:order-2 text-center sm:justify-self-center px-1 sm:px-4 pt-2 sm:pt-0 border-t border-blue-900/80 sm:border-t-0 min-w-0">
          <div className="font-display font-extrabold tracking-wider text-base sm:text-xl md:text-2xl text-white leading-tight">
            SPM NIWAS
          </div>
          <p className="text-[11px] sm:text-xs text-blue-200 font-medium leading-snug break-words">
            An Autonomous Body under DDWS, MoJS, Govt. of India
          </p>
        </div>

        {/* Right: Settings Gear Icon + Profile Popout (Always visible across all roles) */}
        <div className="relative shrink-0 order-2 sm:order-3 sm:justify-self-end" ref={wrapperRef}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            className="p-2.5 rounded-xl bg-blue-950/70 hover:bg-blue-900 text-blue-100 hover:text-white border border-blue-800/80 transition shadow-sm min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="Account Profile & Settings"
            aria-expanded={menuOpen}
          >
            <Settings className="w-6 h-6" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2.5 w-[calc(100vw-2rem)] max-w-xs bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden p-4 space-y-3">
              {/* Top Section: Google Profile Photo on Left + Name, Gmail, Role in separate lines */}
              <div className="flex items-center gap-3.5">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoError(true)}
                    className="w-12 h-12 rounded-full object-cover border-2 border-teal-500/80 shrink-0 shadow-xs"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="w-12 h-12 rounded-full bg-[#0B2545] text-teal-200 font-extrabold text-base flex items-center justify-center border-2 border-teal-500/80 shrink-0 shadow-xs"
                  >
                    {avatarInitial}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-extrabold text-sm text-slate-900 truncate leading-snug">
                    {displayName}
                  </div>
                  <div className="text-xs text-slate-500 truncate leading-snug">
                    {displayEmail}
                  </div>
                  <div className="text-xs font-bold text-teal-700 truncate pt-0.5 leading-snug">
                    {displayRole}
                  </div>
                </div>
              </div>

              {/* Bottom Line: Round Power Logout Icon at Right Bottom */}
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  aria-label="Log out"
                  title="Log out"
                  className="w-9 h-9 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 border border-rose-200/80 flex items-center justify-center transition shrink-0 shadow-2xs"
                >
                  <Power className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
