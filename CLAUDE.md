# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

taskal is a Japanese-language task management app (タスク管理). Tasks can be extracted from Slack/LINE chat platforms with AI-powered folder recommendations. The project consists of a React SPA frontend and Python Firebase Cloud Functions backend.

## Commands

### Frontend (root directory)
- `npm run dev` - Start Vite dev server (proxies `/api` to localhost:5001)
- `npm run build` - Type-check with `tsc -b` then bundle with Vite
- `npm run lint` - Lint with ESLint (flat config, TS + React rules)
- `npm run preview` - Preview production build locally
- No test framework is configured

### Deployment
- `npm run deploy` - Build and deploy everything to Firebase
- `npm run deploy:hosting` - Deploy frontend only
- `npm run deploy:functions` - Deploy Cloud Functions only
- `npm run deploy:firestore` - Deploy Firestore rules/indexes (`firestore.rules`, `firestore.indexes.json`)
- Firebase project: `ai-community-479508` (asia-northeast1)
- Production API is served via Cloud Run (see `.env.production`)

### Backend (functions/ directory)
- Python 3.13 with Firebase Functions
- Uses virtualenv at `functions/venv/`
- Install deps: `cd functions && source venv/bin/activate && pip install -r requirements.txt`

## Tech Stack

### Frontend
- **React 19** with TypeScript (~5.9), **Vite 7**
- **React Router 7** for client-side routing
- **@dnd-kit** (core + sortable) for drag-and-drop
- **Firebase SDK** for Firestore client
- **ESLint 9** flat config with `typescript-eslint`, `react-hooks`, `react-refresh`
- **CSS Modules** (`.module.css`) for component-scoped styles; no CSS-in-JS

### Backend
- **Firebase Cloud Functions** (Python 3.13, asia-northeast1)
- **Firestore** database named `tascal`
- LINE webhook integration for message ingestion
- AI-powered task extraction and folder recommendations

## TypeScript Configuration

- Strict mode enabled (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`)
- Target: ES2022, module: ESNext, JSX: react-jsx
- Bundler module resolution (Vite-native)
- `verbatimModuleSyntax` is on — use `import type` for type-only imports
- `erasableSyntaxOnly` is enabled

## Architecture

### Entry & Routing

- `src/main.tsx` → renders `<App />` into `#root`
- `src/App.tsx` → nests providers: Toast → UI → Folder → Task → Router
- `src/router.tsx` → two routes: `/` (TaskManagementPage), `/settings` (ApiSettingsPage)

### State Management (React Context + Reducers)

Three independent context providers, each with their own reducer:

- **TaskContext** (`src/state/TaskContext.tsx`) — task CRUD, reordering, folder assignment, AI recommendation approval. Key hooks: `useTasks()`, `useTaskActions()`, `useFilteredTasks()`, `useSelectedTask()`
- **FolderContext** (`src/state/FolderContext.tsx`) — folder CRUD, reordering (flat structure, no nesting). Key hooks: `useFolders()`, `useFolderActions()`
- **UIContext** (`src/state/UIContext.tsx`) — selected view/task, search query, sidebar width. Key hooks: `useUI()`, `useUIState()`, `useUIDispatch()`

### API Layer

- `src/api/client.ts` — generic `apiGet`, `apiPost`, `apiPut`, `apiDelete` helpers; base URL from `VITE_API_BASE_URL` env var or `/api`
- `src/api/tasksApi.ts` and `src/api/foldersApi.ts` — typed API functions for CRUD operations
- `src/firebase.ts` — Firebase app initialization, exports `db` (Firestore instance for `tascal` database)

### Backend Functions (functions/)

`main.py` exports three Cloud Functions:
- `process_chat` — Core AI processing: saves messages, fetches context, generates actions via AI, applies to DB
- `line_webhook` — LINE platform webhook handler
- `api` — REST API for frontend CRUD (`/api/tasks/*`, `/api/folders/*`)

Backend modules:
- `core/` — AI pipeline: `ai.py` (Vertex AI calls), `prompt_builder.py`, `actions.py` (applies actions to Firestore), `validate.py`, `firestore_repo.py`, `message_repo.py`
- `api/` — REST handlers: `tasks_api.py`, `folders_api.py`
- `line_adapter/` — LINE webhook handling: `handler.py`

### Pages

- **TaskManagementPage** — 3-column layout: resizable sidebar (FolderTree) + task table (TaskTable) + slide-out detail pane (TaskDetailPane). Wrapped in DndProviderWrapper.
- **ApiSettingsPage** — Slack/LINE API key configuration form; stores keys in localStorage.

### Key Component Groups

- `src/components/task/` — TaskTable with inline editing, drag-reorder rows, cell components in `cells/` subdirectory
- `src/components/folder/FolderTree.tsx` — flat folder list with context menu, drag-drop targets, task count badges
- `src/components/dnd/DndProviderWrapper.tsx` — dnd-kit setup handling task-to-folder drops and within-folder reordering
- `src/components/ui/Toast/` — toast notification system with provider

### Types

Defined in `src/types/` (barrel-exported via `index.ts`):
- `task.ts` — `Task`, `TaskStatus` ('未完了' | '完了'), `TaskSource`, `ExtractionBasis`, `AiRecommendation`
- `folder.ts` — `Folder`, `FolderListNode` (extends Folder with task counts)
- `filter.ts` — `TaskFilters`, `TaskSort`, `StatusFilter`, `DeadlineFilter`, `SortField` with default values and Japanese label options
- `apiSettings.ts` — `ApiSettings` (Slack/LINE API key shape)

### Utilities

- `src/utils/folderTree.ts` — `buildFolderList()` (sorted flat list with task counts)
- `src/hooks/useResizablePanel.ts` — sidebar resize logic with min/max constraints

### Mock Data

`src/mock/tasks.ts` and `src/mock/folders.ts` provide fallback/initial state for development.

## Conventions

- UI labels are in Japanese (未完了=incomplete, 完了=complete)
- CSS Modules with `*.module.css` files; global styles in `src/index.css`; type declarations in `src/css-modules.d.ts`
- Provider nesting order in App.tsx matters: Toast → UI → Folder → Task

## Environment Variables

Frontend (`.env` or `.env.local`):
- `VITE_API_BASE_URL` — API endpoint base (defaults to `/api`)
- `VITE_FIREBASE_*` — Firebase config (API_KEY, AUTH_DOMAIN, PROJECT_ID, etc.)
