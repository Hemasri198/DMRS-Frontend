import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { IREC_STAGE_TITLES } from '../src/config/roles.ts';
import { INITIAL_MANUSCRIPTS, INITIAL_NOTIFICATIONS } from '../src/data/seedData.ts';
import type {
  CoAuthor,
  DocumentRecord,
  DocumentType,
  Manuscript,
  ManuscriptStatus,
  NotificationItem,
  RoleId,
  WorkflowHistoryEntry,
} from '../src/types/dmrs.ts';
import type { PublicUserRecord } from './excelUserDb.ts';

interface WorkflowStoreData {
  manuscripts: Manuscript[];
  notifications: NotificationItem[];
}

const DB_DIR = path.resolve(process.cwd(), 'database');
const WORKFLOW_STORE_PATH = path.resolve(DB_DIR, 'dmrs_store.json');

if (!WORKFLOW_STORE_PATH.startsWith(DB_DIR + path.sep)) {
  throw new Error('Invalid workflow store path configuration.');
}

let storeQueue: Promise<void> = Promise.resolve();

function enqueueStoreTask<T>(task: () => Promise<T>): Promise<T> {
  const result = storeQueue.then(task, task);
  storeQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export async function ensureWorkflowStoreInitialized(): Promise<void> {
  await enqueueStoreTask(async () => {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    if (!fs.existsSync(WORKFLOW_STORE_PATH)) {
      const initial: WorkflowStoreData = {
        manuscripts: deepClone(INITIAL_MANUSCRIPTS),
        notifications: deepClone(INITIAL_NOTIFICATIONS),
      };
      fs.writeFileSync(WORKFLOW_STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    }
  });
}

function readStoreSync(): WorkflowStoreData {
  if (!fs.existsSync(WORKFLOW_STORE_PATH)) {
    return {
      manuscripts: deepClone(INITIAL_MANUSCRIPTS),
      notifications: deepClone(INITIAL_NOTIFICATIONS),
    };
  }
  const raw = fs.readFileSync(WORKFLOW_STORE_PATH, 'utf8');
  return JSON.parse(raw) as WorkflowStoreData;
}

function writeStoreSync(data: WorkflowStoreData): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  fs.writeFileSync(WORKFLOW_STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export function canAccessManuscriptServer(user: PublicUserRecord, ms: Manuscript): boolean {
  switch (user.role) {
    case 'AUTHOR':
      return (
        ms.primaryAuthorId === user.id ||
        ms.primaryAuthorEmail.toLowerCase() === user.email.toLowerCase() ||
        ms.coAuthors.some((ca) => ca.email.toLowerCase() === user.email.toLowerCase())
      );
    case 'HRD_PERSONNEL':
    case 'DIRECTOR':
      return true;
    case 'HRD_HEAD':
      return (
        ms.currentStatus === 'HRD_HEAD_REVIEW_PENDING' ||
        ms.hrdHeadCompleted ||
        ms.history.some((h) => h.userRole === 'HRD_HEAD')
      );
    case 'HINDI_CELL':
      return ms.hindiCellRequired;
    case 'DESIDOC_KC':
      return (
        ms.currentStatus === 'PLAGIARISM_CHECK_PENDING' ||
        ms.currentStatus === 'PLAGIARISM_CHECK_IN_PROGRESS' ||
        ms.currentStatus === 'PLAGIARISM_RESULT_RECEIVED' ||
        ms.currentStatus === 'PLAGIARISM_CORRECTION_REQUIRED' ||
        ms.plagiarismHistory.length > 0
      );
    case 'ARC_MEMBER_SECRETARY':
    case 'ARC_CHAIRMAN':
      return (
        ms.currentStatus.startsWith('ARC_') ||
        ms.arcReview.status !== 'NOT_STARTED' ||
        ms.history.some((h) => h.userRole.startsWith('ARC_'))
      );
    case 'ARC_SUBJECT_SPECIALIST':
      return (
        ms.currentStatus === 'ARC_SUBJECT_SPECIALIST_PENDING' ||
        ms.arcReview.assignedSpecialistName !== undefined ||
        ms.history.some((h) => h.userRole === 'ARC_SUBJECT_SPECIALIST')
      );
    case 'IREC_COMMITTEE':
      return (
        ms.currentStatus.startsWith('IREC_') ||
        ms.irecStages.some((s) => s.status !== 'NOT_STARTED') ||
        ms.resumeStatusAfterCorrection?.startsWith('IREC_') === true
      );
    default:
      return false;
  }
}

export async function getVisibleManuscriptsForUser(user: PublicUserRecord): Promise<Manuscript[]> {
  await ensureWorkflowStoreInitialized();
  const data = readStoreSync();
  return data.manuscripts.filter((ms) => canAccessManuscriptServer(user, ms));
}

export async function getManuscriptByIdForUser(
  user: PublicUserRecord,
  manuscriptId: string
): Promise<{ status: 200; manuscript: Manuscript } | { status: 403 | 404; message: string }> {
  await ensureWorkflowStoreInitialized();
  const data = readStoreSync();
  const ms = data.manuscripts.find((m) => m.id === manuscriptId);
  if (!ms) {
    return { status: 404, message: 'Manuscript record not found.' };
  }
  if (!canAccessManuscriptServer(user, ms)) {
    return { status: 403, message: 'RBAC Denied: Unauthorized manuscript access.' };
  }
  return { status: 200, manuscript: ms };
}

export async function getNotificationsForUser(user: PublicUserRecord): Promise<NotificationItem[]> {
  await ensureWorkflowStoreInitialized();
  const data = readStoreSync();
  return data.notifications.filter((n) => {
    if (n.recipientRole !== user.role) return false;
    if (n.recipientUserId && n.recipientUserId !== user.id) return false;
    return true;
  });
}

export async function markNotificationReadServer(
  user: PublicUserRecord,
  notificationId: string
): Promise<void> {
  await ensureWorkflowStoreInitialized();
  await enqueueStoreTask(async () => {
    const data = readStoreSync();
    data.notifications = data.notifications.map((n) => {
      if (
        n.id === notificationId &&
        n.recipientRole === user.role &&
        (!n.recipientUserId || n.recipientUserId === user.id)
      ) {
        return { ...n, read: true };
      }
      return n;
    });
    writeStoreSync(data);
  });
}

export async function markAllNotificationsReadServer(user: PublicUserRecord): Promise<void> {
  await ensureWorkflowStoreInitialized();
  await enqueueStoreTask(async () => {
    const data = readStoreSync();
    data.notifications = data.notifications.map((n) => {
      if (
        n.recipientRole === user.role &&
        (!n.recipientUserId || n.recipientUserId === user.id)
      ) {
        return { ...n, read: true };
      }
      return n;
    });
    writeStoreSync(data);
  });
}

export async function resetWorkflowStoreServer(): Promise<void> {
  await enqueueStoreTask(async () => {
    const initial: WorkflowStoreData = {
      manuscripts: deepClone(INITIAL_MANUSCRIPTS),
      notifications: deepClone(INITIAL_NOTIFICATIONS),
    };
    writeStoreSync(initial);
  });
}

function makeHistory(
  user: PublicUserRecord,
  msId: string,
  action: string,
  previousStatus: ManuscriptStatus,
  newStatus: ManuscriptStatus,
  workflowStage: string,
  comments: string
): WorkflowHistoryEntry {
  return {
    id: `hist-${crypto.randomUUID().slice(0, 8)}`,
    manuscriptId: msId,
    userId: user.id,
    userName: user.name,
    userRole: user.role,
    action,
    previousStatus,
    newStatus,
    workflowStage,
    comments,
    timestamp: new Date().toISOString(),
  };
}

function createNotification(
  recipientRole: RoleId,
  ms: { id: string; referenceNumber: string },
  title: string,
  message: string,
  actionType: string,
  recipientUserId?: string
): NotificationItem {
  return {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    recipientRole,
    recipientUserId,
    manuscriptId: ms.id,
    manuscriptRef: ms.referenceNumber,
    title,
    message,
    createdAt: new Date().toISOString(),
    read: false,
    actionType,
  };
}

export interface ServerActionResponse {
  ok: boolean;
  statusCode: number;
  message: string;
  manuscript?: Manuscript;
}

export async function createManuscriptServer(
  user: PublicUserRecord,
  payload: {
    title: string;
    abstract: string;
    keywords: string[];
    language: 'English' | 'Hindi' | 'Bilingual';
    manuscriptType: 'Research Paper' | 'Technical Report' | 'Review Article' | 'Monograph';
    department: string;
    confidentialLevel: 'Standard' | 'Restricted' | 'Confidential';
    coAuthors: Omit<CoAuthor, 'id'>[];
    documents: {
      documentType: DocumentType;
      label: string;
      filename: string;
      fileSizeKb: number;
    }[];
  }
): Promise<ServerActionResponse> {
  if (user.role !== 'AUTHOR') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only Authors may submit new manuscripts.' };
  }
  if (!payload.title?.trim() || !payload.abstract?.trim()) {
    return { ok: false, statusCode: 400, message: 'Manuscript title and abstract are mandatory.' };
  }

  const docTypes = new Set((payload.documents || []).map((d) => d.documentType));
  const hasMainPaper = docTypes.has('ORIGINAL_MANUSCRIPT') || docTypes.has('HINDI_MANUSCRIPT');
  if (
    !hasMainPaper ||
    !docTypes.has('HRD_FORM') ||
    !docTypes.has('DECLARATION') ||
    !docTypes.has('UNDERTAKING')
  ) {
    return {
      ok: false,
      statusCode: 400,
      message:
        'Mandatory documents required: Research Manuscript, HRD Form, Declaration, and Undertaking.',
    };
  }

  if (
    (payload.language === 'Hindi' || payload.language === 'Bilingual') &&
    !docTypes.has('ENGLISH_TRANSLATION')
  ) {
    return {
      ok: false,
      statusCode: 400,
      message:
        'Per institutional rules, Hindi manuscripts require an accompanying English version document.',
    };
  }

  await ensureWorkflowStoreInitialized();
  return enqueueStoreTask(async () => {
    const data = readStoreSync();
    const now = new Date().toISOString();
    const nextNum = 114 + data.manuscripts.length;
    const msId = `ms-${crypto.randomUUID().slice(0, 8)}`;
    const referenceNumber = `DMRS-2026-0${nextNum}`;

    const docs: DocumentRecord[] = payload.documents.map((d, idx) => ({
      id: `doc-${Date.now()}-${idx}`,
      manuscriptId: msId,
      documentType: d.documentType,
      label: d.label,
      filename: d.filename,
      fileExtension: d.filename.split('.').pop() || 'pdf',
      fileSizeKb: d.fileSizeKb || 1024,
      uploadedBy: user.name,
      uploadedByRole: 'AUTHOR',
      uploadedAt: now,
      versionNumber: 1,
      status: 'ACTIVE',
    }));

    const newMs: Manuscript = {
      id: msId,
      referenceNumber,
      title: payload.title.trim(),
      abstract: payload.abstract.trim(),
      keywords: Array.isArray(payload.keywords) ? payload.keywords : [],
      language: payload.language,
      manuscriptType: payload.manuscriptType,
      department: payload.department?.trim() || user.department,
      confidentialLevel: payload.confidentialLevel || 'Standard',
      primaryAuthorId: user.id,
      primaryAuthorName: user.name,
      primaryAuthorEmail: user.email,
      coAuthors: (payload.coAuthors || []).map((ca, idx) => ({
        ...ca,
        id: `ca-${Date.now()}-${idx}`,
      })),
      submissionDate: now.slice(0, 10),
      lastUpdated: now,
      currentStage: 'HRD Initial Verification',
      previousStage: 'Author Submission',
      currentStatus: 'SUBMITTED_TO_HRD',
      pendingWithRole: 'HRD_PERSONNEL',
      pendingWithLabel: 'HRD Personnel',
      pendingAction: 'Verify mandatory forms, language classification, and submission completeness',
      currentVersion: 1,
      correctionCycle: 0,
      hindiCellRequired: payload.language === 'Hindi' || payload.language === 'Bilingual',
      hindiCellCompleted: false,
      hrdHeadCompleted: false,
      approvalCommunicated: false,
      documents: docs,
      versions: [
        {
          versionNumber: 1,
          submittedAt: now,
          submittedBy: user.name,
          correctionCycle: 0,
          notes: 'Initial manuscript submission.',
          documentIds: docs.map((d) => d.id),
        },
      ],
      plagiarismHistory: [],
      arcReview: { status: 'NOT_STARTED' },
      irecStages: ([1, 2, 3, 4, 5, 6] as const).map((n) => ({
        stageNumber: n,
        stageTitle: IREC_STAGE_TITLES[n],
        status: 'NOT_STARTED',
      })),
      correctionRequests: [],
      history: [
        makeHistory(
          user,
          msId,
          'Initial Submission Created',
          'DRAFT',
          'SUBMITTED_TO_HRD',
          'Author Submission',
          `Assigned reference ${referenceNumber}. Submitted to HRD.`
        ),
      ],
      pendingTasks: [
        {
          id: `task-${Date.now()}`,
          manuscriptId: msId,
          assignedRole: 'HRD_PERSONNEL',
          workflowStage: 'HRD Initial Verification',
          requiredAction: 'Verify submission completeness and supporting documents',
          assignedAt: now,
          status: 'PENDING',
        },
      ],
    };

    data.manuscripts.unshift(newMs);
    data.notifications.unshift(
      createNotification(
        'HRD_PERSONNEL',
        newMs,
        'New Manuscript Submission Received',
        `${user.name} submitted ${referenceNumber} (${newMs.language}).`,
        'SUBMISSION'
      )
    );
    writeStoreSync(data);
    return {
      ok: true,
      statusCode: 201,
      message: `Manuscript submitted successfully. Assigned Reference ID: ${referenceNumber}.`,
      manuscript: newMs,
    };
  });
}

async function mutateManuscript(
  manuscriptId: string,
  handler: (
    data: WorkflowStoreData,
    ms: Manuscript,
    index: number
  ) => ServerActionResponse
): Promise<ServerActionResponse> {
  await ensureWorkflowStoreInitialized();
  return enqueueStoreTask(async () => {
    const data = readStoreSync();
    const index = data.manuscripts.findIndex((m) => m.id === manuscriptId);
    if (index === -1) {
      return { ok: false, statusCode: 404, message: 'Manuscript not found.' };
    }
    const res = handler(data, data.manuscripts[index], index);
    if (res.ok && res.manuscript) {
      data.manuscripts[index] = res.manuscript;
      writeStoreSync(data);
    }
    return res;
  });
}

export async function resubmitManuscriptServer(
  user: PublicUserRecord,
  manuscriptId: string,
  filename: string,
  notes: string,
  supportingDocs: { documentType: DocumentType; label: string; filename: string }[] = []
): Promise<ServerActionResponse> {
  if (user.role !== 'AUTHOR') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only the Author may resubmit.' };
  }
  if (!filename?.trim()) {
    return { ok: false, statusCode: 400, message: 'Please provide the corrected manuscript filename.' };
  }

  return mutateManuscript(manuscriptId, (data, ms) => {
    if (
      ms.primaryAuthorId !== user.id &&
      ms.primaryAuthorEmail.toLowerCase() !== user.email.toLowerCase()
    ) {
      return {
        ok: false,
        statusCode: 403,
        message: 'RBAC Violation: You cannot modify another Author’s manuscript.',
      };
    }
    if (
      ms.currentStatus !== 'CORRECTION_REQUIRED' &&
      ms.currentStatus !== 'PLAGIARISM_CORRECTION_REQUIRED'
    ) {
      return {
        ok: false,
        statusCode: 400,
        message: 'Manuscript is not currently awaiting Author correction.',
      };
    }

    const now = new Date().toISOString();
    const newVersion = ms.currentVersion + 1;
    const resumeStatus: ManuscriptStatus = ms.resumeStatusAfterCorrection ?? 'SUBMITTED_TO_HRD';
    const resumeStage = ms.resumeStageAfterCorrection ?? 'HRD Initial Verification';

    let nextPendingRole: RoleId = 'HRD_PERSONNEL';
    let nextPendingLabel = 'HRD Personnel';
    if (resumeStatus === 'PLAGIARISM_CHECK_PENDING') {
      nextPendingRole = 'DESIDOC_KC';
      nextPendingLabel = 'DESIDOC / KC';
    } else if (resumeStatus === 'ARC_MEMBER_SECRETARY_PENDING') {
      nextPendingRole = 'ARC_MEMBER_SECRETARY';
      nextPendingLabel = 'ARC Member Secretary';
    } else if (resumeStatus === 'ARC_CHAIRMAN_PENDING') {
      nextPendingRole = 'ARC_CHAIRMAN';
      nextPendingLabel = 'ARC Chairman';
    } else if (resumeStatus.startsWith('IREC_STAGE_')) {
      nextPendingRole = 'IREC_COMMITTEE';
      nextPendingLabel = `IREC Committee (${resumeStage})`;
    } else if (resumeStatus === 'HINDI_CELL_PENDING') {
      nextPendingRole = 'HINDI_CELL';
      nextPendingLabel = 'Hindi Cell';
    } else if (resumeStatus === 'HRD_HEAD_REVIEW_PENDING') {
      nextPendingRole = 'HRD_HEAD';
      nextPendingLabel = 'HRD Head';
    }

    const newDocs: DocumentRecord[] = [
      {
        id: `doc-${Date.now()}-main`,
        manuscriptId: ms.id,
        documentType: 'CORRECTED_MANUSCRIPT',
        label: `Corrected Research Manuscript (v${newVersion})`,
        filename: filename.trim(),
        fileExtension: filename.split('.').pop() || 'pdf',
        fileSizeKb: 1980,
        uploadedBy: user.name,
        uploadedByRole: 'AUTHOR',
        uploadedAt: now,
        versionNumber: newVersion,
        status: 'ACTIVE',
      },
      ...supportingDocs.map((sd, i) => ({
        id: `doc-${Date.now()}-sup-${i}`,
        manuscriptId: ms.id,
        documentType: sd.documentType,
        label: sd.label,
        filename: sd.filename,
        fileExtension: sd.filename.split('.').pop() || 'pdf',
        fileSizeKb: 320,
        uploadedBy: user.name,
        uploadedByRole: 'AUTHOR' as RoleId,
        uploadedAt: now,
        versionNumber: newVersion,
        status: 'ACTIVE' as const,
      })),
    ];

    const updatedIrec = ms.irecStages.map((st) =>
      resumeStatus === `IREC_STAGE_${st.stageNumber}_PENDING`
        ? { ...st, status: 'PENDING' as const }
        : st
    );

    const updatedMs: Manuscript = {
      ...ms,
      currentVersion: newVersion,
      currentStatus: resumeStatus,
      previousStage: 'Author Correction & Resubmission',
      currentStage: resumeStage,
      pendingWithRole: nextPendingRole,
      pendingWithLabel: nextPendingLabel,
      pendingAction: `Review resubmitted Version ${newVersion} and continue ${resumeStage}`,
      lastUpdated: now,
      documents: [
        ...ms.documents.map((d) =>
          d.documentType === 'ORIGINAL_MANUSCRIPT' || d.documentType === 'CORRECTED_MANUSCRIPT'
            ? { ...d, status: 'ARCHIVED' as const }
            : d
        ),
        ...newDocs,
      ],
      versions: [
        ...ms.versions,
        {
          versionNumber: newVersion,
          submittedAt: now,
          submittedBy: user.name,
          correctionCycle: ms.correctionCycle,
          notes: notes?.trim() || `Resubmitted corrected manuscript v${newVersion}.`,
          documentIds: newDocs.map((d) => d.id),
        },
      ],
      irecStages: updatedIrec,
      arcReview:
        resumeStatus === 'ARC_MEMBER_SECRETARY_PENDING'
          ? { ...ms.arcReview, status: 'WITH_MEMBER_SECRETARY' }
          : ms.arcReview,
      correctionRequests: ms.correctionRequests.map((c) =>
        c.status === 'OPEN'
          ? { ...c, status: 'RESOLVED', resolvedAt: now, resolvedVersionNumber: newVersion }
          : c
      ),
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          `Resubmitted Version ${newVersion}`,
          ms.currentStatus,
          resumeStatus,
          'Author Resubmission',
          `Preserved v1..v${newVersion - 1}. Resumed workflow at ${resumeStage}. Notes: ${notes || 'Corrections addressed.'}`
        ),
      ],
      pendingTasks: [
        ...ms.pendingTasks.map((t) =>
          t.status === 'PENDING' ? { ...t, status: 'COMPLETED' as const, completedAt: now } : t
        ),
        {
          id: `task-${Date.now()}`,
          manuscriptId: ms.id,
          assignedRole: nextPendingRole,
          workflowStage: resumeStage,
          requiredAction: `Review resubmitted Version ${newVersion}`,
          assignedAt: now,
          status: 'PENDING',
        },
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextPendingRole,
        updatedMs,
        `Version ${newVersion} Resubmitted`,
        `${user.name} resubmitted ${updatedMs.referenceNumber}. Workflow resumed at ${resumeStage}.`,
        'RESUBMISSION'
      )
    );

    return {
      ok: true,
      statusCode: 200,
      message: `Version ${newVersion} submitted. Earlier versions preserved; workflow resumed at ${resumeStage}.`,
      manuscript: updatedMs,
    };
  });
}

