import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { findStoredUserById, toPublicUser, type PublicUserRecord } from './excelUserDb.ts';

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const revokedTokens = new Set<string>();

interface TokenPayload {
  sub: string;
  jti: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: PublicUserRecord;
  authTokenJti?: string;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signSegment(segment: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(segment).digest('base64url');
}

export function issueSessionToken(userId: string): string {
  const payload: TokenPayload = {
    sub: userId,
    jti: crypto.randomUUID(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = signSegment(encoded);
  return `${encoded}.${signature}`;
}

export function revokeSessionToken(jti: string): void {
  revokedTokens.add(jti);
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = signSegment(encoded);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as TokenPayload;
    if (!parsed.sub || !parsed.jti || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (revokedTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, message: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ ok: false, message: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const user = await findStoredUserById(payload.sub);
  if (!user || !user.active) {
    res.status(401).json({ ok: false, message: 'Account not found or inactive.' });
    return;
  }

  req.authUser = toPublicUser(user);
  req.authTokenJti = payload.jti;
  next();
}
