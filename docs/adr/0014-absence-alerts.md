# ADR-0014: Absence alerts to parents

- **Status:** Accepted
- **Date:** 2026-12-19

## Context
Parents should learn of an absence the same day. There is no SMS, WhatsApp or email provider yet.

## Decision
- Saving a register sends an **in-app** message to the linked parents of each student marked absent **today**. Back-dated absences send nothing.
- If an announced absence is changed, on any day, the parents get a correction.
- Messages are written as the signed-in user into `messages` and `message_recipients`, under existing RLS. No schema change.
- Message and recipient ids are derived from (school, student, date, sequence), so a repeated save can't send twice.
- A failed send never fails the save. The form offers to save again, which fills the gap.

## Consequences
- Parents without an app account get nothing: their recipient row stays `pending` and the teacher is told to call.
- There is no push notification; parents see alerts when they open the app.
- An SMS or WhatsApp sender can later pick up the same rows.