export async function uploadDocumentServer(
  user: PublicUserRecord,
  manuscriptId: string,
  documentType: DocumentType,
  label: string,
  filename: string
): Promise<ServerActionResponse> {
  if (!filename?.trim()) {
    return { ok: false, statusCode: 400, message: 'Filename is required.' };
  }

  return mutateManuscript(manuscriptId, (_data, ms) => {
    if (!canAccessManuscriptServer(user, ms)) {
      return { ok: false, statusCode: 403, message: 'RBAC Violation: Unauthorized manuscript access.' };
    }
    const now = new Date().toISOString();
    const doc: DocumentRecord = {
      id: `doc-${Date.now()}`,
      manuscriptId: ms.id,
      documentType,
      label: label?.trim() || filename.trim(),
      filename: filename.trim(),
      fileExtension: filename.split('.').pop() || 'pdf',
      fileSizeKb: 420,
      uploadedBy: user.name,
      uploadedByRole: user.role,
      uploadedAt: now,
      versionNumber: ms.currentVersion,
      status: 'ACTIVE',
    };
    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      documents: [...ms.documents, doc],
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          `Uploaded Supporting Document (${doc.label})`,
          ms.currentStatus,
          ms.currentStatus,
          ms.currentStage,
          `Attached ${doc.filename} to version ${ms.currentVersion}.`
        ),
      ],
    };
    return {
      ok: true,
      statusCode: 200,
      message: `Document "${doc.filename}" attached to ${ms.referenceNumber}.`,
      manuscript: updated,
    };
  });
}

