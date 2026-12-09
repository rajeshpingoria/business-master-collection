import { CheckCircle2, Mail, Shield, UserCheck } from 'lucide-react';
import { EnterpriseShell } from '../../layouts/EnterpriseShell.jsx';
import { useAuth } from './useAuth.js';

export function AuthenticatedSessionView() {
  const { user, logout } = useAuth();

  return (
    <EnterpriseShell user={user} onLogout={logout}>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-2xl border border-border-soft shadow-sm p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-green-accent/15 border border-green-accent/40 flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6 text-emerald-700" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-navy-900">Authentication Verified</h1>
                <p className="text-xs sm:text-sm text-slate-500">
                  Signed in securely via HttpOnly refresh session &amp; in-memory JWT.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-50 border border-border-soft px-3 py-1 text-xs font-semibold text-navy-900">
              <Shield className="h-3.5 w-3.5 text-cyan-accent" />
              <span>{user?.role}</span>
            </span>
          </div>

          <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-surface-50 border border-border-soft p-4">
              <dt className="text-xs font-medium text-slate-500">Full Name</dt>
              <dd className="mt-1 font-semibold text-navy-900 flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-cyan-accent" />
                <span>{user?.fullName}</span>
              </dd>
            </div>

            <div className="rounded-xl bg-surface-50 border border-border-soft p-4">
              <dt className="text-xs font-medium text-slate-500">Employee ID</dt>
              <dd className="mt-1 font-semibold text-navy-900">{user?.employeeId}</dd>
            </div>

            <div className="rounded-xl bg-surface-50 border border-border-soft p-4">
              <dt className="text-xs font-medium text-slate-500">Corporate Email</dt>
              <dd className="mt-1 font-semibold text-navy-900 flex items-center gap-2">
                <Mail className="h-4 w-4 text-cyan-accent" />
                <span>{user?.email || 'Not provided'}</span>
              </dd>
            </div>

            <div className="rounded-xl bg-surface-50 border border-border-soft p-4">
              <dt className="text-xs font-medium text-slate-500">Account Status</dt>
              <dd className="mt-1 font-semibold text-emerald-700">{user?.status}</dd>
            </div>
          </dl>

          <p className="mt-6 text-xs text-slate-500">
            Phase 2.1 scope active: Role-specific Field Collection and Admin Console modules will
            be unlocked in subsequent phases.
          </p>
        </div>
      </div>
    </EnterpriseShell>
  );
}
