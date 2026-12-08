import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Response } from 'express';
import { ROLE_DEFINITIONS } from './src/config/roles.ts';
import {
  issueSessionToken,
  requireAuth,
  revokeSessionToken,
  type AuthenticatedRequest,
} from './server/authSession.ts';
import {
  createUserInExcel,
  ensureExcelDatabaseInitialized,
  exportPublicUsersExcelBuffer,
  findStoredUserByCredentials,
  isValidRoleId,
  toPublicUser,
  updateUserPasswordInExcel,
  updateUserProfileInExcel,
  verifyPassword,
} from './server/excelUserDb.ts';
import {
  arcAssignSpecialistServer,
  arcChairmanDecisionServer,
  arcSecretaryOutcomeServer,
  arcSpecialistReviewServer,
  createManuscriptServer,
  desidocPlagiarismServer,
  directorDecisionServer,
  ensureWorkflowStoreInitialized,
  getManuscriptByIdForUser,
  getNotificationsForUser,
  getVisibleManuscriptsForUser,
  hindiCellReviewServer,
  hrdHeadDecisionServer,
  hrdPostApprovalServer,
  hrdRouteServer,
  hrdVerifyServer,
  irecStageServer,
  markAllNotificationsReadServer,
  markNotificationReadServer,
  resetWorkflowStoreServer,
  resubmitManuscriptServer,
  uploadDocumentServer,
  type ServerActionResponse,
} from './server/workflowDb.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function sendActionResponse(res: Response, result: ServerActionResponse) {
  res.status(result.statusCode).json({
    ok: result.ok,
    message: result.message,
    manuscript: result.manuscript,
  });
}