export async function hrdVerifyServer(
  user: PublicUserRecord,
  manuscriptId: string,
  outcome: 'COMPLETE_ENGLISH' | 'COMPLETE_HINDI' | 'INCOMPLETE',
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'HRD_PERSONNEL') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only HRD Personnel may perform verification.' };
  }

  return mutateManuscript(manuscriptId, (data, ms) => {
    const now = new Date().toISOString();
    let nextStatus: ManuscriptStatus = 'PLAGIARISM_CHECK_PENDING';
    let nextStage = 'DESIDOC / KC Plagiarism Check';
    let nextRole: RoleId = 'DESIDOC_KC';
    let nextRoleLabel = 'DESIDOC / KC';
    let nextAction = 'Run similarity check and upload plagiarism report';
    let actionTitle = 'HRD Verification Complete — Forwarded to DESIDOC / KC';

    if (outcome === 'INCOMPLETE') {
      nextStatus = 'CORRECTION_REQUIRED';
      nextStage = 'Author Correction (Incomplete Submission)';
      nextRole = 'AUTHOR';
      nextRoleLabel = `Author (${ms.primaryAuthorName})`;
      nextAction = 'Supply missing mandatory documents and resubmit';
      actionTitle = 'HRD Returned Incomplete Submission';
    } else if (outcome === 'COMPLETE_HINDI') {
      nextStatus = 'HINDI_CELL_PENDING';
      nextStage = 'Hindi Cell Language Review';
      nextRole = 'HINDI_CELL';
      nextRoleLabel = 'Hindi Cell';
      nextAction = 'Perform Hindi spelling & terminology check';
      actionTitle = 'HRD Verification Complete — Routed to Hindi Cell';
    }

    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: nextStage,
      currentStatus: nextStatus,
      pendingWithRole: nextRole,
      pendingWithLabel: nextRoleLabel,
      pendingAction: nextAction,
      hindiCellRequired: outcome === 'COMPLETE_HINDI' ? true : ms.hindiCellRequired,
      correctionCycle: outcome === 'INCOMPLETE' ? ms.correctionCycle + 1 : ms.correctionCycle,
      resumeStatusAfterCorrection:
        outcome === 'INCOMPLETE' ? 'SUBMITTED_TO_HRD' : ms.resumeStatusAfterCorrection,
      resumeStageAfterCorrection:
        outcome === 'INCOMPLETE' ? 'HRD Initial Verification' : ms.resumeStageAfterCorrection,
      correctionRequests:
        outcome === 'INCOMPLETE'
          ? [
              ...ms.correctionRequests,
              {
                id: `corr-${Date.now()}`,
                manuscriptId: ms.id,
                requestedBy: user.name,
                requestedByRole: 'HRD_PERSONNEL',
                workflowStage: 'HRD Initial Verification',
                resumeStatus: 'SUBMITTED_TO_HRD',
                resumeStageLabel: 'HRD Initial Verification',
                comments: remarks || 'Missing mandatory submission documents.',
                requestedAt: now,
                status: 'OPEN',
              },
            ]
          : ms.correctionRequests,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          actionTitle,
          ms.currentStatus,
          nextStatus,
          'HRD Initial Verification',
          remarks || actionTitle
        ),
      ],
      pendingTasks: [
        ...ms.pendingTasks.map((t) =>
          t.status === 'PENDING' ? { ...t, status: 'COMPLETED' as const, completedAt: now } : t
        ),
        {
          id: `task-${Date.now()}`,
          manuscriptId: ms.id,
          assignedRole: nextRole,
          workflowStage: nextStage,
          requiredAction: nextAction,
          assignedAt: now,
          status: 'PENDING',
        },
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextRole,
        updated,
        actionTitle,
        `${updated.referenceNumber}: ${remarks || nextAction}`,
        'HRD_VERIFICATION',
        nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
      )
    );

    return { ok: true, statusCode: 200, message: `${updated.referenceNumber} updated to ${nextStage}.`, manuscript: updated };
  });
}

