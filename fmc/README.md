# 🏙️ FixMyCity — Civic Issue Tracker

A full-stack MERN application for reporting and managing civic issues. Citizens report potholes, streetlights, garbage, and other urban problems. Municipal admins manage and assign field workers. Workers resolve issues in real time.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MongoDB Atlas account (free tier works)
- Cloudinary account (free tier works)

### Backend

```bash
cd server
cp .env.example .env   # fill in your credentials
npm install
node scripts/seed.js   # load demo data
npm run dev            # starts on http://localhost:5000
```

### Frontend

```bash
cd client
cp .env.example .env   # set VITE_API_URL=http://localhost:5000/api
npm install
npm run dev            # starts on http://localhost:5173
```

### Tests

```bash
cd server && npm test
```

---

## 🔑 Demo Accounts

| Role     | Email                    | Password    |
|----------|--------------------------|-------------|
| Admin    | admin@fixmycity.com      | admin123    |
| Worker   | ravi@fixmycity.com       | worker123   |
| Citizen  | ananya@gmail.com         | citizen123  |

---

## ✨ Features

### Citizen
- Report civic issues with photos (1 required), location pin-drop, and severity rating
- Auto-detect GPS location or click on map to set pin
- Duplicate detection — warns if a similar issue already exists within 300m
- Upvote issues (cannot upvote own)
- Track all your reported issues with pagination
- Contribution score and reputation badge
- Satisfaction rating on resolved issues (1–5 stars)
- Full audit timeline on each issue
- Real-time status updates via Socket.io

### Admin
- Full dashboard with cards, table, and heatmap views
- Assign / re-assign issues to workers with confirmation modal
- Search and filter by status, category, SLA status
- SLA indicators (on-track / warning / critical / overdue)
- Zone-level zone breakdown analytics
- Worker performance leaderboard
- Export all issues as CSV or analytics summary as JSON
- Real-time new issue notifications

### Field Worker
- Task list with list and map views
- One-tap Google Maps navigation to issue location
- Update issue status with photo proof
- Real-time assignment notifications

### Public (no login required)
- Live map of all civic issues in the city
- Status filters and recent issue sidebar
- Stats: total, resolved, pending, resolution rate
- Call-to-action to sign up and report issues

---

## 🛡️ Technical Highlights

| Feature | Implementation |
|---|---|
| Auth | JWT (7d expiry) + bcryptjs |
| Real-time | Socket.io rooms per user + admin_room |
| Maps | Leaflet.js with react-leaflet |
| Geospatial | MongoDB 2dsphere index + $near queries |
| Images | Cloudinary with auto quality/resize |
| Rate limiting | express-rate-limit (20/15min auth, 300/15min API) |
| Input validation | express-validator on all POST/PATCH routes |
| Audit trail | AuditLog collection for every state change |
| SLA tracking | 48hr (high severity) / 72hr deadlines |
| Priority formula | `(upvotes × 2) + (severity × 10) + (days × 1.5)` |
| PWA | manifest.json + service worker for offline support |
| Tests | Jest + Supertest — 29 tests covering auth, issues, RBAC |

---

## 🌐 Environment Variables

### Server (.env)

```env
PORT=5000
MONGO_URI=mongodb+srv://...
JWT_SECRET=<32+ character random string>
CLIENT_URL=http://localhost:5173

# Cloudinary (required for photo upload)
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

# Optional: Email notifications
EMAIL_SERVICE=gmail
EMAIL_USER=your@gmail.com
EMAIL_PASS=<16-char Google App Password>
```

### Client (.env)

```env
VITE_API_URL=http://localhost:5000/api
```

---

## 📁 Project Structure

```
fmc/
├── server/
│   ├── app.js                    # Express app (extracted for testing)
│   ├── server.js                 # HTTP + Socket.io bootstrap
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── issue.controller.js   # All issue logic
│   │   └── user.controller.js
│   ├── middleware/
│   │   ├── auth.middleware.js    # JWT protect + role authorize
│   │   └── validate.middleware.js # express-validator rules
│   ├── models/
│   │   ├── AuditLog.model.js     # Immutable action history
│   │   ├── Comment.model.js
│   │   ├── Issue.model.js        # 2dsphere index, SLA, priority
│   │   ├── Notification.model.js
│   │   └── User.model.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── audit.routes.js
│   │   ├── issue.routes.js
│   │   ├── notification.routes.js
│   │   ├── public.routes.js      # No-auth public endpoints
│   │   └── user.routes.js
│   ├── scripts/seed.js           # Rich demo data (36 realistic issues)
│   ├── socket/socket.js          # Socket.io event handlers
│   ├── tests/
│   │   ├── auth.test.js          # 9 auth tests
│   │   ├── issue.test.js         # 12 issue lifecycle tests
│   │   └── user.test.js          # 8 RBAC tests
│   └── utils/
│       ├── audit.js              # Audit log helper
│       ├── email.js              # Nodemailer templates
│       └── notify.js             # Socket notification helper
└── client/
    ├── public/
    │   ├── manifest.json         # PWA manifest
    │   └── sw.js                 # Service worker (offline support)
    └── src/
        ├── components/common/
        │   ├── ErrorBoundary.jsx
        │   ├── IssueCard.jsx     # SLA badge + satisfaction stars
        │   └── Navbar.jsx        # Notifications + public dashboard link
        ├── context/
        │   ├── AuthContext.jsx   # Session expiry toast
        │   └── SocketContext.jsx
        ├── pages/
        │   ├── public/PublicDashboard.jsx  # No-login city overview
        │   ├── admin/
        │   │   ├── AdminDashboard.jsx      # Cards/table/map views
        │   │   ├── AdminAnalytics.jsx      # Charts + CSV export
        │   │   ├── AdminMap.jsx            # Heatmap + zone breakdown
        │   │   └── ManageWorkers.jsx
        │   ├── citizen/
        │   │   ├── IssueDetail.jsx         # Audit timeline + rating
        │   │   ├── IssueMap.jsx
        │   │   ├── MyIssues.jsx            # Contribution score
        │   │   └── ReportIssue.jsx         # Pin-drop + duplicate check
        │   └── worker/
        │       ├── WorkerTasks.jsx         # List + map + navigate
        │       └── UpdateIssue.jsx
        ├── services/api.js               # All API calls + session interceptor
        └── utils/errors.js               # Friendly error message mapper
```

---

## 📡 Key API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | /api/auth/register | — | Register citizen |
| POST | /api/auth/login | — | Login |
| GET | /api/issues/public | — | Public issue map data |
| GET | /api/issues | ✅ | List issues (paginated, filtered) |
| POST | /api/issues | Citizen | Report issue (photos required) |
| GET | /api/issues/check-duplicate | Citizen | 300m proximity check |
| PATCH | /api/issues/:id/upvote | Citizen | Toggle upvote (no self-voting) |
| PATCH | /api/issues/:id/assign | Admin | Assign to worker |
| PATCH | /api/issues/:id/status | Worker/Admin | Update status |
| POST | /api/issues/:id/rate | Citizen | Rate resolved issue |
| GET | /api/issues/:id/audit | Admin | Full audit log |
| GET | /api/issues/analytics | Admin | Performance dashboard data |

---

Built with ❤️ for national hackathon competition.
