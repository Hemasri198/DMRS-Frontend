import type { ManuscriptStatus, RoleDefinition, RoleId } from '../types/dmrs.ts';

export const ROLE_DEFINITIONS: Record<RoleId, RoleDefinition> = {
  AUTHOR: {
    id: 'AUTHOR',
    label: 'Author',
    shortLabel: 'Author',
    departmentScope: 'Research & Authorship',
    description:
      'Submit new research manuscripts, attach mandatory forms and co-authors, track workflow stages, and upload corrected versions.',
    menus: [
      'Dashboard',
      'Profile',
      'New Manuscript',
      'My Manuscripts',
      'Upload Documents',
      'Track Status',
      'Review History',
      'Comments / Observations',
      'Correction Required',
      'Resubmit Manuscript',
      'Notifications',
    ],
    dashboardCards: [
      'Total Submitted Manuscripts',
      'Under Review',
      'Correction Required',
      'Approved / Completed',
    ],
  },
  HRD_PERSONNEL: {
    id: 'HRD_PERSONNEL',
    label: 'HRD Personnel',
    shortLabel: 'HRD Personnel',
    departmentScope: 'Central Workflow Coordination',
    description:
      'Verify incoming submissions, route Hindi papers to Hindi Cell, coordinate DESIDOC/KC plagiarism checks, manage ARC/IREC/Director routing, and archive completed approvals.',
    menus: [
      'Dashboard',
      'New Submissions',
      'Manuscript Verification',
      'Hindi Cell',
      'DESIDOC / KC',
      'HRD Head',
      'ARC',
      'IREC',
      'Director Approval',
      'Correction / Resubmission',
      'Approval Communication',
      'HRD Records',
      'Manuscript History',
      'Notifications',
    ],
    dashboardCards: [
      'New Submissions',
      'Verification Pending',
      'Incomplete Submissions',
      'Hindi Cell Pending',
      'Plagiarism Pending',
      'Plagiarism Correction Required',
      'HRD Head Pending',
      'ARC Processing',
      'IREC Processing',
      'Director Approval Pending',
      'Completed Manuscripts',
    ],
  },
  HRD_HEAD: {
    id: 'HRD_HEAD',
    label: 'HRD Head',
    shortLabel: 'HRD Head',
    departmentScope: 'HRD Supervisory Authority',
    description:
      'Review manuscripts escalated at organizational HRD checkpoints, record executive recommendations, and forward or return submissions.',
    menus: [
      'Dashboard',
      'Pending Review',
      'Manuscript Details',
      'Review / Comments',
      'Decision / Recommendation',
      'Forward / Return',
      'Review History',
      'Notifications',
    ],
    dashboardCards: [
      'Pending HRD Head Review',
      'Reviewed & Forwarded',
      'Returned for Action',
      'Total Active Manuscripts',
    ],
  },
  HINDI_CELL: {
    id: 'HINDI_CELL',
    label: 'Hindi Cell',
    shortLabel: 'Hindi Cell',
    departmentScope: 'Hindi Language & Spelling Review',
    description:
      'Perform conditional spelling, terminology, and language checks on Hindi-language manuscripts and submit observations back to HRD.',
    menus: [
      'Dashboard',
      'Assigned Manuscripts',
      'Manuscript Review',
      'Corrections / Comments',
      'Submit Review',
      'Review History',
      'Notifications',
    ],
    dashboardCards: [
      'Assigned Hindi Manuscripts',
      'Language Check In Progress',
      'Completed Reviews',
      'Returned to HRD',
    ],
  },
  DESIDOC_KC: {
    id: 'DESIDOC_KC',
    label: 'DESIDOC / KC',
    shortLabel: 'DESIDOC / KC',
    departmentScope: 'Plagiarism Verification Unit',
    description:
      'Run plagiarism checks, record exact similarity percentages (< 15% threshold), upload official plagiarism certificates, and process rechecks.',
    menus: [
      'Dashboard',
      'Assigned Manuscripts',
      'Plagiarism Check',
      'Plagiarism Result',
      'Upload Report',
      'Recheck',
      'Plagiarism History',
      'Notifications',
    ],
    dashboardCards: [
      'Assigned for Plagiarism Check',
      'Cleared (< 15% Similarity)',
      'Flagged (>= 15% Similarity)',
      'Recheck Cycles Logged',
    ],
  },
  ARC_MEMBER_SECRETARY: {
    id: 'ARC_MEMBER_SECRETARY',
    label: 'ARC Member Secretary',
    shortLabel: 'ARC Member Sec.',
    departmentScope: 'Article Review Committee · Secretariat',
    description:
      'Receive manuscripts from HRD, assign Subject Specialists, review specialist recommendations, return for corrections, and place eligible papers before the ARC Chairman.',
    menus: [
      'Dashboard',
      'ARC Manuscripts',
      'Put to Subject Specialist',
      'Review Outcome',
      'Correction / Return',
      'Put to Chairman',
      'ARC History',
      'Notifications',
    ],
    dashboardCards: [
      'Awaiting Specialist Assignment',
      'With Subject Specialist',
      'Specialist Outcome Received',
      'Placed Before Chairman',
    ],
  },
  ARC_SUBJECT_SPECIALIST: {
    id: 'ARC_SUBJECT_SPECIALIST',
    label: 'ARC Subject Specialist',
    shortLabel: 'ARC Specialist',
    departmentScope: 'Article Review Committee · Technical Review',
    description:
      'Evaluate assigned manuscripts technically, record detailed comments and observations, and submit recommendations to the ARC Member Secretary.',
    menus: [
      'Dashboard',
      'Assigned Manuscripts',
      'Manuscript Review',
      'Comments / Observations',
      'Recommendation',
      'Submit Review',
      'Review History',
    ],
    dashboardCards: [
      'Assigned for Technical Review',
      'Completed Reviews',
      'Changes Recommended',
      'No Changes Recommended',
    ],
  },
  ARC_CHAIRMAN: {
    id: 'ARC_CHAIRMAN',
    label: 'ARC Chairman',
    shortLabel: 'ARC Chairman',
    departmentScope: 'Article Review Committee · Chair',
    description:
      'Examine manuscripts placed by the Member Secretary alongside Subject Specialist recommendations and issue final ARC committee approval.',
    menus: [
      'Dashboard',
      'Pending ARC Approval',
      'Manuscript Review',
      'ARC Review Details',
      'Decision / Approval',
      'ARC History',
      'Notifications',
    ],
    dashboardCards: [
      'Pending Chairman Decision',
      'ARC Approved (Ready for IREC)',
      'Returned for Revision',
      'Total ARC Decisions',
    ],
  },
  IREC_COMMITTEE: {
    id: 'IREC_COMMITTEE',
    label: 'IREC Committee',
    shortLabel: 'IREC Committee',
    departmentScope: 'Institutional Review & Ethics Committee (6 Stages)',
    description:
      'Conduct the structured six-stage IREC review, record per-stage observations, request corrections with stage preservation, and submit completed IREC outcomes to HRD.',
    menus: [
      'Dashboard',
      'Assigned Manuscripts',
      'Stage 1 Review',
      'Stage 2 Review',
      'Stage 3 Review',
      'Stage 4 Review',
      'Stage 5 Review',
      'Stage 6 Review',
      'Comments / Observations',
      'Correction Required',
      'Resubmitted Manuscripts',
      'Review History',
      'Complete IREC Review',
      'Notifications',
    ],
    dashboardCards: [
      'Assigned to IREC',
      'Stages 1–3 Active',
      'Stages 4–6 Active',
      'Correction / Resubmitted',
      'IREC Completed',
    ],
  },
  DIRECTOR: {
    id: 'DIRECTOR',
    label: 'Director',
    shortLabel: 'Director',
    departmentScope: 'Final Institutional Approval Authority',
    description:
      'Review IREC-completed manuscripts together with full ARC and IREC review trails and grant final institutional approval.',
    menus: [
      'Dashboard',
      'Pending Approval',
      'Manuscript Details',
      'Review History',
      'Final Review',
      'Final Decision / Approval',
      'Notifications',
    ],
    dashboardCards: [
      'Pending Final Approval',
      'Final Approval Granted',
      'Returned for Re-examination',
      'Total Reviewed',
    ],
  },
};

