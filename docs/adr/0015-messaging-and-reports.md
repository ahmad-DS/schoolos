# ADR-0015: Messaging and reports

- **Status:** Accepted
- **Date:** 2026-12-19

## Context
Staff need to message parents, parents need to write back, and the office needs attendance figures outside the app.

## Decision
- `send_message`, `send_parent_message` and `reply_to_message` are security-definer functions. Each checks the caller and writes the message, recipients and notifications in one transaction.
- Teachers reach only parents of students in their own sections. RLS on `message_recipients` enforces the same for direct inserts: the parent must be linked to the student named.
- Parents write only about their own children.
- Messages are in-app only.
- `attendance_report` is security invoker and returns per-student counts; rates come from `lib/domain`. Exports are CSV with formula injection neutralised.

## Consequences
- Parents without an app account receive nothing; their recipient rows stay `pending`.
- Teachers can still read all of the school's messages, as before.
- Signed-in users can update only `read_at` on `message_recipients`; otherwise a parent could repoint their row at another family's message.