export async function hrdRouteServer(
  user: PublicUserRecord,
  manuscriptId: string,
  target: 'DESIDOC' | 'HRD_HEAD' | 'ARC' | 'IREC' | 'DIRECTOR',
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'HRD_PERSONNEL') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only HRD Personnel may route manuscripts.' };
  }

  return mutateManuscript(manuscriptId, (data, ms) => {
    const now = new Date().toISOString();
    let updated: Manuscript;
    let notifyRole: RoleId;
    let notifyTitle: string;
    let notifyMsg: string;

    if (target === 'DESIDOC') {
      updated = {
        ...ms,
        lastUpdated: now,
        previousStage: ms.currentStage,
        currentStage: 'DESIDOC / KC Plagiarism Check',
        currentStatus: 'PLAGIARISM_CHECK_PENDING',
        pendingWithRole: 'DESIDOC_KC',
        pendingWithLabel: 'DESIDOC / KC',
        pendingAction: 'Execute plagiarism check and upload similarity report',
        history: [
          ...ms.history,
          makeHistory(
            user,
            ms.id,
            'Forwarded to DESIDOC / KC',
            ms.currentStatus,
            'PLAGIARISM_CHECK_PENDING',
            'HRD Processing',
            remarks || 'Forwarded through KC to DESIDOC for plagiarism verification.'
          ),
        ],
      };
      notifyRole = 'DESIDOC_KC';
      notifyTitle = 'Plagiarism Task Assigned';
      notifyMsg = `${updated.referenceNumber} assigned for plagiarism check.`;
    } else if (target === 'HRD_HEAD') {
      updated = {
        ...ms,
        lastUpdated: now,
        previousStage: ms.currentStage,
        currentStage: 'HRD Head Review Checkpoint',
        currentStatus: 'HRD_HEAD_REVIEW_PENDING',
        pendingWithRole: 'HRD_HEAD',
        pendingWithLabel: 'HRD Head',
        pendingAction: 'Review dossier and record decision',
        history: [
          ...ms.history,
          makeHistory(
            user,
            ms.id,
            'Forwarded to HRD Head',
            ms.currentStatus,
            'HRD_HEAD_REVIEW_PENDING',
            'HRD Processing',
            remarks || 'Escalated to HRD Head checkpoint.'
          ),
        ],
      };
      notifyRole = 'HRD_HEAD';
      notifyTitle = 'HRD Head Review Requested';
      notifyMsg = `${updated.referenceNumber} awaits HRD Head decision.`;
    } else if (target === 'ARC') {
      const latestPlag = ms.plagiarismHistory[ms.plagiarismHistory.length - 1];
      if (!latestPlag || latestPlag.similarityPercentage >= 15) {
        return {
          ok: false,
          statusCode: 400,
          message: 'Workflow Rule: Plagiarism check (< 15% similarity) must be satisfied before forwarding to ARC.',
        };
      }
      updated = {
        ...ms,
        lastUpdated: now,
        previousStage: ms.currentStage,
        currentStage: 'ARC Member Secretary Assignment',
        currentStatus: 'ARC_MEMBER_SECRETARY_PENDING',
        pendingWithRole: 'ARC_MEMBER_SECRETARY',
        pendingWithLabel: 'ARC Member Secretary',
        pendingAction: 'Assign Subject Specialist for technical ARC review',
        arcReview: {
          ...ms.arcReview,
          memberSecretaryName: 'Dr. Priya Venkataraman',
          status: 'WITH_MEMBER_SECRETARY',
        },
        history: [
          ...ms.history,
          makeHistory(
            user,
            ms.id,
            'Forwarded to ARC',
            ms.currentStatus,
            'ARC_MEMBER_SECRETARY_PENDING',
            'HRD Processing',
            remarks || 'All pre-ARC checks cleared. Forwarded to ARC Member Secretary.'
          ),
        ],
      };
      notifyRole = 'ARC_MEMBER_SECRETARY';
      notifyTitle = 'Manuscript Received from HRD';
      notifyMsg = `${updated.referenceNumber} assigned to ARC.`;
    } else if (target === 'IREC') {
      if (ms.arcReview.chairmanDecision !== 'APPROVED') {
        return {
          ok: false,
          statusCode: 400,
          message: 'Workflow Rule: ARC Chairman approval is mandatory before forwarding to IREC.',
        };
      }
      updated = {
        ...ms,
        lastUpdated: now,
        previousStage: ms.currentStage,
        currentStage: 'IREC Stage 1 Review',
        currentStatus: 'IREC_STAGE_1_PENDING',
        pendingWithRole: 'IREC_COMMITTEE',
        pendingWithLabel: 'IREC Committee (Stage 1)',
        pendingAction: 'Begin IREC Stage 1 Protocol & Eligibility Screening',
        irecStages: ms.irecStages.map((s) =>
          s.stageNumber === 1
            ? { ...s, status: 'PENDING', assignedDate: now.slice(0, 10), assignedReviewer: 'Dr. Kavita Rao' }
            : s
        ),
        history: [
          ...ms.history,
          makeHistory(
            user,
            ms.id,
            'Forwarded to IREC Six-Stage Review',
            ms.currentStatus,
            'IREC_STAGE_1_PENDING',
            'HRD Processing',
            remarks || 'ARC approved. Initiating IREC Stage 1.'
          ),
        ],
      };
      notifyRole = 'IREC_COMMITTEE';
      notifyTitle = 'Manuscript Assigned to IREC';
      notifyMsg = `${updated.referenceNumber} is ready for IREC Stage 1.`;
    } else {
      if (!ms.irecStages.every((s) => s.status === 'COMPLETED')) {
        return {
          ok: false,
          statusCode: 400,
          message: 'Workflow Rule: All 6 IREC stages must be completed before forwarding to Director.',
        };
      }
      updated = {
        ...ms,
        lastUpdated: now,
        previousStage: ms.currentStage,
        currentStage: 'Director Final Approval',
        currentStatus: 'DIRECTOR_APPROVAL_PENDING',
        pendingWithRole: 'DIRECTOR',
        pendingWithLabel: 'Director',
        pendingAction: 'Review ARC & IREC history and record final decision',
        history: [
          ...ms.history,
          makeHistory(
            user,
            ms.id,
            'Forwarded to Director for Final Approval',
            ms.currentStatus,
            'DIRECTOR_APPROVAL_PENDING',
            'HRD Processing',
            remarks || 'IREC 6 stages verified complete. Submitted to Director.'
          ),
        ],
      };
      notifyRole = 'DIRECTOR';
      notifyTitle = 'Manuscript Ready for Final Approval';
      notifyMsg = `${updated.referenceNumber} awaits Director decision.`;
    }

    data.notifications.unshift(
      createNotification(notifyRole, updated, notifyTitle, notifyMsg, target)
    );
    return { ok: true, statusCode: 200, message: `${updated.referenceNumber} forwarded to ${target}.`, manuscript: updated };
  });
}

