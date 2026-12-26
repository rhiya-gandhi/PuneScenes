# Pune Scenes

Pune Scenes is a full-stack event discovery platform for Pune.

It helps people explore local events, allows event hosts to submit and manage events, and gives administrators a simple verification workflow. The project uses React for the website, Django REST Framework for the API, SQLite for local development, and Firebase Cloud Messaging for optional browser notifications.

## What users can do

### Viewers

- Explore approved upcoming events.
- Search and filter events by category, area, date, and price.
- Open event details and visit registration links.
- Save events and set reminders.
- Plan a multi-day itinerary around personal availability and event categories.
- Review event conflicts, save the schedule, and receive event reminders.
- Receive browser notifications when Firebase is configured.
- Create accounts and manage sessions securely.

### Hosts

- Submit events with posters and complete event information.
- Track events in pending, approved, rejected, and history sections.
- Edit events more than 8 hours before they start.
- Submit event changes for fresh Admin approval.
- Receive browser notifications when an event is approved, rejected, or sent back for changes.
- View and manage event notifications from the dashboard header bell.
- Send support requests to Admin.

### Administrators

- Review pending event submissions.
- Approve, reject, or request changes with a review remark.
- Send event-specific notifications to hosts.
- View host support requests.
- Manage accounts and database records in Django Admin.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router |
| Backend | Python, Django 6, Django REST Framework |
| Authentication | JWT with access and refresh tokens |
| Database | SQLite for local development |
| Notifications | Firebase Cloud Messaging (optional) |
| Styling | Custom CSS |

## Project structure

```text
Punescenes/
├── backend/
│   ├── accounts/             # User accounts, roles, profiles, and authentication
│   ├── events/               # Events, support requests, likes, reminders, and push notifications
│   ├── config/               # Django project settings and URLs
│   ├── media/                # Uploaded event posters
│   ├── db.sqlite3            # Local database
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── public/               # Static assets and Firebase service worker
    ├── src/
    │   ├── components/       # Shared UI components
    │   ├── controllers/      # Authentication provider
    │   ├── data/             # Shared application data
    │   ├── models/           # API and Firebase helpers
    │   ├── styles/           # Dashboard styles
    │   └── views/            # Pages and role dashboards
    ├── package.json
    └── .env.example
```

## Requirements

Install the following before running the project:

