# VeedUndo Design System

Clean, warm, phone-first. Tokens live in `frontend/src/app/globals.css`.

## Colour

Tailwind names (`bg-surface`, `text-soft`, `border-line`) map to these.

| Token | Light | Dark |
|---|---|---|
| canvas | `#FAF6F0` | `#151210` |
| surface | `#FFFFFF` | `#1F1B18` |
| ink | `#1C1917` | `#F5F0E8` |
| soft (muted text) | `#57534E` | `#B8AFA3` |
| line | `#E8DFD3` | `#35302A` |
| wash | `#F2EBE1` | `#2A2521` |
| accent / on-accent | `#C2410C` / `#FFFFFF` | `#F97316` / `#1C1917` |
| danger | `#B91C1C` | `#FCA5A5` |
| ok | `#166534` | `#86EFAC` |

WhatsApp buttons use `#15803D` with white text.

## Type

- Newsreader for `h1`, `h2` and prices (`.price`).
- Plus Jakarta Sans for everything else. 16px base; inputs stay 16px so iOS does not zoom.

## Shape

- Controls 8px radius, cards 12px. No pill shapes.
- Hairline borders, almost no shadow.
- Widths: 5xl browse, 3xl listing and My homes, 2xl post and account, md sign-in.

## Navigation

Flat, full-width, square bars. Top bar 56px with a sliding accent underline from 640px.
Below that, a bottom bar: Home, Post, My homes, Account. The listing page replaces it with the contact bar.

## Components

`.btn` (`-primary`, `-destructive`, `-lg`), `.icon-btn`, `.card` (`.card-lift`), `.input`, `.label`,
`.seg` and `.chip` (selected state is `aria-pressed`), `.badge`, `.note`, `.text-link`, `.skeleton`, and `<Sheet>`
(native modal dialog; bottom sheet on phones).

Controls are at least 44px tall; primary actions 52px.

## Motion

CSS only. 150ms press and hover, 250ms navigation underline, 350ms sheet and card entrance
(`cubic-bezier(.2,.8,.2,1)`), heart pop on save. All off under `prefers-reduced-motion`.
