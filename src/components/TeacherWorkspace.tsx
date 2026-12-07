import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { listDoubtsForStaffOrTeacher, replyToStudentDoubt } from '../services/firestoreService';
import { StudentDoubt, ToastType } from '../types';

interface TeacherWorkspaceProps {
  user: User;
  showToast: (msg: string, type?: ToastType) => void;
}

export const TeacherWorkspace: React.FC<TeacherWorkspaceProps> = ({ user, showToast }) => {
  const [doubts, setDoubts] = useState<StudentDoubt[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'Open' | 'Resolved'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadDoubts = async () => {
    setLoading(true);
    try {
      const list = await listDoubtsForStaffOrTeacher();
      setDoubts(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoubts();
  }, []);

  const handleReplySubmit = async (e: React.FormEvent, doubtId: string) => {
    e.preventDefault();
    const replyText = (replyDrafts[doubtId] || '').trim();
    if (!replyText) return;
    await replyToStudentDoubt(
      doubtId,
      replyText,
      user.displayName || user.email || 'Course Faculty',
      user.email || ''
    );
    setReplyDrafts((prev) => ({ ...prev, [doubtId]: '' }));
    await loadDoubts();
    showToast('Published faculty response to learner doubt.', 'success');
  };

  const visibleDoubts =
    filter === 'all' ? doubts : doubts.filter((d) => d.status === filter);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-teal-700">Course Faculty Portal</div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2545] mt-0.5">
            Learner Doubts &amp; Academic Forum
          </h2>
        </div>

        <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200 gap-0.5">
          {(['all', 'Open', 'Resolved'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                filter === tab
                  ? 'bg-teal-50 text-[#0B2545] border border-teal-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'all' ? 'All Doubts' : tab}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Loading learner questions...
        </div>
      ) : visibleDoubts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No learner doubts in this view yet.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleDoubts.map((d) => (
            <div
              key={d.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-teal-700">
                    {d.courseName} · {d.moduleLabel}
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                    {d.studentName}{' '}
                    <span className="font-normal text-xs text-slate-500">({d.studentEmail})</span>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold ${
                    d.status === 'Resolved' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {d.status}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                {d.question}
              </p>

              {d.reply ? (
                <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 text-xs sm:text-sm text-slate-800">
                  <strong className="text-teal-900">
                    Faculty Response ({d.repliedBy || 'Faculty'}):
                  </strong>{' '}
                  {d.reply}
                </div>
              ) : (
                <form
                  onSubmit={(e) => handleReplySubmit(e, d.id)}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    required
                    value={replyDrafts[d.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                    }
                    placeholder="Type official faculty clarification..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0B2545] hover:bg-blue-900 text-white text-xs font-extrabold"
                  >
                    Post Reply
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