- [Python 3.12 or newer](https://www.python.org/downloads/)
- [Node.js 20 or newer](https://nodejs.org/)
- npm, which is included with Node.js
- A Firebase project for browser and server push notifications, if notifications are required

## Local setup

Open PowerShell or Command Prompt in the project root.

### 1. Set up the backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example`:

```env
DJANGO_SECRET_KEY=replace-with-a-long-random-secret
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
FIREBASE_PROJECT_ID=
FIREBASE_ADMIN_CREDENTIALS=
PUBLIC_APP_URL=http://localhost:5173
```

Firebase values are optional. The rest of the application works without them. For deployment, set `DJANGO_DEBUG=False`, use a newly generated `DJANGO_SECRET_KEY`, and set `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` to the deployment domains.
For local development, set `DJANGO_DEBUG=True` in `backend/.env` so Django serves uploaded media files.

Apply database migrations:

```powershell
python manage.py migrate
```

Create an administrator account:

```powershell
python manage.py createsuperuser
```

Start the Django server:

```powershell
python manage.py runserver
```

The backend runs at `http://127.0.0.1:8000`.

### 2. Set up the frontend

Open a second terminal in the project root:

```powershell
cd frontend
npm install
```

Create `frontend/.env` from `frontend/.env.example`.

For local development, the API defaults to `http://127.0.0.1:8000/api/`, so `VITE_API_BASE_URL` can remain commented out.

If Firebase is used, add the web configuration values and VAPID key:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api/
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_VAPID_KEY=
```

Start the frontend:

```powershell
npm run dev
```

The website runs at `http://localhost:5173`.

## Running the complete project

Keep both terminals open:

1. Terminal 1: Django backend
2. Terminal 2: React frontend

Then open `http://localhost:5173`.

Use Django Admin at `http://127.0.0.1:8000/admin/` to manage users and database records.

## Account roles

| Role | Purpose |
| --- | --- |
| Viewer | Discover events, save events, and set reminders |
| Host | Submit events and support requests |
| Admin | Verify events and manage support requests |

New accounts can register as Viewer or Host. Admin accounts are created through Django or `python manage.py createsuperuser`.

## Event review flow

1. A Host submits an event.
2. The event enters the Pending state.
3. An Admin approves or rejects it.
4. The Host sees the decision and any Admin remark.
5. Approved events appear in public discovery.
6. Editing an approved event removes it from public discovery and sends it for review again.

Event editing is stopped by the server when less than 8 hours remain before the event starts.

## Firebase setup

Firebase is optional, but required for browser push notifications. After signing in, the first visit to a dashboard requests notification permission if the browser has not decided yet. The permission prompt is not repeated after dismissal or denial; the user can change it in browser settings. Push notifications require HTTPS, except on localhost.

### Frontend

1. Create a Firebase web app.
2. Copy the web app configuration into `frontend/.env`.
3. Enable Firebase Cloud Messaging.
4. Generate a Web Push certificate (VAPID key).
5. Add the VAPID key to `frontend/.env`.
6. Keep Firebase Admin service-account credentials out of the frontend and source control.

### Backend

1. Create or download a Firebase Admin service account key.
2. Store the key outside the repository.
3. Set `FIREBASE_PROJECT_ID` in `backend/.env`.
4. Set `FIREBASE_ADMIN_CREDENTIALS` to the full path of the service account JSON file.
5. Set `PUBLIC_APP_URL` to the public frontend origin used by notification links.

The browser registers its FCM token with the authenticated `POST /api/push-devices/` endpoint. The token is associated with the signed-in user and refreshed on dashboard visits. Event notifications are stored per user and shown in the dashboard header bell; they can be marked read individually or all at once. Background messages are displayed by `frontend/public/firebase-messaging-sw.js`; notification clicks open the related event review or host event in the dashboard. Run `python manage.py migrate` to create the in-app notification table.

To deliver due Viewer reminders, run this command on a schedule such as every minute:

```powershell
cd backend
.\venv\Scripts\activate
python manage.py send_due_reminders
```

## API overview

| Area | Endpoint base |
| --- | --- |
| Registration, login, logout, refresh, and current user | `http://127.0.0.1:8000/api/accounts/` |
| Public events | `http://127.0.0.1:8000/api/events/` |
| Host event management | `http://127.0.0.1:8000/api/host/events/` |
| Host support requests | `http://127.0.0.1:8000/api/host/support/` |
| Admin event review | `http://127.0.0.1:8000/api/admin/events/` |
| Admin support view | `http://127.0.0.1:8000/api/admin/support/` |
| Push devices | `http://127.0.0.1:8000/api/push-devices/` |
| Notifications inbox | `http://127.0.0.1:8000/api/notifications/` |
| Viewer itinerary categories, planning, and saved itinerary | `http://127.0.0.1:8000/api/viewer/itinerary/` |

### Manually verify browser push notifications

1. Start the backend and frontend and sign in as a Host or Admin.
2. Open that account's dashboard. Grant notification permission when prompted.
3. Confirm an FCM registration token is stored for the signed-in user in Django's `PushDevice` records.
4. As a Host, submit a new event. A registered Admin browser should receive a notification that opens that event's review page.
5. As Admin, approve, reject, or request changes for the event. The Host should receive a notification that opens the corresponding event in their dashboard.
6. As Host, edit and resubmit the event. A registered Admin browser should be notified and taken to the updated submission.
7. Repeat with the receiving browser in the background to verify service-worker notification display and click navigation.

## Useful commands

### Backend

```powershell
cd backend
.\venv\Scripts\activate
python manage.py makemigrations
python manage.py migrate
python manage.py runserver
python manage.py test
```

### Frontend

```powershell
cd frontend
npm run dev
npm run lint
npm run build
npm run preview
```

## Testing and Continuous Integration

Backend tests use Django's test runner and a temporary test database. From the project root:

```powershell
cd backend
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
```

Frontend tests use Vitest and React Testing Library. From the project root:

```powershell
cd frontend
npm ci
npm test
npm run build
```

The GitHub Actions workflow at `.github/workflows/ci.yml` runs frontend tests and a production build, plus Django system checks, migration consistency checks, and backend tests. It runs on pushes to `main` or feature branches and on pull requests targeting `main`. Open the repository's **Actions** tab on GitHub to view each run and its logs. CI uses SQLite and empty Firebase settings; tests do not send real push notifications.

## Current development notes

- The backend uses SQLite by default.
- Email is currently delivered to the console through Django's local email backend.
- Host support requests are stored and can be viewed by Admin. Email delivery is not configured.
- Event discovery uses approved database events only. An empty database shows an empty state.
- Plan My Day and My Itinerary are available to Viewer accounts and store itineraries in Django.
- SQLite and local media storage are configured for development. Configure a managed database and durable media storage before deployment.
- Access tokens, refresh tokens, and Firebase settings should be kept private.
- Use production-ready secret management, HTTPS, a managed database, and environment-specific Django settings before deployment.
