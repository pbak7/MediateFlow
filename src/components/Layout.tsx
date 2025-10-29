import { User } from '@/domain/types';
import { logout } from '@/services/auth/auth.service';
import { Link } from 'react-router-dom';

interface LayoutProps {
  user: User;
  onLogout: () => void;
  children: React.ReactNode;
}

export default function Layout({ user, onLogout, children }: LayoutProps) {
  const handleLogout = () => {
    logout();
    onLogout();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Skip to main content link for accessibility */}
      <a 
        href="#main-content" 
        style={{
          position: 'absolute',
          left: '-999px',
          zIndex: 999,
          padding: 'var(--spacing-sm)',
          backgroundColor: 'var(--color-primary)',
          color: 'white',
          textDecoration: 'none',
        }}
        onFocus={(e) => {
          e.currentTarget.style.left = '10px';
          e.currentTarget.style.top = '10px';
        }}
        onBlur={(e) => {
          e.currentTarget.style.left = '-999px';
          e.currentTarget.style.top = 'auto';
        }}
      >
        Skip to main content
      </a>

      {/* Header */}
      <header 
        role="banner"
        style={{
          borderBottom: '1px solid var(--color-border)',
          backgroundColor: 'var(--color-bg)',
          padding: 'var(--spacing-md) var(--spacing-lg)'
        }}
      >
        <div className="container" style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-lg)' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 'var(--font-size-xl)' }}>
                MediateFlow
              </h1>
              <p style={{ 
                margin: 0, 
                fontSize: 'var(--font-size-sm)', 
                color: 'var(--color-text-secondary)' 
              }}>
                {user.role === 'mediator' ? 'Mediator Dashboard' : 'Client Portal'}
              </p>
            </div>
            
            {user.role === 'mediator' && (
              <Link 
                to="/"
                className="button button-primary"
                style={{ fontSize: 'var(--font-size-sm)', textDecoration: 'none' }}
              >
                Home
              </Link>
            )}
          </div>
          
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: 'var(--spacing-lg)' 
          }}>
            <div style={{ textAlign: 'right' }} aria-label="User information">
              <div style={{ fontWeight: 500 }}>{user.name}</div>
              <div style={{ 
                fontSize: 'var(--font-size-sm)', 
                color: 'var(--color-text-secondary)' 
              }}>
                {user.email}
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="button button-secondary"
              aria-label="Log out of your account"
            >
              Log Out
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main 
        id="main-content"
        role="main"
        style={{ flex: 1, backgroundColor: 'var(--color-bg-secondary)' }}
      >
        <div className="container" style={{ paddingTop: 'var(--spacing-xl)', paddingBottom: 'var(--spacing-xl)' }}>
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer 
        role="contentinfo"
        style={{
          borderTop: '1px solid var(--color-border)',
          backgroundColor: 'var(--color-bg)',
          padding: 'var(--spacing-md)',
          textAlign: 'center',
          fontSize: 'var(--font-size-sm)',
          color: 'var(--color-text-secondary)'
        }}
      >
        MediateFlow &copy; {new Date().getFullYear()} - Offline-ready mediation management
      </footer>
    </div>
  );
}