export async function hrdPostApprovalServer(
  user: PublicUserRecord,
  manuscriptId: string,
  archivalRef: string,
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'HRD_PERSONNEL') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only HRD Personnel may archive completed approvals.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    if (ms.currentStatus !== 'APPROVED') {
      return { ok: false, statusCode: 400, message: 'Workflow Rule: Director approval must be recorded first.' };
    }
    const now = new Date().toISOString();
    const refCode = archivalRef?.trim() || `HRD-ARC-2026-${Math.floor(100 + Math.random() * 899)}`;
    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      completedDate: now,
      previousStage: ms.currentStage,
      currentStage: 'Completed & Archived',
      currentStatus: 'COMPLETED',
      pendingWithRole: 'NONE',
      pendingWithLabel: 'Completed',
      pendingAction: 'No pending action — archived in official HRD Registry',
      approvalCommunicated: true,
      archivalReference: refCode,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          'Post-Approval Archival & Communication Completed',
          'APPROVED',
          'COMPLETED',
          'HRD Post-Approval Processing',
          remarks || `Communicated to Author and Co-authors; archived as ${refCode}.`
        ),
      ],
      pendingTasks: ms.pendingTasks.map((t) =>
        t.status === 'PENDING' ? { ...t, status: 'COMPLETED', completedAt: now } : t
      ),
    };

    data.notifications.unshift(
      createNotification(
        'AUTHOR',
        updated,
        'Official Approval Communicated & Archived',
        `${updated.referenceNumber} has been officially approved and archived (${refCode}).`,
        'COMPLETED',
        ms.primaryAuthorId
      )
    );
    return { ok: true, statusCode: 200, message: `${updated.referenceNumber} marked COMPLETED (${refCode}).`, manuscript: updated };
  });
}

export async function hrdHeadDecisionServer(
  user: PublicUserRecord,
  manuscriptId: string,
  decision: 'FORWARD_NEXT' | 'RETURN_TO_HRD' | 'RETURN_TO_AUTHOR',
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'HRD_HEAD') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only HRD Head may record this decision.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    const now = new Date().toISOString();
    let nextStatus: ManuscriptStatus = 'ARC_MEMBER_SECRETARY_PENDING';
    let nextStage = 'ARC Member Secretary Assignment';
    let nextRole: RoleId = 'ARC_MEMBER_SECRETARY';
    let nextLabel = 'ARC Member Secretary';
    let nextAction = 'Assign Subject Specialist for ARC review';

    if (decision === 'RETURN_TO_HRD') {
      nextStatus = 'HRD_VERIFICATION_IN_PROGRESS';
      nextStage = 'HRD Processing';
      nextRole = 'HRD_PERSONNEL';
      nextLabel = 'HRD Personnel';
      nextAction = 'Address HRD Head observations';
    } else if (decision === 'RETURN_TO_AUTHOR') {
      nextStatus = 'CORRECTION_REQUIRED';
      nextStage = 'Author Correction (HRD Head)';
      nextRole = 'AUTHOR';
      nextLabel = `Author (${ms.primaryAuthorName})`;
      nextAction = 'Address HRD Head comments and resubmit';
    }

    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: nextStage,
      currentStatus: nextStatus,
      pendingWithRole: nextRole,
      pendingWithLabel: nextLabel,
      pendingAction: nextAction,
      hrdHeadCompleted: decision === 'FORWARD_NEXT',
      hrdHeadDecision: decision === 'FORWARD_NEXT' ? 'Approved for Next Stage' : 'Returned',
      hrdHeadRemarks: remarks,
      correctionCycle: decision === 'RETURN_TO_AUTHOR' ? ms.correctionCycle + 1 : ms.correctionCycle,
      resumeStatusAfterCorrection:
        decision === 'RETURN_TO_AUTHOR' ? 'HRD_HEAD_REVIEW_PENDING' : ms.resumeStatusAfterCorrection,
      resumeStageAfterCorrection:
        decision === 'RETURN_TO_AUTHOR' ? 'HRD Head Review Checkpoint' : ms.resumeStageAfterCorrection,
      arcReview:
        decision === 'FORWARD_NEXT'
          ? { ...ms.arcReview, memberSecretaryName: 'Dr. Priya Venkataraman', status: 'WITH_MEMBER_SECRETARY' }
          : ms.arcReview,
      correctionRequests:
        decision === 'RETURN_TO_AUTHOR'
          ? [
              ...ms.correctionRequests,
              {
                id: `corr-${Date.now()}`,
                manuscriptId: ms.id,
                requestedBy: user.name,
                requestedByRole: 'HRD_HEAD',
                workflowStage: 'HRD Head Checkpoint',
                resumeStatus: 'HRD_HEAD_REVIEW_PENDING',
                resumeStageLabel: 'HRD Head Review Checkpoint',
                comments: remarks || 'Returned by HRD Head for clarifications.',
                requestedAt: now,
                status: 'OPEN',
              },
            ]
          : ms.correctionRequests,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          decision === 'FORWARD_NEXT' ? 'HRD Head Approved & Forwarded' : 'HRD Head Returned Manuscript',
          ms.currentStatus,
          nextStatus,
          'HRD Head Checkpoint',
          remarks || decision
        ),
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextRole,
        updated,
        'HRD Head Decision Recorded',
        `${updated.referenceNumber}: ${remarks || nextAction}`,
        'HRD_HEAD',
        nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
      )
    );
    return { ok: true, statusCode: 200, message: `HRD Head decision recorded for ${updated.referenceNumber}.`, manuscript: updated };
  });
}

export async function hindiCellReviewServer(
  user: PublicUserRecord,
  manuscriptId: string,
  outcome: 'CLEARED' | 'CORRECTION_NEEDED',
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'HINDI_CELL') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only Hindi Cell may submit language reviews.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    if (!ms.hindiCellRequired) {
      return { ok: false, statusCode: 400, message: 'Business Rule: Hindi Cell only processes Hindi manuscripts.' };
    }
    const now = new Date().toISOString();
    const nextStatus: ManuscriptStatus =
      outcome === 'CLEARED' ? 'PLAGIARISM_CHECK_PENDING' : 'CORRECTION_REQUIRED';
    const nextStage =
      outcome === 'CLEARED' ? 'DESIDOC / KC Plagiarism Check' : 'Author Correction (Hindi Cell)';
    const nextRole: RoleId = outcome === 'CLEARED' ? 'DESIDOC_KC' : 'AUTHOR';

    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: nextStage,
      currentStatus: nextStatus,
      pendingWithRole: nextRole,
      pendingWithLabel: outcome === 'CLEARED' ? 'DESIDOC / KC' : `Author (${ms.primaryAuthorName})`,
      pendingAction:
        outcome === 'CLEARED'
          ? 'Perform plagiarism check on English/Hindi manuscript'
          : 'Apply Hindi spelling & terminology corrections and resubmit',
      hindiCellCompleted: outcome === 'CLEARED',
      hindiCellRemarks: remarks,
      correctionCycle: outcome === 'CORRECTION_NEEDED' ? ms.correctionCycle + 1 : ms.correctionCycle,
      resumeStatusAfterCorrection:
        outcome === 'CORRECTION_NEEDED' ? 'HINDI_CELL_PENDING' : ms.resumeStatusAfterCorrection,
      resumeStageAfterCorrection:
        outcome === 'CORRECTION_NEEDED' ? 'Hindi Cell Language Review' : ms.resumeStageAfterCorrection,
      correctionRequests:
        outcome === 'CORRECTION_NEEDED'
          ? [
              ...ms.correctionRequests,
              {
                id: `corr-${Date.now()}`,
                manuscriptId: ms.id,
                requestedBy: user.name,
                requestedByRole: 'HINDI_CELL',
                workflowStage: 'Hindi Cell Review',
                resumeStatus: 'HINDI_CELL_PENDING',
                resumeStageLabel: 'Hindi Cell Language Review',
                comments: remarks || 'Hindi spelling & terminology corrections required.',
                requestedAt: now,
                status: 'OPEN',
              },
            ]
          : ms.correctionRequests,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          outcome === 'CLEARED'
            ? 'Hindi Cell Language Check Cleared'
            : 'Hindi Cell Requested Corrections',
          ms.currentStatus,
          nextStatus,
          'Hindi Cell Review',
          remarks || 'Hindi review submitted.'
        ),
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextRole,
        updated,
        outcome === 'CLEARED' ? 'Hindi Cell Review Completed' : 'Hindi Cell Correction Required',
        `${updated.referenceNumber}: ${remarks || 'Review submitted.'}`,
        'HINDI_CELL',
        nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
      )
    );
    return { ok: true, statusCode: 200, message: `Hindi Cell review recorded for ${updated.referenceNumber}.`, manuscript: updated };
  });
}

