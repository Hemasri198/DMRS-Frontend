import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { COMMON_MENUS, ROLE_DEFINITIONS } from '../config/roles';
import {
  CoAuthor,
  DocumentType,
  Manuscript,
  NotificationItem,
  RoleId,
  UserAccount,
} from '../types/dmrs';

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
  currentUser: UserAccount | null;
  manuscripts: Manuscript[];
  visibleManuscripts: Manuscript[];
  notifications: NotificationItem[];
  unreadCount: number;
  activeMenu: string;
  selectedManuscriptId: string | null;
  rbacNotice: string | null;
  isLoadingData: boolean;
  setActiveMenu: (menu: string) => void;
  openManuscript: (id: string) => void;
  closeManuscript: () => void;
  clearRbacNotice: () => void;
  login: (payload: LoginPayload) => Promise<ActionResult>;
  signup: (payload: SignupPayload) => Promise<ActionResult>;
  logout: () => Promise<void>;
  updateProfile: (updates: {
    name: string;
    department: string;
    designation: string;
  }) => Promise<ActionResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  downloadUsersExcel: () => Promise<ActionResult>;
  hasMenuAccess: (menu: string) => boolean;
  canAccessManuscript: (user: UserAccount, ms: Manuscript) => boolean;

  // Author workflow actions
  submitNewManuscript: (payload: NewManuscriptPayload) => Promise<ActionResult>;
  resubmitCorrectedManuscript: (
    manuscriptId: string,
    filename: string,
    notes: string,
    supportingDocs?: { documentType: DocumentType; label: string; filename: string }[]
  ) => Promise<ActionResult>;
  uploadAdditionalDocument: (
    manuscriptId: string,
    documentType: DocumentType,
    label: string,
    filename: string
  ) => Promise<ActionResult>;

  // HRD Personnel actions
  hrdVerifySubmission: (
    manuscriptId: string,
    outcome: 'COMPLETE_ENGLISH' | 'COMPLETE_HINDI' | 'INCOMPLETE',
    remarks: string
  ) => Promise<ActionResult>;
  hrdForwardToDesidoc: (manuscriptId: string, remarks: string) => Promise<ActionResult>;
  hrdForwardToHrdHead: (manuscriptId: string, remarks: string) => Promise<ActionResult>;
  hrdForwardToArc: (manuscriptId: string, remarks: string) => Promise<ActionResult>;
  hrdForwardToIrec: (manuscriptId: string, remarks: string) => Promise<ActionResult>;
  hrdForwardToDirector: (manuscriptId: string, remarks: string) => Promise<ActionResult>;
  hrdCompletePostApproval: (
    manuscriptId: string,
    archivalRef: string,
    remarks: string
  ) => Promise<ActionResult>;

  // HRD Head actions
  hrdHeadRecordDecision: (
    manuscriptId: string,
    decision: 'FORWARD_NEXT' | 'RETURN_TO_HRD' | 'RETURN_TO_AUTHOR',
    remarks: string
  ) => Promise<ActionResult>;

  // Hindi Cell actions
  hindiCellSubmitReview: (
    manuscriptId: string,
    outcome: 'CLEARED' | 'CORRECTION_NEEDED',
    remarks: string
  ) => Promise<ActionResult>;

  // DESIDOC / KC actions
  desidocRecordPlagiarism: (
    manuscriptId: string,
    similarityPercentage: number,
    certificateFilename: string,
    remarks: string
  ) => Promise<ActionResult>;

  // ARC actions
  arcAssignSpecialist: (
    manuscriptId: string,
    specialistName: string,
    remarks: string
  ) => Promise<ActionResult>;
  arcSpecialistSubmitReview: (
    manuscriptId: string,
    recommendation: 'NO_CHANGES_REQUIRED' | 'CHANGES_REQUIRED',
    comments: string
  ) => Promise<ActionResult>;
  arcSecretaryProcessOutcome: (
    manuscriptId: string,
    action: 'PUT_TO_CHAIRMAN' | 'RETURN_TO_AUTHOR',
    remarks: string
  ) => Promise<ActionResult>;
  arcChairmanDecision: (
    manuscriptId: string,
    decision: 'APPROVE_ARC' | 'RETURN_FOR_CORRECTION',
    comments: string
  ) => Promise<ActionResult>;

  // IREC 6-stage actions
  irecProcessStage: (
    manuscriptId: string,
    stageNumber: 1 | 2 | 3 | 4 | 5 | 6,
    recommendation: 'NO_CORRECTION_REQUIRED' | 'CORRECTION_REQUIRED',
    comments: string,
    observations: string
  ) => Promise<ActionResult>;

  // Director actions
  directorFinalDecision: (
    manuscriptId: string,
    decision: 'APPROVE' | 'RETURN',
    remarks: string
  ) => Promise<ActionResult>;
}

