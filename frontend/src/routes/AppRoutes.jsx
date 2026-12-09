import { Loader2 } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthenticatedSessionView } from '../features/auth/AuthenticatedSessionView.jsx';
import { LoginPage } from '../features/auth/LoginPage.jsx';
import { useAuth } from '../features/auth/useAuth.js';

export function AppRoutes() {
  const { isAuthenticated, initializing } = useAuth();

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-50 text-navy-900">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-cyan-accent" />
          <span>Initializing secure session...</span>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />}
      />
      <Route
        path="/"
        element={isAuthenticated ? <AuthenticatedSessionView /> : <LoginPage />}
      />
      <Route path="*" element={<Navigate to={isAuthenticated ? '/' : '/login'} replace />} />
    </Routes>
  );
}
