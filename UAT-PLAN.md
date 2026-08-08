# Phase 13 User Acceptance Test Plan

## Objective

Validate that the complete School Management ERP is safe and usable for a controlled staging pilot before production traffic is enabled.

## Environments

- **Local:** developer verification and automated API tests.
- **Staging:** production-like infrastructure, synthetic data, real TLS, private object storage and non-production delivery providers.
- **Production:** enabled only after signed UAT and go-live approval.

Production student or employee data must not be copied into staging unless it has been formally approved and anonymised.

## Required UAT roles

1. Head Office representative
2. Principal
3. Academic Coordinator
4. Office Administrator
5. Subject Teacher and Class Teacher
6. Accountant
7. Examination Coordinator
8. HR Administrator
9. Transport Manager
10. Parent/Guardian tester
11. Technical administrator

## Entry criteria

- Source quality gate passes.
- Staging deployment readiness returns HTTP 200.
- Release SHA shown in the UI matches the deployed images.
- Seed or approved synthetic UAT data is available.
- Email, OTP, private files and payment sandbox integrations are configured.
- Backup and rollback procedures have been rehearsed.

## Critical acceptance journeys

| ID | Journey | Roles | Acceptance condition |
|---|---|---|---|
| UAT-01 | Staff login, refresh, logout and session revocation | All staff | No cookie/CORS errors; revoked session cannot refresh |
| UAT-02 | Parent OTP and multiple-child switching | Parent | Only mapped children and permitted fields are visible |
| UAT-03 | Admission to enrolled student | Office, Principal | Student, enrollment, guardians and parent mappings commit atomically |
| UAT-04 | Daily and lecture attendance | Teacher, Principal, Parent | Locked records require correction approval; parent sees mapped child only |
| UAT-05 | Timetable conflict and substitution | Coordinator | Teacher/division/room conflicts are blocked and substitute is notified |
| UAT-06 | Lesson plan and syllabus delay | Teacher, Coordinator, Principal | Approval works; progress and delay alerts recalculate correctly |
| UAT-07 | Homework and multilingual notice | Teacher, Parent | Parent receives preferred-language content and authorised files |
| UAT-08 | Question paper to published result | Teacher, Exam Coordinator, Principal, Parent | Papers remain private; locked marks generate approved published results |
| UAT-09 | Fee invoice, partial payment and receipt | Accountant, Parent | Balances use paise, receipt is unique and parent scope is correct |
| UAT-10 | Refund and receipt cancellation | Accountant, Principal | Approval, reversal, audit and concurrency rules hold |
| UAT-11 | Staff leave to payroll | Employee, Principal, HR | Balance reservation and payroll deduction are correct |
| UAT-12 | Certificate request and QR verification | Parent, Office | Only mapped child can be requested; public verification reveals safe fields |
| UAT-13 | Parent meeting and helpdesk | Parent, Teacher, Staff | Capacity, private comments and ticket isolation work |
| UAT-14 | Warning acknowledgement and confidential discipline | Teacher, Principal, Parent | Parent sees warning but never confidential discipline notes |
| UAT-15 | Event/sports/transport consent | Parent, Coordinators | Only child-related items are visible and consent is auditable |
| UAT-16 | Reports, approvals and audit | Principal, Head Office | Exports are private; approval inbox is scoped; audit is immutable |
| UAT-17 | Backup restore rehearsal | Technical administrator | RPO/RTO measured and reconciliations pass |
| UAT-18 | Rollback rehearsal | Technical administrator | Previous release restores service without data corruption |

## Non-functional acceptance

- p95 read latency below 750 ms during the agreed staging load test.
- Error rate below 1% during the test window.
- No high or critical unresolved security findings.
- No cross-school, cross-branch or unmapped-child exposure.
- No duplicate payment, receipt, result publication or payroll finalisation under retries.
- Desktop, tablet and mobile critical journeys pass.
- English, Hindi and Marathi smoke verification passes.
- Accessibility checks cover keyboard navigation, labels, focus order and contrast for critical screens.

## Defect severity

- **P0:** data exposure, financial corruption, authentication bypass or complete outage. Release blocked.
- **P1:** critical workflow cannot complete or produces incorrect legal/academic record. Release blocked.
- **P2:** workaround exists but operational impact is significant. Product owner approval required.
- **P3:** minor usability, wording or visual defect. May be scheduled after launch.

## Exit criteria

- No open P0 or P1 defects.
- P2 defects have explicit owner, workaround and approval.
- Critical acceptance journeys are signed by their business owners.
- Security, backup, monitoring and rollback gates pass.
- Final release SHA and deployment window are recorded.
