# MediateFlow - Documentation Index

Welcome to MediateFlow! This index helps you find the right documentation quickly.

---

## 🎯 I Want To...

### Get Started Right Now
→ **[START-HERE.md](START-HERE.md)** - Comprehensive welcome guide  
→ **[QUICKSTART.md](QUICKSTART.md)** - 3-step setup (fastest path)

### Understand the Project
→ **[README.md](README.md)** - Full vision, scope, architecture, milestones  
→ **[PROJECT-SUMMARY.md](PROJECT-SUMMARY.md)** - What's built and why

### Know What to Build Next
→ **[NEXT-STEPS.md](NEXT-STEPS.md)** - Detailed roadmap with priorities  
→ **[BUILD-COMPLETE.txt](BUILD-COMPLETE.txt)** - Visual completion summary

### Understand the Code Structure
→ **[FOLDER-STRUCTURE.txt](FOLDER-STRUCTURE.txt)** - Every file explained  
→ Browse `src/` folders directly

### Set Up Development Environment
→ **[SETUP.md](SETUP.md)** - Installation, troubleshooting, dev tools

---

## 📚 Documentation Files

### For First-Time Users
| File | Purpose | When to Read |
|------|---------|--------------|
| **START-HERE.md** | Complete welcome guide | First thing |
| **QUICKSTART.md** | 3-step setup | When installing |
| **BUILD-COMPLETE.txt** | Visual summary | Quick reference |

### For Understanding the Project
| File | Purpose | When to Read |
|------|---------|--------------|
| **README.md** | Full specification | Before coding |
| **PROJECT-SUMMARY.md** | What's implemented | After setup |
| **INDEX.md** | This file | Anytime |

### For Development
| File | Purpose | When to Read |
|------|---------|--------------|
| **NEXT-STEPS.md** | Implementation roadmap | When starting to code |
| **FOLDER-STRUCTURE.txt** | File reference | When navigating code |
| **SETUP.md** | Troubleshooting | When stuck |

---

## 📁 Code Documentation

### Domain Layer (`src/domain/`)
**All business logic - Pure TypeScript**

| File | Contains |
|------|----------|
| `types.ts` | All TypeScript interfaces (User, Case, Meeting, Task, etc.) |
| `task.ts` | Task state machine, validation, effort calculations |
| `timeline.ts` | UK divorce stages, progress calculations |
| `audit.ts` | Audit trail creation and formatting |

### Services Layer (`src/services/`)
**Infrastructure - Database & Auth**

| File | Contains |
|------|----------|
| `storage/db.ts` | IndexedDB schema and initialization |
| `storage/storage.service.ts` | CRUD operations for all entities |
| `auth/auth.service.ts` | Mock authentication (MVP) |

### UI Layer (`src/screens/` & `src/components/`)
**React Components**

**Screens (Main Pages):**
- `LoginScreen.tsx` - Mock login with role selection
- `MediatorHome.tsx` - Mediator dashboard (list of cases)
- `CaseOverview.tsx` - Case details with timeline, tasks, effort chart
- `MeetingComposer.tsx` - Record meeting + add tasks
- `ClientPortal.tsx` - Client view with assigned tasks

**Components (Reusable):**
- `Layout.tsx` - App shell with header/footer
- `TaskCard.tsx` - Individual task display
- `TaskList.tsx` - Grouped task lists
- `Timeline.tsx` - Divorce journey visualization
- `EffortChart.tsx` - Effort distribution chart

---

## 🎯 Quick Reference by Role

### I'm a Developer New to the Project
1. Read **START-HERE.md**
2. Run through **QUICKSTART.md** setup
3. Read **README.md** for context
4. Browse **FOLDER-STRUCTURE.txt**
5. Start building from **NEXT-STEPS.md**

### I'm Implementing Features
1. Check **NEXT-STEPS.md** for priority
2. Reference **FOLDER-STRUCTURE.txt** for file locations
3. Follow patterns in `src/services/storage/storage.service.ts`
4. Use domain functions from `src/domain/`

### I'm Stuck or Have Errors
1. Check **SETUP.md** troubleshooting section
2. Verify `npm install` completed
3. Check IndexedDB in DevTools
4. Try `npm run dev` fresh

### I'm Deploying
1. Run `npm run build`
2. Upload `dist/` folder
3. Ensure HTTPS for PWA features
4. Test offline mode

---

## 🔗 External Resources

### Core Technologies
- [Vite Documentation](https://vitejs.dev/)
- [React Documentation](https://react.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [React Router](https://reactrouter.com/)

### Storage & PWA
- [IndexedDB (idb library)](https://github.com/jakearchibald/idb)
- [PWA Guide](https://web.dev/progressive-web-apps/)
- [Vite PWA Plugin](https://vite-pwa-org.netlify.app/)

### Utilities
- [date-fns](https://date-fns.org/)

---

## 📊 Project Statistics

- **Total Files:** 37+
- **Documentation Files:** 8
- **Code Files:** 29+
- **Lines of Code:** 2,000+
- **TypeScript Interfaces:** 15+
- **React Components:** 10+

---

## ✅ Checklist: Getting Started

```
□ Node.js installed (https://nodejs.org/)
□ Ran: npm install
□ Ran: npm run dev
□ Saw login screen
□ Read: START-HERE.md
□ Read: README.md
□ Read: NEXT-STEPS.md
□ Ready to code!
```

---

## 🎉 You're All Set!

All documentation is comprehensive and cross-referenced. Start with **START-HERE.md** if you haven't already.

**Happy coding!** 🚀

---

*MediateFlow - Dashboard for UK family mediators*  
*Documentation last updated: October 2025*


