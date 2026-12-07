import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { INDIA_STATES_AND_UTS } from '../constants';
import { lookupParticipantRegistrationByEmail } from '../services/firestoreService';
import { ParticipantRecord, RegistrationRequest, ToastType, UserRole } from '../types';
import {
  formatMobileWithSeparator,
  isValidGoogleEmail,
  normalizeIndianMobile,
  toTitleCaseWords,
} from '../utils/helpers';
import { PortalLogo } from './PortalLogo';

export type PortalSelectableRole = Exclude<UserRole, 'unassigned'>;

interface LoginSlide {
  src: string;
  alt: string;
  eyebrow: string;
  title: string;
  caption: string;
}

const LOGIN_SLIDES: LoginSlide[] = [
  {
    src: '/src/assets/images/niwas_water_lab_1796562828260.jpg',
    alt: 'Environmental engineers testing drinking water samples inside an SPM NIWAS laboratory',
    eyebrow: 'Water Quality Surveillance · Jal Jeevan Mission',
    title: 'Laboratory Diagnostics & Source Sustainability',
    caption:
      'Equipping state and district water testing laboratories with standardized bacteriological and chemical monitoring protocols.',
  },
  {
    src: '/src/assets/images/niwas_rural_tap_1796562826487.jpg',
    alt: 'Clean drinking water flowing from a functional household tap connection in rural India',
    eyebrow: 'Har Ghar Jal · Rural Piped Water Supply',
    title: 'Sustainable Village O&M Capacity Building',
    caption:
      'Training PHED engineers, VWSC members, and Pani Samitis on reliable piped water delivery and greywater reuse.',
  },
  {
    src: '/src/assets/images/niwas_sanitation_plant_1796562825746.jpg',
    alt: 'Decentralized faecal sludge and wastewater treatment plant with solar power and planted reed beds',
    eyebrow: 'Swachh Bharat Mission (Grameen) · ODF Plus',
    title: 'Circular Faecal Sludge & Waste Management',
    caption:
      'Advancing safe septage treatment, GOBARdhan clusters, and plastic waste management units across Gram Panchayats.',
  },
  {
    src: '/src/assets/images/niwas_training_hall_1796562828832.jpg',
    alt: 'Public health engineers and officers attending a technical workshop at SPM NIWAS',
    eyebrow: 'National Capacity Building · Kolkata',
    title: 'Dr. Syama Prasad Mookerjee National Institute',
    caption:
      'Premier apex training & research institution under the Department of Drinking Water & Sanitation, Ministry of Jal Shakti.',
  },
];

const ROLE_OPTIONS: {
  role: PortalSelectableRole;
  label: string;
  hint: string;
}[] = [
  {
    role: 'student',
    label: 'Participant',
    hint: 'Access enrolled course chapters, PDFs, learning resources, and completion certificate.',
  },
  {
    role: 'assistant',
    label: 'Assistant',
    hint: 'Build course modules, upload participant rosters, manage classroom enrollments, and approve registrations.',
  },
  {
    role: 'teacher',
    label: 'Teacher',
    hint: 'Respond to learner module doubts and review academic session queries.',
  },
  {
    role: 'admin',
    label: 'Admin',
    hint: 'Create training batches, tag Course Assistants, and monitor portal progress.',
  },
  {
    role: 'superadmin',
    label: 'Super Admin',
    hint: 'Configure portal emblem, oversee Batch Admins, and preview any institutional role.',
  },
];

interface LoginScreenProps {
  logoDataUrl?: string;
  selectedRole: PortalSelectableRole;
  onSelectRole: (role: PortalSelectableRole) => void;
  onGoogleSignIn: () => Promise<void>;
  designModeEnabled?: boolean;
  onSubmitRegistration: (
    payload: Omit<RegistrationRequest, 'status' | 'createdAt' | 'updatedAt'>
  ) => Promise<boolean>;
  unassignedEmail?: string | null;
  authError?: string | null;
  onSignOut?: () => Promise<void>;
  showToast: (msg: string, type?: ToastType) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  logoDataUrl,
  selectedRole,
  onSelectRole,
  onGoogleSignIn,
  designModeEnabled = false,
  onSubmitRegistration,
  unassignedEmail,
  authError,
  onSignOut,
  showToast,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [signingIn, setSigningIn] = useState(false);

