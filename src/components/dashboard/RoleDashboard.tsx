import React from 'react';
import { ArrowRight, CheckCircle2, Clock, Download } from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { useDmrs } from '../../context/DmrsContext';
import { ManuscriptTable } from '../shared/ManuscriptTable';

interface DashboardCard {
  label: string;
  value: number;
  note: string;
  targetMenu?: string;
  tone?: 'default' | 'warning' | 'alert' | 'nominal';
}

export const RoleDashboard: React.FC = () => {
  const {
    currentUser,
    visibleManuscripts,
    setActiveMenu,
    openManuscript,
    notifications,
    downloadUsersExcel,
  } = useDmrs();

  if (!currentUser) return null;

  const roleDef = ROLE_DEFINITIONS[currentUser.role];
  const pendingForRole = visibleManuscripts.filter((m) => m.pendingWithRole === currentUser.role);

  const buildCards = (): DashboardCard[] => {
    switch (currentUser.role) {
      case 'AUTHOR': {
        const total = visibleManuscripts.length;
        const correction = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'CORRECTION_REQUIRED' ||
            m.currentStatus === 'PLAGIARISM_CORRECTION_REQUIRED'
        ).length;
        const completed = visibleManuscripts.filter(
          (m) => m.currentStatus === 'APPROVED' || m.currentStatus === 'COMPLETED'
        ).length;
        const underReview = total - correction - completed;
        return [
          {
            label: 'Total Submitted Manuscripts',
            value: total,
            note: 'Owned or co-authored records',
            targetMenu: 'My Manuscripts',
          },
          {
            label: 'Under Review',
            value: underReview,
            note: 'Active across HRD, ARC, IREC, or Director',
            targetMenu: 'Track Status',
            tone: 'default',
          },
          {
            label: 'Correction Required',
            value: correction,
            note: 'Awaiting revised version upload',
            targetMenu: 'Correction Required',
            tone: correction > 0 ? 'alert' : 'default',
          },
          {
            label: 'Approved / Completed',
            value: completed,
            note: 'Director approved & HRD archived',
            targetMenu: 'Review History',
            tone: 'nominal',
          },
        ];
      }

      case 'HRD_PERSONNEL': {
        const newSub = visibleManuscripts.filter(
          (m) => m.currentStatus === 'SUBMITTED_TO_HRD'
        ).length;
        const verifPending = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'SUBMITTED_TO_HRD' ||
            m.currentStatus === 'HRD_VERIFICATION_PENDING' ||
            m.currentStatus === 'HRD_VERIFICATION_IN_PROGRESS'
        ).length;
        const incomplete = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'CORRECTION_REQUIRED' &&
            m.resumeStageAfterCorrection === 'HRD Initial Verification'
        ).length;
        const hindiPending = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'HINDI_CELL_PENDING' ||
            m.currentStatus === 'HINDI_CELL_IN_PROGRESS'
        ).length;
        const plagPending = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'PLAGIARISM_CHECK_PENDING' ||
            m.currentStatus === 'PLAGIARISM_CHECK_IN_PROGRESS' ||
            m.currentStatus === 'PLAGIARISM_RESULT_RECEIVED'
        ).length;
        const plagCorr = visibleManuscripts.filter(
          (m) => m.currentStatus === 'PLAGIARISM_CORRECTION_REQUIRED'
        ).length;
        const hrdHeadPending = visibleManuscripts.filter(
          (m) => m.currentStatus === 'HRD_HEAD_REVIEW_PENDING'
        ).length;
        const arcProc = visibleManuscripts.filter(
          (m) => m.currentStatus.startsWith('ARC_')
        ).length;
        const irecProc = visibleManuscripts.filter(
          (m) => m.currentStatus.startsWith('IREC_')
        ).length;
        const dirPending = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'DIRECTOR_APPROVAL_PENDING' || m.currentStatus === 'APPROVED'
        ).length;
        const completed = visibleManuscripts.filter(
          (m) => m.currentStatus === 'COMPLETED'
        ).length;

        return [
          { label: 'New Submissions', value: newSub, note: 'Awaiting initial intake', targetMenu: 'New Submissions', tone: newSub > 0 ? 'warning' : 'default' },
          { label: 'Verification Pending', value: verifPending, note: 'Document & language check', targetMenu: 'Manuscript Verification' },
          { label: 'Incomplete Submissions', value: incomplete, note: 'Returned to Author', targetMenu: 'Correction / Resubmission', tone: incomplete > 0 ? 'alert' : 'default' },
          { label: 'Hindi Cell Pending', value: hindiPending, note: 'Conditional language check', targetMenu: 'Hindi Cell' },
          { label: 'Plagiarism Pending', value: plagPending, note: 'DESIDOC / KC queue & results', targetMenu: 'DESIDOC / KC' },
          { label: 'Plagiarism Correction Required', value: plagCorr, note: 'Similarity >= 15%', targetMenu: 'DESIDOC / KC', tone: plagCorr > 0 ? 'alert' : 'default' },
          { label: 'HRD Head Pending', value: hrdHeadPending, note: 'Supervisory checkpoint', targetMenu: 'HRD Head' },
          { label: 'ARC Processing', value: arcProc, note: 'Secretary / Specialist / Chair', targetMenu: 'ARC' },
          { label: 'IREC Processing', value: irecProc, note: 'Six-stage committee review', targetMenu: 'IREC' },
          { label: 'Director Approval Pending', value: dirPending, note: 'Final approval & post-approval', targetMenu: 'Director Approval', tone: dirPending > 0 ? 'warning' : 'default' },
          { label: 'Completed Manuscripts', value: completed, note: 'Officially archived records', targetMenu: 'HRD Records', tone: 'nominal' },
        ];
      }

      case 'HRD_HEAD': {
        const pending = visibleManuscripts.filter(
          (m) => m.currentStatus === 'HRD_HEAD_REVIEW_PENDING'
        ).length;
        const forwarded = visibleManuscripts.filter((m) => m.hrdHeadCompleted).length;
        const returned = visibleManuscripts.filter((m) =>
          m.history.some(
            (h) => h.userRole === 'HRD_HEAD' && h.action.toLowerCase().includes('return')
          )
        ).length;
        return [
          { label: 'Pending Review', value: pending, note: 'Awaiting HRD Head recommendation', targetMenu: 'Pending Review', tone: pending > 0 ? 'warning' : 'default' },
          { label: 'Reviewed & Forwarded', value: forwarded, note: 'Cleared to next workflow stage', targetMenu: 'Review History', tone: 'nominal' },
          { label: 'Returned for Action', value: returned, note: 'Sent back to HRD or Author', targetMenu: 'Forward / Return', tone: returned > 0 ? 'alert' : 'default' },
          { label: 'Total Assigned Dossiers', value: visibleManuscripts.length, note: 'All manuscripts touching HRD Head', targetMenu: 'Manuscript Details' },
        ];
      }

      case 'HINDI_CELL': {
        const pending = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'HINDI_CELL_PENDING' ||
            m.currentStatus === 'HINDI_CELL_IN_PROGRESS'
        ).length;
        const completed = visibleManuscripts.filter((m) => m.hindiCellCompleted).length;
        const returned = visibleManuscripts.filter((m) =>
          m.correctionRequests.some((c) => c.requestedByRole === 'HINDI_CELL')
        ).length;
        return [
          { label: 'Assigned Hindi Manuscripts', value: visibleManuscripts.length, note: 'Conditional Hindi-language queue', targetMenu: 'Assigned Manuscripts' },
          { label: 'Language Check Pending', value: pending, note: 'Spelling & terminology verification', targetMenu: 'Manuscript Review', tone: pending > 0 ? 'warning' : 'default' },
          { label: 'Completed Reviews', value: completed, note: 'Submitted back to workflow', targetMenu: 'Review History', tone: 'nominal' },
          { label: 'Corrections Requested', value: returned, note: 'Language revisions logged', targetMenu: 'Corrections / Comments' },
        ];
      }

      case 'DESIDOC_KC': {
        const pending = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'PLAGIARISM_CHECK_PENDING' ||
            m.currentStatus === 'PLAGIARISM_CHECK_IN_PROGRESS'
        ).length;
        const allChecks = visibleManuscripts.flatMap((m) => m.plagiarismHistory);
        const cleared = allChecks.filter((p) => p.similarityPercentage < 15).length;
        const flagged = allChecks.filter((p) => p.similarityPercentage >= 15).length;
        const rechecks = visibleManuscripts.filter((m) => m.plagiarismHistory.length > 1).length;
        return [
          { label: 'Assigned Plagiarism Queue', value: pending, note: 'Awaiting similarity check', targetMenu: 'Plagiarism Check', tone: pending > 0 ? 'warning' : 'default' },
          { label: 'Cleared (< 15% Similarity)', value: cleared, note: 'Satisfies institutional threshold', targetMenu: 'Plagiarism Result', tone: 'nominal' },
          { label: 'Flagged (>= 15% Similarity)', value: flagged, note: 'Returned for revision & recheck', targetMenu: 'Recheck', tone: flagged > 0 ? 'alert' : 'default' },
          { label: 'Multi-Recheck Dossiers', value: rechecks, note: 'Preserved recheck history', targetMenu: 'Plagiarism History' },
        ];
      }

      case 'ARC_MEMBER_SECRETARY': {
        const assignWait = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'ARC_MEMBER_SECRETARY_PENDING' &&
            m.arcReview.status !== 'REVIEW_RECEIVED'
        ).length;
        const withSpec = visibleManuscripts.filter(
          (m) => m.currentStatus === 'ARC_SUBJECT_SPECIALIST_PENDING'
        ).length;
        const outcomeRec = visibleManuscripts.filter(
          (m) =>
            m.currentStatus === 'ARC_MEMBER_SECRETARY_PENDING' &&
            m.arcReview.status === 'REVIEW_RECEIVED'
        ).length;
        const withChair = visibleManuscripts.filter(
          (m) => m.currentStatus === 'ARC_CHAIRMAN_PENDING'
        ).length;
        return [
          { label: 'Awaiting Specialist Assignment', value: assignWait, note: 'Assign Subject Specialist', targetMenu: 'Put to Subject Specialist', tone: assignWait > 0 ? 'warning' : 'default' },
          { label: 'With Subject Specialist', value: withSpec, note: 'Under technical evaluation', targetMenu: 'ARC Manuscripts' },
          { label: 'Specialist Outcome Received', value: outcomeRec, note: 'Ready to place or return', targetMenu: 'Review Outcome', tone: outcomeRec > 0 ? 'warning' : 'default' },
          { label: 'Placed Before Chairman', value: withChair, note: 'Awaiting Chairman decision', targetMenu: 'Put to Chairman', tone: 'nominal' },
        ];
      }

      case 'ARC_SUBJECT_SPECIALIST': {
        const assigned = visibleManuscripts.filter(
          (m) => m.currentStatus === 'ARC_SUBJECT_SPECIALIST_PENDING'
        ).length;
        const completed = visibleManuscripts.filter(
          (m) => m.arcReview.specialistSubmittedAt !== undefined
        ).length;
        const changesReq = visibleManuscripts.filter(
          (m) => m.arcReview.specialistRecommendation === 'CHANGES_REQUIRED'
        ).length;
        const noChanges = visibleManuscripts.filter(
          (m) => m.arcReview.specialistRecommendation === 'NO_CHANGES_REQUIRED'
        ).length;
        return [
          { label: 'Assigned for Review', value: assigned, note: 'Pending technical observations', targetMenu: 'Assigned Manuscripts', tone: assigned > 0 ? 'warning' : 'default' },
          { label: 'Reviews Submitted', value: completed, note: 'Sent to ARC Member Secretary', targetMenu: 'Review History' },
          { label: 'Changes Recommended', value: changesReq, note: 'Returned via Member Secretary', targetMenu: 'Recommendation', tone: changesReq > 0 ? 'alert' : 'default' },
          { label: 'No Changes Recommended', value: noChanges, note: 'Eligible for Chairman review', targetMenu: 'Review History', tone: 'nominal' },
        ];
      }

      case 'ARC_CHAIRMAN': {
        const pending = visibleManuscripts.filter(
          (m) => m.currentStatus === 'ARC_CHAIRMAN_PENDING'
        ).length;
        const approved = visibleManuscripts.filter(
          (m) => m.arcReview.chairmanDecision === 'APPROVED'
        ).length;
        const returned = visibleManuscripts.filter(
          (m) => m.arcReview.chairmanDecision === 'RETURNED_FOR_CORRECTION'
        ).length;
        return [
          { label: 'Pending ARC Approval', value: pending, note: 'Placed by Member Secretary', targetMenu: 'Pending ARC Approval', tone: pending > 0 ? 'warning' : 'default' },
          { label: 'ARC Approved', value: approved, note: 'Cleared to proceed to IREC', targetMenu: 'ARC History', tone: 'nominal' },
          { label: 'Returned for Revision', value: returned, note: 'Sent back for correction', targetMenu: 'Decision / Approval', tone: returned > 0 ? 'alert' : 'default' },
          { label: 'Total ARC Dossiers', value: visibleManuscripts.length, note: 'Visible committee records', targetMenu: 'ARC Review Details' },
        ];
      }

      case 'IREC_COMMITTEE': {
        const stage1to3 = visibleManuscripts.filter((m) =>
          ['IREC_STAGE_1_PENDING', 'IREC_STAGE_2_PENDING', 'IREC_STAGE_3_PENDING'].includes(
            m.currentStatus
          )
        ).length;
        const stage4to6 = visibleManuscripts.filter((m) =>
          ['IREC_STAGE_4_PENDING', 'IREC_STAGE_5_PENDING', 'IREC_STAGE_6_PENDING'].includes(
            m.currentStatus
          )
        ).length;
        const corr = visibleManuscripts.filter(
          (m) => m.currentStatus === 'CORRECTION_REQUIRED'
        ).length;
        const completed = visibleManuscripts.filter((m) =>
          m.irecStages.every((s) => s.status === 'COMPLETED')
        ).length;
        return [
          { label: 'Assigned to IREC', value: visibleManuscripts.length, note: 'All active & archived IREC papers', targetMenu: 'Assigned Manuscripts' },
          { label: 'Active in Stages 1–3', value: stage1to3, note: 'Screening, methodology & ethics', targetMenu: 'Stage 1 Review', tone: stage1to3 > 0 ? 'warning' : 'default' },
          { label: 'Active in Stages 4–6', value: stage4to6, note: 'Data, editorial & clearance', targetMenu: 'Stage 4 Review', tone: stage4to6 > 0 ? 'warning' : 'default' },
          { label: 'Correction Required', value: corr, note: 'Earlier stages remain preserved', targetMenu: 'Correction Required', tone: corr > 0 ? 'alert' : 'default' },
          { label: 'IREC Completed (6/6)', value: completed, note: 'Submitted to HRD for Director', targetMenu: 'Complete IREC Review', tone: 'nominal' },
        ];
      }

      case 'DIRECTOR': {
        const pending = visibleManuscripts.filter(
          (m) => m.currentStatus === 'DIRECTOR_APPROVAL_PENDING'
        ).length;
        const approved = visibleManuscripts.filter(
          (m) => m.directorApproval?.decision === 'APPROVED'
        ).length;
        const returned = visibleManuscripts.filter(
          (m) => m.directorApproval?.decision === 'RETURNED'
        ).length;
        return [
          { label: 'Pending Final Approval', value: pending, note: 'IREC 6-stage completed dossiers', targetMenu: 'Pending Approval', tone: pending > 0 ? 'warning' : 'default' },
          { label: 'Final Approval Granted', value: approved, note: 'Signed & routed to HRD archival', targetMenu: 'Review History', tone: 'nominal' },
          { label: 'Returned for Re-exam', value: returned, note: 'Sent back to IREC', targetMenu: 'Final Decision / Approval' },
          { label: 'Total Institutional Registry', value: visibleManuscripts.length, note: 'End-to-end oversight', targetMenu: 'Manuscript Details' },
        ];
      }
    }
  };

  const cards = buildCards();

  return (
    <div className="space-y-6">
      {/* Role Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-blue-700">{roleDef.departmentScope}</p>
          <h1 className="font-display text-2xl font-semibold text-slate-900 mt-0.5">
            {roleDef.label} Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">{roleDef.description}</p>
        </div>

        <div className="flex items-center gap-6 text-xs text-slate-600 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
          <div>
            <div className="text-slate-500">Action Queue</div>
            <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {pendingForRole.length}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div>
            <div className="text-slate-500">Unread Alerts</div>
            <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {notifications.filter((n) => !n.read).length}
            </div>
          </div>
          {(currentUser.role === 'HRD_PERSONNEL' || currentUser.role === 'DIRECTOR') && (
            <>
              <div className="h-8 w-px bg-slate-200" />
              <button
                type="button"
                onClick={() => {
                  void downloadUsersExcel();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download dmrs_users.xlsx</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Role-Specific Dashboard KPI Cards */}
      <section aria-label="Role metrics">
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            cards.length > 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-4'
          } gap-4`}
        >
          {cards.map((card) => {
            const valueColor =
              card.tone === 'alert'
                ? 'text-red-700'
                : card.tone === 'warning'
                  ? 'text-amber-700'
                  : card.tone === 'nominal'
                    ? 'text-emerald-700'
                    : 'text-slate-900';

            return (
              <button
                key={card.label}
                type="button"
                onClick={() => card.targetMenu && setActiveMenu(card.targetMenu)}
                className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors flex flex-col justify-between"
              >
                <div className="text-xs font-medium text-slate-600">{card.label}</div>
                <div
                  className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${valueColor}`}
                >
                  {card.value}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate">{card.note}</span>
                  {card.targetMenu && (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pending Actions Requiring This Role's Attention */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Pending Actions Assigned to {roleDef.label}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Items currently awaiting your authorized workflow action.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-600 tabular-nums">
            {pendingForRole.length} Pending
          </span>
        </div>

        {pendingForRole.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">No pending items in your queue</p>
            <p className="text-xs text-slate-500 mt-0.5">
              All manuscripts currently assigned to {roleDef.label} have been processed.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {pendingForRole.map((ms) => (
              <div
                key={ms.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {ms.referenceNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ms.currentStage}</span>
                    <span aria-hidden="true">·</span>
                    <span>v{ms.currentVersion}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ms.language}</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-1 truncate">
                    {ms.title}
                  </div>
                  <div className="text-xs text-amber-800 mt-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Required action: {ms.pendingAction}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openManuscript(ms.id)}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Review & Act
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Role-Scoped Manuscript Table */}
      <ManuscriptTable
        title={`${roleDef.shortLabel} Manuscript Registry`}
        subtitle="Filtered strictly according to your Role-Based Access Control (RBAC) permissions."
        manuscripts={visibleManuscripts}
        emptyActionLabel={currentUser.role === 'AUTHOR' ? 'Submit New Manuscript' : undefined}
        onEmptyAction={
          currentUser.role === 'AUTHOR' ? () => setActiveMenu('New Manuscript') : undefined
        }
      />
    </div>
  );
};
