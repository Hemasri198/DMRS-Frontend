import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import type { RoleId } from '../src/types/dmrs.ts';

export interface StoredUserRecord {
  id: string;
  username: string;
  name: string;
  email: string;
  role: RoleId;
  department: string;
  designation: string;
  active: boolean;
  passwordHash: string;
  createdAt: string;
}

export interface PublicUserRecord {
  id: string;
  username: string;
  name: string;
  email: string;
  role: RoleId;
  department: string;
  designation: string;
  active: boolean;
  createdAt: string;
}

const VALID_ROLES: ReadonlySet<RoleId> = new Set<RoleId>([
  'AUTHOR',
  'HRD_PERSONNEL',
  'HRD_HEAD',
  'HINDI_CELL',
  'DESIDOC_KC',
  'ARC_MEMBER_SECRETARY',
  'ARC_SUBJECT_SPECIALIST',
  'ARC_CHAIRMAN',
  'IREC_COMMITTEE',
  'DIRECTOR',
]);

const DB_DIR = path.resolve(process.cwd(), 'database');
const EXCEL_FILE_PATH = path.resolve(DB_DIR, 'dmrs_users.xlsx');

// Enforce strict directory confinement for the Excel database path
if (!EXCEL_FILE_PATH.startsWith(DB_DIR + path.sep)) {
  throw new Error('Invalid database file path configuration.');
}

const SHEET_NAME = 'Users';

let writeQueue: Promise<void> = Promise.resolve();

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(task, task);
  writeQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

export function isValidRoleId(role: unknown): role is RoleId {
  return typeof role === 'string' && VALID_ROLES.has(role as RoleId);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function toPublicUser(user: StoredUserRecord): PublicUserRecord {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    designation: user.designation,
    active: user.active,
    createdAt: user.createdAt,
  };
}

function configureWorksheet(sheet: ExcelJS.Worksheet) {
  sheet.columns = [
    { header: 'User ID', key: 'id', width: 24 },
    { header: 'Username', key: 'username', width: 20 },
    { header: 'Full Name', key: 'name', width: 26 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Role', key: 'role', width: 24 },
    { header: 'Department', key: 'department', width: 32 },
    { header: 'Designation', key: 'designation', width: 24 },
    { header: 'Active', key: 'active', width: 10 },
    { header: 'Password Hash', key: 'passwordHash', width: 42 },
    { header: 'Created At', key: 'createdAt', width: 26 },
  ];
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
}

export async function ensureExcelDatabaseInitialized(): Promise<void> {
  await enqueueWrite(async () => {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    if (!fs.existsSync(EXCEL_FILE_PATH)) {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Digital Manuscript Review System (DMRS)';
      workbook.created = new Date();
      const sheet = workbook.addWorksheet(SHEET_NAME);
      configureWorksheet(sheet);
      await workbook.xlsx.writeFile(EXCEL_FILE_PATH);
    }
  });
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object' && 'text' in value && typeof value.text === 'string') {
    return value.text;
  }
  return String(value);
}

async function readAllUsersInternal(): Promise<StoredUserRecord[]> {
  if (!fs.existsSync(EXCEL_FILE_PATH)) {
    return [];
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(EXCEL_FILE_PATH);
  const sheet = workbook.getWorksheet(SHEET_NAME);
  if (!sheet) return [];

  const users: StoredUserRecord[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // Skip header row
    const id = cellToString(row.getCell(1).value).trim();
    const username = cellToString(row.getCell(2).value).trim();
    const name = cellToString(row.getCell(3).value).trim();
    const email = cellToString(row.getCell(4).value).trim();
    const roleRaw = cellToString(row.getCell(5).value).trim();
    const department = cellToString(row.getCell(6).value).trim();
    const designation = cellToString(row.getCell(7).value).trim();
    const activeRaw = cellToString(row.getCell(8).value).trim().toLowerCase();
    const passwordHash = cellToString(row.getCell(9).value).trim();
    const createdAt = cellToString(row.getCell(10).value).trim();

    if (!id || !username || !email || !isValidRoleId(roleRaw)) return;

    users.push({
      id,
      username,
      name,
      email,
      role: roleRaw,
      department,
      designation,
      active: activeRaw !== 'false' && activeRaw !== '0',
      passwordHash,
      createdAt,
    });
  });

  return users;
}

