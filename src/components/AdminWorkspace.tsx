import React, { useEffect, useState } from 'react';
import { Pencil, Settings, Trash2 } from 'lucide-react';
import {
  createAssistant,
  createCourse,
  deleteAssistant,
  deleteCourse,
  listAllCourses,
  listAssistants,
  updateAssistant,
  updateCourseAdminFields,
} from '../services/firestoreService';
import { AssistantUser, CourseRecord, ToastType } from '../types';
import { isValidGoogleEmail, toTitleCaseWords } from '../utils/helpers';

interface AdminWorkspaceProps {
  showToast: (msg: string, type?: ToastType) => void;
}

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({ showToast }) => {
  const [tab, setTab] = useState<'assistants' | 'courses'>('assistants');
  const [assistants, setAssistants] = useState<AssistantUser[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Assistant
  const [assistantName, setAssistantName] = useState('');
  const [assistantEmail, setAssistantEmail] = useState('');

  // Add Course
  const [courseName, setCourseName] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [taggedAssistantEmail, setTaggedAssistantEmail] = useState('');

  // Modals
  const [editingAssistant, setEditingAssistant] = useState<AssistantUser | null>(null);
  const [editAssistantName, setEditAssistantName] = useState('');
  const [editAssistantStatus, setEditAssistantStatus] = useState<'Active' | 'Suspended'>('Active');
  const [deletingAssistant, setDeletingAssistant] = useState<AssistantUser | null>(null);

  const [editingCourse, setEditingCourse] = useState<CourseRecord | null>(null);
  const [editCourseName, setEditCourseName] = useState('');
  const [editBatchNumber, setEditBatchNumber] = useState('');
  const [editTaggedAssistant, setEditTaggedAssistant] = useState('');
  const [editCourseStatus, setEditCourseStatus] = useState<'Active' | 'Upcoming' | 'Completed'>('Active');
  const [deletingCourse, setDeletingCourse] = useState<CourseRecord | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [assts, crs] = await Promise.all([listAssistants(), listAllCourses()]);
      setAssistants(assts);
      setCourses(crs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getAssistantName = (email: string) => {
    const clean = (email || '').trim().toLowerCase();
    return assistants.find((a) => a.email.toLowerCase() === clean)?.name || email || 'Unassigned';
  };

  const handleAddAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = toTitleCaseWords(assistantName.trim());
    const cleanEmail = assistantEmail.trim().toLowerCase();
    if (!cleanName || !isValidGoogleEmail(cleanEmail)) {
      showToast('Please enter a valid Name and Google email.', 'error');
      return;
    }
    await createAssistant(cleanName, cleanEmail);
    setAssistantName('');
    setAssistantEmail('');
    await loadData();
    showToast(`Added ${cleanName} (${cleanEmail}) as Assistant.`, 'success');
  };

  const handleConfirmEditAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAssistant) return;
    const cleanName = toTitleCaseWords(editAssistantName.trim());
    if (!cleanName) return;
    await updateAssistant(editingAssistant.email, {
      name: cleanName,
      status: editAssistantStatus,
    });
    setEditingAssistant(null);
    await loadData();
    showToast(`Updated ${cleanName}.`, 'success');
  };

  const handleConfirmDeleteAssistant = async () => {
    if (!deletingAssistant) return;
    await deleteAssistant(deletingAssistant.email);
    const name = deletingAssistant.name;
    setDeletingAssistant(null);
    await loadData();
    showToast(`Removed ${name}.`, 'info');
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = toTitleCaseWords(courseName.trim());
    const cleanBatch = batchNumber.replace(/[^0-9]/g, '');
    const cleanTag = taggedAssistantEmail.trim().toLowerCase();
    if (!cleanName || !cleanBatch || !cleanTag) {
      showToast('Please enter Course Name, Batch #, and select a Tag Assistant.', 'error');
      return;
    }
    await createCourse({
      name: cleanName,
      batchNumber: cleanBatch,
      taggedAssistantEmail: cleanTag,
    });
    setCourseName('');
    setBatchNumber('');
    setTaggedAssistantEmail('');
    await loadData();
    showToast(`Added ${cleanName} (Batch ${cleanBatch}).`, 'success');
  };

  const handleConfirmEditCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    const cleanName = toTitleCaseWords(editCourseName.trim());
    const cleanBatch = editBatchNumber.replace(/[^0-9]/g, '');
    const cleanTag = editTaggedAssistant.trim().toLowerCase();
    if (!cleanName || !cleanBatch || !cleanTag) {
      showToast('Please enter Course Name, Batch #, and Tag Assistant.', 'error');
      return;
    }
    await updateCourseAdminFields(editingCourse.id, {
      name: cleanName,
      batchNumber: cleanBatch,
      taggedAssistantEmail: cleanTag,
      status: editCourseStatus,
    });
    setEditingCourse(null);
    await loadData();
    showToast(`Updated ${cleanName} (Batch ${cleanBatch}).`, 'success');
  };

  const handleConfirmDeleteCourse = async () => {
    if (!deletingCourse) return;
    await deleteCourse(deletingCourse.id);
    const label = `${deletingCourse.name} (Batch ${deletingCourse.batchNumber})`;
    setDeletingCourse(null);
    await loadData();
    showToast(`Deleted ${label}.`, 'info');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
        <div className="border-b border-slate-200 pb-4 space-y-3.5">
          <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545] tracking-tight flex items-center gap-2.5">
            <Settings className="w-6 h-6 sm:w-7 sm:h-7 text-teal-600 shrink-0" />
            <span>Settings</span>
          </h3>

          <div className="inline-flex flex-wrap items-center rounded-xl bg-slate-100 p-1 border border-slate-200 gap-0.5">
            <button
              type="button"
              onClick={() => setTab('assistants')}
              className={`min-h-[40px] px-5 sm:px-6 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                tab === 'assistants'
                  ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Assistants
            </button>
            <button
              type="button"
              onClick={() => setTab('courses')}
              className={`min-h-[40px] px-5 sm:px-6 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                tab === 'courses'
                  ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Courses
            </button>
          </div>
        </div>

        {tab === 'assistants' ? (
          <div className="space-y-3.5">
            <form
              onSubmit={handleAddAssistant}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-end"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={assistantName}
                  onChange={(e) => setAssistantName(toTitleCaseWords(e.target.value))}
                  placeholder="First & Last Name"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white capitalize"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Gmail</label>
                <input
                  type="email"
                  required
                  value={assistantEmail}
                  onChange={(e) => setAssistantEmail(e.target.value)}
                  placeholder="assistant@gmail.com"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                />
              </div>
              <button
                type="submit"
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold shadow"
              >
                Add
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
                          Loading assistants...
                        </td>
                      </tr>
                    ) : assistants.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                          No Course Assistants added yet.
                        </td>
                      </tr>
                    ) : (
                      assistants.map((u) => (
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
                                  setEditingAssistant(u);
                                  setEditAssistantName(u.name);
                                  setEditAssistantStatus(u.status);
                                }}
                                title="Edit Assistant"
                                className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition inline-flex items-center justify-center"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingAssistant(u)}
                                title="Delete Assistant"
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
          <div className="space-y-3.5">
            <form
              onSubmit={handleAddCourse}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-[1fr_92px_210px_auto] gap-2.5 items-start"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Course Name</label>
                <textarea
                  rows={2}
                  required
                  value={courseName}
                  onChange={(e) => setCourseName(toTitleCaseWords(e.target.value))}
                  placeholder="e.g., Jal Jeevan Mission & Rural Water Supply"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white capitalize resize-none leading-snug"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Batch #</label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={4}
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="17"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm bg-white text-center font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tag Assistant <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  disabled={assistants.length === 0}
                  value={taggedAssistantEmail}
                  onChange={(e) => setTaggedAssistantEmail(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {assistants.length === 0 ? (
                    <option value="">Add Assistant first</option>
                  ) : (
                    <>
                      <option value="">-- Select Assistant --</option>
                      {assistants.map((a) => (
                        <option key={a.email} value={a.email}>
                          {a.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
              <div className="sm:pt-5">
                <button
                  type="submit"
                  disabled={assistants.length === 0}
                  className="min-h-[36px] px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-extrabold shadow"
                >
                  Add
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                      <th className="py-2 px-3">Course Name</th>
                      <th className="py-2 px-2.5">Batch #</th>
                      <th className="py-2 px-2.5">Tagged Assistant</th>
                      <th className="py-2 px-2.5">Status</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {courses.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                          No courses added yet.
                        </td>
                      </tr>
                    ) : (
                      courses.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 font-bold text-slate-900">{c.name}</td>
                          <td className="py-2 px-2.5 text-slate-700 font-semibold tabular-nums">
                            Batch {c.batchNumber}
                          </td>
                          <td className="py-2 px-2.5 text-slate-700 font-medium">
                            {getAssistantName(c.taggedAssistantEmail)}
                          </td>
                          <td className="py-2 px-2.5">
                            <span
                              className={`text-xs font-bold ${
                                c.status === 'Active'
                                  ? 'text-emerald-700'
                                  : c.status === 'Upcoming'
                                    ? 'text-amber-700'
                                    : 'text-slate-600'
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCourse(c);
                                  setEditCourseName(c.name);
                                  setEditBatchNumber(c.batchNumber);
                                  setEditTaggedAssistant(c.taggedAssistantEmail);
                                  setEditCourseStatus(c.status);
                                }}
                                title="Edit Course"
                                className="min-h-[32px] min-w-[32px] p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition inline-flex items-center justify-center"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingCourse(c)}
                                title="Delete Course"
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

      {/* Edit Assistant Modal */}
      {editingAssistant && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0B2545] text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Edit Assistant</h4>
              <button
                type="button"
                onClick={() => setEditingAssistant(null)}
                className="text-blue-200 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmEditAssistant} className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={editAssistantName}
                  onChange={(e) => setEditAssistantName(toTitleCaseWords(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Gmail</label>
                <input
                  type="email"
                  disabled
                  value={editingAssistant.email}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={editAssistantStatus}
                  onChange={(e) => setEditAssistantStatus(e.target.value as 'Active' | 'Suspended')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingAssistant(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Assistant Modal */}
      {deletingAssistant && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-rose-700 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Confirm Deletion</h4>
              <button
                type="button"
                onClick={() => setDeletingAssistant(null)}
                className="text-rose-100 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <p className="text-slate-700 leading-relaxed">
                Are you sure you want to remove <strong>{deletingAssistant.name}</strong> (
                <span className="font-mono text-xs">{deletingAssistant.email}</span>)?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingAssistant(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteAssistant}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Course Modal */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-[#0B2545] text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Edit Course</h4>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="text-blue-200 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmEditCourse} className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Course Name</label>
                <textarea
                  rows={2}
                  required
                  value={editCourseName}
                  onChange={(e) => setEditCourseName(toTitleCaseWords(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm capitalize resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Batch #</label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={4}
                  value={editBatchNumber}
                  onChange={(e) => setEditBatchNumber(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tag Assistant <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={editTaggedAssistant}
                  onChange={(e) => setEditTaggedAssistant(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  {assistants.map((a) => (
                    <option key={a.email} value={a.email}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={editCourseStatus}
                  onChange={(e) =>
                    setEditCourseStatus(e.target.value as 'Active' | 'Upcoming' | 'Completed')
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  <option value="Active">Active</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Course Modal */}
      {deletingCourse && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-rose-700 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="font-extrabold text-sm">Confirm Course Deletion</h4>
              <button
                type="button"
                onClick={() => setDeletingCourse(null)}
                className="text-rose-100 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <p className="text-slate-700 leading-relaxed">
                Are you sure you want to delete <strong>{deletingCourse.name}</strong> (Batch{' '}
                {deletingCourse.batchNumber})?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingCourse(null)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteCourse}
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
