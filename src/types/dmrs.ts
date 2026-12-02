export type RoleId =
  | 'AUTHOR'
  | 'HRD_PERSONNEL'
  | 'HRD_HEAD'
  | 'HINDI_CELL'
  | 'DESIDOC_KC'
  | 'ARC_MEMBER_SECRETARY'
  | 'ARC_SUBJECT_SPECIALIST'
  | 'ARC_CHAIRMAN'
  | 'IREC_COMMITTEE'
  | 'DIRECTOR';

export type ManuscriptStatus =
  | 'DRAFT'
  | 'SUBMITTED_TO_HRD'
  | 'HRD_VERIFICATION_PENDING'
  | 'HRD_VERIFICATION_IN_PROGRESS'
  | 'HRD_HEAD_REVIEW_PENDING'
  | 'HINDI_CELL_PENDING'
  | 'HINDI_CELL_IN_PROGRESS'
  | 'PLAGIARISM_CHECK_PENDING'
  | 'PLAGIARISM_CHECK_IN_PROGRESS'
  | 'PLAGIARISM_RESULT_RECEIVED'
  | 'PLAGIARISM_CORRECTION_REQUIRED'
  | 'ARC_PENDING'
  | 'ARC_MEMBER_SECRETARY_PENDING'
  | 'ARC_SUBJECT_SPECIALIST_PENDING'
  | 'ARC_CHAIRMAN_PENDING'
  | 'IREC_PENDING'
  | 'IREC_STAGE_1_PENDING'
  | 'IREC_STAGE_2_PENDING'
  | 'IREC_STAGE_3_PENDING'
  | 'IREC_STAGE_4_PENDING'
  | 'IREC_STAGE_5_PENDING'
  | 'IREC_STAGE_6_PENDING'
  | 'DIRECTOR_APPROVAL_PENDING'
  | 'CORRECTION_REQUIRED'
  | 'RESUBMITTED'
  | 'APPROVED'
  | 'COMPLETED';

export type WorkflowCheckpoint =
  | 'AUTHOR_SUBMISSION'
  | 'HRD_VERIFICATION'
  | 'HINDI_CELL'
  | 'PLAGIARISM_CHECK'
  | 'HRD_HEAD'
  | 'ARC_MEMBER_SECRETARY'
  | 'ARC_SUBJECT_SPECIALIST'
  | 'ARC_CHAIRMAN'
  | 'IREC_STAGE_1'
  | 'IREC_STAGE_2'
  | 'IREC_STAGE_3'
  | 'IREC_STAGE_4'
  | 'IREC_STAGE_5'
  | 'IREC_STAGE_6'
  | 'DIRECTOR_APPROVAL'
  | 'HRD_POST_APPROVAL';

export type DocumentType =
  | 'ORIGINAL_MANUSCRIPT'
  | 'HRD_FORM'
  | 'DECLARATION'
  | 'UNDERTAKING'
  | 'APPENDIX_A'
  | 'CO_AUTHOR_DOCUMENT'
  | 'HINDI_MANUSCRIPT'
  | 'ENGLISH_TRANSLATION'
  | 'HINDI_CELL_OBSERVATION'
  | 'PLAGIARISM_REPORT'
  | 'CORRECTED_MANUSCRIPT'
  | 'ARC_REVIEW_DOCUMENT'
  | 'IREC_REVIEW_DOCUMENT'
  | 'FINAL_APPROVAL_DOCUMENT'
  | 'OTHER_SUPPORTING';

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  password: string;
  role: RoleId;
  department: string;
  designation: string;
  active: boolean;
  createdAt: string;
}

export interface CoAuthor {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  authorOrder: number;
  declarationVerified: boolean;
}

export interface DocumentRecord {
  id: string;
  manuscriptId: string;
  documentType: DocumentType;
  label: string;
  filename: string;
  fileExtension: string;
  fileSizeKb: number;
  uploadedBy: string;
  uploadedByRole: RoleId;
  uploadedAt: string;
  versionNumber: number;
  status: 'ACTIVE' | 'ARCHIVED';
  summaryNote?: string;
}

export interface ManuscriptVersion {
  versionNumber: number;
  submittedAt: string;
  submittedBy: string;
  correctionCycle: number;
  notes: string;
  documentIds: string[];
}

export interface PlagiarismRecord {
  id: string;
  manuscriptId: string;
  versionNumber: number;
  recheckNumber: number;
  similarityPercentage: number;
  resultStatus: 'SATISFIED' | 'CORRECTION_REQUIRED';
  checkedBy: string;
  checkedOn: string;
  certificateFilename: string;
  remarks: string;
}

