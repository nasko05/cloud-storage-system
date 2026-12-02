# Frontend — Personal Drive

React + TypeScript web client. In production it is built and served by the
FastAPI backend (same origin); for development it can run standalone against a
local backend.

## Tech stack

- React 19 + TypeScript, built with Vite
- MUI 9 (light and dark colour schemes as CSS variables) + MUI X Data Grid
- Vitest + Testing Library for component tests
- Built-in email/password and passkey auth (JWT stored in `localStorage`)

## Implemented UX

- Sign in / register (email confirmation optional, off by default), passkeys
- My files, Shared with me and Recent views; folder tree; breadcrumbs
- Drive-wide name search (`GET /v2/search`), focus it with ⌘K / Ctrl+K
- Grid and list views, sort by name / date / size, card size (all remembered)
- Always-visible checkboxes, a ⋯ menu on every item, right-click menu, and a
  selection bar for bulk download / move / delete; a bottom sheet on phones
- Rename, move, delete (with a confirmation dialog), ZIP download
- Drag/drop move into folders; drag/drop or picker upload of files and whole
  folders, with a progress tray and cancel
- Share sheet: invite people, change or remove access, public links with
  optional password and expiry
- Full-screen preview (images, video, PDF, DOCX) with ←/→ between files
- Light / dark / match-system appearance (stored as `drive.colorMode`)
- Public link page at `/s/{token}` for downloads without signing in
- Optional AI organizer drawer when the server has one configured

## Local development

```bash
cp .env.example .env        # VITE_API_ENDPOINT=http://localhost:8000
npm install
npm run dev                 # http://localhost:3000
```

`VITE_API_ENDPOINT` points the dev server at your backend; leave it empty for
same-origin (production). `VITE_PERSONAL_AREA_URL` optionally adds an "Open My
Space" item to the account menu.

## Test, type-check and build

```bash
npm test                    # Vitest (jsdom)
npx tsc --noEmit            # type-check
npm run build               # output in build/ (copied into the Docker image)
```

CI runs the same three steps.

## Key source files

- Entry and routing: `src/index.tsx`, `src/Root.tsx` (public link vs app)
- Theme and tokens: `src/theme.ts`, `src/theme-augment.d.ts`
- App state and wiring: `src/App.tsx`
- Shell (top bar, search, sidebar, phone nav): `src/components/shell/`
- Item actions shared by menus, sheet and selection bar: `src/components/itemActions.ts`
- API client: `src/api.ts`; auth client: `src/auth.ts`
- Business services: `src/service/driveService.ts`
- Upload engine: `src/hooks/useUploadManager.ts`
- Share sheet: `src/components/ShareDialog.tsx`
- Public download page: `src/components/PublicDownloadPage.tsx`
