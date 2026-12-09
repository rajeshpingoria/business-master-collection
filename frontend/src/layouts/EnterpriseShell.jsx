import { Building2, ShieldCheck } from 'lucide-react';
import { frontendEnv } from '../config/env.js';

export function EnterpriseShell({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-surface-50 text-slate-900">
      <header className="bg-navy-900 text-white border-b border-navy-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-royal-600 flex items-center justify-center shadow-inner">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-semibold tracking-tight text-base sm:text-lg block leading-tight">
                {frontendEnv.appName}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-slate-300 hidden sm:block">
                Telecom Enterprise Data Governance
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-200 bg-navy-800/80 border border-white/10 rounded-full px-3 py-1.5">
            <ShieldCheck className="h-4 w-4 text-royal-500" />
            <span>RBAC Foundation</span>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-slate-200 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>{frontendEnv.appName} &mdash; Phase 1 Architecture</span>
          <span>Secure Telecom Field &amp; Admin Platform</span>
        </div>
      </footer>
    </div>
  );
}
