import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Database, Pencil, Settings, Trash2, Upload } from 'lucide-react';
import {
  createAdmin,
  deleteAdmin,
  listAdmins,
  savePortalLogoSetting,
  seedStarterSpmNiwasCourse,
  updateAdmin,
} from '../services/firestoreService';
import { AdminUser, ToastType } from '../types';
import { compressImageFileToDataUrl, isValidGoogleEmail, toTitleCaseWords } from '../utils/helpers';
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
  const [tab, setTab] = useState<'admin' | 'logo'>('admin');
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    loadAdmins();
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
      await loadAdmins();
      showToast(
        'Loaded full sample Admins, Assistants, Teachers, Participants, Batches 15–18, enrollments, and doubts.',
        'success'
      );
    } finally {
      setSeeding(false);
    }
  };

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

      {/* Edit Modal */}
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

      {/* Delete Modal */}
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
