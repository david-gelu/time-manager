# Time Manager — Project Documentation

Time Manager is a full-stack application for managing daily tasks and subtasks, reviewing progress, planning dates, recording work sessions, and comparing times across time zones.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Architecture](#architecture)
- [Local development](#local-development)
- [API reference](#api-reference)

## Features

### Daily tasks and subtasks

- Create daily tasks with a name, description, and scheduled date and time.
- Edit, duplicate, and delete tasks.
- Add, edit, and delete subtasks with their own descriptions and start/end times.
- Add checklist items to subtasks and track completion progress.
- Search tasks and subtasks.
- Review tasks in either a sortable, searchable table or a weekly calendar.
- Expand task rows to see their subtasks and progress.
- Task and subtask statuses are **New**, **In Progress**, and **Completed**. Checklist completion is used to derive a subtask's status when its checklist is edited; statuses can also be changed from the Kanban board.
- A daily task's status is recalculated from its subtasks: all completed subtasks make it Completed, any in-progress or completed subtask makes it In Progress, and no subtasks or only new subtasks leave it New.

### Kanban board

- See subtasks grouped into New, In Progress, and Completed columns.
- Search each status column independently.
- Change a subtask's status, open its details, or edit it.

### Dashboard

- Review daily-task and subtask counts by status.
- View status distributions in bar and pie charts.
- Refresh the displayed counts.

### Calendar

- Use the dedicated calendar to navigate months, select a date, and see its week number.
- Use the Daily Tasks calendar view to navigate weeks and review tasks by date.

### Work Days

- Add, edit, and delete work sessions with local start and end date/time values.
- View sessions grouped by quarter, with a summary for each quarter.
- Review total hours, distinct working days, working days in the year, public holidays, weekends, and non-working days.
- Automatically calculate working days from weekdays and Romanian public holidays, or save a manual annual working-day total.
- The application rejects sessions whose end is before their start and intervals that overlap an existing session.
- Public holidays are retrieved from OpenHolidays for Romania.

### Time Zone Converter

- Convert a selected date and time from a searchable country/time zone to Romania.
- Starting with Romania as the reference, compare a selected date and time across multiple searchable time zones.
- Review each result's local date, time, and UTC offset; add and remove locations as needed.
- The available locations include countries and selected cities with separate time zones.

### Accounts and profile

- Create an account or sign in with email and password, or use Google sign-in.
- Protect task, dashboard, Work Days, and profile pages behind authentication.
- Update the display name, email address, and password; request email verification; and sign out.
- Store tasks and work sessions per authenticated user.

The Home page introduces the application's main features. Calendar and Time Zones are available without signing in; task management, Kanban, Work Days, dashboard, and profile require an account.

The shared application layout also displays a rotating inspirational quote (with a **New quote** control) and lets users select a light, dark, or system color theme.

## Technology

### Frontend

- React 18 and TypeScript
- Vite
- Tailwind CSS and shadcn/ui-based components
- React Router
- TanStack React Query
- Firebase Authentication
- Recharts for dashboard visualizations
- date-fns and date-fns-tz for date/time operations

### Backend

- Node.js and Express
- MongoDB and Mongoose
- Firebase Admin SDK for ID-token verification

## Architecture

- `frontend/src/components/pages/` contains the main application pages.
- `frontend/src/components/` contains reusable interface components, including task forms, tables, and the calendar.
- `frontend/src/lib/` contains API clients and shared helpers.
- `frontend/src/hooks/` contains data-fetching and mutation hooks.
- `backend/src/routes/` contains the Express API routers.
- `backend/src/models/` contains the MongoDB/Mongoose models.
- `backend/src/middleware/authMiddleware.ts` verifies Firebase ID tokens and attaches the authenticated user to requests.

The frontend calls the Express API under `/api`. The API uses Firebase bearer tokens for authenticated requests, and MongoDB stores user-specific task and work-session data. The Work Days page requests Romanian public-holiday data from OpenHolidays, while the shared layout retrieves quotes from DummyJSON.

## Local development

### Requirements

- Node.js 18 or newer
- Yarn
- A MongoDB database
- A Firebase project with Authentication enabled and a service-account key for the backend

### Install dependencies

From the repository root:

```bash
yarn install
```

### Configure environment variables

Create `frontend/.env` with the Firebase web-app configuration:

```env
VITE_FIREBASE_API_KEY=your-firebase-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_FIREBASE_MEASUREMENT_ID=your-measurement-id
```

`VITE_API_URL` is optional. When unset, the frontend uses the relative `/api` path and the Vite development proxy forwards API requests to `http://127.0.0.1:5000`.

Create `backend/.env`:

```env
MONGODB_URI=your-mongodb-connection-string
FIREBASE_SERVICE_ACCOUNT_KEY={"type":"service_account",...}
PORT=5000
```

Keep credentials out of source control. Configure the Firebase web app and Firebase Admin service account for the same Firebase project.

### Run the application

From the repository root:

```bash
yarn dev
```

The frontend uses Vite's default development URL, `http://localhost:5173`. The backend listens on port `5000` unless `PORT` is set.

### Build

```bash
yarn build
```

This builds the backend TypeScript and then builds the frontend.

### Tests and coverage

Run the backend and frontend unit tests from the repository root:

```bash
yarn test
```

Generate coverage reports and enforce the 90% line and statement thresholds:

```bash
yarn coverage
```

Coverage reports are written to `backend/coverage/` and `frontend/coverage/`. The frontend coverage denominator includes application pages, components, hooks, and libraries, while excluding generic UI primitives, test files, and the browser entry point. The backend excludes the development entry point, tests, and an unmounted legacy work-log router.

The backend currently meets its 90% line and statement gates. The frontend gate remains intentionally strict and `yarn coverage` will fail until frontend test coverage reaches 90%.

Run the Cypress end-to-end tests separately with the frontend and backend servers running:

```bash
yarn dev
yarn test:e2e
```

## API reference

Authenticated endpoints require a valid Firebase ID token in the `Authorization: Bearer <token>` header. Unless noted otherwise, task and work-session operations are scoped to the authenticated user.

### Health and authentication

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Check that the API is running. |
| `GET` | `/api/protected` | Authenticated endpoint that returns the current user. |

### Daily tasks

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/daily-tasks?search=<text>` | List the current user's tasks; optional case-insensitive name search. |
| `POST` | `/api/daily-tasks/add-task` | Create a task. The server assigns its initial status and appends the date to its name. |
| `POST` | `/api/daily-tasks/edit-task` | Edit a task; body includes `taskId` and `taskData`. |
| `POST` | `/api/daily-tasks/delete-task` | Delete a task; body includes `taskId`. |
| `POST` | `/api/daily-tasks/duplicate-task` | Duplicate a task; body includes `taskData`. |
| `POST` | `/api/daily-tasks/add-sub-task` | Add a subtask; body includes `parentTaskId` and `taskData`. |
| `POST` | `/api/daily-tasks/edit-sub-task` | Edit a subtask; body includes `subTaskId` and `taskData`. |
| `POST` | `/api/daily-tasks/update-sub-task-status` | Change a subtask's status; body includes `subTaskId` and `newStatus`. |
| `POST` | `/api/daily-tasks/delete-sub-task` | Delete a subtask; body includes `subTaskId`. |

### Subtasks and dashboard statistics

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/sub-tasks/all-status-new?search=<text>` | List matching New subtasks. |
| `GET` | `/api/sub-tasks/all-status-in-progress?search=<text>` | List matching In Progress subtasks. |
| `GET` | `/api/sub-tasks/all-status-completed?search=<text>` | List matching Completed subtasks. |
| `GET` | `/api/sub-tasks/:taskId` | Get a subtask by ID. |
| `PUT` | `/api/sub-tasks/edit-task/:taskId` | Edit a subtask; body includes `taskData`. |
| `GET` | `/api/stats/count-daily-status-new` | Count the user's New daily tasks. |
| `GET` | `/api/stats/count-daily-status-in-progress` | Count the user's In Progress daily tasks. |
| `GET` | `/api/stats/count-daily-status-completed` | Count the user's Completed daily tasks. |
| `GET` | `/api/stats/count-subtasks-status-new` | Count the user's New subtasks. |
| `GET` | `/api/stats/count-subtasks-status-in-progress` | Count the user's In Progress subtasks. |
| `GET` | `/api/stats/count-subtasks-status-completed` | Count the user's Completed subtasks. |

### Work sessions and settings

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/work-sessions?year=<year>` | List work sessions for a year. |
| `POST` | `/api/add-work-session` | Add a session with `startDate` and `endDate`. |
| `POST` | `/api/update-work-session` | Update a session with `sessionId`, `startDate`, and `endDate`. |
| `DELETE` | `/api/delete-work-session/:sessionId` | Delete a session. |
| `GET` | `/api/work-settings?year=<year>` | Get working-day settings for a year. |
| `POST` | `/api/save-work-settings` | Save `year` and `workingDaysOverride` (a number or `null` for automatic calculation). |

Work-session date values use local ISO date/time strings, for example `2026-11-30T09:00:00`. Session intervals may not overlap.

## Troubleshooting

- **API returns 404:** confirm the backend is running on the configured port and that the request includes the `/api` prefix. Restart the backend after changing its route source.
- **API returns 401:** sign in again and check that the frontend and backend use the same Firebase project configuration.
- **Database connection fails:** verify `MONGODB_URI`, network access, and MongoDB credentials.
- **Firebase initialization fails:** verify all frontend `VITE_FIREBASE_*` values and the backend `FIREBASE_SERVICE_ACCOUNT_KEY`.
- **Work Days holidays do not load:** check network access to OpenHolidays; holiday data is fetched externally.
