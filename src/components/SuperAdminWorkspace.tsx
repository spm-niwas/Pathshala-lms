import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Database,
  ExternalLink,
  KeyRound,
  Link2,
  Pencil,
  Plus,
  Settings,
  Trash2,
  Unlink,
  Upload,
  Video,
} from 'lucide-react';
import {
  connectWebexHostToken,
  createGoogleMeetLiveSpace,
  disconnectWebexHost,
  fetchWebexServerStatus,
  startWebexOAuthPopup,
  WebexServerStatusResponse,
} from '../services/conferencingService';
import {
  createAdmin,
  deleteAdmin,
  deleteLiveHostAccount,
  ensureDefaultLiveHostAccounts,
  listAdmins,
  listLiveHostAccounts,
  savePortalLogoSetting,
  seedStarterSpmNiwasCourse,
  updateAdmin,
  upsertLiveHostAccount,
} from '../services/firestoreService';
import { AdminUser, LiveHostAccount, LiveHostPlatform, ToastType } from '../types';
import {
  compressImageFileToDataUrl,
  isValidGoogleEmail,
  slugId,
  toTitleCaseWords,
} from '../utils/helpers';
import { PortalLogo } from './PortalLogo';

interface SuperAdminWorkspaceProps {
  user: User;
  logoDataUrl: string;
  onLogoUpdated: (logo: string) => void;
  showToast: (msg: string, type?: ToastType) => void;
}