export interface ARCReviewState {
  memberSecretaryName?: string;
  assignedSpecialistId?: string;
  assignedSpecialistName?: string;
  assignedAt?: string;
  specialistRecommendation?: 'NO_CHANGES_REQUIRED' | 'CHANGES_REQUIRED';
  specialistComments?: string;
  specialistSubmittedAt?: string;
  chairmanName?: string;
  chairmanDecision?: 'APPROVED' | 'RETURNED_FOR_CORRECTION';
  chairmanComments?: string;
  chairmanDecidedAt?: string;
  status: 'NOT_STARTED' | 'WITH_MEMBER_SECRETARY' | 'WITH_SPECIALIST' | 'REVIEW_RECEIVED' | 'WITH_CHAIRMAN' | 'COMPLETED' | 'CORRECTION_REQUESTED';
}

export interface IRECStageRecord {
  stageNumber: 1 | 2 | 3 | 4 | 5 | 6;
  stageTitle: string;
  assignedReviewer?: string;
  assignedDate?: string;
  status: 'NOT_STARTED' | 'PENDING' | 'COMPLETED' | 'CORRECTION_REQUIRED';
  recommendation?: 'NO_CORRECTION_REQUIRED' | 'CORRECTION_REQUIRED';
  comments?: string;
  observations?: string;
  reviewDate?: string;
}

export interface CorrectionRequest {
  id: string;
  manuscriptId: string;
  requestedBy: string;
  requestedByRole: RoleId;
  workflowStage: string;
  resumeStatus: ManuscriptStatus;
  resumeStageLabel: string;
  comments: string;
  requestedAt: string;
  status: 'OPEN' | 'RESOLVED';
  resolvedAt?: string;
  resolvedVersionNumber?: number;
}

export interface WorkflowHistoryEntry {
  id: string;
  manuscriptId: string;
  userId: string;
  userName: string;
  userRole: RoleId;
  action: string;
  previousStatus: ManuscriptStatus;
  newStatus: ManuscriptStatus;
  workflowStage: string;
  comments: string;
  timestamp: string;
}

export interface PendingTask {
  id: string;
  manuscriptId: string;
  assignedRole: RoleId;
  assignedUserName?: string;
  workflowStage: string;
  requiredAction: string;
  assignedAt: string;
  status: 'PENDING' | 'COMPLETED';
  completedAt?: string;
}

export interface NotificationItem {
  id: string;
  recipientRole: RoleId;
  recipientUserId?: string;
  manuscriptId: string;
  manuscriptRef: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  actionType: string;
}

export interface Manuscript {
  id: string;
  referenceNumber: string;
  title: string;
  abstract: string;
  keywords: string[];
  language: 'English' | 'Hindi' | 'Bilingual';
  manuscriptType: 'Research Paper' | 'Technical Report' | 'Review Article' | 'Monograph';
  department: string;
  confidentialLevel: 'Standard' | 'Restricted' | 'Confidential';
  primaryAuthorId: string;
  primaryAuthorName: string;
  primaryAuthorEmail: string;
  coAuthors: CoAuthor[];
  submissionDate: string;
  lastUpdated: string;
  completedDate?: string;
  currentStage: string;
  previousStage: string;
  currentStatus: ManuscriptStatus;
  pendingWithRole: RoleId | 'NONE';
  pendingWithLabel: string;
  pendingAction: string;
  currentVersion: number;
  correctionCycle: number;
  resumeStatusAfterCorrection?: ManuscriptStatus;
  resumeStageAfterCorrection?: string;
  hindiCellRequired: boolean;
  hindiCellCompleted: boolean;
  hindiCellRemarks?: string;
  hrdHeadCompleted: boolean;
  hrdHeadDecision?: string;
  hrdHeadRemarks?: string;
  approvalCommunicated: boolean;
  archivalReference?: string;
  directorApproval?: {
    directorName: string;
    decision: 'APPROVED' | 'RETURNED';
    remarks: string;
    approvedAt: string;
  };
  documents: DocumentRecord[];
  versions: ManuscriptVersion[];
  plagiarismHistory: PlagiarismRecord[];
  arcReview: ARCReviewState;
  irecStages: IRECStageRecord[];
  correctionRequests: CorrectionRequest[];
  history: WorkflowHistoryEntry[];
  pendingTasks: PendingTask[];
}

export interface RoleDefinition {
  id: RoleId;
  label: string;
  shortLabel: string;
  departmentScope: string;
  description: string;
  menus: string[];
  dashboardCards: string[];
}
