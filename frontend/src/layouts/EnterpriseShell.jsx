import { LogOut, ShieldCheck } from 'lucide-react';
import pratapLogo from '../assets/brand/cropped-logo-1-2 (1).png';
import { frontendEnv } from '../config/env.js';

export function EnterpriseShell({ user, onLogout, children }) {
  return (
    <div className="min-h-screen flex flex-col bg-surface-50 text-navy-900">
      <header className="bg-navy-900 text-white border-b border-navy-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-white rounded-lg px-2.5 py-1 shadow-sm flex items-center">
              <img
                src={pratapLogo}
                alt="Pratap Logo"
                className="h-7 w-auto object-contain"
              />
            </div>
            <div>
              <span className="font-semibold tracking-tight text-sm sm:text-base block leading-tight">
                {frontendEnv.appName}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-cyan-accent hidden sm:block">
                Telecom Enterprise Data Governance
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-200 bg-navy-800/80 border border-white/10 rounded-full px-3 py-1.5">
              <ShieldCheck className="h-4 w-4 text-green-accent" />
              <span>{user?.role || 'RBAC Authenticated'}</span>
            </div>
            {user && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-800 hover:bg-navy-950 border border-white/15 px-3 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 text-cyan-accent" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-border-soft py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>{frontendEnv.appName} &mdash; Secure Access</span>
          <span>&copy; PRATAP</span>
        </div>
      </footer>
    </div>
  );
}
