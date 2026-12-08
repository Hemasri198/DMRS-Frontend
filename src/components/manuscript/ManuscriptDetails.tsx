import React, { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  FileText,
  Lock,
  X,
} from 'lucide-react';
import {
  getStatusLabel,
  getStatusTone,
  getToneClasses,
  ROLE_DEFINITIONS,
} from '../../config/roles';
import { useDmrs } from '../../context/DmrsContext';
import { DocumentRecord, Manuscript } from '../../types/dmrs';

interface CheckpointStep {
  key: string;
  label: string;
  state: 'COMPLETED' | 'ACTIVE' | 'PENDING' | 'SKIPPED' | 'CORRECTION';
}

function deriveCheckpoints(ms: Manuscript): CheckpointStep[] {
  const s = ms.currentStatus;
  const arcDone = ms.arcReview.chairmanDecision === 'APPROVED';
  const plagCleared = ms.plagiarismHistory.some((p) => p.similarityPercentage < 15);
  const hindiDone = ms.hindiCellCompleted;

  const isCompleted = s === 'COMPLETED';
  const isApproved = s === 'APPROVED' || isCompleted;
  const isDirector = s === 'DIRECTOR_APPROVAL_PENDING';

  const steps: CheckpointStep[] = [
    { key: 'sub', label: 'Author Submission', state: 'COMPLETED' },
    {
      key: 'hrd_v',
      label: 'HRD Verification',
      state:
        s === 'SUBMITTED_TO_HRD' ||
        s === 'HRD_VERIFICATION_PENDING' ||
        s === 'HRD_VERIFICATION_IN_PROGRESS'
          ? 'ACTIVE'
          : 'COMPLETED',
    },
    {
      key: 'hindi',
      label: 'Hindi Cell',
      state: !ms.hindiCellRequired
        ? 'SKIPPED'
        : hindiDone
          ? 'COMPLETED'
          : s === 'HINDI_CELL_PENDING' || s === 'HINDI_CELL_IN_PROGRESS'
            ? 'ACTIVE'
            : 'PENDING',
    },
    {
      key: 'plag',
      label: 'Plagiarism Check (< 15%)',
      state: plagCleared
        ? 'COMPLETED'
        : s === 'PLAGIARISM_CORRECTION_REQUIRED'
          ? 'CORRECTION'
          : s === 'PLAGIARISM_CHECK_PENDING' || s === 'PLAGIARISM_CHECK_IN_PROGRESS'
            ? 'ACTIVE'
            : 'PENDING',
    },
    {
      key: 'hrd_h',
      label: 'HRD Head',
      state: ms.hrdHeadCompleted
        ? 'COMPLETED'
        : s === 'HRD_HEAD_REVIEW_PENDING'
          ? 'ACTIVE'
          : 'PENDING',
    },
    {
      key: 'arc_ms',
      label: 'ARC Member Secretary',
      state:
        ms.arcReview.status === 'WITH_MEMBER_SECRETARY' ||
        ms.arcReview.status === 'REVIEW_RECEIVED' ||
        s === 'ARC_MEMBER_SECRETARY_PENDING'
          ? 'ACTIVE'
          : ms.arcReview.assignedSpecialistName || arcDone
            ? 'COMPLETED'
            : 'PENDING',
    },
    {
      key: 'arc_sp',
      label: 'ARC Subject Specialist',
      state:
        s === 'ARC_SUBJECT_SPECIALIST_PENDING'
          ? 'ACTIVE'
          : ms.arcReview.specialistRecommendation
            ? 'COMPLETED'
            : 'PENDING',
    },
    {
      key: 'arc_ch',
      label: 'ARC Chairman',
      state:
        s === 'ARC_CHAIRMAN_PENDING' ? 'ACTIVE' : arcDone ? 'COMPLETED' : 'PENDING',
    },
    ...ms.irecStages.map((st) => ({
      key: `irec_${st.stageNumber}`,
      label: `IREC Stage ${st.stageNumber}`,
      state:
        st.status === 'COMPLETED'
          ? ('COMPLETED' as const)
          : st.status === 'CORRECTION_REQUIRED'
            ? ('CORRECTION' as const)
            : st.status === 'PENDING'
              ? ('ACTIVE' as const)
              : ('PENDING' as const),
    })),
    {
      key: 'dir',
      label: 'Director Approval',
      state: isApproved ? 'COMPLETED' : isDirector ? 'ACTIVE' : 'PENDING',
    },
    {
      key: 'post',
      label: 'HRD Post-Approval',
      state: isCompleted ? 'COMPLETED' : s === 'APPROVED' ? 'ACTIVE' : 'PENDING',
    },
  ];

  return steps;
}