const DmrsContext = createContext<DmrsContextValue | null>(null);

export const DmrsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Bearer session token kept strictly in React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [manuscripts, setManuscripts] = useState<Manuscript[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeMenu, setActiveMenuState] = useState<string>('Dashboard');
  const [selectedManuscriptId, setSelectedManuscriptId] = useState<string | null>(null);
  const [rbacNotice, setRbacNotice] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);

  const apiFetch = useCallback(
    async <T,>(
      url: string,
      options: RequestInit = {},
      overrideToken?: string | null
    ): Promise<T & { ok: boolean; message?: string }> => {
      const tokenToUse = overrideToken !== undefined ? overrideToken : authToken;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      };
      if (tokenToUse) {
        headers.Authorization = `Bearer ${tokenToUse}`;
      }
      const response = await fetch(url, { ...options, headers });
      const data = (await response.json()) as T & { ok: boolean; message?: string };
      return data;
    },
    [authToken]
  );

  const refreshWorkspaceData = useCallback(
    async (tokenOverride?: string | null) => {
      setIsLoadingData(true);
      try {
        const [msRes, notifRes] = await Promise.all([
          apiFetch<{ manuscripts: Manuscript[] }>('/api/manuscripts', {}, tokenOverride),
          apiFetch<{ notifications: NotificationItem[] }>('/api/notifications', {}, tokenOverride),
        ]);
        if (msRes.ok && Array.isArray(msRes.manuscripts)) {
          setManuscripts(msRes.manuscripts);
        }
        if (notifRes.ok && Array.isArray(notifRes.notifications)) {
          setNotifications(notifRes.notifications);
        }
      } finally {
        setIsLoadingData(false);
      }
    },
    [apiFetch]
  );

  const hasMenuAccess = (menu: string): boolean => {
    if (!currentUser) return false;
    const roleMenus = ROLE_DEFINITIONS[currentUser.role].menus;
    return roleMenus.includes(menu) || (COMMON_MENUS as readonly string[]).includes(menu);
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

  const login = async (payload: LoginPayload): Promise<ActionResult> => {
    try {
      const res = await apiFetch<{ user?: UserAccount; token?: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok || !res.user || !res.token) {
        return { ok: false, message: res.message || 'Sign in failed.' };
      }
      setAuthToken(res.token);
      setCurrentUser(res.user);
      setActiveMenuState('Dashboard');
      setSelectedManuscriptId(null);
      setRbacNotice(null);
      await refreshWorkspaceData(res.token);
      return { ok: true, message: res.message || 'Signed in.' };
    } catch {
      return { ok: false, message: 'Unable to reach backend server. Please try again.' };
    }
  };

  const signup = async (payload: SignupPayload): Promise<ActionResult> => {
    try {
      const res = await apiFetch<{ user?: UserAccount; token?: string }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok || !res.user || !res.token) {
        return { ok: false, message: res.message || 'Registration failed.' };
      }
      setAuthToken(res.token);
      setCurrentUser(res.user);
      setActiveMenuState('Dashboard');
      setSelectedManuscriptId(null);
      setRbacNotice(null);
      await refreshWorkspaceData(res.token);
      return { ok: true, message: res.message || 'Account created.' };
    } catch {
      return { ok: false, message: 'Unable to reach backend server. Please try again.' };
    }
  };

  const logout = async (): Promise<void> => {
    try {
      if (authToken) {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // Ignore network errors on sign out
    }
    setAuthToken(null);
    setCurrentUser(null);
    setManuscripts([]);
    setNotifications([]);
    setActiveMenuState('Dashboard');
    setSelectedManuscriptId(null);
    setRbacNotice(null);
  };

  const updateProfile = async (updates: {
    name: string;
    department: string;
    designation: string;
  }): Promise<ActionResult> => {
    try {
      const res = await apiFetch<{ user?: UserAccount }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      if (!res.ok || !res.user) {
        return { ok: false, message: res.message || 'Profile update failed.' };
      }
      setCurrentUser(res.user);
      return { ok: true, message: res.message || 'Profile updated.' };
    } catch {
      return { ok: false, message: 'Failed to update profile on server.' };
    }
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<ActionResult> => {
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      return { ok: res.ok, message: res.message || (res.ok ? 'Password updated.' : 'Failed.') };
    } catch {
      return { ok: false, message: 'Failed to update password on server.' };
    }
  };

  const markNotificationRead = async (id: string): Promise<void> => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
  };

  const markAllNotificationsRead = async (): Promise<void> => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
  };

  const resetDemoData = async (): Promise<void> => {
    await apiFetch('/api/workspace/reset', { method: 'POST' });
    setSelectedManuscriptId(null);
    setActiveMenuState('Dashboard');
    setRbacNotice(null);
    await refreshWorkspaceData();
  };

  const downloadUsersExcel = async (): Promise<ActionResult> => {
    try {
      const headers: Record<string, string> = {};
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/users/export-excel', { headers });
      if (!res.ok) {
        let errMessage = 'Unable to download Excel database.';
        try {
          const data = (await res.json()) as { message?: string };
          if (data.message) errMessage = data.message;
        } catch {
          // ignore non-JSON body
        }
        return { ok: false, message: errMessage };
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'dmrs_users.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return { ok: true, message: 'Downloaded dmrs_users.xlsx.' };
    } catch {
      return { ok: false, message: 'Failed to download dmrs_users.xlsx.' };
    }
  };

  const runServerAction = async (
    url: string,
    body: unknown
  ): Promise<ActionResult> => {
    try {
      const res = await apiFetch<{ manuscript?: Manuscript }>(url, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        return { ok: false, message: res.message || 'Action could not be completed.' };
      }
      await refreshWorkspaceData();
      return {
        ok: true,
        message: res.message || 'Updated successfully.',
        manuscriptId: res.manuscript?.id,
      };
    } catch {
      return { ok: false, message: 'Server communication error.' };
    }
  };

  const submitNewManuscript = (payload: NewManuscriptPayload) =>
    runServerAction('/api/manuscripts', payload);

  const resubmitCorrectedManuscript = (
    manuscriptId: string,
    filename: string,
    notes: string,
    supportingDocs: { documentType: DocumentType; label: string; filename: string }[] = []
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/resubmit`, {
      filename,
      notes,
      supportingDocs,
    });

  const uploadAdditionalDocument = (
    manuscriptId: string,
    documentType: DocumentType,
    label: string,
    filename: string
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/documents`, {
      documentType,
      label,
      filename,
    });

  const hrdVerifySubmission = (
    manuscriptId: string,
    outcome: 'COMPLETE_ENGLISH' | 'COMPLETE_HINDI' | 'INCOMPLETE',
    remarks: string
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hrd-verify`, {
      outcome,
      remarks,
    });

  const hrdForwardToDesidoc = (manuscriptId: string, remarks: string) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hrd-route`, {
      target: 'DESIDOC',
      remarks,
    });

  const hrdForwardToHrdHead = (manuscriptId: string, remarks: string) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hrd-route`, {
      target: 'HRD_HEAD',
      remarks,
    });

  const hrdForwardToArc = (manuscriptId: string, remarks: string) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hrd-route`, {
      target: 'ARC',
      remarks,
    });

  const hrdForwardToIrec = (manuscriptId: string, remarks: string) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hrd-route`, {
      target: 'IREC',
      remarks,
    });

  const hrdForwardToDirector = (manuscriptId: string, remarks: string) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hrd-route`, {
      target: 'DIRECTOR',
      remarks,
    });

  const hrdCompletePostApproval = (
    manuscriptId: string,
    archivalRef: string,
    remarks: string
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hrd-post-approval`, {
      archivalRef,
      remarks,
    });

  const hrdHeadRecordDecision = (
    manuscriptId: string,
    decision: 'FORWARD_NEXT' | 'RETURN_TO_HRD' | 'RETURN_TO_AUTHOR',
    remarks: string
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hrd-head-decision`, {
      decision,
      remarks,
    });

  const hindiCellSubmitReview = (
    manuscriptId: string,
    outcome: 'CLEARED' | 'CORRECTION_NEEDED',
    remarks: string
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/hindi-cell`, {
      outcome,
      remarks,
    });

  const desidocRecordPlagiarism = (
    manuscriptId: string,
    similarityPercentage: number,
    certificateFilename: string,
    remarks: string
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/plagiarism`, {
      similarityPercentage,
      certificateFilename,
      remarks,
    });

  const arcAssignSpecialist = (
    manuscriptId: string,
    specialistName: string,
    remarks: string
  ) =>
    runServerAction(
      `/api/manuscripts/${encodeURIComponent(manuscriptId)}/arc-assign-specialist`,
      { specialistName, remarks }
    );

  const arcSpecialistSubmitReview = (
    manuscriptId: string,
    recommendation: 'NO_CHANGES_REQUIRED' | 'CHANGES_REQUIRED',
    comments: string
  ) =>
    runServerAction(
      `/api/manuscripts/${encodeURIComponent(manuscriptId)}/arc-specialist-review`,
      { recommendation, comments }
    );

  const arcSecretaryProcessOutcome = (
    manuscriptId: string,
    action: 'PUT_TO_CHAIRMAN' | 'RETURN_TO_AUTHOR',
    remarks: string
  ) =>
    runServerAction(
      `/api/manuscripts/${encodeURIComponent(manuscriptId)}/arc-secretary-outcome`,
      { action, remarks }
    );

  const arcChairmanDecision = (
    manuscriptId: string,
    decision: 'APPROVE_ARC' | 'RETURN_FOR_CORRECTION',
    comments: string
  ) =>
    runServerAction(
      `/api/manuscripts/${encodeURIComponent(manuscriptId)}/arc-chairman-decision`,
      { decision, comments }
    );

  const irecProcessStage = (
    manuscriptId: string,
    stageNumber: 1 | 2 | 3 | 4 | 5 | 6,
    recommendation: 'NO_CORRECTION_REQUIRED' | 'CORRECTION_REQUIRED',
    comments: string,
    observations: string
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/irec-stage`, {
      stageNumber,
      recommendation,
      comments,
      observations,
    });

  const directorFinalDecision = (
    manuscriptId: string,
    decision: 'APPROVE' | 'RETURN',
    remarks: string
  ) =>
    runServerAction(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/director-decision`, {
      decision,
      remarks,
    });

  return (
    <DmrsContext.Provider
      value={{
        currentUser,
        manuscripts,
        visibleManuscripts,
        notifications: roleNotifications,
        unreadCount,
        activeMenu,
        selectedManuscriptId,
        rbacNotice,
        isLoadingData,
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
        downloadUsersExcel,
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
