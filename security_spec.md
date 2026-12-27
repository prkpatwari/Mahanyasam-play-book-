# Mahanyasam Interactive Playbook — Security Specification

## 1. Data Invariants
1. **Default Deny**: No read or write is permitted on any Firestore path unless explicitly matched.
2. **Playbook Ownership**: Only the verified authenticated creator (`ownerId == request.auth.uid && request.auth.token.email_verified == true`) can create, read, list, update, or delete `/playbooks/{playbookId}`.
3. **Master Gate on Subcollections**: Every read/write on `/playbooks/{playbookId}/chapters/{chapterId}` and `/playbooks/{playbookId}/slokas/{slokaId}` verifies the parent `/playbooks/{playbookId}` exists and belongs to `request.auth.uid`.
4. **Immutability & Temporal Integrity**: `ownerId`, `playbookId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **No Shadow Fields or Unbounded Strings**: All writes check `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and enforce strict `.size()` caps on every string and array.
6. **Non-PII Share Snapshots**: `/sharedPlaybooks/{shareId}` allows public single-document `get` (read-only by exact ID) and strictly denies `list` (no enumeration/scraping). Writes require verified ownership. No emails, phone numbers, or user profile PII are stored in shared snapshots.
7. **Media Blobs Excluded from Firestore**: Binary audio/video/image uploads are stored strictly in browser IndexedDB (`mahanyasam_media_db`); Firestore only stores bounded HTTPS/relative asset URLs (max 2000 chars).

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated `create` on `/playbooks/pb1`.
2. Verified user creating `/playbooks/pb1` with `ownerId: "victim-uid"` (identity spoofing).
3. Creating `/playbooks/pb1` with an extra shadow field `isVerified: true` (shadow update).
4. Creating `/playbooks/pb1` with `email_verified: false` (email spoofing).
5. Creating `/playbooks/pb1` with a 200-char document ID containing spaces/symbols (ID poisoning).
6. User B performing `get` or `list` on User A's `/playbooks`.
7. Updating `/playbooks/pb1` to mutate `ownerId` or `createdAt` (immortal field tampering).
8. Updating `/playbooks/pb1` with a client-forged `updatedAt` timestamp instead of `request.time`.
9. Updating `/playbooks/pb1/slokas/s1` with a 25,000-char `telugu` string (value poisoning / DoW).
10. Creating a chapter under another user's `/playbooks/pbA/chapters/ch1` (Master Gate bypass).
11. Unauthenticated `list` query on `/sharedPlaybooks` (collection scraping).
12. User B updating or deleting User A's `/sharedPlaybooks/share1` (unauthorized snapshot hijack).
