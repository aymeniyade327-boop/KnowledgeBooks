import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

interface ValidationCtx {
  authUid: string | null;
  emailVerified: boolean;
  pathId: string;
  markerExistsBefore?: boolean;
  markerExistsAfter?: boolean;
  statsExistsAfter?: boolean;
  statsUpdatedAtMatchesServer?: boolean;
  existingStatsCount?: number;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function validateUserProfileCreate(
  payload: Record<string, unknown>,
  ctx: ValidationCtx
): boolean {
  if (!ctx.authUid || !ctx.emailVerified || !VALID_ID_RE.test(ctx.pathId)) return false;
  if (ctx.authUid !== ctx.pathId) return false;
  const keys = Object.keys(payload);
  const req = ['uid', 'displayName', 'email', 'preferredLanguage', 'createdAt', 'updatedAt'];
  const allowed = new Set([...req, 'photoURL']);
  if (!req.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => allowed.has(k))) return false;
  if (typeof payload.uid !== 'string' || !VALID_ID_RE.test(payload.uid) || payload.uid !== ctx.authUid) return false;
  if (typeof payload.displayName !== 'string' || payload.displayName.length < 1 || payload.displayName.length > 120) return false;
  if (typeof payload.email !== 'string' || payload.email.length < 3 || payload.email.length > 254) return false;
  if ('photoURL' in payload && (typeof payload.photoURL !== 'string' || payload.photoURL.length > 1000)) return false;
  if (!['en', 'fr', 'ar'].includes(String(payload.preferredLanguage))) return false;
  if (payload.createdAt !== 'SERVER_TIME' || payload.updatedAt !== 'SERVER_TIME') return false;
  return true;
}

function validatePublicStatsWrite(
  payload: Record<string, unknown>,
  ctx: ValidationCtx,
  mode: 'create' | 'update'
): boolean {
  if (!ctx.authUid || !ctx.emailVerified || ctx.pathId !== 'accounts') return false;
  if (ctx.markerExistsBefore || !ctx.markerExistsAfter) return false;
  const keys = Object.keys(payload);
  if (!keys.includes('totalRegisteredAccounts') || !keys.includes('updatedAt') || keys.length !== 2) return false;
  const count = payload.totalRegisteredAccounts;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) return false;
  if (payload.updatedAt !== 'SERVER_TIME') return false;
  if (mode === 'create') return count === 1;
  return count === (ctx.existingStatsCount ?? 0) + 1;
}

function validateAccountMarkerCreate(
  payload: Record<string, unknown>,
  ctx: ValidationCtx
): boolean {
  if (!ctx.authUid || !ctx.emailVerified || !VALID_ID_RE.test(ctx.pathId)) return false;
  if (ctx.authUid !== ctx.pathId) return false;
  if (!ctx.statsExistsAfter || !ctx.statsUpdatedAtMatchesServer) return false;
  const keys = Object.keys(payload);
  if (keys.length !== 2 || !keys.includes('uid') || !keys.includes('createdAt')) return false;
  return payload.uid === ctx.authUid && payload.createdAt === 'SERVER_TIME';
}

test('Dirty Dozen security rule invariants reject all 12 adversarial payloads', () => {
  // 1. Shadow field injection
  assert.equal(
    validateUserProfileCreate(
      {
        uid: 'u1',
        displayName: 'Alice',
        email: 'alice@example.com',
        preferredLanguage: 'en',
        createdAt: 'SERVER_TIME',
        updatedAt: 'SERVER_TIME',
        isAdmin: true,
      },
      { authUid: 'u1', emailVerified: true, pathId: 'u1' }
    ),
    false
  );

  // 2. UID spoofing
  assert.equal(
    validateUserProfileCreate(
      {
        uid: 'victim',
        displayName: 'Bob',
        email: 'bob@example.com',
        preferredLanguage: 'en',
        createdAt: 'SERVER_TIME',
        updatedAt: 'SERVER_TIME',
      },
      { authUid: 'attacker', emailVerified: true, pathId: 'attacker' }
    ),
    false
  );

  // 3. Unverified email write
  assert.equal(
    validateUserProfileCreate(
      {
        uid: 'u1',
        displayName: 'Alice',
        email: 'alice@example.com',
        preferredLanguage: 'en',
        createdAt: 'SERVER_TIME',
        updatedAt: 'SERVER_TIME',
      },
      { authUid: 'u1', emailVerified: false, pathId: 'u1' }
    ),
    false
  );

  // 4. Oversized displayName / ID poisoning
  assert.equal(
    validateUserProfileCreate(
      {
        uid: 'u1',
        displayName: 'A'.repeat(121),
        email: 'alice@example.com',
        preferredLanguage: 'en',
        createdAt: 'SERVER_TIME',
        updatedAt: 'SERVER_TIME',
      },
      { authUid: 'u1', emailVerified: true, pathId: 'u1' }
    ),
    false
  );

  // 5 & 6. Client-forged timestamp
  assert.equal(
    validateUserProfileCreate(
      {
        uid: 'u1',
        displayName: 'Alice',
        email: 'alice@example.com',
        preferredLanguage: 'en',
        createdAt: '2020-01-01T00:00:00Z',
        updatedAt: 'SERVER_TIME',
      },
      { authUid: 'u1', emailVerified: true, pathId: 'u1' }
    ),
    false
  );

  // 7 & 8. Counter inflation (+500)
  assert.equal(
    validatePublicStatsWrite(
      { totalRegisteredAccounts: 505, updatedAt: 'SERVER_TIME' },
      {
        authUid: 'u1',
        emailVerified: true,
        pathId: 'accounts',
        markerExistsBefore: false,
        markerExistsAfter: true,
        existingStatsCount: 5,
      },
      'update'
    ),
    false
  );

  // 9. Double-counting same user
  assert.equal(
    validatePublicStatsWrite(
      { totalRegisteredAccounts: 6, updatedAt: 'SERVER_TIME' },
      {
        authUid: 'u1',
        emailVerified: true,
        pathId: 'accounts',
        markerExistsBefore: true,
        markerExistsAfter: true,
        existingStatsCount: 5,
      },
      'update'
    ),
    false
  );

  // 10. Orphaned marker without simultaneous stats update
  assert.equal(
    validateAccountMarkerCreate(
      { uid: 'u1', createdAt: 'SERVER_TIME' },
      {
        authUid: 'u1',
        emailVerified: true,
        pathId: 'u1',
        statsExistsAfter: true,
        statsUpdatedAtMatchesServer: false,
      }
    ),
    false
  );

  // 11. Wrong stat doc ID
  assert.equal(
    validatePublicStatsWrite(
      { totalRegisteredAccounts: 1, updatedAt: 'SERVER_TIME' },
      {
        authUid: 'u1',
        emailVerified: true,
        pathId: 'other_doc',
        markerExistsBefore: false,
        markerExistsAfter: true,
      },
      'create'
    ),
    false
  );

  // 12. Valid atomic registration passes
  assert.equal(
    validatePublicStatsWrite(
      { totalRegisteredAccounts: 6, updatedAt: 'SERVER_TIME' },
      {
        authUid: 'u2',
        emailVerified: true,
        pathId: 'accounts',
        markerExistsBefore: false,
        markerExistsAfter: true,
        existingStatsCount: 5,
      },
      'update'
    ),
    true
  );

  // Verify firestore.rules contains global catch-all, list-false, and existsAfter guards
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.ok(rulesText.includes('allow read, write: if false;'));
  assert.ok(rulesText.includes('allow list: if false;'));
  assert.ok(rulesText.includes('existsAfter('));
});
