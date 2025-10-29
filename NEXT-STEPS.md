# Next Steps for MediateFlow

Your app scaffold is complete! Here's what to do next:

## Immediate Next Steps

### 1. Install Node.js (if not already installed)
- Download from: https://nodejs.org/
- Choose the LTS (Long Term Support) version
- Run the installer and follow the prompts
- Restart your terminal/PowerShell after installation

### 2. Install Dependencies
Open PowerShell in this directory and run:
```powershell
npm install
```

This will download all required packages (~150MB).

### 3. Start Development Server
```powershell
npm run dev
```

Visit `http://localhost:5173` to see your app!

## What's Already Built

✅ **Complete Foundation:**
- Full TypeScript project structure
- React + Vite with hot reload
- PWA configuration (offline support)
- IndexedDB persistence layer
- Mock authentication system
- Role-based routing (Mediator vs Party)
- All core domain models and business logic
- Placeholder screens for main user flows
- Basic UI components (TaskCard, Timeline, EffortChart)

## What to Build Next (Priority Order)

### Milestone 1: Core Data Flow
**Goal:** Create a complete end-to-end flow from creating a case to viewing tasks.

1. **Case Creation Form** (MediatorHome.tsx)
   - Add modal/page to create new case
   - Input: Party A name/email, Party B name/email
   - Generate party user accounts and case record
   - Save to IndexedDB

2. **Meeting Creation Flow** (MeetingComposer.tsx)
   - Complete the meeting form (already has date + summary fields)
   - Add task editor section:
     - Title, description, assignee dropdown, effort (1-5), due date
     - Add multiple tasks per meeting
   - Save meeting + tasks to IndexedDB
   - Redirect to CaseOverview after save

3. **Task Display & Filtering** (CaseOverview.tsx, ClientPortal.tsx)
   - Already displays tasks via TaskList component
   - Add filters: by status, by assignee, by due date
   - Add sorting options

### Milestone 2: Task Interactions
4. **Client Actions** (ClientPortal.tsx)
   - Wire up TaskCard action buttons:
     - Accept task → update status to 'accepted'
     - Request clarification → prompt for note, set status to 'clarify-requested'
     - Mark complete → update status to 'completed'
   - Update audit trail for all actions

5. **Mediator Task Management** (CaseOverview.tsx)
   - Edit existing tasks
   - Delete tasks
   - Respond to clarification requests
   - Reassign tasks

### Milestone 3: Export & Polish
6. **PDF Export** (CaseOverview.tsx)
   - Use React-PDF or similar library
   - Generate meeting outcome PDF:
     - Meeting date, summary
     - All tasks grouped by party
     - Effort totals and timeline stage
   - Download button on CaseOverview

7. **Enhanced PWA**
   - Service worker offline fallback page
   - Install prompt for mobile
   - Background sync for updates (post-MVP)

8. **Accessibility & Mobile Polish**
   - Keyboard navigation testing
   - Screen reader testing
   - Responsive breakpoints for mobile
   - Touch target sizes (already 44px minimum)

### Post-MVP: AI & Advanced Features
9. **AI Task Extraction** (MeetingComposer.tsx)
   - "AI Suggest Tasks" button integration
   - Call OpenAI/Claude API with meeting summary
   - Parse response into task suggestions
   - Let mediator review/edit before saving

10. **Session History & Analytics**
    - View all past meetings
    - Task completion rates
    - Effort balance over time
    - Timeline progress visualization

11. **Notifications & Reminders**
    - Email reminders for due tasks
    - Push notifications (if installed as PWA)
    - Overdue task alerts

12. **Magic Link Authentication**
    - Replace mock login with real email-based auth
    - Backend API for token generation/validation
    - Secure session management

## File Structure Quick Reference

### To add new screens:
1. Create file in `src/screens/[ScreenName].tsx`
2. Add route in `src/App.tsx`

### To add new components:
1. Create file in `src/components/[ComponentName].tsx`
2. Import and use in screens

### To add domain logic:
1. Add to existing files in `src/domain/`
2. Keep business logic separate from UI

### To add storage operations:
1. Extend services in `src/services/storage/storage.service.ts`
2. Use existing CRUD patterns

## Code Patterns to Follow

### Creating new entities (Case, Meeting, Task):
```typescript
import { caseStorage } from '@/services/storage/storage.service';

const newCase: Case = {
  id: crypto.randomUUID(),
  mediatorId: user.id,
  // ... other fields
  createdAt: new Date(),
  updatedAt: new Date()
};

await caseStorage.create(newCase);
```

### Updating task status:
```typescript
import { updateTaskStatus } from '@/domain/task';
import { taskStorage } from '@/services/storage/storage.service';

const updatedTask = updateTaskStatus(
  task,
  'accepted',
  currentUser.id,
  'Optional note'
);

await taskStorage.update(updatedTask);
```

### Adding audit entries:
```typescript
import { createAuditEntry } from '@/domain/audit';
import { auditStorage } from '@/services/storage/storage.service';

const auditEntry: AuditEntry = {
  id: crypto.randomUUID(),
  ...createAuditEntry('task', task.id, user.id, 'task-created')
};

await auditStorage.create(auditEntry);
```

## Testing Locally

1. **Test as Mediator:**
   - Log in as "mediator"
   - Create cases
   - Record meetings
   - Add tasks
   - View case overview

2. **Test as Party (Client):**
   - Log in as "party" with email matching partyAId or partyBId
   - View assigned tasks
   - Accept/clarify/complete tasks

3. **Test Offline:**
   - Start app online
   - Open DevTools → Network tab → "Offline" checkbox
   - Refresh page - should still work
   - All data persists in IndexedDB

## Deployment (When Ready)

### Option 1: Vercel (Recommended for Vite)
```bash
npm install -g vercel
vercel
```

### Option 2: Netlify
```bash
npm run build
# Upload dist/ folder to Netlify
```

### Option 3: Static Hosting
```bash
npm run build
# Upload dist/ folder to any static host
```

## Getting Help

- **Vite docs:** https://vitejs.dev/
- **React Router docs:** https://reactrouter.com/
- **IndexedDB (idb) docs:** https://github.com/jakearchibald/idb
- **PWA docs:** https://vite-pwa-org.netlify.app/

---

**Ready to build!** Start with Milestone 1, task 1: Case Creation Form.


