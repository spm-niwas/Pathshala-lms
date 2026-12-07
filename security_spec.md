# Security Specification & Payload-First TDD (`Pathशाला — SPM NIWAS LMS`)

## 1. Data Invariants
1. **Bootstrapped Super Admin**: `director@spmniwas.in` (verified email) is the immutable Super Admin. Only Super Admin can manage `/admins/{email}` and `/settings/portal`.
2. **Email Verification Mandatory**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **PII Isolation**: `/teachers/{email}` (containing mobile/email/CV) and `/participants/{email}` (containing mobile/email/state/org) are strictly unreadable to students and unverified users. Chapters store non-PII display attribution (`teacherName`, `teacherRank`, `teacherOrg`, `teacherPhoto`).
4. **Master Gate for Enrollments**: `/courses/{courseId}/enrollments/{email}` verifies parent course existence (`exists(/databases/$(database)/documents/courses/$(courseId))`) and limits updates/deletes to Super Admin, active Admin, or the course's tagged active Assistant.
5. **Student Progress Isolation**: `/progress/{progressId}` enforces `progressId == request.auth.uid + '_' + incoming().courseId` and `incoming().uid == request.auth.uid`, preventing any student from reading or overwriting another student's exam score or certificate.
6. **Immutable Author & Temporal Integrity**: `createdAt` and `studentUid` cannot be modified after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.

## 2. "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/participants/someone@gmail.com`.
2. Student attempting to create `/admins/attacker@gmail.com` (privilege escalation).
3. Unverified email token (`email_verified: false`) attempting to write `/doubts/d1`.
4. Assistant attempting to edit `/courses/c1` when `taggedAssistantEmail` belongs to a different assistant.
5. Student attempting `list` on `/teachers` to scrape faculty mobile numbers.
6. Student attempting `get` on `/courses/c_un_enrolled` without an enrollment subcollection doc.
7. Attacker sending a shadow field `isVerified: true` inside `/doubts/d2` create payload.
8. Attacker sending a 1.5 KB junk string as `{courseId}` path parameter.
9. Student attempting to update `/doubts/d1` status to `Resolved` with a fake faculty reply.
10. Student attempting to create `/progress/otherUid_course1` with `uid: 'otherUid'`.
11. Student attempting to forge `createdAt` timestamp in the past on `/doubts/d3`.
12. Non-SuperAdmin attempting to overwrite `/settings/portal` logo.