export const COMMON_MENUS = ['Search', 'Notifications', 'Profile', 'Change Password'] as const;

export const ALL_ROLE_IDS: RoleId[] = Object.keys(ROLE_DEFINITIONS) as RoleId[];

export function getStatusLabel(status: ManuscriptStatus): string {
  const map: Record<ManuscriptStatus, string> = {
    DRAFT: 'Draft',
    SUBMITTED_TO_HRD: 'Submitted to HRD',
    HRD_VERIFICATION_PENDING: 'HRD Verification Pending',
    HRD_VERIFICATION_IN_PROGRESS: 'HRD Verification In Progress',
    HRD_HEAD_REVIEW_PENDING: 'HRD Head Review Pending',
    HINDI_CELL_PENDING: 'Hindi Cell Pending',
    HINDI_CELL_IN_PROGRESS: 'Hindi Cell In Progress',
    PLAGIARISM_CHECK_PENDING: 'Plagiarism Check Pending',
    PLAGIARISM_CHECK_IN_PROGRESS: 'Plagiarism Check In Progress',
    PLAGIARISM_RESULT_RECEIVED: 'Plagiarism Result Received',
    PLAGIARISM_CORRECTION_REQUIRED: 'Plagiarism Correction Required',
    ARC_PENDING: 'ARC Processing Pending',
    ARC_MEMBER_SECRETARY_PENDING: 'ARC Member Secretary Pending',
    ARC_SUBJECT_SPECIALIST_PENDING: 'ARC Subject Specialist Pending',
    ARC_CHAIRMAN_PENDING: 'ARC Chairman Decision Pending',
    IREC_PENDING: 'IREC Pending',
    IREC_STAGE_1_PENDING: 'IREC Stage 1 Pending',
    IREC_STAGE_2_PENDING: 'IREC Stage 2 Pending',
    IREC_STAGE_3_PENDING: 'IREC Stage 3 Pending',
    IREC_STAGE_4_PENDING: 'IREC Stage 4 Pending',
    IREC_STAGE_5_PENDING: 'IREC Stage 5 Pending',
    IREC_STAGE_6_PENDING: 'IREC Stage 6 Pending',
    DIRECTOR_APPROVAL_PENDING: 'Director Approval Pending',
    CORRECTION_REQUIRED: 'Correction Required',
    RESUBMITTED: 'Resubmitted',
    APPROVED: 'Approved by Director',
    COMPLETED: 'Completed & Archived',
  };
  return map[status] ?? status;
}