async function writeAllUsersInternal(users: StoredUserRecord[]): Promise<void> {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Digital Manuscript Review System (DMRS)';
  workbook.modified = new Date();
  const sheet = workbook.addWorksheet(SHEET_NAME);
  configureWorksheet(sheet);

  for (const user of users) {
    sheet.addRow({
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      designation: user.designation,
      active: user.active ? 'true' : 'false',
      passwordHash: user.passwordHash,
      createdAt: user.createdAt,
    });
  }

  await workbook.xlsx.writeFile(EXCEL_FILE_PATH);
}

export async function getAllStoredUsers(): Promise<StoredUserRecord[]> {
  await ensureExcelDatabaseInitialized();
  return readAllUsersInternal();
}

export async function findStoredUserById(userId: string): Promise<StoredUserRecord | null> {
  const users = await getAllStoredUsers();
  return users.find((u) => u.id === userId) ?? null;
}

export async function findStoredUserByCredentials(
  username: string,
  email: string
): Promise<StoredUserRecord | null> {
  const users = await getAllStoredUsers();
  const uLower = username.trim().toLowerCase();
  const eLower = email.trim().toLowerCase();
  return (
    users.find(
      (u) => u.username.toLowerCase() === uLower && u.email.toLowerCase() === eLower
    ) ?? null
  );
}

export async function createUserInExcel(input: {
  username: string;
  name: string;
  email: string;
  password: string;
  role: RoleId;
  department: string;
  designation: string;
}): Promise<{ ok: true; user: PublicUserRecord } | { ok: false; message: string }> {
  await ensureExcelDatabaseInitialized();
  return enqueueWrite(async () => {
    const users = await readAllUsersInternal();
    const cleanUsername = input.username.trim();
    const cleanEmail = input.email.trim().toLowerCase();

    if (users.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
      return { ok: false, message: 'Username is already registered in the Excel database.' };
    }
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: 'Email address is already registered in the Excel database.' };
    }

    const newUser: StoredUserRecord = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      username: cleanUsername,
      name: input.name.trim(),
      email: cleanEmail,
      role: input.role,
      department: input.department.trim(),
      designation: input.designation.trim(),
      active: true,
      passwordHash: hashPassword(input.password),
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    await writeAllUsersInternal(users);
    return { ok: true, user: toPublicUser(newUser) };
  });
}

export async function updateUserProfileInExcel(
  userId: string,
  updates: { name?: string; department?: string; designation?: string }
): Promise<PublicUserRecord | null> {
  await ensureExcelDatabaseInitialized();
  return enqueueWrite(async () => {
    const users = await readAllUsersInternal();
    const index = users.findIndex((u) => u.id === userId);
    if (index === -1) return null;

    const current = users[index];
    users[index] = {
      ...current,
      name: updates.name?.trim() || current.name,
      department: updates.department?.trim() || current.department,
      designation: updates.designation?.trim() || current.designation,
    };

    await writeAllUsersInternal(users);
    return toPublicUser(users[index]);
  });
}

export async function updateUserPasswordInExcel(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; message: string }> {
  await ensureExcelDatabaseInitialized();
  return enqueueWrite(async () => {
    const users = await readAllUsersInternal();
    const index = users.findIndex((u) => u.id === userId);
    if (index === -1) {
      return { ok: false, message: 'User record not found.' };
    }
    if (!verifyPassword(currentPassword, users[index].passwordHash)) {
      return { ok: false, message: 'Current password is incorrect.' };
    }
    users[index] = {
      ...users[index],
      passwordHash: hashPassword(newPassword),
    };
    await writeAllUsersInternal(users);
    return { ok: true, message: 'Password updated in the Excel database.' };
  });
}

export async function exportPublicUsersExcelBuffer(): Promise<Buffer> {
  const users = await getAllStoredUsers();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Digital Manuscript Review System (DMRS)';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(SHEET_NAME);
  sheet.columns = [
    { header: 'User ID', key: 'id', width: 22 },
    { header: 'Username', key: 'username', width: 20 },
    { header: 'Full Name', key: 'name', width: 26 },
    { header: 'Email', key: 'email', width: 32 },
    { header: 'Role', key: 'role', width: 24 },
    { header: 'Department', key: 'department', width: 34 },
    { header: 'Designation', key: 'designation', width: 24 },
    { header: 'Active', key: 'active', width: 10 },
    { header: 'Created At', key: 'createdAt', width: 26 },
  ];
  sheet.getRow(1).font = { bold: true };

  for (const u of users) {
    sheet.addRow({
      id: u.id,
      username: u.username,
      name: u.name,
      email: u.email,
      role: u.role,
      department: u.department,
      designation: u.designation,
      active: u.active ? 'true' : 'false',
      createdAt: u.createdAt,
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

