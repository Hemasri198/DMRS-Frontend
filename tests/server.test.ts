import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';

async function findAvailablePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Unable to allocate a local port for the server test.');
  }
  const { port } = address;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return port;
}

test('combined server serves the app and authentication API', { timeout: 30_000 }, async (t) => {
  const port = await findAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), DISABLE_HMR: 'true' },
    stdio: 'ignore',
  });
  t.after(() => {
    server.kill();
  });

  let homeResponse: Response | undefined;
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Server exited before becoming ready (code ${server.exitCode}).`);
    }
    try {
      homeResponse = await fetch(baseUrl);
      break;
    } catch {
      await delay(200);
    }
  }

  assert.equal(homeResponse?.status, 200, 'server should serve the frontend');

  const signupResponse = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(signupResponse.status, 400, 'signup API should validate registration input');
  assert.equal((await signupResponse.json()).ok, false);

  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'unknown-smoke-user',
      email: 'unknown-smoke-user@example.invalid',
      password: 'invalid-smoke-password',
      role: 'AUTHOR',
    }),
  });
  assert.equal(loginResponse.status, 401, 'login API should reject unknown credentials');
  assert.equal((await loginResponse.json()).ok, false);
});