export type SemanticTone = 'nominal' | 'warning' | 'alert' | 'neutral' | 'active';

export function getStatusTone(status: ManuscriptStatus): SemanticTone {
  if (status === 'COMPLETED' || status === 'APPROVED' || status === 'PLAGIARISM_RESULT_RECEIVED') {
    return 'nominal';
  }
  if (
    status === 'CORRECTION_REQUIRED' ||
    status === 'PLAGIARISM_CORRECTION_REQUIRED'
  ) {
    return 'alert';
  }
  if (
    status.includes('PENDING') ||
    status === 'SUBMITTED_TO_HRD' ||
    status === 'RESUBMITTED'
  ) {
    return 'warning';
  }
  if (status.includes('IN_PROGRESS')) {
    return 'active';
  }
  return 'neutral';
}

export function getToneClasses(tone: SemanticTone): string {
  switch (tone) {
    case 'nominal':
      return 'text-emerald-700';
    case 'warning':
      return 'text-amber-700';
    case 'alert':
      return 'text-red-700';
    case 'active':
      return 'text-blue-700';
    default:
      return 'text-slate-600';
  }
}

export const IREC_STAGE_TITLES: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: 'Stage 1: Initial Protocol & Eligibility Screening',
  2: 'Stage 2: Methodology & Technical Rigor Review',
  3: 'Stage 3: Ethics, Compliance & Security Assessment',
  4: 'Stage 4: Data Integrity & Citation Verification',
  5: 'Stage 5: Editorial & Classification Standard Check',
  6: 'Stage 6: Final IREC Committee Clearance',
};
