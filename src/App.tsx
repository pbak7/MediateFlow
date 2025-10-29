import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { initDB } from './services/storage/db';
import { getCurrentUser } from './services/auth/auth.service';
import { User } from './domain/types';

// Screens
import LoginScreen from './screens/LoginScreen';
import MediatorHome from './screens/MediatorHome';
import CaseOverview from './screens/CaseOverview';
import MeetingComposer from './screens/MeetingComposer';
import ClientPortal from './screens/ClientPortal';

// Layout
import Layout from './components/Layout';

function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    // Initialize database and check auth
    async function init() {
      try {
        await initDB();
        setDbReady(true);
        
        const currentUser = await getCurrentUser();
        setUser(currentUser);
      } catch (error) {
        console.error('Failed to initialize app:', error);
      }
    }

    init();
  }, []);

  // Show loading state while initializing
  if (user === undefined || !dbReady) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontFamily: 'system-ui, sans-serif'
      }}>
        <div>Initializing MediateFlow...</div>
      </div>
    );
  }

  // Not authenticated - show login
  if (!user) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginScreen onLogin={setUser} />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    );
  }

  // Authenticated - show role-based routes
  return (
    <BrowserRouter>
      <Layout user={user} onLogout={() => setUser(null)}>
        <Routes>
          {user.role === 'mediator' ? (
            <>
              <Route path="/" element={<MediatorHome />} />
              <Route path="/case/:caseId" element={<CaseOverview />} />
              <Route path="/case/:caseId/meeting/new" element={<MeetingComposer />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          ) : (
            <>
              <Route path="/" element={<ClientPortal />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          )}
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;


