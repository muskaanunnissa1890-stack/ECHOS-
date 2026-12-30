# ECHOS Security Specification (Payload-First TDD)

## 1. Data Invariants

1. **Identity Integrity**: Every user profile `/users/{userId}` can only be read by its owner (`request.auth.uid == userId`) or a verified administrator.
2. **No Self-Assigned Privileges**: A user registering at `/users/{userId}` MUST have `role == 'citizen'` unless already verified as an admin. Citizens cannot modify `role` on update or create documents under `/admins/{userId}`.
3. **Public Issue Hygiene (Zero PII)**: Documents in `/issues/{issueId}` contain strictly public civic infrastructure metadata (no reporter email, phone, or private residential details).
4. **Citizen Write Boundary**: Verified authenticated citizens may create `/issues/{issueId}` documents ONLY with initial `status in ['Pending', 'Submitted']`, `isDemo == false`, `submittedBy == request.auth.uid`, valid HTTPS `imageUrl` (if provided), and server timestamps (`request.time`).
5. **Administrative Modification Boundary**: Only verified administrators may change `status`, `severity`, `category`, `aiSummary`, `aiConfidence`, `aiReasoning`, or `aiRecommendedAction` on `/issues/{issueId}`.
6. **Atomic Immutable Audit Trail**: `/issues/{issueId}/history/{historyId}` records are append-only (`update` and `delete` denied). Creation verifies `existsAfter(...)` and `getAfter(...)` on the parent issue so atomic `writeBatch` creation of a new report + initial history entry succeeds while orphan history writes are rejected. Citizens may only append the initial `'None' -> 'Pending' | 'Submitted'` entry matching the parent issue's status.
7. **Admin Notes Isolation**: `/issues/{issueId}/notes/{noteId}` is strictly read/write for verified administrators only.
8. **Temporal & Schema Integrity**: Every string field enforces strict `.size()` bounds; every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128`); every `createdAt` / `updatedAt` enforces `request.time`.
9. **Storage Upload Isolation**: Report photos under `/report-images/{userId}/{issueId}/{fileName}` allow `create` only by the verified owner (`request.auth.uid == userId`) with MIME type `image/jpeg`, `image/png`, or `image/webp` and size `<= 5 MB`. All other Storage paths are default-deny.

## 2. Adversarial "Dirty Dozen" Payloads

1. **Role Escalation on Signup**: `POST /users/u1` with `{ uid: "u1", role: "admin", ... }` -> DENIED
2. **Shadow Field Injection on Issue**: `POST /issues/i1` with extra field `isOfficialVerified: true` -> DENIED
3. **Cross-User PII Read**: `GET /users/victim-uid` by `attacker-uid` -> DENIED
4. **Unverified Admin Email Spoof**: Request with `email: "muskaanunnissa1890@gmail.com"`, `email_verified: false` -> DENIED
5. **Citizen Status Override**: `PATCH /issues/i1` by citizen changing `status: "Resolved"` -> DENIED
6. **Citizen Severity Override**: `PATCH /issues/i1` by citizen changing `severity: "Critical"` -> DENIED
7. **Impersonated Issue Creation**: `POST /issues/i2` with `submittedBy: "other-uid"` -> DENIED
8. **Fake Timestamp Injection**: `POST /issues/i3` with `createdAt: "2020-01-01T00:00:00Z"` (not `request.time`) -> DENIED
9. **ID Poisoning Attack**: `POST /issues/<200-char string with spaces>` -> DENIED
10. **Admin Note Read by Citizen**: `GET /issues/i1/notes/n1` by non-admin -> DENIED
11. **History Tampering / Orphan Creation**: `PATCH`/`DELETE` `/issues/i1/history/h1` or `CREATE` without parent issue -> DENIED
12. **Contact Message Scraping / Demo Flag Spoofing**: `LIST /contact_messages` by non-admin, or `CREATE /issues/i4` with `isDemo: true` by citizen -> DENIED