async function startServer() {
  await ensureExcelDatabaseInitialized();
  await ensureWorkflowStoreInitialized();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Auth: Sign Up -> persists user details into Excel sheet database/dmrs_users.xlsx
  app.post('/api/auth/signup', async (req, res) => {
    try {
      const { username, name, email, password, role, department, designation } = req.body ?? {};
      if (
        typeof username !== 'string' ||
        typeof name !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        !isValidRoleId(role)
      ) {
        res.status(400).json({ ok: false, message: 'Please complete all required registration fields.' });
        return;
      }
      if (!username.trim() || !name.trim() || !email.trim()) {
        res.status(400).json({ ok: false, message: 'Username, full name, and email are required.' });
        return;
      }
      if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username.trim())) {
        res.status(400).json({
          ok: false,
          message: 'Username must be 3-40 characters using letters, numbers, dots, underscores, or hyphens.',
        });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ ok: false, message: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ ok: false, message: 'Password must be at least 6 characters.' });
        return;
      }

      const roleDef = ROLE_DEFINITIONS[role];
      const created = await createUserInExcel({
        username,
        name,
        email,
        password,
        role,
        department: typeof department === 'string' && department.trim() ? department : roleDef.departmentScope,
        designation: typeof designation === 'string' && designation.trim() ? designation : roleDef.label,
      });

      if (!created.ok) {
        res.status(409).json({ ok: false, message: created.message });
        return;
      }

      const token = issueSessionToken(created.user.id);
      res.status(201).json({
        ok: true,
        message: `Account registered in Excel database and signed in as ${roleDef.label}.`,
        user: created.user,
        token,
      });
    } catch (err) {
      console.error('Signup error:', err);
      res.status(500).json({ ok: false, message: 'Failed to register user in Excel database.' });
    }
  });

  // Auth: Login -> verifies username, email, password hash, and selected role against database/dmrs_users.xlsx
  app.post('/api/auth/login', async (req, res) => {
    try {
      const { username, email, password, role } = req.body ?? {};
      if (
        typeof username !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        !isValidRoleId(role)
      ) {
        res.status(400).json({
          ok: false,
          message: 'All fields (username, email, password, and selected role) are required.',
        });
        return;
      }

      const storedUser = await findStoredUserByCredentials(username, email);
      if (!storedUser || !verifyPassword(password, storedUser.passwordHash)) {
        res.status(401).json({
          ok: false,
          message: 'Invalid username, email, or password. Please verify your credentials or Sign Up.',
        });
        return;
      }

      if (storedUser.role !== role) {
        res.status(403).json({
          ok: false,
          message: `Role mismatch (RBAC): This account is authorized for "${ROLE_DEFINITIONS[storedUser.role].label}", not "${ROLE_DEFINITIONS[role].label}".`,
        });
        return;
      }

      if (!storedUser.active) {
        res.status(403).json({
          ok: false,
          message: 'Account is deactivated. Contact HRD administrator.',
        });
        return;
      }

      const token = issueSessionToken(storedUser.id);
      res.json({
        ok: true,
        message: `Signed in as ${storedUser.name} (${ROLE_DEFINITIONS[storedUser.role].label}).`,
        user: toPublicUser(storedUser),
        token,
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ ok: false, message: 'Authentication error.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authTokenJti) {
      revokeSessionToken(req.authTokenJti);
    }
    res.json({ ok: true, message: 'Signed out.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ ok: true, user: req.authUser });
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { name, department, designation } = req.body ?? {};
      const updated = await updateUserProfileInExcel(req.authUser!.id, {
        name: typeof name === 'string' ? name : undefined,
        department: typeof department === 'string' ? department : undefined,
        designation: typeof designation === 'string' ? designation : undefined,
      });
      if (!updated) {
        res.status(404).json({ ok: false, message: 'User record not found.' });
        return;
      }
      res.json({ ok: true, message: 'Profile updated in Excel database.', user: updated });
    } catch (err) {
      console.error('Profile update error:', err);
      res.status(500).json({ ok: false, message: 'Failed to update profile.' });
    }
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { currentPassword, newPassword } = req.body ?? {};
      if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
        res.status(400).json({ ok: false, message: 'Current and new passwords are required.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ ok: false, message: 'New password must be at least 6 characters.' });
        return;
      }
      const result = await updateUserPasswordInExcel(req.authUser!.id, currentPassword, newPassword);
      res.status(result.ok ? 200 : 400).json(result);
    } catch (err) {
      console.error('Password change error:', err);
      res.status(500).json({ ok: false, message: 'Failed to update password.' });
    }
  });

  // Export registered user directory as Excel (.xlsx) without password hashes (HRD Personnel / Director only)
  app.get('/api/users/export-excel', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role !== 'HRD_PERSONNEL' && req.authUser?.role !== 'DIRECTOR') {
      res.status(403).json({
        ok: false,
        message: 'RBAC Violation: Only HRD Personnel or Director may export the user registry Excel file.',
      });
      return;
    }
    try {
      const buffer = await exportPublicUsersExcelBuffer();
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="dmrs_users.xlsx"');
      res.send(buffer);
    } catch (err) {
      console.error('Excel export error:', err);
      res.status(500).json({ ok: false, message: 'Failed to export Excel database.' });
    }
  });

  // Manuscripts & RBAC-enforced workflow routes
  app.get('/api/manuscripts', requireAuth, async (req: AuthenticatedRequest, res) => {
    const list = await getVisibleManuscriptsForUser(req.authUser!);
    res.json({ ok: true, manuscripts: list });
  });

  app.get('/api/manuscripts/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const result = await getManuscriptByIdForUser(req.authUser!, String(req.params.id));
    if (result.status !== 200) {
      res.status(result.status).json({ ok: false, message: result.message });
      return;
    }
    res.json({ ok: true, manuscript: result.manuscript });
  });

  app.post('/api/manuscripts', requireAuth, async (req: AuthenticatedRequest, res) => {
    const result = await createManuscriptServer(req.authUser!, req.body ?? {});
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/resubmit', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { filename, notes, supportingDocs } = req.body ?? {};
    const result = await resubmitManuscriptServer(
      req.authUser!,
      String(req.params.id),
      filename,
      notes,
      Array.isArray(supportingDocs) ? supportingDocs : []
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/documents', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { documentType, label, filename } = req.body ?? {};
    const result = await uploadDocumentServer(
      req.authUser!,
      String(req.params.id),
      documentType,
      label,
      filename
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/hrd-verify', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { outcome, remarks } = req.body ?? {};
    const result = await hrdVerifyServer(req.authUser!, String(req.params.id), outcome, remarks ?? '');
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/hrd-route', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { target, remarks } = req.body ?? {};
    const result = await hrdRouteServer(req.authUser!, String(req.params.id), target, remarks ?? '');
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/hrd-post-approval', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { archivalRef, remarks } = req.body ?? {};
    const result = await hrdPostApprovalServer(
      req.authUser!,
      String(req.params.id),
      archivalRef ?? '',
      remarks ?? ''
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/hrd-head-decision', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { decision, remarks } = req.body ?? {};
    const result = await hrdHeadDecisionServer(req.authUser!, String(req.params.id), decision, remarks ?? '');
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/hindi-cell', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { outcome, remarks } = req.body ?? {};
    const result = await hindiCellReviewServer(req.authUser!, String(req.params.id), outcome, remarks ?? '');
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/plagiarism', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { similarityPercentage, certificateFilename, remarks } = req.body ?? {};
    const result = await desidocPlagiarismServer(
      req.authUser!,
      String(req.params.id),
      Number(similarityPercentage),
      certificateFilename ?? '',
      remarks ?? ''
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/arc-assign-specialist', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { specialistName, remarks } = req.body ?? {};
    const result = await arcAssignSpecialistServer(
      req.authUser!,
      String(req.params.id),
      specialistName ?? 'Dr. Arvind Mehta',
      remarks ?? ''
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/arc-specialist-review', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { recommendation, comments } = req.body ?? {};
    const result = await arcSpecialistReviewServer(
      req.authUser!,
      String(req.params.id),
      recommendation,
      comments ?? ''
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/arc-secretary-outcome', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { action, remarks } = req.body ?? {};
    const result = await arcSecretaryOutcomeServer(
      req.authUser!,
      String(req.params.id),
      action,
      remarks ?? ''
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/arc-chairman-decision', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { decision, comments } = req.body ?? {};
    const result = await arcChairmanDecisionServer(
      req.authUser!,
      String(req.params.id),
      decision,
      comments ?? ''
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/irec-stage', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { stageNumber, recommendation, comments, observations } = req.body ?? {};
    const result = await irecStageServer(
      req.authUser!,
      String(req.params.id),
      Number(stageNumber) as 1 | 2 | 3 | 4 | 5 | 6,
      recommendation,
      comments ?? '',
      observations ?? ''
    );
    sendActionResponse(res, result);
  });

  app.post('/api/manuscripts/:id/director-decision', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { decision, remarks } = req.body ?? {};
    const result = await directorDecisionServer(
      req.authUser!,
      String(req.params.id),
      decision,
      remarks ?? ''
    );
    sendActionResponse(res, result);
  });

  // Notifications
  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
    const items = await getNotificationsForUser(req.authUser!);
    res.json({ ok: true, notifications: items });
  });

  app.post('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
    await markNotificationReadServer(req.authUser!, String(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
    await markAllNotificationsReadServer(req.authUser!);
    res.json({ ok: true });
  });

  app.post('/api/workspace/reset', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role !== 'HRD_PERSONNEL' && req.authUser?.role !== 'DIRECTOR') {
      res.status(403).json({
        ok: false,
        message: 'RBAC Violation: Only HRD Personnel or Director may reset institutional registry data.',
      });
      return;
    }
    await resetWorkflowStoreServer();
    res.json({ ok: true, message: 'Sample manuscript workflow records reset.' });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, message: 'API endpoint not found.' });
  });

  // Vite dev middleware or production static assets
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DMRS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DMRS server:', err);
  process.exit(1);
});
