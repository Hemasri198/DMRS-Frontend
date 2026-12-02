/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { AuthPage } from './components/auth/AuthPage';
import { AppShell } from './components/layout/AppShell';
import { ManuscriptDetails } from './components/manuscript/ManuscriptDetails';
import { RoleWorkspaceRouter } from './components/views/RoleWorkspaceViews';
import { ROLE_DEFINITIONS } from './config/roles';
import { DmrsProvider, useDmrs } from './context/DmrsContext';

const DmrsApplicationContent: React.FC = () => {
  const {
    currentUser,
    selectedManuscriptId,
    manuscripts,
    canAccessManuscript,
    closeManuscript,
    activeMenu,
    hasMenuAccess,
    setActiveMenu,
  } = useDmrs();

  if (!currentUser) {
    return <AuthPage />;
  }

  const selectedMs = selectedManuscriptId
    ? manuscripts.find((m) => m.id === selectedManuscriptId)
    : null;

  const renderBody = () => {
    if (selectedMs) {
      if (!canAccessManuscript(currentUser, selectedMs)) {
        return (
          <div className="bg-white border border-red-200 rounded-xl p-8 max-w-xl mx-auto text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-red-700 mx-auto" />
            <h1 className="font-display text-lg font-semibold text-slate-900">
              403 · Access Restricted (RBAC)
            </h1>
            <p className="text-xs text-slate-600">
              {ROLE_DEFINITIONS[currentUser.role].label} ({currentUser.name}) is not authorized to
              view manuscript <span className="font-mono">{selectedMs.referenceNumber}</span>.
            </p>
            <button
              type="button"
              onClick={closeManuscript}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg"
            >
              Return to Dashboard
            </button>
          </div>
        );
      }
      return <ManuscriptDetails manuscript={selectedMs} />;
    }

    if (!hasMenuAccess(activeMenu)) {
      return (
        <div className="bg-white border border-red-200 rounded-xl p-8 max-w-xl mx-auto text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-red-700 mx-auto" />
          <h1 className="font-display text-lg font-semibold text-slate-900">
            403 · Unauthorized Menu Route (RBAC)
          </h1>
          <p className="text-xs text-slate-600">
            Your assigned role ({ROLE_DEFINITIONS[currentUser.role].label}) does not grant access to
            the "{activeMenu}" module.
          </p>
          <button
            type="button"
            onClick={() => setActiveMenu('Dashboard')}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg"
          >
            Return to Dashboard
          </button>
        </div>
      );
    }

    return <RoleWorkspaceRouter />;
  };

  return <AppShell>{renderBody()}</AppShell>;
};

export default function App() {
  return (
    <DmrsProvider>
      <DmrsApplicationContent />
    </DmrsProvider>
  );
}