  // Registration form fields (Gmail-first lookup -> existing record or new registration)
  const [regStep, setRegStep] = useState<'lookup' | 'duplicate' | 'form'>('lookup');
  const [regChecking, setRegChecking] = useState(false);
  const [regExistingMatch, setRegExistingMatch] = useState<
    | { source: 'participant'; record: ParticipantRecord }
    | { source: 'registration'; record: RegistrationRequest }
    | null
  >(null);
  const [regEditingExisting, setRegEditingExisting] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState(unassignedEmail || '');
  const [regMobile, setRegMobile] = useState('');
  const [regStateUt, setRegStateUt] = useState('');
  const [regSector, setRegSector] = useState<'Water' | 'Sanitation'>('Water');
  const [regOrg, setRegOrg] = useState('');
  const [regDesignation, setRegDesignation] = useState('');
  const [submittingReg, setSubmittingReg] = useState(false);
  const [regSubmittedEmail, setRegSubmittedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (unassignedEmail) {
      setRegEmail(unassignedEmail);
    }
  }, [unassignedEmail]);

  const resetRegistrationFlow = (prefillEmail = '') => {
    setRegStep('lookup');
    setRegExistingMatch(null);
    setRegEditingExisting(false);
    setRegEmail(prefillEmail);
    setRegName('');
    setRegMobile('');
    setRegStateUt('');
    setRegSector('Water');
    setRegOrg('');
    setRegDesignation('');
    setRegSubmittedEmail(null);
  };

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % LOGIN_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const activeSlide = LOGIN_SLIDES[slideIdx];

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  const handleCheckRegistrationEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = regEmail.trim().toLowerCase();
    if (!isValidGoogleEmail(cleanEmail)) {
      showToast('Please enter a valid Google or Google Workspace email address.', 'error');
      return;
    }
    setRegEmail(cleanEmail);
    setRegChecking(true);
    try {
      const match = await lookupParticipantRegistrationByEmail(cleanEmail);
      if (match) {
        setRegExistingMatch(match);
        setRegStep('duplicate');
      } else {
        setRegExistingMatch(null);
        setRegEditingExisting(false);
        setRegName('');
        setRegMobile('');
        setRegStateUt('');
        setRegSector('Water');
        setRegOrg('');
        setRegDesignation('');
        setRegStep('form');
      }
    } finally {
      setRegChecking(false);
    }
  };

  const handleEditMatchedRegistration = () => {
    if (!regExistingMatch) return;
    const rec = regExistingMatch.record;
    setRegEmail(rec.email);
    setRegName(rec.name);
    setRegMobile(formatMobileWithSeparator(rec.mobile));
    setRegStateUt(rec.stateUt);
    setRegSector(rec.sector);
    setRegOrg(rec.organisation);
    setRegDesignation(rec.designation);
    setRegEditingExisting(true);
    setRegStep('form');
  };

  const handleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = toTitleCaseWords(regName.trim());
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanMobile = normalizeIndianMobile(regMobile);
    const cleanOrg = toTitleCaseWords(regOrg.trim());
    const cleanDesig = toTitleCaseWords(regDesignation.trim());

    if (!isValidGoogleEmail(cleanEmail)) {
      showToast('Please enter a valid Google or Google Workspace email address.', 'error');
      return;
    }
    if (!cleanName) {
      showToast('Please enter your full name.', 'error');
      return;
    }
    if (!cleanMobile) {
      showToast('Enter a valid 10-digit Indian mobile number starting with 6–9.', 'error');
      return;
    }
    if (!regStateUt) {
      showToast('Please select your State or Union Territory.', 'error');
      return;
    }
    if (!cleanOrg || !cleanDesig) {
      showToast('Please enter your organisation and designation.', 'error');
      return;
    }

    setSubmittingReg(true);
    try {
      const ok = await onSubmitRegistration({
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        stateUt: regStateUt,
        sector: regSector,
        organisation: cleanOrg,
        designation: cleanDesig,
      });
      if (ok) {
        setRegSubmittedEmail(cleanEmail);
      }
    } finally {
      setSubmittingReg(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-white text-slate-900">
      {/* LEFT PANE (~70% on desktop): Auto-rotating WaSH & SPM NIWAS showcase */}
      <section
        aria-label="SPM NIWAS WaSH Training Highlights"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative w-full lg:w-[70%] min-h-[260px] sm:min-h-[340px] lg:min-h-screen overflow-hidden bg-[#0B2545] select-none"
      >
        {LOGIN_SLIDES.map((slide, idx) => (
          <img
            key={slide.src}
            src={slide.src}
            alt={slide.alt}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${
              idx === slideIdx ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />
        ))}

        {/* Editorial Contrast Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#061529]/95 via-[#0B2545]/45 to-[#061529]/25" />

        {/* Top Institutional Identification */}
        <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-7">
          <div className="text-white/95">
            <div className="font-display font-extrabold tracking-wider text-sm sm:text-base uppercase">
              SPM NIWAS
            </div>
            <div className="text-[11px] sm:text-xs text-blue-100/90 font-medium">
              DDWS · Ministry of Jal Shakti · Govt. of India
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setSlideIdx((prev) => (prev - 1 + LOGIN_SLIDES.length) % LOGIN_SLIDES.length)
              }
              aria-label="Previous highlight image"
              className="w-8 h-8 rounded-lg bg-[#061529]/60 hover:bg-[#061529]/85 text-white border border-white/20 flex items-center justify-center transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev + 1) % LOGIN_SLIDES.length)}
              aria-label="Next highlight image"
              className="w-8 h-8 rounded-lg bg-[#061529]/60 hover:bg-[#061529]/85 text-white border border-white/20 flex items-center justify-center transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Caption + Slide Progress Bars */}
        <div className="relative lg:absolute lg:inset-x-0 lg:bottom-0 z-10 px-5 sm:px-8 pb-6 sm:pb-9 pt-20 sm:pt-28 max-w-2xl space-y-2.5 text-white">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-teal-300">
            {activeSlide.eyebrow}
          </div>
          <h2 className="font-display text-xl sm:text-2xl lg:text-3xl font-extrabold leading-tight tracking-tight">
            {activeSlide.title}
          </h2>
          <p className="text-xs sm:text-sm text-blue-100/95 leading-relaxed max-w-xl">
            {activeSlide.caption}
          </p>

          <div className="pt-2 flex items-center gap-2" role="tablist" aria-label="Slide selector">
            {LOGIN_SLIDES.map((s, idx) => {
              const isActive = idx === slideIdx;
              return (
                <button
                  key={s.src}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Show slide ${idx + 1}: ${s.title}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    isActive ? 'w-10 bg-teal-300' : 'w-5 bg-white/35 hover:bg-white/60'
                  }`}
                />
              );
            })}
            <span className="ml-2 text-[11px] font-semibold tabular-nums text-blue-100/80">
              0{slideIdx + 1} / 0{LOGIN_SLIDES.length}
            </span>
          </div>
        </div>
      </section>

      {/* RIGHT PANE (~30% on desktop): Logo, App Name, Role Selector, Google Login & Bottom-Right Register */}
      <section className="w-full lg:w-[30%] lg:min-h-screen bg-white flex flex-col justify-between px-5 py-7 sm:px-8 sm:py-9 lg:px-7 xl:px-9 border-t lg:border-t-0 lg:border-l border-slate-200">
        {/* Main Auth / Registration Block */}
        <div className="my-auto w-full max-w-md mx-auto space-y-6 py-2">
          {/* Logo & App Name */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <PortalLogo logoDataUrl={logoDataUrl} size="lg" />
            <div className="min-w-0">
              <div className="inline-flex items-baseline justify-center leading-none select-none">
                <span className="font-display font-extrabold tracking-tight text-3xl sm:text-4xl text-[#0B2545]">
                  Path
                </span>
                <span className="font-hindi font-bold text-2xl sm:text-3xl text-teal-600 ml-[1px]">
                  शाला
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-1">
                SPM NIWAS Digital Learning &amp; Capacity Building Portal
              </p>
            </div>
          </div>

          {/* Unassigned Account State */}
          {unassignedEmail && mode === 'login' ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-4 text-center">
              <div className="space-y-1">
                <h1 className="text-base font-extrabold text-[#0B2545]">
                  Account Pending Enrollment
                </h1>
                <p className="text-xs font-semibold text-teal-800 break-all">{unassignedEmail}</p>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                Your Google account is verified, but it has not been added to an active course batch or institutional roster yet.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    resetRegistrationFlow(unassignedEmail);
                    setMode('register');
                  }}
                  className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Submit Registration</span>
                </button>
                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold whitespace-nowrap transition"
                  >
                    Switch Account
                  </button>
                )}
              </div>
            </div>
          ) : mode === 'register' ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-xl font-extrabold text-[#0B2545]">
                  Participant Registration
                </h1>
                <p className="text-xs text-slate-600">
                  Register with your Google or Google Workspace email to request enrollment in SPM NIWAS courses.
                </p>
              </div>

              {regSubmittedEmail ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-sm font-extrabold text-emerald-950">
                        {regEditingExisting ? 'Registration Updated' : 'Registration Submitted'}
                      </div>
                      <p className="text-xs text-emerald-900 leading-relaxed">
                        Your details for <strong>{regSubmittedEmail}</strong> have been saved. Once a Course Assistant approves and enrolls your email, sign in with Google to enter your classroom.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetRegistrationFlow('');
                      setMode('login');
                    }}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs font-extrabold whitespace-nowrap"
                  >
                    Return to Sign In
                  </button>
                </div>
              ) : regStep === 'lookup' ? (
                <form onSubmit={handleCheckRegistrationEmail} className="space-y-3.5 text-xs sm:text-sm">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Gmail / Workspace Email (Unique ID) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      autoFocus
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="officer@gmail.com or name@gov.in"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-600"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Enter your Google email first to check if you are already registered.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={regChecking}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-sm inline-flex items-center justify-center gap-2 whitespace-nowrap transition"
                  >
                    <Search className="w-4 h-4" />
                    <span>{regChecking ? 'Checking Gmail...' : 'Check & Continue'}</span>
                  </button>
                </form>
              ) : regStep === 'duplicate' && regExistingMatch ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#0B2545] text-sm">
                      Gmail Already Registered
                    </span>
                    <span className="font-bold text-amber-800">
                      {regExistingMatch.source === 'participant'
                        ? 'Participant Master'
                        : 'Pending Approval'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white border border-amber-200/80 p-3 space-y-1 text-slate-700">
                    <div className="font-extrabold text-sm text-slate-900">
                      {regExistingMatch.record.name}
                    </div>
                    <div className="text-teal-800 font-semibold break-all">
                      {regExistingMatch.record.email}
                    </div>
                    <div>
                      Mobile: <span className="font-semibold tabular-nums">{formatMobileWithSeparator(regExistingMatch.record.mobile)}</span>
                    </div>
                    <div>
                      {regExistingMatch.record.designation}, {regExistingMatch.record.organisation}
                    </div>
                    <div>
                      {regExistingMatch.record.stateUt} · {regExistingMatch.record.sector}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRegExistingMatch(null);
                        setRegStep('lookup');
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold whitespace-nowrap"
                    >
                      Check Another Email
                    </button>
                    <button
                      type="button"
                      onClick={handleEditMatchedRegistration}
                      className="min-h-[36px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Entry</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRegistrationSubmit} className="space-y-3 text-xs sm:text-sm">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Gmail / Workspace Email (Unique ID) <span className="text-rose-600">*</span>
                      </label>
                      {!regEditingExisting && (
                        <button
                          type="button"
                          onClick={() => setRegStep('lookup')}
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
                      value={regEmail}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-slate-100 text-slate-700 font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Full Name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={regName}
                        onChange={(e) => setRegName(toTitleCaseWords(e.target.value))}
                        placeholder="e.g., Er. Ananya Das"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white capitalize focus:outline-none focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Mobile Number <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        inputMode="numeric"
                        maxLength={11}
                        value={regMobile}
                        onChange={(e) => setRegMobile(formatMobileWithSeparator(e.target.value))}
                        placeholder="98300 12345"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white tabular-nums focus:outline-none focus:border-teal-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        State / UT <span className="text-rose-600">*</span>
                      </label>
                      <select
                        required
                        value={regStateUt}
                        onChange={(e) => setRegStateUt(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-600"
                      >
                        <option value="">Select State / UT...</option>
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
                      <div className="grid grid-cols-2 gap-2">
                        {(['Water', 'Sanitation'] as const).map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => setRegSector(sec)}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition whitespace-nowrap ${
                              regSector === sec
                                ? 'bg-[#0B2545] text-white border-[#0B2545]'
                                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {sec}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Organisation <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={regOrg}
                        onChange={(e) => setRegOrg(toTitleCaseWords(e.target.value))}
                        placeholder="e.g., PHED Rajasthan"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white capitalize focus:outline-none focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Designation <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={regDesignation}
                        onChange={(e) => setRegDesignation(toTitleCaseWords(e.target.value))}
                        placeholder="e.g., Assistant Engineer"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white capitalize focus:outline-none focus:border-teal-600"
                      />
                    </div>
                  </div>

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={submittingReg}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-extrabold shadow-sm inline-flex items-center justify-center gap-2 whitespace-nowrap transition"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>
                        {submittingReg
                          ? 'Saving Registration...'
                          : regEditingExisting
                            ? 'Save Registration Changes'
                            : designModeEnabled
                              ? 'Submit Registration'
                              : 'Verify Google Email & Register'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-5 text-center">
              {/* Role Selector (Radio Buttons) */}
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 text-center">
                  Select Role
                </div>
                <div
                  role="radiogroup"
                  aria-label="Portal Role Selector"
                  className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2.5 pt-0.5"
                >
                  {ROLE_OPTIONS.map((item) => {
                    const isActive = selectedRole === item.role;
                    return (
                      <label
                        key={item.role}
                        className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-800 cursor-pointer whitespace-nowrap select-none"
                      >
                        <input
                          type="radio"
                          name="portalRole"
                          value={item.role}
                          checked={isActive}
                          onChange={() => onSelectRole(item.role)}
                          className="w-4 h-4 accent-[#0B2545] cursor-pointer shrink-0"
                        />
                        <span className={isActive ? 'font-extrabold text-[#0B2545]' : ''}>
                          {item.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Sign in with Google */}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={signingIn}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-blue-900 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm inline-flex items-center justify-center gap-2.5 whitespace-nowrap transition"
                >
                  <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="w-3 h-3" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  </span>
                  <span>{signingIn ? 'Signing in with Google...' : 'Sign in with Google'}</span>
                </button>
              </div>

              {authError && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed break-words text-left">
                  {authError}
                </div>
              )}

              <div className="pt-2 flex flex-col items-center gap-1.5 text-xs text-slate-500 text-center max-w-xs mx-auto">
                <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
                <span>
                  Institutional permissions are verified automatically from your signed-in Google account.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Right Register Action Footer */}
        <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {mode === 'register' ? 'Already enrolled in a batch?' : 'New trainee or state officer?'}
          </span>

          {mode === 'register' ? (
            <button
              type="button"
              onClick={() => {
                resetRegistrationFlow('');
                setMode('login');
              }}
              className="ml-auto min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                resetRegistrationFlow(unassignedEmail || '');
                setMode('register');
              }}
              className="ml-auto min-h-[40px] px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
