import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { COMMON_MENUS, IREC_STAGE_TITLES, ROLE_DEFINITIONS } from '../config/roles';
import { INITIAL_MANUSCRIPTS, INITIAL_NOTIFICATIONS, INITIAL_USERS } from '../data/seedData';
import {
  CoAuthor,
  DocumentRecord,
  DocumentType,
  Manuscript,
  ManuscriptStatus,
  NotificationItem,
  RoleId,
  UserAccount,
  WorkflowHistoryEntry,
} from '../types/dmrs';

const STORAGE_KEYS = {
  USERS: 'dmrs_users_v1',
  MANUSCRIPTS: 'dmrs_manuscripts_v1',
  NOTIFICATIONS: 'dmrs_notifications_v1',
  SESSION_USER_ID: 'dmrs_session_user_id_v1',
};

export interface LoginPayload {
  username: string;
  email: string;
  password: string;
  role: RoleId;
}

export interface SignupPayload {
  username: string;
  name: string;
  email: string;
  password: string;
  role: RoleId;
  department: string;
  designation: string;
}

export interface NewManuscriptPayload {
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

export interface ActionResult {
  ok: boolean;
  message: string;
  manuscriptId?: string;
}

interface DmrsContextValue {
  users: UserAccount[];
  currentUser: UserAccount | null;
  manuscripts: Manuscript[];
  visibleManuscripts: Manuscript[];
  notifications: NotificationItem[];
  unreadCount: number;
  activeMenu: string;
  selectedManuscriptId: string | null;
  rbacNotice: string | null;
  setActiveMenu: (menu: string) => void;
  openManuscript: (id: string) => void;
  closeManuscript: () => void;
  clearRbacNotice: () => void;
  login: (payload: LoginPayload) => ActionResult;
  signup: (payload: SignupPayload) => ActionResult;
  logout: () => void;
  updateProfile: (updates: { name: string; department: string; designation: string }) => ActionResult;
  changePassword: (currentPassword: string, newPassword: string) => ActionResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
  hasMenuAccess: (menu: string) => boolean;
  canAccessManuscript: (user: UserAccount, ms: Manuscript) => boolean;

  // Author workflow actions
  submitNewManuscript: (payload: NewManuscriptPayload) => ActionResult;
  resubmitCorrectedManuscript: (
    manuscriptId: string,
    filename: string,
    notes: string,
    supportingDocs?: { documentType: DocumentType; label: string; filename: string }[]
  ) => ActionResult;
  uploadAdditionalDocument: (
    manuscriptId: string,
    documentType: DocumentType,
    label: string,
    filename: string
  ) => ActionResult;

  // HRD Personnel actions
  hrdVerifySubmission: (
    manuscriptId: string,
    outcome: 'COMPLETE_ENGLISH' | 'COMPLETE_HINDI' | 'INCOMPLETE',
    remarks: string
  ) => ActionResult;
  hrdForwardToDesidoc: (manuscriptId: string, remarks: string) => ActionResult;
  hrdForwardToHrdHead: (manuscriptId: string, remarks: string) => ActionResult;
  hrdForwardToArc: (manuscriptId: string, remarks: string) => ActionResult;
  hrdForwardToIrec: (manuscriptId: string, remarks: string) => ActionResult;
  hrdForwardToDirector: (manuscriptId: string, remarks: string) => ActionResult;
  hrdCompletePostApproval: (
    manuscriptId: string,
    archivalRef: string,
    remarks: string
  ) => ActionResult;

  // HRD Head actions
  hrdHeadRecordDecision: (
    manuscriptId: string,
    decision: 'FORWARD_NEXT' | 'RETURN_TO_HRD' | 'RETURN_TO_AUTHOR',
    remarks: string
  ) => ActionResult;

  // Hindi Cell actions
  hindiCellSubmitReview: (
    manuscriptId: string,
    outcome: 'CLEARED' | 'CORRECTION_NEEDED',
    remarks: string
  ) => ActionResult;

  // DESIDOC / KC actions
  desidocRecordPlagiarism: (
    manuscriptId: string,
    similarityPercentage: number,
    certificateFilename: string,
    remarks: string
  ) => ActionResult;

  // ARC actions (Member Secretary, Subject Specialist, Chairman)
  arcAssignSpecialist: (
    manuscriptId: string,
    specialistName: string,
    remarks: string
  ) => ActionResult;
  arcSpecialistSubmitReview: (
    manuscriptId: string,
    recommendation: 'NO_CHANGES_REQUIRED' | 'CHANGES_REQUIRED',
    comments: string
  ) => ActionResult;
  arcSecretaryProcessOutcome: (
    manuscriptId: string,
    action: 'PUT_TO_CHAIRMAN' | 'RETURN_TO_AUTHOR',
    remarks: string
  ) => ActionResult;
  arcChairmanDecision: (
    manuscriptId: string,
    decision: 'APPROVE_ARC' | 'RETURN_FOR_CORRECTION',
    comments: string
  ) => ActionResult;

