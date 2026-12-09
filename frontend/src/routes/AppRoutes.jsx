import { Navigate, Route, Routes } from 'react-router-dom';
import { FoundationLandingPage } from '../features/auth/FoundationLandingPage.jsx';
import { EnterpriseShell } from '../layouts/EnterpriseShell.jsx';

export function AppRoutes() {
  return (
    <EnterpriseShell>
      <Routes>
        <Route path="/" element={<FoundationLandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </EnterpriseShell>
  );
}
