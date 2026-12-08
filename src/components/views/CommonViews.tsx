import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, Download, KeyRound, RotateCcw, Search, ShieldCheck, User } from 'lucide-react';
import { getStatusLabel, ROLE_DEFINITIONS } from '../../config/roles';
import { useDmrs } from '../../context/DmrsContext';
import { ManuscriptTable } from '../shared/ManuscriptTable';

export const SearchAndReportsView: React.FC = () => {
  const { visibleManuscripts, currentUser } = useDmrs();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');

  const departments = useMemo(
    () => Array.from(new Set(visibleManuscripts.map((m) => m.department))),
    [visibleManuscripts]
  );

  const statuses = useMemo(
    () => Array.from(new Set(visibleManuscripts.map((m) => m.currentStatus))),
    [visibleManuscripts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleManuscripts.filter((m) => {
      if (statusFilter !== 'ALL' && m.currentStatus !== statusFilter) return false;
      if (deptFilter !== 'ALL' && m.department !== deptFilter) return false;
      if (!q) return true;
      return (
        m.referenceNumber.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.primaryAuthorName.toLowerCase().includes(q) ||
        m.coAuthors.some((ca) => ca.name.toLowerCase().includes(q)) ||
        m.department.toLowerCase().includes(q) ||
        m.language.toLowerCase().includes(q) ||
        m.currentStage.toLowerCase().includes(q) ||
        m.pendingWithLabel.toLowerCase().includes(q)
      );
    });
  }, [visibleManuscripts, query, statusFilter, deptFilter]);

  const reportSummary = useMemo(() => {
    const total = visibleManuscripts.length;
    const awaitingCorrection = visibleManuscripts.filter(
      (m) =>
        m.currentStatus === 'CORRECTION_REQUIRED' ||
        m.currentStatus === 'PLAGIARISM_CORRECTION_REQUIRED'
    ).length;
    const underArc = visibleManuscripts.filter((m) => m.currentStatus.startsWith('ARC_')).length;
    const underIrec = visibleManuscripts.filter((m) => m.currentStatus.startsWith('IREC_')).length;
    const awaitingDirector = visibleManuscripts.filter(
      (m) => m.currentStatus === 'DIRECTOR_APPROVAL_PENDING'
    ).length;
    const completed = visibleManuscripts.filter((m) => m.currentStatus === 'COMPLETED').length;
    return { total, awaitingCorrection, underArc, underIrec, awaitingDirector, completed };
  }, [visibleManuscripts]);

  if (!currentUser) return null;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900">
            Search & Institutional Reporting
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Search by Manuscript ID, title, author, co-author, department, language, or stage. Reports respect {ROLE_DEFINITIONS[currentUser.role].label} RBAC boundaries.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, title, author, co-author, department..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Statuses</option>
            {statuses.map((st) => (
              <option key={st} value={st}>
                {getStatusLabel(st)}
              </option>
            ))}
          </select>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* Summary Report Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-[11px] text-slate-500">Accessible Total</div>
            <div className="font-mono text-lg font-semibold tabular-nums text-slate-900">
              {reportSummary.total}
            </div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-[11px] text-slate-500">Awaiting Correction</div>
            <div className="font-mono text-lg font-semibold tabular-nums text-red-700">
              {reportSummary.awaitingCorrection}
            </div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-[11px] text-slate-500">Under ARC Review</div>
            <div className="font-mono text-lg font-semibold tabular-nums text-slate-900">
              {reportSummary.underArc}
            </div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-[11px] text-slate-500">Under IREC Review</div>
            <div className="font-mono text-lg font-semibold tabular-nums text-slate-900">
              {reportSummary.underIrec}
            </div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-[11px] text-slate-500">Director Pending</div>
            <div className="font-mono text-lg font-semibold tabular-nums text-amber-700">
              {reportSummary.awaitingDirector}
            </div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="text-[11px] text-slate-500">Completed</div>
            <div className="font-mono text-lg font-semibold tabular-nums text-emerald-700">
              {reportSummary.completed}
            </div>
          </div>
        </div>
      </section>

      <ManuscriptTable
        title="Search Results"
        subtitle={`${filtered.length} manuscript(s) matching current criteria`}
        manuscripts={filtered}
      />
    </div>
  );
};