export async function desidocPlagiarismServer(
  user: PublicUserRecord,
  manuscriptId: string,
  similarityPercentage: number,
  certificateFilename: string,
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'DESIDOC_KC') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only DESIDOC / KC may record plagiarism results.' };
  }
  if (Number.isNaN(similarityPercentage) || similarityPercentage < 0 || similarityPercentage > 100) {
    return { ok: false, statusCode: 400, message: 'Similarity percentage must be between 0 and 100.' };
  }

  return mutateManuscript(manuscriptId, (data, ms) => {
    const now = new Date().toISOString();
    const isSatisfied = similarityPercentage < 15;
    const recheckNum = ms.plagiarismHistory.length;
    const certName =
      certificateFilename?.trim() ||
      `DESIDOC_Report_${ms.referenceNumber}_R${recheckNum + 1}.pdf`;

    const newRecord = {
      id: `plag-${Date.now()}`,
      manuscriptId: ms.id,
      versionNumber: ms.currentVersion,
      recheckNumber: recheckNum,
      similarityPercentage,
      resultStatus: isSatisfied ? ('SATISFIED' as const) : ('CORRECTION_REQUIRED' as const),
      checkedBy: user.name,
      checkedOn: now,
      certificateFilename: certName,
      remarks:
        remarks?.trim() ||
        (isSatisfied
          ? `Similarity ${similarityPercentage}% satisfies < 15% policy.`
          : `Similarity ${similarityPercentage}% equals or exceeds 15% limit.`),
    };

    const certDoc: DocumentRecord = {
      id: `doc-${Date.now()}`,
      manuscriptId: ms.id,
      documentType: 'PLAGIARISM_REPORT',
      label: `DESIDOC Plagiarism Report #${recheckNum + 1} (${similarityPercentage}%)`,
      filename: certName,
      fileExtension: certName.split('.').pop() || 'pdf',
      fileSizeKb: 450,
      uploadedBy: user.name,
      uploadedByRole: 'DESIDOC_KC',
      uploadedAt: now,
      versionNumber: ms.currentVersion,
      status: 'ACTIVE',
    };

    const nextStatus: ManuscriptStatus = isSatisfied
      ? 'PLAGIARISM_RESULT_RECEIVED'
      : 'PLAGIARISM_CORRECTION_REQUIRED';
    const nextStage = isSatisfied
      ? 'HRD Post-Plagiarism Routing'
      : 'Plagiarism Correction & Recheck';
    const nextRole: RoleId = isSatisfied ? 'HRD_PERSONNEL' : 'AUTHOR';

    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: nextStage,
      currentStatus: nextStatus,
      pendingWithRole: nextRole,
      pendingWithLabel: isSatisfied ? 'HRD Personnel' : `Author (${ms.primaryAuthorName})`,
      pendingAction: isSatisfied
        ? 'Forward cleared manuscript to HRD Head or ARC'
        : `Revise manuscript (${similarityPercentage}% >= 15%) and upload corrected version for recheck`,
      correctionCycle: !isSatisfied ? ms.correctionCycle + 1 : ms.correctionCycle,
      resumeStatusAfterCorrection: !isSatisfied
        ? 'PLAGIARISM_CHECK_PENDING'
        : ms.resumeStatusAfterCorrection,
      resumeStageAfterCorrection: !isSatisfied
        ? 'DESIDOC / KC Plagiarism Check'
        : ms.resumeStageAfterCorrection,
      documents: [...ms.documents, certDoc],
      plagiarismHistory: [...ms.plagiarismHistory, newRecord],
      correctionRequests: !isSatisfied
        ? [
            ...ms.correctionRequests,
            {
              id: `corr-${Date.now()}`,
              manuscriptId: ms.id,
              requestedBy: user.name,
              requestedByRole: 'DESIDOC_KC',
              workflowStage: 'DESIDOC / KC Plagiarism Check',
              resumeStatus: 'PLAGIARISM_CHECK_PENDING',
              resumeStageLabel: 'DESIDOC / KC Plagiarism Recheck',
              comments: newRecord.remarks,
              requestedAt: now,
              status: 'OPEN',
            },
          ]
        : ms.correctionRequests,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          isSatisfied
            ? `Plagiarism Cleared (${similarityPercentage}%)`
            : `Plagiarism Flagged (${similarityPercentage}% >= 15%)`,
          ms.currentStatus,
          nextStatus,
          'DESIDOC / KC Plagiarism Check',
          newRecord.remarks
        ),
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextRole,
        updated,
        isSatisfied ? 'Plagiarism Result Received (< 15%)' : 'Plagiarism Correction Required (>= 15%)',
        `${updated.referenceNumber}: ${similarityPercentage}% similarity recorded.`,
        'PLAGIARISM',
        nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
      )
    );

    return {
      ok: true,
      statusCode: 200,
      message: `Recorded ${similarityPercentage}% similarity for ${updated.referenceNumber} (${isSatisfied ? 'Satisfied' : 'Correction Required'}).`,
      manuscript: updated,
    };
  });
}

export async function arcAssignSpecialistServer(
  user: PublicUserRecord,
  manuscriptId: string,
  specialistName: string,
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'ARC_MEMBER_SECRETARY') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only ARC Member Secretary can assign specialists.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    const now = new Date().toISOString();
    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: 'ARC Subject Specialist Review',
      currentStatus: 'ARC_SUBJECT_SPECIALIST_PENDING',
      pendingWithRole: 'ARC_SUBJECT_SPECIALIST',
      pendingWithLabel: `ARC Subject Specialist (${specialistName})`,
      pendingAction: 'Review manuscript and submit technical recommendation',
      arcReview: {
        ...ms.arcReview,
        memberSecretaryName: user.name,
        assignedSpecialistName: specialistName,
        assignedAt: now,
        status: 'WITH_SPECIALIST',
      },
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          `Assigned Subject Specialist (${specialistName})`,
          ms.currentStatus,
          'ARC_SUBJECT_SPECIALIST_PENDING',
          'ARC Member Secretary',
          remarks || `Assigned to ${specialistName}.`
        ),
      ],
    };
    data.notifications.unshift(
      createNotification(
        'ARC_SUBJECT_SPECIALIST',
        updated,
        'Assigned for ARC Review',
        `${updated.referenceNumber} assigned to ${specialistName}.`,
        'ARC'
      )
    );
    return { ok: true, statusCode: 200, message: `Assigned ${updated.referenceNumber} to ${specialistName}.`, manuscript: updated };
  });
}

export async function arcSpecialistReviewServer(
  user: PublicUserRecord,
  manuscriptId: string,
  recommendation: 'NO_CHANGES_REQUIRED' | 'CHANGES_REQUIRED',
  comments: string
): Promise<ServerActionResponse> {
  if (user.role !== 'ARC_SUBJECT_SPECIALIST') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only ARC Subject Specialist may submit specialist reviews.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    const now = new Date().toISOString();
    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: 'ARC Member Secretary Outcome Review',
      currentStatus: 'ARC_MEMBER_SECRETARY_PENDING',
      pendingWithRole: 'ARC_MEMBER_SECRETARY',
      pendingWithLabel: 'ARC Member Secretary',
      pendingAction:
        recommendation === 'NO_CHANGES_REQUIRED'
          ? 'Place manuscript before ARC Chairman'
          : 'Return manuscript to Author per specialist recommendation',
      arcReview: {
        ...ms.arcReview,
        assignedSpecialistName: ms.arcReview.assignedSpecialistName || user.name,
        specialistRecommendation: recommendation,
        specialistComments: comments,
        specialistSubmittedAt: now,
        status: 'REVIEW_RECEIVED',
      },
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          recommendation === 'NO_CHANGES_REQUIRED'
            ? 'ARC Specialist: No Changes Required'
            : 'ARC Specialist: Changes Required',
          ms.currentStatus,
          'ARC_MEMBER_SECRETARY_PENDING',
          'ARC Subject Specialist Review',
          comments || recommendation
        ),
      ],
    };
    data.notifications.unshift(
      createNotification(
        'ARC_MEMBER_SECRETARY',
        updated,
        'Specialist Review Submitted',
        `${updated.referenceNumber}: ${recommendation.replace(/_/g, ' ')}.`,
        'ARC'
      )
    );
    return { ok: true, statusCode: 200, message: 'Specialist review submitted to ARC Member Secretary.', manuscript: updated };
  });
}

