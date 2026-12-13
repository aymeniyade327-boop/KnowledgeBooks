# KnowledgeBooks Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict PII Isolation (`/users/{userId}`)**:
   - Every user profile document contains PII (`email`, `displayName`, `photoURL`) and MUST only be readable (`get`), created, updated, and deleted by its verified owner (`request.auth.uid == userId`).
   - Collection `list` on `/users` is strictly denied (`if false`) so no client can enumerate users or scrape emails.
2. **Once-Per-Account Registration Marker (`/account_markers/{userId}`)**:
   - Each verified user may create at most one immutable `/account_markers/{userId}` document (`uid == request.auth.uid`, `createdAt == request.time`).
   - Creating `/account_markers/{userId}` MUST happen atomically in the exact same transaction/batch as creating or updating `/public_stats/accounts` (`getAfter(.../public_stats/accounts).data.updatedAt == request.time`).
   - Updates and deletes on `/account_markers/{userId}`, as well as `list`, are strictly denied.
3. **Anonymous Public Aggregate Counter (`/public_stats/accounts`)**:
   - Only document ID `'accounts'` may be read (`get`) publicly by unauthenticated or authenticated visitors for the Public Dashboard.
   - `/public_stats/accounts` contains ONLY `{ totalRegisteredAccounts: int (>= 0), updatedAt: timestamp }` — zero PII.
   - `create` is allowed ONLY when `/account_markers/{uid}` did not exist prior to the transaction, DOES exist after the transaction (`existsAfter`), and `totalRegisteredAccounts == 1`.
   - `update` is allowed ONLY when `/account_markers/{uid}` did not exist prior to the transaction, DOES exist after the transaction (`existsAfter`), and `totalRegisteredAccounts == existing().totalRegisteredAccounts + 1`.
   - Arbitrary counter inflation, decrementing, shadow fields, `delete`, and `list` are strictly denied.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Shadow Field Injection on Profile**: `{ uid, displayName, email, preferredLanguage, createdAt, updatedAt, role: "admin" }` -> Rejected by `keys().hasOnly(...)`.
2. **UID Spoofing on Profile**: `{ uid: "victim_uid", ... }` by attacker -> Rejected by `data.uid == request.auth.uid`.
3. **Unverified Email Write**: Profile or marker create with `email_verified: false` -> Rejected by `isVerifiedEmailUser()`.
4. **Oversized Display Name / ID Poisoning**: `displayName` > 120 chars or document ID > 128 chars or containing `/` -> Rejected by `isValidId()` and `.size() <= 120`.
5. **Immutable Field Mutation**: Updating `users/{uid}` changing `createdAt` or `uid` -> Rejected by `incoming().uid == existing().uid && incoming().createdAt == existing().createdAt`.
6. **Client-Forged Timestamp**: Setting `createdAt` or `updatedAt` to a past/future timestamp instead of `request.time` -> Rejected by `== request.time`.
7. **PII Blanket Read**: Non-owner attempting `get /users/victim_uid` or `list /users` -> Rejected by `isOwner(userId)` and `allow list: if false`.
8. **Standalone Counter Inflation (`public_stats/accounts`)**: Creating or updating `public_stats/accounts` with `totalRegisteredAccounts: 9999` or `+5` -> Rejected by `totalRegisteredAccounts == 1` / `== existing().totalRegisteredAccounts + 1`.
9. **Double-Counting Same User**: Already-marked user attempting another atomic increment on `public_stats/accounts` -> Rejected by `!exists(/databases/$(database)/documents/account_markers/$(request.auth.uid))`.
10. **Orphaned Marker Creation**: Creating `/account_markers/{uid}` without atomically updating `/public_stats/accounts` (`updatedAt == request.time`) -> Rejected by `existsAfter` / `getAfter` check.
11. **Wrong `public_stats` Document ID or Shadow Field**: Writing `/public_stats/fake_doc` or adding `emails: [...]` to `/public_stats/accounts` -> Rejected by `statId == 'accounts'` and `keys().hasOnly(['totalRegisteredAccounts', 'updatedAt'])`.
12. **Counter Deletion or List Scraping**: Attempting `delete /public_stats/accounts` or `list /public_stats` -> Rejected by `allow delete: if false; allow list: if false;`.