export const SuperAdminWorkspace: React.FC<SuperAdminWorkspaceProps> = ({
  user,
  logoDataUrl,
  onLogoUpdated,
  showToast,
}) => {
  const [tab, setTab] = useState<'admin' | 'live' | 'logo'>('admin');
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  // Live Conferencing Host Accounts
  const [liveHosts, setLiveHosts] = useState<LiveHostAccount[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [webexStatus, setWebexStatus] = useState<WebexServerStatusResponse>({
    oauthConfigured: false,
    callbackUrl: '',
    hosts: [],
  });
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [editingHost, setEditingHost] = useState<LiveHostAccount | null>(null);
  const [deletingHost, setDeletingHost] = useState<LiveHostAccount | null>(null);
  const [hostPlatform, setHostPlatform] = useState<LiveHostPlatform>('GoogleMeet');
  const [hostLabel, setHostLabel] = useState('');
  const [hostEmail, setHostEmail] = useState('');
  const [hostRoomUrl, setHostRoomUrl] = useState('');
  const [hostIsDefault, setHostIsDefault] = useState(false);
  const [hostStatus, setHostStatus] = useState<'Active' | 'Inactive'>('Active');
  const [savingHost, setSavingHost] = useState(false);

  // Webex Server Connection Modal (Token or OAuth)
  const [webexTokenTarget, setWebexTokenTarget] = useState<LiveHostAccount | null>(null);
  const [webexTokenInput, setWebexTokenInput] = useState('');
  const [connectingWebexId, setConnectingWebexId] = useState<string | null>(null);
  const [generatingMeetHostId, setGeneratingMeetHostId] = useState<string | null>(null);

  // Add Admin Form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Edit / Delete Modals
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editStatus, setEditStatus] = useState<'Active' | 'Suspended'>('Active');
  const [deletingAdmin, setDeletingAdmin] = useState<AdminUser | null>(null);
  const [seeding, setSeeding] = useState(false);

  const loadAdmins = async () => {
    setLoading(true);
    try {
      const list = await listAdmins();
      setAdmins(list);
    } finally {
      setLoading(false);
    }
  };

  const loadLiveAccounts = async () => {
    setLiveLoading(true);
    try {
      const actor = user.email || 'director@spmniwas.in';
      const [hosts, srvStatus] = await Promise.all([
        ensureDefaultLiveHostAccounts(actor),
        fetchWebexServerStatus(),
      ]);
      setLiveHosts(hosts);
      setWebexStatus(srvStatus);
    } catch {
      const hosts = await listLiveHostAccounts();
      setLiveHosts(hosts);
    } finally {
      setLiveLoading(false);
    }
  };

  useEffect(() => {
    void loadAdmins();
    void loadLiveAccounts();
  }, []);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = toTitleCaseWords(newName.trim());
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanName || !isValidGoogleEmail(cleanEmail)) {
      showToast('Please enter a valid Name and Google / Google Workspace email.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createAdmin(cleanName, cleanEmail);
      setNewName('');
      setNewEmail('');
      await loadAdmins();
      showToast(`Added ${cleanName} (${cleanEmail}) as Admin.`, 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmin) return;
    const cleanName = toTitleCaseWords(editName.trim());
    if (!cleanName) {
      showToast('Please enter a valid Name.', 'error');
      return;
    }
    await updateAdmin(editingAdmin.email, { name: cleanName, status: editStatus });
    setEditingAdmin(null);
    await loadAdmins();
    showToast(`Updated admin details for ${cleanName}.`, 'success');
  };

  const handleConfirmDelete = async () => {
    if (!deletingAdmin) return;
    await deleteAdmin(deletingAdmin.email);
    const removedName = deletingAdmin.name;
    setDeletingAdmin(null);
    await loadAdmins();
    showToast(`Removed ${removedName} from Admin list.`, 'info');
  };

  const openAddHostModal = (platform: LiveHostPlatform) => {
    setEditingHost(null);
    setHostPlatform(platform);
    setHostLabel('');
    setHostEmail('');
    setHostRoomUrl('');
    setHostIsDefault(false);
    setHostStatus('Active');
    setHostModalOpen(true);
  };

  const openEditHostModal = (host: LiveHostAccount) => {
    setEditingHost(host);
    setHostPlatform(host.platform);
    setHostLabel(host.label);
    setHostEmail(host.email);
    setHostRoomUrl(host.defaultRoomUrl || '');
    setHostIsDefault(host.isDefault);
    setHostStatus(host.status);
    setHostModalOpen(true);
  };

  const handleSaveHostAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = hostLabel.trim();
    const cleanEmail = hostEmail.trim().toLowerCase();
    const cleanUrl = hostRoomUrl.trim();
    if (!cleanLabel || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast('Please enter a valid Account Label and Host Email.', 'error');
      return;
    }
    setSavingHost(true);
    try {
      const id = editingHost
        ? editingHost.id
        : slugId(hostPlatform === 'Webex' ? 'webex' : 'meet');
      await upsertLiveHostAccount(
        {
          id,
          platform: hostPlatform,
          label: cleanLabel,
          email: cleanEmail,
          defaultRoomUrl: cleanUrl,
          isDefault: hostIsDefault,
          status: hostStatus,
          updatedBy: user.email || 'director@spmniwas.in',
        },
        Boolean(editingHost)
      );
      setHostModalOpen(false);
      await loadLiveAccounts();
      showToast(
        editingHost
          ? `Updated host account ${cleanLabel}.`
          : `Added ${hostPlatform === 'Webex' ? 'Cisco Webex' : 'Google Meet'} host account.`,
        'success'
      );
    } finally {
      setSavingHost(false);
    }
  };

  const handleConfirmDeleteHost = async () => {
    if (!deletingHost) return;
    await deleteLiveHostAccount(deletingHost.id);
    await disconnectWebexHost(deletingHost.id);
    const label = deletingHost.label;
    setDeletingHost(null);
    await loadLiveAccounts();
    showToast(`Removed host account ${label}.`, 'info');
  };

  const handleConnectWebexOAuth = async (host: LiveHostAccount) => {
    setConnectingWebexId(host.id);
    try {
      const res = await startWebexOAuthPopup(host.id);
      if (!res.ok) {
        showToast(res.error, 'warning');
        return;
      }
      if (res.email && res.email !== host.email) {
        await upsertLiveHostAccount(
          {
            ...host,
            email: res.email.toLowerCase(),
            updatedBy: user.email || 'director@spmniwas.in',
          },
          true
        );
      }
      await loadLiveAccounts();
      showToast(`Connected Webex OAuth for ${res.displayName} (${res.email}).`, 'success');
    } finally {
      setConnectingWebexId(null);
    }
  };

  const handleSubmitWebexToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webexTokenTarget) return;
    setConnectingWebexId(webexTokenTarget.id);
    try {
      const res = await connectWebexHostToken(webexTokenTarget.id, webexTokenInput);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      if (res.email && res.email !== webexTokenTarget.email) {
        await upsertLiveHostAccount(
          {
            ...webexTokenTarget,
            email: res.email.toLowerCase(),
            updatedBy: user.email || 'director@spmniwas.in',
          },
          true
        );
      }
      setWebexTokenTarget(null);
      setWebexTokenInput('');
      await loadLiveAccounts();
      showToast(`Connected Webex host: ${res.accountLabel}`, 'success');
    } finally {
      setConnectingWebexId(null);
    }
  };

  const handleDisconnectWebex = async (host: LiveHostAccount) => {
    setConnectingWebexId(host.id);
    try {
      await disconnectWebexHost(host.id);
      await loadLiveAccounts();
      showToast(`Disconnected server Webex session for ${host.label}.`, 'info');
    } finally {
      setConnectingWebexId(null);
    }
  };

  const handleGenerateMeetRoomForHost = async (host: LiveHostAccount) => {
    setGeneratingMeetHostId(host.id);
    try {
      const res = await createGoogleMeetLiveSpace();
      if (!res.ok) {
        showToast(res.error, 'warning');
        return;
      }
      await upsertLiveHostAccount(
        {
          ...host,
          defaultRoomUrl: res.meetingUri,
          updatedBy: user.email || 'director@spmniwas.in',
        },
        true
      );
      await loadLiveAccounts();
      showToast(
        `Saved Google Meet room (${res.meetingCode}) for ${host.email}. Assistants can now assign it directly.`,
        'success'
      );
    } finally {
      setGeneratingMeetHostId(null);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, SVG, or WebP).', 'error');
      return;
    }
    try {
      const compressed = await compressImageFileToDataUrl(file, 320, 150000);
      await savePortalLogoSetting(compressed, user.email || '');
      onLogoUpdated(compressed);
      showToast('Portal logo uploaded and applied across the entire app.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to upload logo.', 'error');
    }
  };

  const handleResetLogo = async () => {
    await savePortalLogoSetting('', user.email || '');
    onLogoUpdated('');
    showToast('Restored default Pathशाला emblem across the app.', 'info');
  };

  const handleSeedStarterData = async () => {
    setSeeding(true);
    try {
      await seedStarterSpmNiwasCourse(user.email || 'director@spmniwas.in');
      await Promise.all([loadAdmins(), loadLiveAccounts()]);
      showToast(
        'Loaded full sample Admins, Assistants, Teachers, Participants, Batches 15–18, enrollments, and host accounts.',
        'success'
      );
    } finally {
      setSeeding(false);
    }
  };

  const webexHosts = liveHosts.filter((h) => h.platform === 'Webex');
  const meetHosts = liveHosts.filter((h) => h.platform === 'GoogleMeet');

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
        <div className="border-b border-slate-200 pb-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545] tracking-tight flex items-center gap-2.5">
              <Settings className="w-6 h-6 sm:w-7 sm:h-7 text-teal-600 shrink-0" />
              <span>Settings</span>
            </h3>
            <button
              type="button"
              onClick={handleSeedStarterData}
              disabled={seeding}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <Database className="w-3.5 h-3.5 text-teal-700" />
              <span>{seeding ? 'Loading Sample Data...' : 'Load Sample Test Data'}</span>
            </button>
          </div>

          <div className="inline-flex flex-wrap items-center rounded-xl bg-slate-100 p-1 border border-slate-200 gap-0.5">
            <button
              type="button"
              onClick={() => setTab('admin')}
              className={`min-h-[40px] px-5 sm:px-6 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                tab === 'admin'
                  ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('live');
                void loadLiveAccounts();
              }}
              className={`min-h-[40px] px-5 sm:px-6 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap inline-flex items-center gap-1.5 ${
                tab === 'live'
                  ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Video className="w-4 h-4 text-teal-700" />
              <span>Live Accounts</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('logo')}
              className={`min-h-[40px] px-5 sm:px-6 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                tab === 'logo'
                  ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Logo
            </button>
          </div>
        </div>

        {tab === 'admin' ? (
          <div className="space-y-3.5">
            <form
              onSubmit={handleAddAdmin}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-end"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(toTitleCaseWords(e.target.value))}
                  placeholder="First & Last Name"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white capitalize"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Gmail</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="admin@gmail.com"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-extrabold shadow"
              >
                {submitting ? 'Adding...' : 'Add'}
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-2.5">Gmail</th>
                      <th className="py-2 px-2.5">Status</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {loading ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                          Loading admins...
                        </td>
                      </tr>
                    ) : admins.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                          No Batch Admins added yet. Add an Admin above.
                        </td>
                      </tr>
                    ) : (
                      admins.map((u) => (
                        <tr key={u.email} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 font-bold text-slate-900">{u.name}</td>
                          <td className="py-2 px-2.5 text-slate-600">{u.email}</td>
                          <td className="py-2 px-2.5">
                            <span
                              className={`text-xs font-bold ${
                                u.status === 'Active' ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAdmin(u);
                                  setEditName(u.name);
                                  setEditStatus(u.status);
                                }}
                                title="Edit Admin"
                                className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition inline-flex items-center justify-center"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingAdmin(u)}
                                title="Delete Admin"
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
        ) : tab === 'live' ? (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 leading-relaxed flex flex-wrap items-center justify-between gap-3">
              <div>
                Connect your central <strong className="text-[#0B2545]">Cisco Webex</strong> host accounts here and maintain default/additional{' '}
                <strong className="text-[#0B2545]">Google Meet</strong> host accounts (<span className="font-mono text-slate-800">director@spmniwas.in</span> by default). Assistants select from these host accounts to generate links without handling credentials.
              </div>
              <button
                type="button"
                onClick={() => openAddHostModal('GoogleMeet')}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Host Account</span>
              </button>
            </div>

            {liveLoading ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Loading live conferencing accounts...
              </div>
            ) : (
              <>
                {/* Cisco Webex Host Accounts */}
                <div className="rounded-2xl border border-sky-200 bg-sky-50/30 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/80 pb-2.5">
                    <div>
                      <h4 className="text-sm font-extrabold text-sky-950">
                        Cisco Webex Host Accounts (Central Server Connection)
                      </h4>
                      <p className="text-xs text-slate-600">
                        Connect Webex once on the server so Course Assistants can mint Webex meetings directly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAddHostModal('Webex')}
                      className="min-h-[34px] px-3 py-1 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Webex Host</span>
                    </button>
                  </div>

                  {webexHosts.length === 0 ? (
                    <div className="text-xs text-slate-500 py-4 text-center">
                      No Webex host accounts configured yet. Click Add Webex Host to add one.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {webexHosts.map((host) => {
                        const srvHost = webexStatus.hosts.find((s) => s.hostId === host.id);
                        const isBusy = connectingWebexId === host.id;
                        return (
                          <div
                            key={host.id}
                            className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-extrabold text-sm text-[#0B2545]">
                                  {host.label}
                                </span>
                                {host.isDefault && (
                                  <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[10px] font-extrabold">
                                    Default
                                  </span>
                                )}
                                <span
                                  className={`text-[11px] font-bold ${
                                    host.status === 'Active' ? 'text-emerald-700' : 'text-rose-600'
                                  }`}
                                >
                                  {host.status}
                                </span>
                              </div>
                              <div className="text-xs text-slate-600 truncate">
                                Host Email: <span className="font-semibold">{host.email}</span>
                              </div>
                              {srvHost?.connected ? (
                                <div className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    Connected ({srvHost.mode === 'oauth' ? 'OAuth Auto-Refresh' : 'Access Token'} · {srvHost.accountLabel})
                                  </span>
                                </div>
                              ) : (
                                <div className="text-[11px] font-semibold text-amber-700">
                                  Not connected on server — connect via OAuth or Access Token to enable live meeting creation
                                </div>
                              )}
                              {host.defaultRoomUrl && (
                                <div className="text-[11px] text-slate-500 truncate">
                                  Fallback Room:{' '}
                                  <a
                                    href={host.defaultRoomUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sky-700 hover:underline"
                                  >
                                    {host.defaultRoomUrl}
                                  </a>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {webexStatus.oauthConfigured && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleConnectWebexOAuth(host)}
                                  className="min-h-[34px] px-3 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1"
                                >
                                  <Link2 className="w-3.5 h-3.5" />
                                  <span>{isBusy ? 'Connecting...' : 'Connect Webex OAuth'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setWebexTokenTarget(host);
                                  setWebexTokenInput('');
                                }}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1"
                              >
                                <KeyRound className="w-3.5 h-3.5 text-sky-700" />
                                <span>{srvHost?.connected ? 'Update Token' : 'Connect with Token'}</span>
                              </button>
                              {srvHost?.connected && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDisconnectWebex(host)}
                                  title="Disconnect Server Webex Session"
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <Unlink className="w-3.5 h-3.5" />
                                  <span>Disconnect</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditHostModal(host)}
                                title="Edit Host"
                                className="min-h-[34px] min-w-[34px] p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 inline-flex items-center justify-center"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingHost(host)}
                                title="Delete Host"
                                className="min-h-[34px] min-w-[34px] p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 inline-flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!webexStatus.oauthConfigured && webexStatus.callbackUrl && (
                    <div className="rounded-xl bg-white/90 border border-sky-200 p-3 text-[11px] text-slate-600 space-y-1">
                      <div className="font-bold text-slate-800">
                        Optional: Enable 1-Click Webex OAuth (Auto-Refresh)
                      </div>
                      <p>
                        You can paste a Webex Access Token above immediately, or register a Webex Integration with Redirect URI{' '}
                        <span className="font-mono text-sky-900 break-all">{webexStatus.callbackUrl}</span>{' '}
                        and set <span className="font-mono">WEBEX_CLIENT_ID</span> &amp; <span className="font-mono">WEBEX_CLIENT_SECRET</span>.
                      </p>
                    </div>
                  )}
                </div>

                {/* Google Meet Host Accounts */}
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80 pb-2.5">
                    <div>
                      <h4 className="text-sm font-extrabold text-emerald-950">
                        Google Meet Host Accounts
                      </h4>
                      <p className="text-xs text-slate-600">
                        Defaults to <span className="font-mono font-semibold">director@spmniwas.in</span>. Add more host accounts later to run multiple simultaneous Meet classes.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAddHostModal('GoogleMeet')}
                      className="min-h-[34px] px-3 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Meet Host</span>
                    </button>
                  </div>

                  {meetHosts.length === 0 ? (
                    <div className="text-xs text-slate-500 py-4 text-center">
                      No Google Meet host accounts configured yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {meetHosts.map((host) => {
                        const isGenerating = generatingMeetHostId === host.id;
                        return (
                          <div
                            key={host.id}
                            className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-extrabold text-sm text-[#0B2545]">
                                  {host.label}
                                </span>
                                {host.isDefault && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                    Default
                                  </span>
                                )}
                                <span
                                  className={`text-[11px] font-bold ${
                                    host.status === 'Active' ? 'text-emerald-700' : 'text-rose-600'
                                  }`}
                                >
                                  {host.status}
                                </span>
                              </div>
                              <div className="text-xs text-slate-600 truncate">
                                Host Email: <span className="font-semibold">{host.email}</span>
                              </div>
                              {host.defaultRoomUrl ? (
                                <div className="text-[11px] text-slate-600 inline-flex items-center gap-1.5 max-w-full">
                                  <span>Saved Room:</span>
                                  <a
                                    href={host.defaultRoomUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-mono text-emerald-700 hover:underline truncate inline-flex items-center gap-1"
                                  >
                                    <span>{host.defaultRoomUrl}</span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                </div>
                              ) : (
                                <div className="text-[11px] text-amber-700 font-semibold">
                                  No pre-generated room URL saved yet (click + Generate Meet Room)
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isGenerating}
                                onClick={() => void handleGenerateMeetRoomForHost(host)}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold"
                              >
                                {isGenerating ? 'Generating...' : '+ Generate Meet Room'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditHostModal(host)}
                                title="Edit Host"
                                className="min-h-[34px] min-w-[34px] p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 inline-flex items-center justify-center"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingHost(host)}
                                title="Delete Host"
                                className="min-h-[34px] min-w-[34px] p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 inline-flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
              <div className="text-xs font-extrabold text-slate-500">Live Header Preview</div>
              <div className="p-4 rounded-xl bg-[#0B2545] text-white flex items-center gap-3 shadow-inner">
                <PortalLogo logoDataUrl={logoDataUrl} size="sm" />
                <div>
                  <div className="inline-flex items-baseline leading-none">
                    <span className="font-display font-extrabold tracking-tight text-2xl text-white leading-none">
                      Path
                    </span>
                    <span className="font-hindi font-bold text-[22px] leading-none bg-gradient-to-r from-amber-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent ml-[1px]">
                      शाला
                    </span>
                  </div>
                  <div className="text-[11px] text-blue-200 mt-1">
                    SPM NIWAS · DDWS, MoJS, Govt. of India
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Uploaded logo automatically replaces the emblem across the top header, login screen, and completion certificates.
              </p>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3.5">
              <div className="text-xs font-extrabold text-slate-600">
                {logoDataUrl ? 'Replace Portal Logo' : 'Upload Portal Logo'}
              </div>
              <label className="block cursor-pointer rounded-xl border border-dashed border-slate-300 hover:border-teal-400 bg-slate-50 p-4 text-center space-y-2 transition">
                <Upload className="w-5 h-5 mx-auto text-teal-700" />
                <div className="text-xs font-bold text-slate-700">
                  Select Logo Image (PNG, JPG, SVG, WebP)
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={handleResetLogo}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Remove Custom Logo
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Live Host Account Modal */}
      {hostModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0B2545] text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">
                {editingHost ? 'Edit Live Host Account' : 'Add Live Host Account'}
              </h4>
              <button
                type="button"
                onClick={() => setHostModalOpen(false)}
                className="text-blue-200 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveHostAccount} className="p-5 space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Platform</label>
                  <select
                    value={hostPlatform}
                    onChange={(e) => setHostPlatform(e.target.value as LiveHostPlatform)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="GoogleMeet">Google Meet</option>
                    <option value="Webex">Cisco Webex</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={hostStatus}
                    onChange={(e) => setHostStatus(e.target.value as 'Active' | 'Inactive')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Account Label <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={hostLabel}
                  onChange={(e) => setHostLabel(e.target.value)}
                  placeholder="e.g., SPM NIWAS Hall B / Training Room 2"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Host Email <span className="text-rose-600">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={hostEmail}
                  onChange={(e) => setHostEmail(e.target.value)}
                  placeholder={hostPlatform === 'GoogleMeet' ? 'classroom2@spmniwas.in' : 'host@spmniwas.in'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Reusable Room URL (opt.)
                </label>
                <input
                  type="url"
                  value={hostRoomUrl}
                  onChange={(e) => setHostRoomUrl(e.target.value)}
                  placeholder={
                    hostPlatform === 'GoogleMeet'
                      ? 'https://meet.google.com/xxx-yyyy-zzz'
                      : 'https://spmniwas.webex.com/meet/classroom2'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hostIsDefault}
                  onChange={(e) => setHostIsDefault(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span>Set as default {hostPlatform === 'Webex' ? 'Webex' : 'Google Meet'} host for Assistants</span>
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setHostModalOpen(false)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingHost}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-extrabold shadow"
                >
                  {savingHost ? 'Saving...' : 'Save Host Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Webex Token Modal */}
      {webexTokenTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0B2545] text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">
                Connect Webex Server Session · {webexTokenTarget.label}
              </h4>
              <button
                type="button"
                onClick={() => setWebexTokenTarget(null)}
                className="text-blue-200 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmitWebexToken} className="p-5 space-y-3.5 text-sm">
              <p className="text-xs text-slate-600 leading-relaxed">
                Paste your Webex Bearer Access Token from{' '}
                <span className="font-semibold text-sky-800">developer.webex.com</span>. It stays strictly on the server so Assistants can create live Webex meetings without handling credentials.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Webex Access Token
                </label>
                <input
                  type="password"
                  required
                  value={webexTokenInput}
                  onChange={(e) => setWebexTokenInput(e.target.value)}
                  placeholder="Paste Webex Bearer Token..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setWebexTokenTarget(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={connectingWebexId === webexTokenTarget.id}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-extrabold shadow"
                >
                  {connectingWebexId === webexTokenTarget.id ? 'Verifying...' : 'Connect Webex'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Live Host Confirmation Modal */}
      {deletingHost && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-rose-700 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Delete Live Host Account</h4>
              <button
                type="button"
                onClick={() => setDeletingHost(null)}
                className="text-rose-100 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <p className="text-slate-700 leading-relaxed">
                Remove <strong>{deletingHost.label}</strong> (<span className="font-mono text-xs">{deletingHost.email}</span>) from the configured live host accounts?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingHost(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteHost}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Admin Modal */}
      {editingAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0B2545] text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Edit Admin</h4>
              <button
                type="button"
                onClick={() => setEditingAdmin(null)}
                className="text-blue-200 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmEdit} className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(toTitleCaseWords(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Gmail</label>
                <input
                  type="email"
                  disabled
                  value={editingAdmin.email}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as 'Active' | 'Suspended')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingAdmin(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Admin Modal */}
      {deletingAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-rose-700 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Confirm Admin Deletion</h4>
              <button
                type="button"
                onClick={() => setDeletingAdmin(null)}
                className="text-rose-100 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <p className="text-slate-700 leading-relaxed">
                Are you sure you want to remove <strong>{deletingAdmin.name}</strong> (
                <span className="font-mono text-xs">{deletingAdmin.email}</span>) from the Admin roster?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingAdmin(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