export async function arcSecretaryOutcomeServer(
  user: PublicUserRecord,
  manuscriptId: string,
  action: 'PUT_TO_CHAIRMAN' | 'RETURN_TO_AUTHOR',
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'ARC_MEMBER_SECRETARY') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only ARC Member Secretary can execute this step.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    if (action === 'PUT_TO_CHAIRMAN' && !ms.arcReview.specialistRecommendation) {
      return {
        ok: false,
        statusCode: 400,
        message: 'Business Rule: Subject Specialist review must be completed before placing before ARC Chairman.',
      };
    }

    const now = new Date().toISOString();
    const isChairman = action === 'PUT_TO_CHAIRMAN';
    const nextStatus: ManuscriptStatus = isChairman ? 'ARC_CHAIRMAN_PENDING' : 'CORRECTION_REQUIRED';
    const nextStage = isChairman ? 'ARC Chairman Decision' : 'Author Correction (ARC Review)';
    const nextRole: RoleId = isChairman ? 'ARC_CHAIRMAN' : 'AUTHOR';

    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: nextStage,
      currentStatus: nextStatus,
      pendingWithRole: nextRole,
      pendingWithLabel: isChairman ? 'ARC Chairman' : `Author (${ms.primaryAuthorName})`,
      pendingAction: isChairman
        ? 'Review Subject Specialist recommendation and issue ARC decision'
        : 'Address ARC corrections and upload new manuscript version',
      correctionCycle: !isChairman ? ms.correctionCycle + 1 : ms.correctionCycle,
      resumeStatusAfterCorrection: !isChairman
        ? 'ARC_MEMBER_SECRETARY_PENDING'
        : ms.resumeStatusAfterCorrection,
      resumeStageAfterCorrection: !isChairman
        ? 'ARC Member Secretary Outcome Review'
        : ms.resumeStageAfterCorrection,
      arcReview: {
        ...ms.arcReview,
        status: isChairman ? 'WITH_CHAIRMAN' : 'CORRECTION_REQUESTED',
      },
      correctionRequests: !isChairman
        ? [
            ...ms.correctionRequests,
            {
              id: `corr-${Date.now()}`,
              manuscriptId: ms.id,
              requestedBy: user.name,
              requestedByRole: 'ARC_MEMBER_SECRETARY',
              workflowStage: 'ARC Review',
              resumeStatus: 'ARC_MEMBER_SECRETARY_PENDING',
              resumeStageLabel: 'ARC Member Secretary',
              comments: remarks || ms.arcReview.specialistComments || 'ARC revisions requested.',
              requestedAt: now,
              status: 'OPEN',
            },
          ]
        : ms.correctionRequests,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          isChairman ? 'Placed Before ARC Chairman' : 'Returned to Author from ARC',
          ms.currentStatus,
          nextStatus,
          'ARC Member Secretary',
          remarks || (isChairman ? 'Placed before Chairman.' : 'Returned to Author.')
        ),
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextRole,
        updated,
        isChairman ? 'Manuscript Placed Before ARC Chairman' : 'ARC Correction Requested',
        `${updated.referenceNumber}: ${remarks || 'Action required.'}`,
        'ARC',
        nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
      )
    );
    return {
      ok: true,
      statusCode: 200,
      message: isChairman
        ? `${updated.referenceNumber} placed before ARC Chairman.`
        : `${updated.referenceNumber} returned to Author for ARC corrections.`,
      manuscript: updated,
    };
  });
}

export async function arcChairmanDecisionServer(
  user: PublicUserRecord,
  manuscriptId: string,
  decision: 'APPROVE_ARC' | 'RETURN_FOR_CORRECTION',
  comments: string
): Promise<ServerActionResponse> {
  if (user.role !== 'ARC_CHAIRMAN') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only ARC Chairman may issue Chairman approval.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    const now = new Date().toISOString();
    const approved = decision === 'APPROVE_ARC';
    const nextStatus: ManuscriptStatus = approved ? 'ARC_PENDING' : 'CORRECTION_REQUIRED';
    const nextStage = approved
      ? 'HRD Forwarding to IREC (ARC Completed)'
      : 'Author Correction (ARC Chairman)';
    const nextRole: RoleId = approved ? 'HRD_PERSONNEL' : 'AUTHOR';

    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: nextStage,
      currentStatus: nextStatus,
      pendingWithRole: nextRole,
      pendingWithLabel: approved ? 'HRD Personnel' : `Author (${ms.primaryAuthorName})`,
      pendingAction: approved
        ? 'Forward ARC-approved manuscript to IREC Six-Stage Review'
        : 'Address ARC Chairman remarks and resubmit',
      correctionCycle: !approved ? ms.correctionCycle + 1 : ms.correctionCycle,
      resumeStatusAfterCorrection: !approved
        ? 'ARC_CHAIRMAN_PENDING'
        : ms.resumeStatusAfterCorrection,
      resumeStageAfterCorrection: !approved
        ? 'ARC Chairman Decision'
        : ms.resumeStageAfterCorrection,
      arcReview: {
        ...ms.arcReview,
        chairmanName: user.name,
        chairmanDecision: approved ? 'APPROVED' : 'RETURNED_FOR_CORRECTION',
        chairmanComments: comments,
        chairmanDecidedAt: now,
        status: approved ? 'COMPLETED' : 'CORRECTION_REQUESTED',
      },
      correctionRequests: !approved
        ? [
            ...ms.correctionRequests,
            {
              id: `corr-${Date.now()}`,
              manuscriptId: ms.id,
              requestedBy: user.name,
              requestedByRole: 'ARC_CHAIRMAN',
              workflowStage: 'ARC Chairman Decision',
              resumeStatus: 'ARC_CHAIRMAN_PENDING',
              resumeStageLabel: 'ARC Chairman Decision',
              comments: comments || 'Returned by ARC Chairman for revision.',
              requestedAt: now,
              status: 'OPEN',
            },
          ]
        : ms.correctionRequests,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          approved ? 'ARC Chairman Approved Manuscript' : 'ARC Chairman Returned for Correction',
          ms.currentStatus,
          nextStatus,
          'ARC Chairman Decision',
          comments || (approved ? 'ARC stage completed.' : 'Returned for correction.')
        ),
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextRole,
        updated,
        approved ? 'ARC Stage Completed' : 'ARC Chairman Correction Requested',
        `${updated.referenceNumber}: ${comments || 'ARC decision recorded.'}`,
        'ARC',
        nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
      )
    );
    return {
      ok: true,
      statusCode: 200,
      message: approved
        ? `ARC approved ${updated.referenceNumber}. Ready for HRD to forward to IREC.`
        : `${updated.referenceNumber} returned for correction.`,
      manuscript: updated,
    };
  });
}