export const NotificationsView: React.FC = () => {
  const { notifications, markNotificationRead, markAllNotificationsRead, openManuscript } =
    useDmrs();

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900">
            Workflow Notifications
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Role-scoped system alerts generated automatically on workflow transitions.
          </p>
        </div>
        {notifications.some((n) => !n.read) && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark All as Read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg">
          <Bell className="w-6 h-6 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-900">No notifications</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Notifications for your role will appear here when manuscripts move across stages.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.read ? 'bg-white' : 'bg-blue-50/40'
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {n.manuscriptRef}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{n.read ? 'Read' : 'Unread'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {n.createdAt.replace('T', ' ').slice(0, 16)}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">{n.title}</div>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="px-3 py-1.5 border border-slate-300 rounded-md text-xs text-slate-700 hover:bg-slate-50"
                  >
                    Mark Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    openManuscript(n.manuscriptId);
                  }}
                  className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-md text-xs font-medium"
                >
                  Open Manuscript
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ProfileView: React.FC = () => {
  const { currentUser, updateProfile, resetDemoData, downloadUsersExcel } = useDmrs();
  const [name, setName] = useState(currentUser?.name || '');
  const [department, setDepartment] = useState(currentUser?.department || '');
  const [designation, setDesignation] = useState(currentUser?.designation || '');
  const [msg, setMsg] = useState<string | null>(null);

  if (!currentUser) return null;
  const roleDef = ROLE_DEFINITIONS[currentUser.role];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateProfile({ name, department, designation });
    setMsg(res.message);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900">User Profile</h1>
            <p className="text-xs text-slate-500">
              @{currentUser.username} · {currentUser.email}
            </p>
          </div>
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            {msg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Designation</label>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
            >
              Save Profile Changes
            </button>
            {(currentUser.role === 'HRD_PERSONNEL' || currentUser.role === 'DIRECTOR') && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await downloadUsersExcel();
                    setMsg(res.message);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download dmrs_users.xlsx</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await resetDemoData();
                    setMsg('Demo registry data reset to initial baseline.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Demo Data</span>
                </button>
              </div>
            )}
          </div>
        </form>
      </section>

      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-slate-900">
          <ShieldCheck className="w-5 h-5 text-blue-700" />
          <h2 className="font-display text-base font-semibold">
            Assigned RBAC Policy: {roleDef.label}
          </h2>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">{roleDef.description}</p>
        <div>
          <div className="text-xs font-semibold text-slate-700 mb-2">
            Authorized Navigation Menus ({roleDef.menus.length})
          </div>
          <ul className="space-y-1 text-xs text-slate-600">
            {roleDef.menus.map((m) => (
              <li key={m} className="py-1 border-b border-slate-100 last:border-b-0">
                {m}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};

export const ChangePasswordView: React.FC = () => {
  const { changePassword } = useDmrs();
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) {
      setMsg({ ok: false, text: 'New password and confirmation do not match.' });
      return;
    }
    const res = await changePassword(currentPwd, newPwd);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    }
  };

  return (
    <div className="max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2.5">
        <KeyRound className="w-5 h-5 text-slate-700" />
        <h1 className="font-display text-xl font-semibold text-slate-900">Change Password</h1>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            msg.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {msg.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Current Password</label>
          <input
            type="password"
            required
            value={currentPwd}
            onChange={(e) => setCurrentPwd(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Confirm New Password
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={confirmPwd}
            onChange={(e) => setConfirmPwd(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
        >
          Update Password
        </button>
      </form>
    </div>
  );
};
