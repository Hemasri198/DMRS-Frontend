import React from 'react';
import { getStatusLabel, IREC_STAGE_TITLES, ROLE_DEFINITIONS } from '../../config/roles';
import { useDmrs } from '../../context/DmrsContext';
import { Manuscript } from '../../types/dmrs';
import { ManuscriptTable } from '../shared/ManuscriptTable';
import { NewManuscriptForm, ResubmitManuscriptView, UploadDocumentsView } from './AuthorForms';
import {
  ChangePasswordView,
  NotificationsView,
  ProfileView,
  SearchAndReportsView,
} from './CommonViews';
import { RoleDashboard } from '../dashboard/RoleDashboard';

export const RoleWorkspaceRouter: React.FC = () => {
  const { currentUser, activeMenu, visibleManuscripts, openManuscript, setActiveMenu } = useDmrs();

  if (!currentUser) return null;

  // Common routes
  if (activeMenu === 'Dashboard') return <RoleDashboard />;
  if (activeMenu === 'Search') return <SearchAndReportsView />;
  if (activeMenu === 'Notifications') return <NotificationsView />;
  if (activeMenu === 'Profile') return <ProfileView />;
  if (activeMenu === 'Change Password') return <ChangePasswordView />;

  // Author specialized forms
  if (currentUser.role === 'AUTHOR') {
    if (activeMenu === 'New Manuscript') return <NewManuscriptForm />;
    if (activeMenu === 'Resubmit Manuscript') return <ResubmitManuscriptView />;
    if (activeMenu === 'Upload Documents') return <UploadDocumentsView />;
  }

  // Comments / Observations / History ledger view helper
  const renderCommentsAndHistoryLedger = (
    title: string,
    subtitle: string,
    items: Manuscript[]
  ) => {
    const entries = items.flatMap((ms) =>
      ms.history.map((h) => ({
        msId: ms.id,
        ref: ms.referenceNumber,
        msTitle: ms.title,
        ...h,
      }))
    );
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900">{title}</h1>
          <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
        </div>
        {entries.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">No entries recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {entries
              .slice()
              .reverse()
              .map((e) => (
                <div
                  key={e.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {e.ref}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{e.workflowStage}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {e.timestamp.replace('T', ' ').slice(0, 16)}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900 mt-0.5">{e.action}</div>
                    <p className="text-slate-600 mt-0.5">{e.comments}</p>
                    <div className="text-slate-500 mt-0.5">
                      By {e.userName} ({ROLE_DEFINITIONS[e.userRole].label}) ·{' '}
                      {getStatusLabel(e.previousStatus)} → {getStatusLabel(e.newStatus)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openManuscript(e.msId)}
                    className="px-3 py-1.5 border border-slate-300 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 self-start sm:self-center"
                  >
                    Open Dossier
                  </button>
                </div>
              ))}
          </div>
        )}
      </div>
    );
  };

  // Plagiarism History Ledger for DESIDOC/KC
  if (
    currentUser.role === 'DESIDOC_KC' &&
    (activeMenu === 'Plagiarism History' || activeMenu === 'Plagiarism Result')
  ) {
    const records = visibleManuscripts.flatMap((ms) =>
      ms.plagiarismHistory.map((p) => ({ ms, p }))
    );
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900">{activeMenu}</h1>
            <p className="text-xs text-slate-500 mt-1">
              Preserved plagiarism verification records (&lt; 15% prescribed threshold). Rechecks never overwrite earlier reports.
            </p>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4">Manuscript ID</th>
                  <th className="py-2.5 px-4">Version / Recheck</th>
                  <th className="py-2.5 px-4">Similarity %</th>
                  <th className="py-2.5 px-4">Outcome</th>
                  <th className="py-2.5 px-4">Certificate</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map(({ ms, p }) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                      {ms.referenceNumber}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">
                      v{p.versionNumber} · Check #{p.recheckNumber + 1}
                    </td>
                    <td
                      className={`py-2.5 px-4 font-mono font-semibold tabular-nums ${
                        p.similarityPercentage < 15 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {p.similarityPercentage}%
                    </td>
                    <td
                      className={`py-2.5 px-4 font-semibold ${
                        p.resultStatus === 'SATISFIED' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {p.resultStatus === 'SATISFIED' ? 'Satisfied (<15%)' : 'Flagged (>=15%)'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">
                      {p.certificateFilename}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openManuscript(ms.id)}
                        className="text-blue-700 hover:underline font-medium"
                      >
                        Open Dossier
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // IREC Stage 1-6 dedicated menu filters
  if (currentUser.role === 'IREC_COMMITTEE' && activeMenu.startsWith('Stage ')) {
    const match = activeMenu.match(/Stage (\d) Review/);
    const stageNum = (match ? Number(match[1]) : 1) as 1 | 2 | 3 | 4 | 5 | 6;
    const stageQueue = visibleManuscripts.filter(
      (m) => m.currentStatus === `IREC_STAGE_${stageNum}_PENDING`
    );
    return (
      <div className="space-y-4">
        <ManuscriptTable
          title={IREC_STAGE_TITLES[stageNum]}
          subtitle={`Manuscripts currently awaiting IREC Stage ${stageNum} evaluation`}
          manuscripts={stageQueue}
          actionLabel={`Perform Stage ${stageNum} Review`}
        />
      </div>
    );
  }

  // Review History / Comments menus
  if (
    activeMenu === 'Review History' ||
    activeMenu === 'Comments / Observations' ||
    activeMenu === 'Manuscript History' ||
    activeMenu === 'ARC History' ||
    activeMenu === 'Corrections / Comments'
  ) {
    return renderCommentsAndHistoryLedger(
      activeMenu,
      `Chronological workflow and review records visible to ${ROLE_DEFINITIONS[currentUser.role].label}.`,
      visibleManuscripts
    );
  }

  // Role-specific filtered queues
  const getMenuFilteredQueue = (): { title: string; subtitle: string; items: Manuscript[] } => {
    const role = currentUser.role;

    if (role === 'AUTHOR') {
      if (activeMenu === 'Correction Required') {
        return {
          title: 'Correction Required Manuscripts',
          subtitle: 'Manuscripts returned for revision or missing documents.',
          items: visibleManuscripts.filter(
            (m) =>
              m.currentStatus === 'CORRECTION_REQUIRED' ||
              m.currentStatus === 'PLAGIARISM_CORRECTION_REQUIRED'
          ),
        };
      }
      return {
        title: activeMenu,
        subtitle: 'Your submitted and co-authored manuscripts across all workflow stages.',
        items: visibleManuscripts,
      };
    }

    if (role === 'HRD_PERSONNEL') {
      const filters: Record<string, (m: Manuscript) => boolean> = {
        'New Submissions': (m) => m.currentStatus === 'SUBMITTED_TO_HRD',
        'Manuscript Verification': (m) =>
          m.currentStatus === 'SUBMITTED_TO_HRD' ||
          m.currentStatus === 'HRD_VERIFICATION_PENDING' ||
          m.currentStatus === 'HRD_VERIFICATION_IN_PROGRESS',
        'Hindi Cell': (m) => m.hindiCellRequired,
        'DESIDOC / KC': (m) =>
          m.currentStatus.startsWith('PLAGIARISM_') || m.plagiarismHistory.length > 0,
        'HRD Head': (m) =>
          m.currentStatus === 'HRD_HEAD_REVIEW_PENDING' || m.hrdHeadCompleted,
        ARC: (m) =>
          m.currentStatus.startsWith('ARC_') || m.arcReview.status !== 'NOT_STARTED',
        IREC: (m) =>
          m.currentStatus.startsWith('IREC_') ||
          m.irecStages.some((s) => s.status !== 'NOT_STARTED'),
        'Director Approval': (m) =>
          m.currentStatus === 'DIRECTOR_APPROVAL_PENDING' || m.currentStatus === 'APPROVED',
        'Correction / Resubmission': (m) =>
          m.currentStatus === 'CORRECTION_REQUIRED' ||
          m.currentStatus === 'PLAGIARISM_CORRECTION_REQUIRED' ||
          m.correctionCycle > 0,
        'Approval Communication': (m) =>
          m.currentStatus === 'APPROVED' || m.currentStatus === 'COMPLETED',
        'HRD Records': (m) => m.currentStatus === 'COMPLETED',
      };
      const fn = filters[activeMenu] || (() => true);
      return {
        title: `HRD · ${activeMenu}`,
        subtitle: 'Central HRD coordination view filtered for this operational queue.',
        items: visibleManuscripts.filter(fn),
      };
    }

    if (role === 'HRD_HEAD') {
      return {
        title: `HRD Head · ${activeMenu}`,
        subtitle: 'Manuscripts assigned to HRD Head checkpoint.',
        items:
          activeMenu === 'Pending Review' || activeMenu === 'Decision / Recommendation'
            ? visibleManuscripts.filter((m) => m.currentStatus === 'HRD_HEAD_REVIEW_PENDING')
            : visibleManuscripts,
      };
    }

    if (role === 'HINDI_CELL') {
      return {
        title: `Hindi Cell · ${activeMenu}`,
        subtitle: 'Conditional Hindi-language manuscripts and companion English versions.',
        items:
          activeMenu === 'Manuscript Review' || activeMenu === 'Submit Review'
            ? visibleManuscripts.filter(
                (m) =>
                  m.currentStatus === 'HINDI_CELL_PENDING' ||
                  m.currentStatus === 'HINDI_CELL_IN_PROGRESS'
              )
            : visibleManuscripts,
      };
    }

    if (role === 'DESIDOC_KC') {
      return {
        title: `DESIDOC / KC · ${activeMenu}`,
        subtitle: 'Plagiarism verification and < 15% similarity compliance queue.',
        items:
          activeMenu === 'Recheck'
            ? visibleManuscripts.filter(
                (m) =>
                  m.currentStatus === 'PLAGIARISM_CORRECTION_REQUIRED' ||
                  m.plagiarismHistory.length > 1
              )
            : activeMenu === 'Plagiarism Check' || activeMenu === 'Upload Report'
              ? visibleManuscripts.filter(
                  (m) =>
                    m.currentStatus === 'PLAGIARISM_CHECK_PENDING' ||
                    m.currentStatus === 'PLAGIARISM_CHECK_IN_PROGRESS'
                )
              : visibleManuscripts,
      };
    }

    if (role === 'ARC_MEMBER_SECRETARY') {
      return {
        title: `ARC Member Secretary · ${activeMenu}`,
        subtitle: 'Manage Subject Specialist assignments, review outcomes, and Chairman placement.',
        items:
          activeMenu === 'Put to Subject Specialist'
            ? visibleManuscripts.filter(
                (m) =>
                  m.currentStatus === 'ARC_MEMBER_SECRETARY_PENDING' &&
                  m.arcReview.status !== 'REVIEW_RECEIVED'
              )
            : activeMenu === 'Review Outcome' || activeMenu === 'Put to Chairman'
              ? visibleManuscripts.filter(
                  (m) =>
                    m.currentStatus === 'ARC_MEMBER_SECRETARY_PENDING' &&
                    m.arcReview.status === 'REVIEW_RECEIVED'
                )
              : visibleManuscripts,
      };
    }

    if (role === 'ARC_SUBJECT_SPECIALIST') {
      return {
        title: `ARC Subject Specialist · ${activeMenu}`,
        subtitle: 'Assigned technical review dossiers.',
        items:
          activeMenu === 'Assigned Manuscripts' ||
          activeMenu === 'Manuscript Review' ||
          activeMenu === 'Recommendation' ||
          activeMenu === 'Submit Review'
            ? visibleManuscripts.filter(
                (m) => m.currentStatus === 'ARC_SUBJECT_SPECIALIST_PENDING'
              )
            : visibleManuscripts,
      };
    }

    if (role === 'ARC_CHAIRMAN') {
      return {
        title: `ARC Chairman · ${activeMenu}`,
        subtitle: 'Manuscripts placed before the Chairman alongside Subject Specialist recommendations.',
        items:
          activeMenu === 'Pending ARC Approval' || activeMenu === 'Decision / Approval'
            ? visibleManuscripts.filter((m) => m.currentStatus === 'ARC_CHAIRMAN_PENDING')
            : visibleManuscripts,
      };
    }

    if (role === 'IREC_COMMITTEE') {
      return {
        title: `IREC Committee · ${activeMenu}`,
        subtitle: 'Six-stage Institutional Review & Ethics Committee workflow.',
        items:
          activeMenu === 'Correction Required'
            ? visibleManuscripts.filter((m) => m.currentStatus === 'CORRECTION_REQUIRED')
            : activeMenu === 'Resubmitted Manuscripts'
              ? visibleManuscripts.filter((m) => m.correctionCycle > 0)
              : activeMenu === 'Complete IREC Review'
                ? visibleManuscripts.filter((m) =>
                    m.irecStages.every((s) => s.status === 'COMPLETED')
                  )
                : visibleManuscripts,
      };
    }

    if (role === 'DIRECTOR') {
      return {
        title: `Director · ${activeMenu}`,
        subtitle: 'Final institutional approval queue for IREC-completed manuscripts.',
        items:
          activeMenu === 'Pending Approval' ||
          activeMenu === 'Final Review' ||
          activeMenu === 'Final Decision / Approval'
            ? visibleManuscripts.filter((m) => m.currentStatus === 'DIRECTOR_APPROVAL_PENDING')
            : visibleManuscripts,
      };
    }

    return { title: activeMenu, subtitle: '', items: visibleManuscripts };
  };

  const view = getMenuFilteredQueue();

  return (
    <ManuscriptTable
      title={view.title}
      subtitle={view.subtitle}
      manuscripts={view.items}
      emptyActionLabel={currentUser.role === 'AUTHOR' ? 'Submit New Manuscript' : 'Return to Dashboard'}
      onEmptyAction={() =>
        setActiveMenu(currentUser.role === 'AUTHOR' ? 'New Manuscript' : 'Dashboard')
      }
    />
  );
};
