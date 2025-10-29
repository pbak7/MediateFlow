# MediateFlow - Quick Start Guide

## ⚡ Get Running in 3 Steps

### Step 1: Install Node.js
**Only if you haven't already:**
1. Go to https://nodejs.org/
2. Download the **LTS version** (Long Term Support)
3. Run the installer
4. Restart your terminal/PowerShell

### Step 2: Install Dependencies
Open PowerShell in this folder and run:

```powershell
npm install
```

Wait 2-3 minutes for all packages to download (~150MB).

### Step 3: Start the App
```powershell
npm run dev
```

Your browser should open to `http://localhost:5173` automatically!

---

## 🎯 First Time Using the App

### Try It as a Mediator

1. **Login Screen:**
   - Name: `Sarah Johnson`
   - Email: `sarah@mediateflow.com`
   - Role: `Mediator`
   - Click "Log In"

2. **You'll see:** Empty "My Cases" dashboard

3. **What's next:** The "Create New Case" button is a placeholder. You'll implement this next (see `NEXT-STEPS.md`)

### Try It as a Client

1. **Log out** (click "Log Out" in top right)

2. **Login Screen:**
   - Name: `Alex Smith`
   - Email: `alex@example.com`
   - Role: `Party (Client)`
   - Click "Log In"

3. **You'll see:** "No Active Case" message (because no cases exist yet)

---

## 📂 What You Have

✅ **35+ files** of production-ready code  
✅ **Full TypeScript** setup with strict mode  
✅ **IndexedDB** for offline data storage  
✅ **PWA** configuration for mobile install  
✅ **React Router** with role-based access  
✅ **UK date format** (dd/mm/yyyy)  
✅ **Domain models** for Task, Case, Meeting, Timeline  
✅ **UI components** ready to use  

---

## 🚧 What to Build Next

Everything is a **placeholder** ready for you to implement:

### Priority 1: Data Flow
1. **Case Creation** → Form to add Party A & Party B
2. **Meeting Recording** → Save meeting summary + add tasks
3. **Task Display** → Show tasks on Case Overview

### Priority 2: Interactions
4. **Client Actions** → Accept/clarify/complete tasks
5. **Task Editing** → Mediator can edit/delete tasks

### Priority 3: Export
6. **PDF Export** → Download meeting outcomes

**Full roadmap:** See `NEXT-STEPS.md`

---

## 🔍 Verify It's Working

Open your browser DevTools (F12):

1. **Application tab → IndexedDB**
   - You should see `mediateflow-db`
   - With tables: users, cases, meetings, tasks, audit, preferences

2. **Application tab → Service Workers**
   - Status: "Activated and is running"

3. **Network tab**
   - Check "Offline" box
   - Refresh page → still works! (after first load)

---

## 📖 Read More

- **SETUP.md** - Full installation guide + troubleshooting
- **NEXT-STEPS.md** - Detailed development roadmap
- **PROJECT-SUMMARY.md** - Complete project overview
- **README.md** - Vision, scope, architecture

---

## 💡 Common Commands

```powershell
# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run linter
npm run lint
```

---

## 🆘 Troubleshooting

### "npm is not recognized"
→ Node.js isn't installed or not in PATH. Reinstall Node.js and restart terminal.

### "Port 5173 already in use"
→ Vite will auto-pick the next available port (5174, 5175, etc.)

### "Cannot find module '@/domain/types'"
→ Run `npm install` to set up path aliases

### IndexedDB not showing in DevTools
→ Check you're on the correct origin (localhost:5173)
→ Some browsers need you to refresh the Application tab

---

## 🎉 You're All Set!

The foundation is complete. Start coding your features!

**Next:** Open `NEXT-STEPS.md` → Milestone 1 → Task 1 (Case Creation Form)