  // IREC 6-stage actions
  irecProcessStage: (
    manuscriptId: string,
    stageNumber: 1 | 2 | 3 | 4 | 5 | 6,
    recommendation: 'NO_CORRECTION_REQUIRED' | 'CORRECTION_REQUIRED',
    comments: string,
    observations: string
  ) => ActionResult;

  // Director actions
  directorFinalDecision: (
    manuscriptId: string,
    decision: 'APPROVE' | 'RETURN',
    remarks: string
  ) => ActionResult;
}

const DmrsContext = createContext<DmrsContextValue | null>(null);

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const DmrsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<UserAccount[]>(() =>
    loadFromStorage(STORAGE_KEYS.USERS, INITIAL_USERS)
  );
  const [manuscripts, setManuscripts] = useState<Manuscript[]>(() =>
    loadFromStorage(STORAGE_KEYS.MANUSCRIPTS, INITIAL_MANUSCRIPTS)
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS)
  );
  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    loadFromStorage<string | null>(STORAGE_KEYS.SESSION_USER_ID, null)
  );
  const [activeMenu, setActiveMenuState] = useState<string>('Dashboard');
  const [selectedManuscriptId, setSelectedManuscriptId] = useState<string | null>(null);
  const [rbacNotice, setRbacNotice] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MANUSCRIPTS, JSON.stringify(manuscripts));
  }, [manuscripts]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SESSION_USER_ID, JSON.stringify(sessionUserId));
  }, [sessionUserId]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === sessionUserId) ?? null,
    [users, sessionUserId]
  );

  const hasMenuAccess = (menu: string): boolean => {
    if (!currentUser) return false;
    const roleMenus = ROLE_DEFINITIONS[currentUser.role].menus;
    return (
      roleMenus.includes(menu) ||
      (COMMON_MENUS as readonly string[]).includes(menu)
    );
  };

  const setActiveMenu = (menu: string) => {
    if (!currentUser) return;
    if (!hasMenuAccess(menu)) {
      setRbacNotice(
        `Access Denied (RBAC): Role "${ROLE_DEFINITIONS[currentUser.role].label}" is not authorized to open "${menu}".`
      );
      return;
    }
    setRbacNotice(null);
    setSelectedManuscriptId(null);
    setActiveMenuState(menu);
  };

  const canAccessManuscript = (user: UserAccount, ms: Manuscript): boolean => {
    switch (user.role) {
      case 'AUTHOR':
        return (
          ms.primaryAuthorId === user.id ||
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
  };

  const visibleManuscripts = useMemo(() => {
    if (!currentUser) return [];
    return manuscripts.filter((ms) => canAccessManuscript(currentUser, ms));
  }, [currentUser, manuscripts]);

  const roleNotifications = useMemo(() => {
    if (!currentUser) return [];
    return notifications.filter((n) => {
      if (n.recipientRole !== currentUser.role) return false;
      if (n.recipientUserId && n.recipientUserId !== currentUser.id) return false;
      return true;
    });
  }, [currentUser, notifications]);

  const unreadCount = useMemo(
    () => roleNotifications.filter((n) => !n.read).length,
    [roleNotifications]
  );

  const openManuscript = (id: string) => {
    if (!currentUser) return;
    const ms = manuscripts.find((m) => m.id === id);
    if (!ms) {
      setRbacNotice('Manuscript record not found.');
      return;
    }
    if (!canAccessManuscript(currentUser, ms)) {
      setRbacNotice(
        `Access Denied (RBAC): ${ROLE_DEFINITIONS[currentUser.role].label} (${currentUser.name}) does not have permission to view ${ms.referenceNumber}.`
      );
      return;
    }
    setRbacNotice(null);
    setSelectedManuscriptId(id);
  };

  const closeManuscript = () => {
    setSelectedManuscriptId(null);
  };

  const clearRbacNotice = () => setRbacNotice(null);

  const login = (payload: LoginPayload): ActionResult => {
    const username = payload.username.trim().toLowerCase();
    const email = payload.email.trim().toLowerCase();
    const password = payload.password;

    if (!username || !email || !password || !payload.role) {
      return { ok: false, message: 'All fields (username, email, password, and role) are required.' };
    }

    const matchedUser = users.find(
      (u) =>
        u.username.toLowerCase() === username &&
        u.email.toLowerCase() === email &&
        u.password === password
    );

    if (!matchedUser) {
      return {
        ok: false,
        message: 'Invalid username, email, or password. Verify credentials or use a demo account.',
      };
    }

    if (matchedUser.role !== payload.role) {
      return {
        ok: false,
        message: `Role mismatch (RBAC): This account is authorized for "${ROLE_DEFINITIONS[matchedUser.role].label}", not "${ROLE_DEFINITIONS[payload.role].label}".`,
      };
    }

    if (!matchedUser.active) {
      return { ok: false, message: 'Account is deactivated. Contact HRD administrator.' };
    }

    setSessionUserId(matchedUser.id);
    setActiveMenuState('Dashboard');
    setSelectedManuscriptId(null);
    setRbacNotice(null);
    return {
      ok: true,
      message: `Signed in as ${matchedUser.name} (${ROLE_DEFINITIONS[matchedUser.role].label}).`,
    };
  };

  const signup = (payload: SignupPayload): ActionResult => {
    const username = payload.username.trim();
    const email = payload.email.trim().toLowerCase();

    if (!username || !payload.name.trim() || !email || !payload.password || !payload.role) {
      return { ok: false, message: 'Please complete all required registration fields.' };
    }
    if (payload.password.length < 6) {
      return { ok: false, message: 'Password must be at least 6 characters.' };
    }
    if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      return { ok: false, message: 'Username is already registered.' };
    }
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return { ok: false, message: 'Email address is already registered.' };
    }

    const newUser: UserAccount = {
      id: `usr-${Date.now()}`,
      username,
      name: payload.name.trim(),
      email,
      password: payload.password,
      role: payload.role,
      department: payload.department.trim() || ROLE_DEFINITIONS[payload.role].departmentScope,
      designation: payload.designation.trim() || ROLE_DEFINITIONS[payload.role].label,
      active: true,
      createdAt: new Date().toISOString(),
    };

    setUsers((prev) => [...prev, newUser]);
    setSessionUserId(newUser.id);
    setActiveMenuState('Dashboard');
    setSelectedManuscriptId(null);
    setRbacNotice(null);
    return {
      ok: true,
      message: `Account registered and signed in as ${ROLE_DEFINITIONS[newUser.role].label}.`,
    };
  };

  const logout = () => {
    setSessionUserId(null);
    setActiveMenuState('Dashboard');
    setSelectedManuscriptId(null);
    setRbacNotice(null);
  };

  const updateProfile = (updates: {
    name: string;
    department: string;
    designation: string;
  }): ActionResult => {
    if (!currentUser) return { ok: false, message: 'Not authenticated.' };
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              name: updates.name.trim() || u.name,
              department: updates.department.trim() || u.department,
              designation: updates.designation.trim() || u.designation,
            }
          : u
      )
    );
    return { ok: true, message: 'Profile updated successfully.' };
  };

  const changePassword = (currentPassword: string, newPassword: string): ActionResult => {
    if (!currentUser) return { ok: false, message: 'Not authenticated.' };
    if (currentUser.password !== currentPassword) {
      return { ok: false, message: 'Current password is incorrect.' };
    }
    if (newPassword.length < 6) {
      return { ok: false, message: 'New password must be at least 6 characters.' };
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, password: newPassword } : u))
    );
    return { ok: true, message: 'Password updated successfully.' };
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) =>
        n.recipientRole === currentUser.role &&
        (!n.recipientUserId || n.recipientUserId === currentUser.id)
          ? { ...n, read: true }
          : n
      )
    );
  };

  const resetDemoData = () => {
    setUsers(INITIAL_USERS);
    setManuscripts(INITIAL_MANUSCRIPTS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setSelectedManuscriptId(null);
    setActiveMenuState('Dashboard');
    setRbacNotice(null);
  };

  const pushNotification = (
    recipientRole: RoleId,
    ms: { id: string; referenceNumber: string },
    title: string,
    message: string,
    actionType: string,
    recipientUserId?: string
  ) => {
    const item: NotificationItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
    setNotifications((prev) => [item, ...prev]);
  };

  const makeHistory = (
    user: UserAccount,
    msId: string,
    action: string,
    previousStatus: ManuscriptStatus,
    newStatus: ManuscriptStatus,
    workflowStage: string,
    comments: string
  ): WorkflowHistoryEntry => ({
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
  });

  const submitNewManuscript = (payload: NewManuscriptPayload): ActionResult => {
    if (!currentUser || currentUser.role !== 'AUTHOR') {
      return { ok: false, message: 'RBAC Violation: Only Authors may submit new manuscripts.' };
    }
    if (!payload.title.trim() || !payload.abstract.trim()) {
      return { ok: false, message: 'Manuscript title and abstract are mandatory.' };
    }

    const docTypes = new Set(payload.documents.map((d) => d.documentType));
    const hasMainPaper =
      docTypes.has('ORIGINAL_MANUSCRIPT') || docTypes.has('HINDI_MANUSCRIPT');
    if (
      !hasMainPaper ||
      !docTypes.has('HRD_FORM') ||
      !docTypes.has('DECLARATION') ||
      !docTypes.has('UNDERTAKING')
    ) {
      return {
        ok: false,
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
        message:
          'Per institutional rules, Hindi manuscripts require an accompanying English version document.',
      };
    }

    const now = new Date().toISOString();
    const nextNum = 114 + manuscripts.length;
    const msId = `ms-${Date.now()}`;
    const referenceNumber = `DMRS-2026-0${nextNum}`;

    const docs: DocumentRecord[] = payload.documents.map((d, idx) => ({
      id: `doc-${Date.now()}-${idx}`,
      manuscriptId: msId,
      documentType: d.documentType,
      label: d.label,
      filename: d.filename,
      fileExtension: d.filename.split('.').pop() || 'pdf',
      fileSizeKb: d.fileSizeKb || 1024,
      uploadedBy: currentUser.name,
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
      keywords: payload.keywords,
      language: payload.language,
      manuscriptType: payload.manuscriptType,
      department: payload.department.trim() || currentUser.department,
      confidentialLevel: payload.confidentialLevel,
      primaryAuthorId: currentUser.id,
      primaryAuthorName: currentUser.name,
      primaryAuthorEmail: currentUser.email,
      coAuthors: payload.coAuthors.map((ca, idx) => ({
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
          submittedBy: currentUser.name,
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
          currentUser,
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

    setManuscripts((prev) => [newMs, ...prev]);
    pushNotification(
      'HRD_PERSONNEL',
      newMs,
      'New Manuscript Submission Received',
      `${currentUser.name} submitted ${referenceNumber} (${newMs.language}).`,
      'SUBMISSION'
    );
    return {
      ok: true,
      message: `Manuscript submitted successfully. Assigned Reference ID: ${referenceNumber}.`,
      manuscriptId: msId,
    };
  };

  const resubmitCorrectedManuscript = (
    manuscriptId: string,
    filename: string,
    notes: string,
    supportingDocs: { documentType: DocumentType; label: string; filename: string }[] = []
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'AUTHOR') {
      return { ok: false, message: 'RBAC Violation: Only the Author may resubmit.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    if (ms.primaryAuthorId !== currentUser.id) {
      return { ok: false, message: 'RBAC Violation: You cannot modify another Author’s manuscript.' };
    }
    if (
      ms.currentStatus !== 'CORRECTION_REQUIRED' &&
      ms.currentStatus !== 'PLAGIARISM_CORRECTION_REQUIRED'
    ) {
      return { ok: false, message: 'Manuscript is not currently awaiting Author correction.' };
    }
    if (!filename.trim()) {
      return { ok: false, message: 'Please provide the corrected manuscript filename.' };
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
        uploadedBy: currentUser.name,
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
        uploadedBy: currentUser.name,
        uploadedByRole: 'AUTHOR' as RoleId,
        uploadedAt: now,
        versionNumber: newVersion,
        status: 'ACTIVE' as const,
      })),
    ];

    const updatedIrec = ms.irecStages.map((st) => {
      if (resumeStatus === `IREC_STAGE_${st.stageNumber}_PENDING`) {
        return { ...st, status: 'PENDING' as const };
      }
      return st;
    });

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
          submittedBy: currentUser.name,
          correctionCycle: ms.correctionCycle,
          notes: notes.trim() || `Resubmitted corrected manuscript v${newVersion}.`,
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
          currentUser,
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

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updatedMs : m)));
    pushNotification(
      nextPendingRole,
      updatedMs,
      `Version ${newVersion} Resubmitted`,
      `${currentUser.name} resubmitted ${updatedMs.referenceNumber}. Workflow resumed at ${resumeStage}.`,
      'RESUBMISSION'
    );
    return {
      ok: true,
      message: `Version ${newVersion} submitted. Earlier versions preserved; workflow resumed at ${resumeStage}.`,
    };
  };

  const uploadAdditionalDocument = (
    manuscriptId: string,
    documentType: DocumentType,
    label: string,
    filename: string
  ): ActionResult => {
    if (!currentUser) return { ok: false, message: 'Not authenticated.' };
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    if (!canAccessManuscript(currentUser, ms)) {
      return { ok: false, message: 'RBAC Violation: Unauthorized manuscript access.' };
    }
    if (!filename.trim()) return { ok: false, message: 'Filename is required.' };

    const now = new Date().toISOString();
    const doc: DocumentRecord = {
      id: `doc-${Date.now()}`,
      manuscriptId: ms.id,
      documentType,
      label: label.trim() || filename.trim(),
      filename: filename.trim(),
      fileExtension: filename.split('.').pop() || 'pdf',
      fileSizeKb: 420,
      uploadedBy: currentUser.name,
      uploadedByRole: currentUser.role,
      uploadedAt: now,
      versionNumber: ms.currentVersion,
      status: 'ACTIVE',
    };

    setManuscripts((prev) =>
      prev.map((m) =>
        m.id === ms.id
          ? {
              ...m,
              lastUpdated: now,
              documents: [...m.documents, doc],
              history: [
                ...m.history,
                makeHistory(
                  currentUser,
                  ms.id,
                  `Uploaded Supporting Document (${doc.label})`,
                  ms.currentStatus,
                  ms.currentStatus,
                  ms.currentStage,
                  `Attached ${doc.filename} to version ${ms.currentVersion}.`
                ),
              ],
            }
          : m
      )
    );
    return { ok: true, message: `Document "${doc.filename}" attached to ${ms.referenceNumber}.` };
  };

  const hrdVerifySubmission = (
    manuscriptId: string,
    outcome: 'COMPLETE_ENGLISH' | 'COMPLETE_HINDI' | 'INCOMPLETE',
    remarks: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'HRD_PERSONNEL') {
      return { ok: false, message: 'RBAC Violation: Only HRD Personnel may perform verification.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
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
                requestedBy: currentUser.name,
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
          currentUser,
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

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
      nextRole,
      updated,
      actionTitle,
      `${updated.referenceNumber}: ${remarks || nextAction}`,
      'HRD_VERIFICATION',
      nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
    );
    return { ok: true, message: `${updated.referenceNumber} updated to ${nextStage}.` };
  };

  const hrdForwardToDesidoc = (manuscriptId: string, remarks: string): ActionResult => {
    if (!currentUser || currentUser.role !== 'HRD_PERSONNEL') {
      return { ok: false, message: 'RBAC Violation: Only HRD Personnel may forward to DESIDOC/KC.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    const now = new Date().toISOString();

    const updated: Manuscript = {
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
          currentUser,
          ms.id,
          'Forwarded to DESIDOC / KC',
          ms.currentStatus,
          'PLAGIARISM_CHECK_PENDING',
          'HRD Processing',
          remarks || 'Forwarded through KC to DESIDOC for plagiarism verification.'
        ),
      ],
    };
    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification('DESIDOC_KC', updated, 'Plagiarism Task Assigned', `${updated.referenceNumber} assigned for plagiarism check.`, 'PLAGIARISM');
    return { ok: true, message: `${updated.referenceNumber} forwarded to DESIDOC / KC.` };
  };

  const hrdForwardToHrdHead = (manuscriptId: string, remarks: string): ActionResult => {
    if (!currentUser || currentUser.role !== 'HRD_PERSONNEL') {
      return { ok: false, message: 'RBAC Violation: Only HRD Personnel may forward to HRD Head.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    const now = new Date().toISOString();
    const updated: Manuscript = {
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
          currentUser,
          ms.id,
          'Forwarded to HRD Head',
          ms.currentStatus,
          'HRD_HEAD_REVIEW_PENDING',
          'HRD Processing',
          remarks || 'Escalated to HRD Head checkpoint.'
        ),
      ],
    };
    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification('HRD_HEAD', updated, 'HRD Head Review Requested', `${updated.referenceNumber} awaits HRD Head decision.`, 'HRD_HEAD');
    return { ok: true, message: `${updated.referenceNumber} forwarded to HRD Head.` };
  };

  const hrdForwardToArc = (manuscriptId: string, remarks: string): ActionResult => {
    if (!currentUser || currentUser.role !== 'HRD_PERSONNEL') {
      return { ok: false, message: 'RBAC Violation: Only HRD Personnel may forward to ARC.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    const latestPlag = ms.plagiarismHistory[ms.plagiarismHistory.length - 1];
    if (!latestPlag || latestPlag.similarityPercentage >= 15) {
      return {
        ok: false,
        message: 'Workflow Rule: Plagiarism check (< 15% similarity) must be satisfied before forwarding to ARC.',
      };
    }
    const now = new Date().toISOString();
    const updated: Manuscript = {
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
          currentUser,
          ms.id,
          'Forwarded to ARC',
          ms.currentStatus,
          'ARC_MEMBER_SECRETARY_PENDING',
          'HRD Processing',
          remarks || 'All pre-ARC checks cleared. Forwarded to ARC Member Secretary.'
        ),
      ],
    };
    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification('ARC_MEMBER_SECRETARY', updated, 'Manuscript Received from HRD', `${updated.referenceNumber} assigned to ARC.`, 'ARC');
    return { ok: true, message: `${updated.referenceNumber} forwarded to ARC.` };
  };

  const hrdForwardToIrec = (manuscriptId: string, remarks: string): ActionResult => {
    if (!currentUser || currentUser.role !== 'HRD_PERSONNEL') {
      return { ok: false, message: 'RBAC Violation: Only HRD Personnel may forward to IREC.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    if (ms.arcReview.chairmanDecision !== 'APPROVED') {
      return {
        ok: false,
        message: 'Workflow Rule: ARC Chairman approval is mandatory before forwarding to IREC.',
      };
    }
    const now = new Date().toISOString();
    const updated: Manuscript = {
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
          currentUser,
          ms.id,
          'Forwarded to IREC Six-Stage Review',
          ms.currentStatus,
          'IREC_STAGE_1_PENDING',
          'HRD Processing',
          remarks || 'ARC approved. Initiating IREC Stage 1.'
        ),
      ],
    };
    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification('IREC_COMMITTEE', updated, 'Manuscript Assigned to IREC', `${updated.referenceNumber} is ready for IREC Stage 1.`, 'IREC');
    return { ok: true, message: `${updated.referenceNumber} forwarded to IREC Stage 1.` };
  };

  const hrdForwardToDirector = (manuscriptId: string, remarks: string): ActionResult => {
    if (!currentUser || currentUser.role !== 'HRD_PERSONNEL') {
      return { ok: false, message: 'RBAC Violation: Only HRD Personnel may forward to Director.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    const allSixDone = ms.irecStages.every((s) => s.status === 'COMPLETED');
    if (!allSixDone) {
      return {
        ok: false,
        message: 'Workflow Rule: All 6 IREC stages must be completed before forwarding to Director.',
      };
    }
    const now = new Date().toISOString();
    const updated: Manuscript = {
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
          currentUser,
          ms.id,
          'Forwarded to Director for Final Approval',
          ms.currentStatus,
          'DIRECTOR_APPROVAL_PENDING',
          'HRD Processing',
          remarks || 'IREC 6 stages verified complete. Submitted to Director.'
        ),
      ],
    };
    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification('DIRECTOR', updated, 'Manuscript Ready for Final Approval', `${updated.referenceNumber} awaits Director decision.`, 'DIRECTOR');
    return { ok: true, message: `${updated.referenceNumber} forwarded to Director.` };
  };

  const hrdCompletePostApproval = (
    manuscriptId: string,
    archivalRef: string,
    remarks: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'HRD_PERSONNEL') {
      return { ok: false, message: 'RBAC Violation: Only HRD Personnel may archive completed approvals.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    if (ms.currentStatus !== 'APPROVED') {
      return { ok: false, message: 'Workflow Rule: Director approval must be recorded first.' };
    }
    const now = new Date().toISOString();
    const refCode = archivalRef.trim() || `HRD-ARC-2026-${Math.floor(100 + Math.random() * 899)}`;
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
          currentUser,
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
    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
      'AUTHOR',
      updated,
      'Official Approval Communicated & Archived',
      `${updated.referenceNumber} has been officially approved and archived (${refCode}).`,
      'COMPLETED',
      ms.primaryAuthorId
    );
    return { ok: true, message: `${updated.referenceNumber} marked COMPLETED (${refCode}).` };
  };

  const hrdHeadRecordDecision = (
    manuscriptId: string,
    decision: 'FORWARD_NEXT' | 'RETURN_TO_HRD' | 'RETURN_TO_AUTHOR',
    remarks: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'HRD_HEAD') {
      return { ok: false, message: 'RBAC Violation: Only HRD Head may record this decision.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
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
                requestedBy: currentUser.name,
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
          currentUser,
          ms.id,
          decision === 'FORWARD_NEXT' ? 'HRD Head Approved & Forwarded' : 'HRD Head Returned Manuscript',
          ms.currentStatus,
          nextStatus,
          'HRD Head Checkpoint',
          remarks || decision
        ),
      ],
    };

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
      nextRole,
      updated,
      'HRD Head Decision Recorded',
      `${updated.referenceNumber}: ${remarks || nextAction}`,
      'HRD_HEAD',
      nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
    );
    return { ok: true, message: `HRD Head decision recorded for ${updated.referenceNumber}.` };
  };

  const hindiCellSubmitReview = (
    manuscriptId: string,
    outcome: 'CLEARED' | 'CORRECTION_NEEDED',
    remarks: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'HINDI_CELL') {
      return { ok: false, message: 'RBAC Violation: Only Hindi Cell may submit language reviews.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    if (!ms.hindiCellRequired) {
      return { ok: false, message: 'Business Rule: Hindi Cell only processes Hindi manuscripts.' };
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
                requestedBy: currentUser.name,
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
          currentUser,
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

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
      nextRole,
      updated,
      outcome === 'CLEARED' ? 'Hindi Cell Review Completed' : 'Hindi Cell Correction Required',
      `${updated.referenceNumber}: ${remarks || 'Review submitted.'}`,
      'HINDI_CELL',
      nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
    );
    return { ok: true, message: `Hindi Cell review recorded for ${updated.referenceNumber}.` };
  };

  const desidocRecordPlagiarism = (
    manuscriptId: string,
    similarityPercentage: number,
    certificateFilename: string,
    remarks: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'DESIDOC_KC') {
      return { ok: false, message: 'RBAC Violation: Only DESIDOC / KC may record plagiarism results.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    if (Number.isNaN(similarityPercentage) || similarityPercentage < 0 || similarityPercentage > 100) {
      return { ok: false, message: 'Similarity percentage must be between 0 and 100.' };
    }

    const now = new Date().toISOString();
    const isSatisfied = similarityPercentage < 15;
    const recheckNum = ms.plagiarismHistory.length;
    const certName =
      certificateFilename.trim() ||
      `DESIDOC_Report_${ms.referenceNumber}_R${recheckNum + 1}.pdf`;

    const newRecord = {
      id: `plag-${Date.now()}`,
      manuscriptId: ms.id,
      versionNumber: ms.currentVersion,
      recheckNumber: recheckNum,
      similarityPercentage,
      resultStatus: isSatisfied ? ('SATISFIED' as const) : ('CORRECTION_REQUIRED' as const),
      checkedBy: currentUser.name,
      checkedOn: now,
      certificateFilename: certName,
      remarks:
        remarks.trim() ||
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
      uploadedBy: currentUser.name,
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
              requestedBy: currentUser.name,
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
          currentUser,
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

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
      nextRole,
      updated,
      isSatisfied ? 'Plagiarism Result Received (< 15%)' : 'Plagiarism Correction Required (>= 15%)',
      `${updated.referenceNumber}: ${similarityPercentage}% similarity recorded.`,
      'PLAGIARISM',
      nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
    );
    return {
      ok: true,
      message: `Recorded ${similarityPercentage}% similarity for ${updated.referenceNumber} (${isSatisfied ? 'Satisfied' : 'Correction Required'}).`,
    };
  };

  const arcAssignSpecialist = (
    manuscriptId: string,
    specialistName: string,
    remarks: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'ARC_MEMBER_SECRETARY') {
      return { ok: false, message: 'RBAC Violation: Only ARC Member Secretary can assign specialists.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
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
        memberSecretaryName: currentUser.name,
        assignedSpecialistName: specialistName,
        assignedAt: now,
        status: 'WITH_SPECIALIST',
      },
      history: [
        ...ms.history,
        makeHistory(
          currentUser,
          ms.id,
          `Assigned Subject Specialist (${specialistName})`,
          ms.currentStatus,
          'ARC_SUBJECT_SPECIALIST_PENDING',
          'ARC Member Secretary',
          remarks || `Assigned to ${specialistName}.`
        ),
      ],
    };
    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification('ARC_SUBJECT_SPECIALIST', updated, 'Assigned for ARC Review', `${updated.referenceNumber} assigned to ${specialistName}.`, 'ARC');
    return { ok: true, message: `Assigned ${updated.referenceNumber} to ${specialistName}.` };
  };

  const arcSpecialistSubmitReview = (
    manuscriptId: string,
    recommendation: 'NO_CHANGES_REQUIRED' | 'CHANGES_REQUIRED',
    comments: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'ARC_SUBJECT_SPECIALIST') {
      return { ok: false, message: 'RBAC Violation: Only ARC Subject Specialist may submit specialist reviews.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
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
        assignedSpecialistName: ms.arcReview.assignedSpecialistName || currentUser.name,
        specialistRecommendation: recommendation,
        specialistComments: comments,
        specialistSubmittedAt: now,
        status: 'REVIEW_RECEIVED',
      },
      history: [
        ...ms.history,
        makeHistory(
          currentUser,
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
    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification('ARC_MEMBER_SECRETARY', updated, 'Specialist Review Submitted', `${updated.referenceNumber}: ${recommendation.replace(/_/g, ' ')}.`, 'ARC');
    return { ok: true, message: `Specialist review submitted to ARC Member Secretary.` };
  };

  const arcSecretaryProcessOutcome = (
    manuscriptId: string,
    action: 'PUT_TO_CHAIRMAN' | 'RETURN_TO_AUTHOR',
    remarks: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'ARC_MEMBER_SECRETARY') {
      return { ok: false, message: 'RBAC Violation: Only ARC Member Secretary can execute this step.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    if (action === 'PUT_TO_CHAIRMAN' && !ms.arcReview.specialistRecommendation) {
      return {
        ok: false,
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
              requestedBy: currentUser.name,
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
          currentUser,
          ms.id,
          isChairman ? 'Placed Before ARC Chairman' : 'Returned to Author from ARC',
          ms.currentStatus,
          nextStatus,
          'ARC Member Secretary',
          remarks || (isChairman ? 'Placed before Chairman.' : 'Returned to Author.')
        ),
      ],
    };

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
      nextRole,
      updated,
      isChairman ? 'Manuscript Placed Before ARC Chairman' : 'ARC Correction Requested',
      `${updated.referenceNumber}: ${remarks || 'Action required.'}`,
      'ARC',
      nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
    );
    return {
      ok: true,
      message: isChairman
        ? `${updated.referenceNumber} placed before ARC Chairman.`
        : `${updated.referenceNumber} returned to Author for ARC corrections.`,
    };
  };

  const arcChairmanDecision = (
    manuscriptId: string,
    decision: 'APPROVE_ARC' | 'RETURN_FOR_CORRECTION',
    comments: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'ARC_CHAIRMAN') {
      return { ok: false, message: 'RBAC Violation: Only ARC Chairman may issue Chairman approval.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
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
        chairmanName: currentUser.name,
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
              requestedBy: currentUser.name,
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
          currentUser,
          ms.id,
          approved ? 'ARC Chairman Approved Manuscript' : 'ARC Chairman Returned for Correction',
          ms.currentStatus,
          nextStatus,
          'ARC Chairman Decision',
          comments || (approved ? 'ARC stage completed.' : 'Returned for correction.')
        ),
      ],
    };

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
      nextRole,
      updated,
      approved ? 'ARC Stage Completed' : 'ARC Chairman Correction Requested',
      `${updated.referenceNumber}: ${comments || 'ARC decision recorded.'}`,
      'ARC',
      nextRole === 'AUTHOR' ? ms.primaryAuthorId : undefined
    );
    return {
      ok: true,
      message: approved
        ? `ARC approved ${updated.referenceNumber}. Ready for HRD to forward to IREC.`
        : `${updated.referenceNumber} returned for correction.`,
    };
  };

  const irecProcessStage = (
    manuscriptId: string,
    stageNumber: 1 | 2 | 3 | 4 | 5 | 6,
    recommendation: 'NO_CORRECTION_REQUIRED' | 'CORRECTION_REQUIRED',
    comments: string,
    observations: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'IREC_COMMITTEE') {
      return { ok: false, message: 'RBAC Violation: Only IREC Committee members may review IREC stages.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };

    const expectedStatus = `IREC_STAGE_${stageNumber}_PENDING` as ManuscriptStatus;
    if (ms.currentStatus !== expectedStatus) {
      return {
        ok: false,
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
          assignedReviewer: currentUser.name,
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
          assignedReviewer: currentUser.name,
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
              requestedBy: currentUser.name,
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
          currentUser,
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

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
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
    );
    return {
      ok: true,
      message: isClear
        ? stageNumber === 6
          ? `IREC Stage 6 completed. ${updated.referenceNumber} returned to HRD for Director routing.`
          : `IREC Stage ${stageNumber} completed. Advanced to Stage ${stageNumber + 1}.`
        : `Returned ${updated.referenceNumber} to Author from IREC Stage ${stageNumber}. Earlier stages preserved.`,
    };
  };

  const directorFinalDecision = (
    manuscriptId: string,
    decision: 'APPROVE' | 'RETURN',
    remarks: string
  ): ActionResult => {
    if (!currentUser || currentUser.role !== 'DIRECTOR') {
      return { ok: false, message: 'RBAC Violation: Only the Director may record final approval.' };
    }
    const ms = manuscripts.find((m) => m.id === manuscriptId);
    if (!ms) return { ok: false, message: 'Manuscript not found.' };
    if (!ms.irecStages.every((s) => s.status === 'COMPLETED')) {
      return {
        ok: false,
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
          uploadedBy: currentUser.name,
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
        directorName: currentUser.name,
        decision: isApproved ? 'APPROVED' : 'RETURNED',
        remarks: remarks || (isApproved ? 'Final institutional approval granted.' : 'Returned for re-examination.'),
        approvedAt: now,
      },
      documents: approvalDoc ? [...ms.documents, approvalDoc] : ms.documents,
      irecStages: !isApproved
        ? ms.irecStages.map((s) =>
            s.stageNumber === 6 ? { ...s, status: 'PENDING' } : s
          )
        : ms.irecStages,
      history: [
        ...ms.history,
        makeHistory(
          currentUser,
          ms.id,
          isApproved ? 'Director Final Approval Granted' : 'Director Returned for Re-examination',
          ms.currentStatus,
          nextStatus,
          'Director Final Approval',
          remarks || decision
        ),
      ],
    };

    setManuscripts((prev) => prev.map((m) => (m.id === ms.id ? updated : m)));
    pushNotification(
      nextRole,
      updated,
      isApproved ? 'Director Final Approval Granted' : 'Director Returned Manuscript',
      `${updated.referenceNumber}: ${remarks || (isApproved ? 'Ready for HRD post-approval.' : 'Returned to IREC.')}`,
      'DIRECTOR'
    );
    return {
      ok: true,
      message: isApproved
        ? `Final approval granted for ${updated.referenceNumber}. HRD notified for post-approval archival.`
        : `${updated.referenceNumber} returned to IREC for re-examination.`,
    };
  };

  return (
    <DmrsContext.Provider
      value={{
        users,
        currentUser,
        manuscripts,
        visibleManuscripts,
        notifications: roleNotifications,
        unreadCount,
        activeMenu,
        selectedManuscriptId,
        rbacNotice,
        setActiveMenu,
        openManuscript,
        closeManuscript,
        clearRbacNotice,
        login,
        signup,
        logout,
        updateProfile,
        changePassword,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
        hasMenuAccess,
        canAccessManuscript,
        submitNewManuscript,
        resubmitCorrectedManuscript,
        uploadAdditionalDocument,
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
      }}
    >
      {children}
    </DmrsContext.Provider>
  );
};

export function useDmrs(): DmrsContextValue {
  const ctx = useContext(DmrsContext);
  if (!ctx) throw new Error('useDmrs must be used inside DmrsProvider');
  return ctx;
}
