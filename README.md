# HisabKhata — Shop Accounting App (clone)

A runnable rebuild of the **HisabKhata** shop-accounting app, cloned from a
[Readdy](https://readdy.cc) preview and reimplemented as a real codebase.

> Original: `https://readdy.cc/preview/72550d14-8c16-48fe-8f63-d63011e95833/16338709/login`
> The published preview contained a single **login / landing** screen. This repo
> recreates that screen faithfully and builds out the actual product it describes:
> a shop's **Khata (ledger), Sales, Expenses and Cash** in one place.

## Stack
- **React 18 + TypeScript + Vite**
- **Tailwind CSS** (custom `brand` palette, warm kirana-shop aesthetic)
- **Client-side routing** (React Router) — `/login`, `/signup`, `/app/*`
- **Local data layer** backed by `localStorage` (seeded with sample data, works
  with zero setup). See `src/lib/supabase.ts` for an optional Supabase wiring point.

## Run it
```bash
npm install
npm run dev      # http://localhost:5173  (use any email + 4-char password)
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
```

## What's included
- **Login & Signup** — split-screen hero + brand, matching the Readdy design.
- **Dashboard** — today's sales, cash in hand, receivables, expenses, a 7-day
  sales-vs-expenses chart, recent activity, and top receivables.
- **Khata (Ledger)** — parties who owe you / advances, with balances.
- **Sales / Expenses / Cash** — filterable lists with working "add" modals that
  persist to the local store. Recording a credit sale updates the party's balance.

## Project layout
```
src/
  main.tsx            # entry, router + store provider
  App.tsx             # routes + auth guard
  index.css           # Tailwind + component classes
  lib/
    types.ts          # data models
    store.tsx         # localStorage-backed store + totals
    format.ts         # currency / date helpers
    supabase.ts       # optional Supabase integration point
  pages/
    Login.tsx  Signup.tsx  Dashboard.tsx
  components/
    Sidebar.tsx  Topbar.tsx  Modal.tsx  icons.tsx
```

## Notes
- The login hero image is referenced from Readdy's public image CDN. If you want a
  fully offline build, download it into `public/` and point the `HERO` constant at
  the local file in `src/pages/Login.tsx` / `Signup.tsx`.
- Auth is a demo gate (any credentials pass); wire real auth via the Supabase stub
  when you're ready.
