import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { ALL_ROLE_IDS, ROLE_DEFINITIONS } from '../../config/roles';
import { useDmrs } from '../../context/DmrsContext';
import { RoleId } from '../../types/dmrs';

export const AuthPage: React.FC = () => {
  const { login, signup, users } = useDmrs();
  const [mode, setMode] = useState<'login' | 'signup'>('login');

  // Login form state (username, email, password, selected role)
  const [loginUsername, setLoginUsername] = useState('dr_ananya');
  const [loginEmail, setLoginEmail] = useState('ananya.sharma@dmrs.gov.in');
  const [loginPassword, setLoginPassword] = useState('Password@123');
  const [loginRole, setLoginRole] = useState<RoleId>('AUTHOR');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Signup form state
  const [signupName, setSignupName] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupRole, setSignupRole] = useState<RoleId>('AUTHOR');
  const [signupDepartment, setSignupDepartment] = useState('');
  const [signupDesignation, setSignupDesignation] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = login({
      username: loginUsername,
      email: loginEmail,
      password: loginPassword,
      role: loginRole,
    });
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const handleSignupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (signupPassword !== signupConfirmPassword) {
      setFeedback({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    const res = signup({
      username: signupUsername,
      name: signupName,
      email: signupEmail,
      password: signupPassword,
      role: signupRole,
      department: signupDepartment,
      designation: signupDesignation,
    });
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const fillDemoAccount = (role: RoleId) => {
    const found = users.find((u) => u.role === role);
    if (!found) return;
    setMode('login');
    setLoginUsername(found.username);
    setLoginEmail(found.email);
    setLoginPassword(found.password);
    setLoginRole(found.role);
    setFeedback(null);
  };

  const activeRoleMeta = ROLE_DEFINITIONS[mode === 'login' ? loginRole : signupRole];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Institutional Top Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight text-slate-900">
              Digital Manuscript Review System
            </span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-600 whitespace-nowrap shrink-0">
            <span>Role-Based Access Control</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Ten Institutional Roles</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>End-to-End Lifecycle Registry</span>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Institutional Scope & Quick-Fill Demo Directory */}
        <section className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
            <p className="text-xs font-medium text-blue-700 tracking-wide mb-2">
              Institutional Manuscript Governance
            </p>
            <h1 className="font-display text-2xl lg:text-3xl font-semibold text-slate-900 tracking-tight leading-tight max-w-2xl">
              Centralized submission, review, and multi-committee approval portal
            </h1>
            <p className="mt-3 text-sm lg:text-base text-slate-600 leading-relaxed max-w-2xl">
              Authenticate with your assigned credentials and authorized role to access your
              dedicated workspace, pending manuscript actions, version history, and audit trail.
            </p>

            {/* Clean Workflow Sequence */}
            <div className="mt-6 pt-6 border-t border-slate-100">
              <h2 className="text-xs font-semibold text-slate-700 mb-3">
                Standard Manuscript Review Pipeline
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-700">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-slate-500 tabular-nums">01</div>
                  <div className="font-medium text-slate-900 mt-0.5">Author Submission</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-slate-500 tabular-nums">02</div>
                  <div className="font-medium text-slate-900 mt-0.5">HRD & Hindi Cell</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-slate-500 tabular-nums">03</div>
                  <div className="font-medium text-slate-900 mt-0.5">DESIDOC / KC (&lt; 15%)</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-slate-500 tabular-nums">04</div>
                  <div className="font-medium text-slate-900 mt-0.5">ARC (3 Committee Roles)</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-slate-500 tabular-nums">05</div>
                  <div className="font-medium text-slate-900 mt-0.5">IREC Six-Stage Review</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-slate-500 tabular-nums">06</div>
                  <div className="font-medium text-slate-900 mt-0.5">Director & HRD Archival</div>
                </div>
              </div>
            </div>
          </div>

          {/* Role Directory for Rapid Verification */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Authorized Role Accounts
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select any role below to populate its demo username, email, password, and role in the login form.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                10 Roles Active
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_ROLE_IDS.map((roleId) => {
                const def = ROLE_DEFINITIONS[roleId];
                const sampleUser = users.find((u) => u.role === roleId);
                const isSelected = mode === 'login' && loginRole === roleId;
                return (
                  <button
                    key={roleId}
                    type="button"
                    onClick={() => fillDemoAccount(roleId)}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {def.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">
                        {sampleUser?.username}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 truncate">
                      {sampleUser?.email} · {def.menus.length} role menus
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Column: Login & Sign Up Card */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
          {/* Segmented Auth Mode Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setFeedback(null);
              }}
              className={`py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setFeedback(null);
              }}
              className={`py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign Up
            </button>
          </div>

          {feedback && (
            <div
              role="alert"
              className={`mb-5 p-3.5 rounded-lg border text-sm ${
                feedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Role-Verified Sign In
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your username, institutional email, password, and assigned role.
                </p>
              </div>

              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="e.g. dr_ananya"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@dmrs.gov.in"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((s) => !s)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-role"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Selected Role
                </label>
                <select
                  id="login-role"
                  value={loginRole}
                  onChange={(e) => setLoginRole(e.target.value as RoleId)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                >
                  {ALL_ROLE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {ROLE_DEFINITIONS[id].label} — {ROLE_DEFINITIONS[id].departmentScope}
                    </option>
                  ))}
                </select>
              </div>

              {/* Active Role Scope Preview */}
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>RBAC Scope: {activeRoleMeta.label}</span>
                </div>
                <p className="leading-relaxed">{activeRoleMeta.description}</p>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>Sign In to {activeRoleMeta.shortLabel} Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignupSubmit} className="space-y-3.5">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Create DMRS Account
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Register a new user and bind their workspace to an authorized DMRS role.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="Dr. Aarav Verma"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="signup-username"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Username
                  </label>
                  <input
                    id="signup-username"
                    type="text"
                    required
                    value={signupUsername}
                    onChange={(e) => setSignupUsername(e.target.value)}
                    placeholder="aarav_verma"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Email Address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="aarav.verma@dmrs.gov.in"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-role"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Select Role
                </label>
                <select
                  id="signup-role"
                  value={signupRole}
                  onChange={(e) => setSignupRole(e.target.value as RoleId)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {ALL_ROLE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {ROLE_DEFINITIONS[id].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="signup-dept"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Department
                  </label>
                  <input
                    id="signup-dept"
                    type="text"
                    value={signupDepartment}
                    onChange={(e) => setSignupDepartment(e.target.value)}
                    placeholder="Research Division"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="signup-desig"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Designation
                  </label>
                  <input
                    id="signup-desig"
                    type="text"
                    value={signupDesignation}
                    onChange={(e) => setSignupDesignation(e.target.value)}
                    placeholder="Scientist D"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showSignupPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full pl-3 pr-9 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPassword((s) => !s)}
                      aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                    >
                      {showSignupPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="signup-confirm"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="signup-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={signupConfirmPassword}
                    onChange={(e) => setSignupConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  Registers under <strong>{activeRoleMeta.label}</strong> with role-isolated menus
                  and workflow permissions.
                </span>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>Register & Open {activeRoleMeta.shortLabel} Dashboard</span>
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
};