export async function irecStageServer(
  user: PublicUserRecord,
  manuscriptId: string,
  stageNumber: 1 | 2 | 3 | 4 | 5 | 6,
  recommendation: 'NO_CORRECTION_REQUIRED' | 'CORRECTION_REQUIRED',
  comments: string,
  observations: string
): Promise<ServerActionResponse> {
  if (user.role !== 'IREC_COMMITTEE') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only IREC Committee members may review IREC stages.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    const expectedStatus = `IREC_STAGE_${stageNumber}_PENDING` as ManuscriptStatus;
    if (ms.currentStatus !== expectedStatus) {
      return {
        ok: false,
        statusCode: 400,
        message: `Workflow Rule: Manuscript is currently at "${ms.currentStage}". Stages must be completed sequentially without skipping.`,
      };
    }

    const now = new Date().toISOString();
    const isClear = recommendation === 'NO_CORRECTION_REQUIRED';

    let nextStatus: ManuscriptStatus;
    let nextStage: string;
    let nextRole: RoleId;
    let nextLabel: string;
    let nextAction: string;

    if (!isClear) {
      nextStatus = 'CORRECTION_REQUIRED';
      nextStage = `Author Correction (From IREC Stage ${stageNumber})`;
      nextRole = 'AUTHOR';
      nextLabel = `Author (${ms.primaryAuthorName})`;
      nextAction = `Address IREC Stage ${stageNumber} corrections and resubmit (Stages 1–${stageNumber - 1} preserved)`;
    } else if (stageNumber < 6) {
      const nextNum = (stageNumber + 1) as 2 | 3 | 4 | 5 | 6;
      nextStatus = `IREC_STAGE_${nextNum}_PENDING` as ManuscriptStatus;
      nextStage = `IREC Stage ${nextNum} Review`;
      nextRole = 'IREC_COMMITTEE';
      nextLabel = `IREC Committee (Stage ${nextNum})`;
      nextAction = `Perform ${IREC_STAGE_TITLES[nextNum]}`;
    } else {
      nextStatus = 'IREC_PENDING';
      nextStage = 'HRD Forwarding to Director (IREC Completed)';
      nextRole = 'HRD_PERSONNEL';
      nextLabel = 'HRD Personnel';
      nextAction = 'Forward IREC-completed manuscript to Director for final approval';
    }

    const updatedStages = ms.irecStages.map((s) => {
      if (s.stageNumber === stageNumber) {
        return {
          ...s,
          assignedReviewer: user.name,
          assignedDate: s.assignedDate || now.slice(0, 10),
          status: isClear ? ('COMPLETED' as const) : ('CORRECTION_REQUIRED' as const),
          recommendation,
          comments: comments || (isClear ? `Stage ${stageNumber} cleared.` : 'Correction requested.'),
          observations: observations || 'Recorded during IREC panel review.',
          reviewDate: now.slice(0, 10),
        };
      }
      if (isClear && stageNumber < 6 && s.stageNumber === stageNumber + 1) {
        return {
          ...s,
          status: 'PENDING' as const,
          assignedDate: now.slice(0, 10),
          assignedReviewer: user.name,
        };
      }
      return s;
    });

    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: nextStage,
      currentStatus: nextStatus,
      pendingWithRole: nextRole,
      pendingWithLabel: nextLabel,
      pendingAction: nextAction,
      correctionCycle: !isClear ? ms.correctionCycle + 1 : ms.correctionCycle,
      resumeStatusAfterCorrection: !isClear ? expectedStatus : ms.resumeStatusAfterCorrection,
      resumeStageAfterCorrection: !isClear
        ? `IREC Stage ${stageNumber} Review`
        : ms.resumeStageAfterCorrection,
      irecStages: updatedStages,
      correctionRequests: !isClear
        ? [
            ...ms.correctionRequests,
            {
              id: `corr-${Date.now()}`,
              manuscriptId: ms.id,
              requestedBy: user.name,
              requestedByRole: 'IREC_COMMITTEE',
              workflowStage: `IREC Stage ${stageNumber}`,
              resumeStatus: expectedStatus,
              resumeStageLabel: `IREC Stage ${stageNumber} Review`,
              comments: comments || `Correction requested at IREC Stage ${stageNumber}.`,
              requestedAt: now,
              status: 'OPEN',
            },
          ]
        : ms.correctionRequests,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          isClear
            ? `IREC Stage ${stageNumber} Completed`
            : `IREC Stage ${stageNumber} Correction Requested`,
          ms.currentStatus,
          nextStatus,
          `IREC Stage ${stageNumber}`,
          comments || observations || 'IREC review logged.'
        ),
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextRole,
        updated,
        isClear
          ? stageNumber === 6
            ? 'All 6 IREC Stages Completed'
            : `IREC Stage ${stageNumber} Completed`
          : `Correction Requested at IREC Stage ${stageNumber}`,
        `${updated.referenceNumber}: ${comments || nextAction}`,
        'IREC',
        nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
      )
    );

    return {
      ok: true,
      statusCode: 200,
      message: isClear
        ? stageNumber === 6
          ? `IREC Stage 6 completed. ${updated.referenceNumber} returned to HRD for Director routing.`
          : `IREC Stage ${stageNumber} completed. Advanced to Stage ${stageNumber + 1}.`
        : `Returned ${updated.referenceNumber} to Author from IREC Stage ${stageNumber}. Earlier stages preserved.`,
      manuscript: updated,
    };
  });
}

export async function directorDecisionServer(
  user: PublicUserRecord,
  manuscriptId: string,
  decision: 'APPROVE' | 'RETURN',
  remarks: string
): Promise<ServerActionResponse> {
  if (user.role !== 'DIRECTOR') {
    return { ok: false, statusCode: 403, message: 'RBAC Violation: Only the Director may record final approval.' };
  }
  return mutateManuscript(manuscriptId, (data, ms) => {
    if (!ms.irecStages.every((s) => s.status === 'COMPLETED')) {
      return {
        ok: false,
        statusCode: 400,
        message: 'Workflow Rule: Manuscript cannot be approved by Director until all 6 IREC stages are completed.',
      };
    }

    const now = new Date().toISOString();
    const isApproved = decision === 'APPROVE';
    const nextStatus: ManuscriptStatus = isApproved ? 'APPROVED' : 'IREC_STAGE_6_PENDING';
    const nextStage = isApproved
      ? 'HRD Post-Approval Processing'
      : 'IREC Stage 6 Re-examination';
    const nextRole: RoleId = isApproved ? 'HRD_PERSONNEL' : 'IREC_COMMITTEE';

    const approvalDoc: DocumentRecord | null = isApproved
      ? {
          id: `doc-${Date.now()}-dir`,
          manuscriptId: ms.id,
          documentType: 'FINAL_APPROVAL_DOCUMENT',
          label: 'Director Final Approval Order',
          filename: `Director_Approval_${ms.referenceNumber}.pdf`,
          fileExtension: 'pdf',
          fileSizeKb: 245,
          uploadedBy: user.name,
          uploadedByRole: 'DIRECTOR',
          uploadedAt: now,
          versionNumber: ms.currentVersion,
          status: 'ACTIVE',
        }
      : null;

    const updated: Manuscript = {
      ...ms,
      lastUpdated: now,
      previousStage: ms.currentStage,
      currentStage: nextStage,
      currentStatus: nextStatus,
      pendingWithRole: nextRole,
      pendingWithLabel: isApproved ? 'HRD Personnel' : 'IREC Committee',
      pendingAction: isApproved
        ? 'Communicate approval to Author/Co-author, update HRD records, and mark COMPLETED'
        : 'Re-examine manuscript per Director observations',
      directorApproval: {
        directorName: user.name,
        decision: isApproved ? 'APPROVED' : 'RETURNED',
        remarks:
          remarks ||
          (isApproved ? 'Final institutional approval granted.' : 'Returned for re-examination.'),
        approvedAt: now,
      },
      documents: approvalDoc ? [...ms.documents, approvalDoc] : ms.documents,
      irecStages: !isApproved
        ? ms.irecStages.map((s) => (s.stageNumber === 6 ? { ...s, status: 'PENDING' } : s))
        : ms.irecStages,
      history: [
        ...ms.history,
        makeHistory(
          user,
          ms.id,
          isApproved ? 'Director Final Approval Granted' : 'Director Returned for Re-examination',
          ms.currentStatus,
          nextStatus,
          'Director Final Approval',
          remarks || decision
        ),
      ],
    };

    data.notifications.unshift(
      createNotification(
        nextRole,
        updated,
        isApproved ? 'Director Final Approval Granted' : 'Director Returned Manuscript',
        `${updated.referenceNumber}: ${remarks || (isApproved ? 'Ready for HRD post-approval.' : 'Returned to IREC.')}`,
        'DIRECTOR'
      )
    );

    return {
      ok: true,
      statusCode: 200,
      message: isApproved
        ? `Final approval granted for ${updated.referenceNumber}. HRD notified for post-approval archival.`
        : `${updated.referenceNumber} returned to IREC for re-examination.`,
      manuscript: updated,
    };
  });
}
