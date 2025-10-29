# MediateFlow - Development Setup

## Prerequisites

You need Node.js (v18 or higher) and npm installed on your machine.

**Download Node.js:** https://nodejs.org/

After installation, verify by running:
```bash
node --version
npm --version
```

## Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```

   The app will be available at `http://localhost:5173`

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint

## First Time Setup

When you first run the app:

1. You'll see a login screen with mock authentication
2. Enter your name, email, and choose a role (Mediator or Party)
3. Click "Log In" - your credentials will be stored in IndexedDB

### Testing as a Mediator

1. Log in as a Mediator
2. You'll see the "My Cases" screen (empty initially)
3. Create a new case to get started

### Testing as a Party (Client)

1. Log in as a Party
2. You'll see "No Active Case" until a mediator assigns you to one

## Project Structure

```
mediateflow/
├── src/
│   ├── domain/           # Business logic & types
│   │   ├── types.ts      # TypeScript interfaces
│   │   ├── task.ts       # Task state machine
│   │   ├── timeline.ts   # UK divorce stages
│   │   └── audit.ts      # Audit trail utilities
│   ├── services/         # Infrastructure services
│   │   ├── storage/      # IndexedDB persistence
│   │   └── auth/         # Authentication (mock for MVP)
│   ├── screens/          # Main screens
│   │   ├── LoginScreen.tsx
│   │   ├── MediatorHome.tsx
│   │   ├── CaseOverview.tsx
│   │   ├── MeetingComposer.tsx
│   │   └── ClientPortal.tsx
│   ├── components/       # Reusable UI components
│   │   ├── Layout.tsx
│   │   ├── TaskCard.tsx
│   │   ├── TaskList.tsx
│   │   ├── Timeline.tsx
│   │   └── EffortChart.tsx
│   ├── App.tsx          # Main app with routing
│   ├── main.tsx         # Entry point
│   └── index.css        # Global styles
├── public/              # Static assets
├── package.json
├── vite.config.ts       # Vite & PWA config
└── tsconfig.json        # TypeScript config
```

## Features Implemented

### ✅ Complete
- Project scaffolding with Vite + React + TypeScript
- PWA configuration for offline support
- IndexedDB storage with typed schema
- Mock authentication system
- Domain models (Task, Case, Meeting, Timeline, Audit)
- Task state machine with validation
- UK divorce timeline stages
- Routing with role-based access
- Placeholder screens for all main flows
- Basic UI components

### 🚧 Next Steps (from README milestones)
1. **Implement Case & Meeting creation** - Forms to create cases and record meetings
2. **Task CRUD operations** - Add/edit/delete tasks with effort and due dates
3. **Client actions** - Accept/clarify/complete tasks from Client Portal
4. **PDF Export** - Generate meeting outcome summaries
5. **Enhanced PWA** - Service worker caching, offline fallback page
6. **AI Suggestions** (post-MVP) - Extract tasks from meeting summaries

## Date Format

All dates use UK format (dd/mm/yyyy) as specified in the README.

## Offline Support

The app is configured as a PWA:
- Service Worker auto-updates on new deployments
- All data stored locally in IndexedDB
- Works offline after first load
- Installable on mobile devices

## Technology Stack

- **Frontend:** React 18 with TypeScript
- **Bundler:** Vite 5
- **Routing:** React Router 6
- **Storage:** IndexedDB (via idb library)
- **State:** Zustand (installed but not yet used)
- **Date Utilities:** date-fns
- **PWA:** vite-plugin-pwa

## Browser Support

Modern browsers with IndexedDB support:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

## Troubleshooting

### Port already in use
If port 5173 is occupied, Vite will automatically try the next available port.

### IndexedDB not working
Check your browser's developer tools -> Application -> IndexedDB to verify the database is created.

### PWA not installing
PWAs require HTTPS in production. In development, localhost is treated as secure.

## Contributing

See README.md for project vision, scope, and milestones.


