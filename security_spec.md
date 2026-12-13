# Security Specification — Rafiq AI Firestore Rules

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs exclusively to `request.auth.uid == userId`.
2. Users must have `request.auth.token.email_verified == true` for all reads and writes on conversations, messages, memories, voice sessions, usage logs, and profile mutations.
3. `createdAt` and `userId` / `uid` are immutable after creation (`incoming().userId == existing().userId`, `incoming().createdAt == existing().createdAt`).
4. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. No shadow/ghost fields allowed (`keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update).
6. All string fields enforce `.size()` bounds; all path IDs match `^[a-zA-Z0-9_-]+$` and length `<= 128`.
7. `memories.keywords` array is strictly bounded to `<= 10` items with first-element type validation when non-empty.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Cross-user profile read: User B reads `/users/userA`.
2. Cross-user conversation list: User B lists `/users/userA/conversations`.
3. Unverified email write: User with `email_verified: false` creates `/users/userA/conversations/c1`.
4. Shadow field on profile create: User A creates `/users/userA` with extra `isAdmin: true`.
5. Identity spoofing on conversation: User A creates `/users/userA/conversations/c1` with `userId: "userB"`.
6. Client-forged timestamp: User A creates `/users/userA/memories/m1` with `createdAt` in the past instead of `request.time`.
7. Oversized message poisoning: User A creates message with `content` > 16000 chars.
8. Invalid path ID injection: User A creates conversation with ID containing `$` or length > 128.
9. Immutable owner mutation: User A updates `userId` or `createdAt` on existing memory.
10. Unbounded keywords array: User A creates memory with 15 keywords (> 10).
11. Invalid voiceSpeed range: User A sets `voiceSpeed: 10` (outside `0.5..2.0`).
12. Terminal voice session mutation: User A updates a `completed` voiceSession back to `active`.
