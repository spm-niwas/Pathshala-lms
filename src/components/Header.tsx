import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Settings, LogOut } from 'lucide-react';
import { UserRole } from '../types';
import { PortalLogo } from './PortalLogo';

interface HeaderProps {
  user: User | null;
  effectiveRole: UserRole;
  actualRole: UserRole;
  isDesignPreview?: boolean;
  onOpenLogin?: () => void;
  onGoogleSignIn?: () => void;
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

const DESIGN_PROFILES: Record<UserRole, { name: string; email: string; subtitle: string }> = {
  student: {
    name: 'Er. Rajeshwari Sharma',
    email: 'rajeshwari.sharma@gmail.com',
    subtitle: 'Assistant Engineer, PHED Rajasthan',
  },
  assistant: {
    name: 'Shri Tapas Mukherjee',
    email: 'tapas.niwas@gmail.com',
    subtitle: 'Training Assistant, SPM-NIWAS Kolkata',
  },
  teacher: {
    name: 'Shri R. Venkataraman',
    email: 'venkataraman.niwas@gmail.com',
    subtitle: 'Senior Fellow (SBM-G), SPM-NIWAS',
  },
  admin: {
    name: 'Dr. S. K. Roy',
    email: 'skroy.niwas@gmail.com',
    subtitle: 'Batch Administrator, SPM-NIWAS',
  },
  superadmin: {
    name: 'Director, SPM NIWAS',
    email: 'director@spmniwas.in',
    subtitle: 'National Portal Director, MoJS GoI',
  },
  unassigned: {
    name: 'Guest / Visitor',
    email: 'Sign in with Google',
    subtitle: 'SPM NIWAS Training Portal',
  },
};

export const Header: React.FC<HeaderProps> = ({
  user,
  effectiveRole,
  actualRole,
  isDesignPreview = false,
  onOpenLogin,
  onGoogleSignIn,
  logoDataUrl,
  onSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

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

  return (
    <header className="bg-[#0B2545] text-white shadow-md relative z-30 border-b border-blue-900 w-full no-print">
      <div className="max-w-full mx-auto px-3.5 sm:px-6 py-3 sm:py-3.5 min-h-[82px] flex flex-wrap sm:grid sm:grid-cols-[auto_1fr_auto] items-center justify-between gap-y-2.5 gap-x-3">
        {/* Left: App Emblem + Pathशाला Brand */}
        <div className="flex items-center gap-2.5 sm:gap-3 order-1 shrink-0">
          <PortalLogo logoDataUrl={logoDataUrl} size="sm" />
          <div className="inline-flex items-baseline select-none leading-none">
            <span className="font-display font-extrabold tracking-tight text-[24px] sm:text-[28px] text-white leading-none">
              Path
            </span>
            <span className="font-hindi font-bold text-[22px] sm:text-[26px] leading-none bg-gradient-to-r from-amber-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent ml-[1px] relative -top-[1px]">
              शाला
            </span>
          </div>
        </div>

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
            aria-label="Participant Profile & Settings"
            aria-expanded={menuOpen}
          >
            <Settings className="w-6 h-6" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2.5 w-[calc(100vw-2rem)] max-w-xs bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#0B2545]">{ROLE_LABELS[effectiveRole]}</span>
                {user ? (
                  <span className="text-emerald-700 font-semibold">Google Verified</span>
                ) : (
                  <span className="text-teal-700 font-semibold">
                    {isDesignPreview ? 'Design Preview' : 'Not Signed In'}
                  </span>
                )}
              </div>

              {user ? (
                <>
                  <div className="border-t border-slate-100 pt-2.5">
                    <div className="font-extrabold text-sm text-slate-900 truncate">
                      {user.displayName || user.email}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{user.email}</div>
                    {actualRole === 'superadmin' && effectiveRole !== 'superadmin' && (
                      <div className="text-[11px] text-teal-700 font-semibold mt-1">
                        Previewing as {ROLE_LABELS[effectiveRole]}
                      </div>
                    )}
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="border-t border-slate-100 pt-2.5">
                    <div className="font-extrabold text-sm text-slate-900 truncate">
                      {designProfile.name}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{designProfile.email}</div>
                    <div className="text-[11px] text-slate-600 mt-1">{designProfile.subtitle}</div>
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {isDesignPreview && onOpenLogin && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenLogin();
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                      >
                        Login Screen
                      </button>
                    )}
                    {onGoogleSignIn && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onGoogleSignIn();
                        }}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs font-extrabold transition ml-auto"
                      >
                        Sign in with Google
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