export const ManuscriptDetails: React.FC<{ manuscript: Manuscript }> = ({ manuscript }) => {
  const {
    currentUser,
    closeManuscript,
    hrdVerifySubmission,
    hrdForwardToDesidoc,
    hrdForwardToHrdHead,
    hrdForwardToArc,
    hrdForwardToIrec,
    hrdForwardToDirector,
    hrdCompletePostApproval,
    hrdHeadRecordDecision,
    hindiCellSubmitReview,
    desidocRecordPlagiarism,
    arcAssignSpecialist,
    arcSpecialistSubmitReview,
    arcSecretaryProcessOutcome,
    arcChairmanDecision,
    irecProcessStage,
    directorFinalDecision,
    resubmitCorrectedManuscript,
  } = useDmrs();

  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [actionMessage, setActionMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Action form states
  const [remarks, setRemarks] = useState('');
  const [observations, setObservations] = useState('');
  const [similarityPct, setSimilarityPct] = useState('9.5');
  const [certFilename, setCertFilename] = useState(
    `DESIDOC_Report_${manuscript.referenceNumber}_v${manuscript.currentVersion}.pdf`
  );
  const [specialistName, setSpecialistName] = useState('Dr. Arvind Mehta');
  const [archivalRef, setArchivalRef] = useState(
    `HRD-ARC-2026-${Math.floor(200 + Math.random() * 700)}`
  );
  const [resubmitFilename, setResubmitFilename] = useState(
    `${manuscript.referenceNumber}_Manuscript_v${manuscript.currentVersion + 1}.pdf`
  );

  if (!currentUser) return null;

  const checkpoints = deriveCheckpoints(manuscript);
  const toneClasses = getToneClasses(getStatusTone(manuscript.currentStatus));

  const runAction = async (fn: () => Promise<{ ok: boolean; message: string }>) => {
    const res = await fn();
    setActionMessage({ ok: res.ok, text: res.message });
    if (res.ok) {
      setRemarks('');
      setObservations('');
    }
  };

  const renderAuthorizedActionPanel = () => {
    const role = currentUser.role;
    const status = manuscript.currentStatus;

    // AUTHOR RESUBMISSION
    if (
      role === 'AUTHOR' &&
      (manuscript.primaryAuthorId === currentUser.id ||
        manuscript.primaryAuthorEmail.toLowerCase() === currentUser.email.toLowerCase()) &&
      (status === 'CORRECTION_REQUIRED' || status === 'PLAGIARISM_CORRECTION_REQUIRED')
    ) {
      return (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Uploading a corrected version creates <strong>Version {manuscript.currentVersion + 1}</strong> without
            overwriting earlier versions and resumes at{' '}
            <strong>{manuscript.resumeStageAfterCorrection || 'the requesting stage'}</strong>.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Corrected Manuscript File
            </label>
            <input
              type="text"
              value={resubmitFilename}
              onChange={(e) => setResubmitFilename(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Revision Summary / Response to Reviewer Comments
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Describe how each observation has been resolved..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              runAction(() =>
                resubmitCorrectedManuscript(manuscript.id, resubmitFilename, remarks)
              )
            }
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
          >
            Upload v{manuscript.currentVersion + 1} & Resubmit Manuscript
          </button>
        </div>
      );
    }

    // HRD PERSONNEL ACTIONS
    if (role === 'HRD_PERSONNEL') {
      if (
        status === 'SUBMITTED_TO_HRD' ||
        status === 'HRD_VERIFICATION_PENDING' ||
        status === 'HRD_VERIFICATION_IN_PROGRESS'
      ) {
        return (
          <div className="space-y-4">
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter HRD verification observations or missing document notes..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="flex flex-wrap gap-2.5">
              {manuscript.language === 'English' ? (
                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      hrdVerifySubmission(manuscript.id, 'COMPLETE_ENGLISH', remarks)
                    )
                  }
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
                >
                  Verify Complete & Forward to DESIDOC / KC
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      hrdVerifySubmission(manuscript.id, 'COMPLETE_HINDI', remarks)
                    )
                  }
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
                >
                  Verify Complete & Route to Hindi Cell
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  runAction(() => hrdVerifySubmission(manuscript.id, 'INCOMPLETE', remarks))
                }
                className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-medium rounded-lg"
              >
                Return Incomplete Submission to Author
              </button>
            </div>
          </div>
        );
      }

      if (status === 'PLAGIARISM_RESULT_RECEIVED') {
        return (
          <div className="space-y-4">
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="HRD routing remarks..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => runAction(() => hrdForwardToHrdHead(manuscript.id, remarks))}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
              >
                Forward to HRD Head Checkpoint
              </button>
              <button
                type="button"
                onClick={() => runAction(() => hrdForwardToArc(manuscript.id, remarks))}
                className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg"
              >
                Forward Directly to ARC
              </button>
            </div>
          </div>
        );
      }

      if (status === 'ARC_PENDING' && manuscript.arcReview.chairmanDecision === 'APPROVED') {
        return (
          <div className="space-y-3">
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Remarks for IREC Stage 1 initiation..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={() => runAction(() => hrdForwardToIrec(manuscript.id, remarks))}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
            >
              Forward ARC-Approved Manuscript to IREC (Stage 1)
            </button>
          </div>
        );
      }

      if (status === 'IREC_PENDING' && manuscript.irecStages.every((st) => st.status === 'COMPLETED')) {
        return (
          <div className="space-y-3">
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Remarks for Director final approval submission..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={() => runAction(() => hrdForwardToDirector(manuscript.id, remarks))}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
            >
              Forward to Director for Final Approval
            </button>
          </div>
        );
      }

      if (status === 'APPROVED') {
        return (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Official HRD Archival Reference Number
              </label>
              <input
                type="text"
                value={archivalRef}
                onChange={(e) => setArchivalRef(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Post-approval communication & archival notes..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={() =>
                runAction(() => hrdCompletePostApproval(manuscript.id, archivalRef, remarks))
              }
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg"
            >
              Communicate Approval & Mark Manuscript COMPLETED
            </button>
          </div>
        );
      }

      if (status === 'HINDI_CELL_PENDING' && manuscript.hindiCellCompleted) {
        return (
          <button
            type="button"
            onClick={() => runAction(() => hrdForwardToDesidoc(manuscript.id, remarks))}
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
          >
            Forward to DESIDOC / KC for Plagiarism Check
          </button>
        );
      }
    }

    // HRD HEAD ACTIONS
    if (role === 'HRD_HEAD' && status === 'HRD_HEAD_REVIEW_PENDING') {
      return (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Record HRD Head observations and recommendation..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                runAction(() => hrdHeadRecordDecision(manuscript.id, 'FORWARD_NEXT', remarks))
              }
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
            >
              Approve & Forward to ARC
            </button>
            <button
              type="button"
              onClick={() =>
                runAction(() => hrdHeadRecordDecision(manuscript.id, 'RETURN_TO_HRD', remarks))
              }
              className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg"
            >
              Return to HRD Personnel
            </button>
            <button
              type="button"
              onClick={() =>
                runAction(() => hrdHeadRecordDecision(manuscript.id, 'RETURN_TO_AUTHOR', remarks))
              }
              className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-medium rounded-lg"
            >
              Return to Author for Correction
            </button>
          </div>
        </div>
      );
    }

    // HINDI CELL ACTIONS
    if (role === 'HINDI_CELL' && (status === 'HINDI_CELL_PENDING' || status === 'HINDI_CELL_IN_PROGRESS')) {
      return (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Record Hindi spelling, grammar, and bilingual parity observations..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => runAction(() => hindiCellSubmitReview(manuscript.id, 'CLEARED', remarks))}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
            >
              Clear Hindi Check & Forward to DESIDOC / KC
            </button>
            <button
              type="button"
              onClick={() =>
                runAction(() => hindiCellSubmitReview(manuscript.id, 'CORRECTION_NEEDED', remarks))
              }
              className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-medium rounded-lg"
            >
              Request Hindi Language Corrections
            </button>
          </div>
        </div>
      );
    }

    // DESIDOC / KC ACTIONS
    if (
      role === 'DESIDOC_KC' &&
      (status === 'PLAGIARISM_CHECK_PENDING' || status === 'PLAGIARISM_CHECK_IN_PROGRESS')
    ) {
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Similarity Percentage (Threshold &lt; 15%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={similarityPct}
                onChange={(e) => setSimilarityPct(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Plagiarism Report / Certificate Filename
              </label>
              <input
                type="text"
                value={certFilename}
                onChange={(e) => setCertFilename(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <textarea
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Record plagiarism inspection notes..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="button"
            onClick={() =>
              runAction(() =>
                desidocRecordPlagiarism(
                  manuscript.id,
                  parseFloat(similarityPct),
                  certFilename,
                  remarks
                )
              )
            }
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
          >
            Record Similarity Result & Upload Report
          </button>
        </div>
      );
    }

    // ARC MEMBER SECRETARY
    if (role === 'ARC_MEMBER_SECRETARY' && status === 'ARC_MEMBER_SECRETARY_PENDING') {
      const specialistReviewed = manuscript.arcReview.status === 'REVIEW_RECEIVED';
      return (
        <div className="space-y-4">
          {!specialistReviewed ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Assign ARC Subject Specialist
                </label>
                <input
                  type="text"
                  value={specialistName}
                  onChange={(e) => setSpecialistName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Assignment instructions for Subject Specialist..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() =>
                  runAction(() => arcAssignSpecialist(manuscript.id, specialistName, remarks))
                }
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
              >
                Assign to Subject Specialist
              </button>
            </>
          ) : (
            <>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                <div>
                  <strong>Specialist Recommendation:</strong>{' '}
                  {manuscript.arcReview.specialistRecommendation?.replace(/_/g, ' ')}
                </div>
                <div className="mt-1">
                  <strong>Specialist Comments:</strong> {manuscript.arcReview.specialistComments}
                </div>
              </div>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Member Secretary forwarding or correction remarks..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      arcSecretaryProcessOutcome(manuscript.id, 'PUT_TO_CHAIRMAN', remarks)
                    )
                  }
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
                >
                  Place Before ARC Chairman
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runAction(() =>
                      arcSecretaryProcessOutcome(manuscript.id, 'RETURN_TO_AUTHOR', remarks)
                    )
                  }
                  className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-medium rounded-lg"
                >
                  Return to Author for Corrections
                </button>
              </div>
            </>
          )}
        </div>
      );
    }

    // ARC SUBJECT SPECIALIST
    if (role === 'ARC_SUBJECT_SPECIALIST' && status === 'ARC_SUBJECT_SPECIALIST_PENDING') {
      return (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Record technical evaluation, methodology comments, and observations..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                runAction(() =>
                  arcSpecialistSubmitReview(manuscript.id, 'NO_CHANGES_REQUIRED', remarks)
                )
              }
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
            >
              Recommend: No Changes Required
            </button>
            <button
              type="button"
              onClick={() =>
                runAction(() =>
                  arcSpecialistSubmitReview(manuscript.id, 'CHANGES_REQUIRED', remarks)
                )
              }
              className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium rounded-lg"
            >
              Recommend: Changes Required
            </button>
          </div>
        </div>
      );
    }

    // ARC CHAIRMAN
    if (role === 'ARC_CHAIRMAN' && status === 'ARC_CHAIRMAN_PENDING') {
      return (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Record ARC Chairman final committee remarks..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                runAction(() => arcChairmanDecision(manuscript.id, 'APPROVE_ARC', remarks))
              }
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg"
            >
              Approve ARC Stage (Proceed to IREC)
            </button>
            <button
              type="button"
              onClick={() =>
                runAction(() =>
                  arcChairmanDecision(manuscript.id, 'RETURN_FOR_CORRECTION', remarks)
                )
              }
              className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-medium rounded-lg"
            >
              Return for Corrections
            </button>
          </div>
        </div>
      );
    }

    // IREC COMMITTEE (6 STAGES)
    if (role === 'IREC_COMMITTEE' && status.startsWith('IREC_STAGE_')) {
      const stageMatch = status.match(/IREC_STAGE_(\d)_PENDING/);
      const stageNumber = (stageMatch ? Number(stageMatch[1]) : 1) as 1 | 2 | 3 | 4 | 5 | 6;
      const stageInfo = manuscript.irecStages.find((s) => s.stageNumber === stageNumber);

      return (
        <div className="space-y-3">
          <div className="text-xs font-semibold text-slate-900">
            Active Checkpoint: {stageInfo?.stageTitle}
          </div>
          <textarea
            rows={2}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Stage observations..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <textarea
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Stage review comments or correction instructions..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                runAction(() =>
                  irecProcessStage(
                    manuscript.id,
                    stageNumber,
                    'NO_CORRECTION_REQUIRED',
                    remarks,
                    observations
                  )
                )
              }
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg"
            >
              Complete Stage {stageNumber} (No Correction Required)
            </button>
            <button
              type="button"
              onClick={() =>
                runAction(() =>
                  irecProcessStage(
                    manuscript.id,
                    stageNumber,
                    'CORRECTION_REQUIRED',
                    remarks,
                    observations
                  )
                )
              }
              className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-medium rounded-lg"
            >
              Request Correction (Return to Author)
            </button>
          </div>
        </div>
      );
    }

    // DIRECTOR FINAL APPROVAL
    if (role === 'DIRECTOR' && status === 'DIRECTOR_APPROVAL_PENDING') {
      return (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Record Director final approval order or remarks..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                runAction(() => directorFinalDecision(manuscript.id, 'APPROVE', remarks))
              }
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg"
            >
              Grant Final Institutional Approval
            </button>
            <button
              type="button"
              onClick={() =>
                runAction(() => directorFinalDecision(manuscript.id, 'RETURN', remarks))
              }
              className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-medium rounded-lg"
            >
              Return to IREC for Re-examination
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
        <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-800">RBAC Stage Guard:</span> No direct workflow
          transition is currently assigned to{' '}
          <strong>{ROLE_DEFINITIONS[currentUser.role].label}</strong> at status{' '}
          <strong>{getStatusLabel(manuscript.currentStatus)}</strong>. Currently pending with{' '}
          <strong>{manuscript.pendingWithLabel}</strong>.
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Return & Title Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <button
          type="button"
          onClick={closeManuscript}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Workspace</span>
        </button>

        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {manuscript.referenceNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span>{manuscript.manuscriptType}</span>
              <span aria-hidden="true">·</span>
              <span>{manuscript.language}</span>
              <span aria-hidden="true">·</span>
              <span>{manuscript.confidentialLevel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Version {manuscript.currentVersion}</span>
            </div>
            <h1 className="font-display text-xl lg:text-2xl font-semibold text-slate-900 mt-1.5 leading-snug">
              {manuscript.title}
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed max-w-4xl">
              {manuscript.abstract}
            </p>
          </div>

          <div className="shrink-0 bg-slate-50 border border-slate-200 rounded-lg p-4 min-w-[260px]">
            <div className="text-xs text-slate-500">Current Workflow Status</div>
            <div className={`text-sm font-semibold mt-0.5 ${toneClasses}`}>
              {getStatusLabel(manuscript.currentStatus)}
            </div>
            <div className="text-xs text-slate-600 mt-2">
              <span className="text-slate-500">Stage:</span> {manuscript.currentStage}
            </div>
            <div className="text-xs text-slate-600 mt-1">
              <span className="text-slate-500">Pending With:</span> {manuscript.pendingWithLabel}
            </div>
            <div className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
              <span className="font-sans text-slate-500">Updated:</span>{' '}
              {manuscript.lastUpdated.slice(0, 10)}
            </div>
          </div>
        </div>
      </div>

      {/* Role-Authorized Action Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Authorized Workflow Action ({ROLE_DEFINITIONS[currentUser.role].label})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pending action: {manuscript.pendingAction}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            Cycle {manuscript.correctionCycle}
          </span>
        </div>

        {actionMessage && (
          <div
            role="status"
            className={`mb-4 p-3 rounded-lg border text-xs ${
              actionMessage.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {actionMessage.text}
          </div>
        )}

        {renderAuthorizedActionPanel()}
      </section>

      {/* C. 16-Checkpoint Workflow Progress */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          End-to-End Workflow Progress (Including Conditional Hindi Cell & Six IREC Stages)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {checkpoints.map((cp, index) => {
            const stateStyle =
              cp.state === 'COMPLETED'
                ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                : cp.state === 'ACTIVE'
                  ? 'border-blue-600 bg-blue-50 text-blue-900'
                  : cp.state === 'CORRECTION'
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : cp.state === 'SKIPPED'
                      ? 'border-slate-200 bg-slate-50 text-slate-400'
                      : 'border-slate-200 bg-white text-slate-600';
            return (
              <div key={cp.key} className={`p-2.5 rounded-lg border text-xs ${stateStyle}`}>
                <div className="font-mono text-[11px] tabular-nums opacity-75">
                  {String(index + 1).padStart(2, '0')}
                </div>
                <div className="font-medium mt-0.5 leading-snug">{cp.label}</div>
                <div className="text-[11px] mt-1 font-semibold">
                  {cp.state === 'COMPLETED'
                    ? 'Completed'
                    : cp.state === 'ACTIVE'
                      ? 'In Progress'
                      : cp.state === 'CORRECTION'
                        ? 'Correction'
                        : cp.state === 'SKIPPED'
                          ? 'Skipped'
                          : 'Queued'}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* A & B: Manuscript Metadata + Co-Authors */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Manuscript & Authorship Information
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
            <div>
              <dt className="text-slate-500">Primary Author</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{manuscript.primaryAuthorName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Author Email</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{manuscript.primaryAuthorEmail}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Department</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{manuscript.department}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Submission Date</dt>
              <dd className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                {manuscript.submissionDate}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Keywords</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {manuscript.keywords.join(', ') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Archival Reference</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5">
                {manuscript.archivalReference || 'Pending Completion'}
              </dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Linked Co-Authors ({manuscript.coAuthors.length})
            </h3>
            {manuscript.coAuthors.length === 0 ? (
              <p className="text-xs text-slate-500">Single-author manuscript.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {manuscript.coAuthors.map((ca) => (
                  <div key={ca.id} className="p-2.5 text-xs flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900">
                        #{ca.authorOrder} {ca.name}
                      </span>
                      <span className="text-slate-500"> · {ca.designation} · {ca.department}</span>
                    </div>
                    <span className="text-emerald-700 font-medium">
                      {ca.declarationVerified ? 'Declaration Verified' : 'Pending Verification'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* D: Documents & Preserved Versions */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Documents & Version History
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {manuscript.versions.length} Version(s) Preserved
            </span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-72 overflow-y-auto">
            {manuscript.documents.map((doc) => (
              <div
                key={doc.id}
                className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">{doc.label}</div>
                    <div className="text-slate-500 truncate mt-0.5">
                      {doc.filename} · v{doc.versionNumber} · {doc.fileSizeKb} KB · {doc.status}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Plagiarism, ARC & IREC 6-Stage Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Plagiarism & ARC */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
              DESIDOC / KC Plagiarism History (&lt; 15% Policy)
            </h2>
            {manuscript.plagiarismHistory.length === 0 ? (
              <p className="text-xs text-slate-500">No plagiarism check recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {manuscript.plagiarismHistory.map((p) => (
                  <div key={p.id} className="p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        Check #{p.recheckNumber + 1} · v{p.versionNumber} · {p.similarityPercentage}%
                      </span>
                      <span
                        className={`font-semibold ${
                          p.resultStatus === 'SATISFIED' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {p.resultStatus === 'SATISFIED' ? 'Satisfied (<15%)' : 'Flagged (>=15%)'}
                      </span>
                    </div>
                    <p className="text-slate-600">{p.remarks}</p>
                    <div className="text-slate-500">
                      {p.checkedBy} · {p.certificateFilename}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
              ARC Committee Record (3 Roles)
            </h2>
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="text-slate-500">Member Secretary</dt>
                <dd className="font-medium text-slate-900">
                  {manuscript.arcReview.memberSecretaryName || 'Not yet assigned'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Subject Specialist & Recommendation</dt>
                <dd className="font-medium text-slate-900">
                  {manuscript.arcReview.assignedSpecialistName || 'Unassigned'}
                  {manuscript.arcReview.specialistRecommendation
                    ? ` · ${manuscript.arcReview.specialistRecommendation.replace(/_/g, ' ')}`
                    : ''}
                </dd>
                {manuscript.arcReview.specialistComments && (
                  <p className="text-slate-600 mt-0.5">{manuscript.arcReview.specialistComments}</p>
                )}
              </div>
              <div>
                <dt className="text-slate-500">ARC Chairman Decision</dt>
                <dd className="font-medium text-slate-900">
                  {manuscript.arcReview.chairmanDecision || 'Pending Chairman Decision'}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* IREC Six-Stage Matrix */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
            IREC Six-Stage Review Matrix
          </h2>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {manuscript.irecStages.map((st) => (
              <div key={st.stageNumber} className="p-3 text-xs flex items-start justify-between gap-4">
                <div>
                  <div className="font-semibold text-slate-900">{st.stageTitle}</div>
                  <div className="text-slate-600 mt-0.5">
                    {st.comments || 'Awaiting stage review.'}
                  </div>
                  {st.assignedReviewer && (
                    <div className="text-slate-500 mt-0.5">
                      Reviewer: {st.assignedReviewer}
                      {st.reviewDate ? ` · Reviewed ${st.reviewDate}` : ''}
                    </div>
                  )}
                </div>
                <span
                  className={`font-semibold shrink-0 ${
                    st.status === 'COMPLETED'
                      ? 'text-emerald-700'
                      : st.status === 'CORRECTION_REQUIRED'
                        ? 'text-red-700'
                        : st.status === 'PENDING'
                          ? 'text-amber-700'
                          : 'text-slate-400'
                  }`}
                >
                  {st.status === 'COMPLETED'
                    ? 'Completed'
                    : st.status === 'CORRECTION_REQUIRED'
                      ? 'Correction Req.'
                      : st.status === 'PENDING'
                        ? 'Active'
                        : 'Not Started'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Chronological Review History & Immutable Audit Log */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Chronological Review History & Audit Trail
        </h2>
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {manuscript.history
            .slice()
            .reverse()
            .map((h) => (
              <div key={h.id} className="p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">{h.action}</div>
                  <div className="text-slate-600 mt-0.5">{h.comments}</div>
                  <div className="text-slate-500 mt-0.5">
                    {h.userName} ({ROLE_DEFINITIONS[h.userRole].label}) · {h.workflowStage} ·{' '}
                    {getStatusLabel(h.previousStatus)} → {getStatusLabel(h.newStatus)}
                  </div>
                </div>
                <div className="font-mono text-slate-500 tabular-nums shrink-0">
                  {h.timestamp.replace('T', ' ').slice(0, 16)}
                </div>
              </div>
            ))}
        </div>
      </section>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {previewDoc.label}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">{previewDoc.filename}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 space-y-2">
              <div>
                <strong>Manuscript ID:</strong> {manuscript.referenceNumber}
              </div>
              <div>
                <strong>Document Type:</strong> {previewDoc.documentType.replace(/_/g, ' ')}
              </div>
              <div>
                <strong>Uploaded By:</strong> {previewDoc.uploadedBy} (
                {ROLE_DEFINITIONS[previewDoc.uploadedByRole].label})
              </div>
              <div>
                <strong>Version:</strong> v{previewDoc.versionNumber} ·{' '}
                <strong>Size:</strong> {previewDoc.fileSizeKb} KB
              </div>
              <div>
                <strong>Status:</strong> {previewDoc.status}
              </div>
              <p className="pt-2 border-t border-slate-200 text-slate-600">
                Authorized document preview verified via RBAC policy for{' '}
                {ROLE_DEFINITIONS[currentUser.role].label}. Backend binary streaming will connect
                here in Phase 2.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
