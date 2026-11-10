# UI and design system guidelines

## Principles
Calm, dense and clear, in the spirit of Linear and Stripe. Each screen answers "what needs my attention?" first. Mobile is first-class: teachers and parents mostly use phones, and the shell must work at 375px.

## Tokens (`src/app/globals.css`)
- **Neutral:** the shadcn neutral scale (`background`, `foreground`, `muted`, `border`, …).
- **Accent:** one indigo `primary`, used for primary actions, focus rings and the active nav item. Don't introduce other brand colours.
- **Status:** `danger` (red), `warning` (orange), `caution` (yellow), `success` (green), each with a `-soft` background variant. Always pair a colour with text or an icon so meaning isn't carried by colour alone.
- **Type:** Geist. Body is 14px (`text-sm`); 12px is reserved for meta text. Use the `h1`–`h3` scale in `PageHeader` only.
- **Spacing:** a 4px grid. Card padding is `p-4` on mobile and `p-5` on desktop. Radius comes from `--radius`.

## Primitives (`src/components/ui`)
Button, Input, Select, Modal, Drawer, Table, Badge/StatusBadge, Card, Tabs, Dropdown, Toast, Alert, Avatar, Pagination, EmptyState, Skeleton, ConfirmDialog.
- Use primitives; don't restyle raw HTML elements in features. If a primitive is missing a variant, add it to the primitive.
- Destructive actions always go through `ConfirmDialog`.
- Every list has an `EmptyState` (icon, title, one-line explanation, optional action) and a `Skeleton` loading state.
- Use a Modal for short focused tasks, and a Drawer for detail or edit panels (a side sheet on desktop, a bottom sheet on mobile).

## Layout
- `AppShell`: `Sidebar` at ≥ md, and `BottomNav` with at most 4 items plus "More" below md.
- Navigation comes only from `lib/rbac/navigation.ts`. Never hard-code menu items in components.
- Pages start with `PageHeader` (title, optional description and actions). Content max width is `max-w-7xl`.

## Accessibility
- Every interactive element is reachable by keyboard, with a visible focus ring (`ring-ring`).
- Icon-only buttons have an `aria-label`. Inputs have a `Label`.
- Touch targets are at least 40px on mobile.
- Colour contrast is at least WCAG AA for text.

## Copy
- Use plain words and sentence case: "Mark attendance", not "Submit Attendance Data".
- Dates use `d MMM yyyy` (10 Nov 2026), and times use 12-hour with am/pm, in the school's time zone.
- Mark prototype-only UI with the `Prototype` badge.
