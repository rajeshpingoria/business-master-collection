import { Activity, Database, Lock, RefreshCw, Server, Smartphone, UserCheck } from 'lucide-react';
import { useSystemHealth } from '../health/useSystemHealth.js';

export function FoundationLandingPage() {
  const health = useSystemHealth();

  const isHealthy = health.apiStatus === 'READY';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Corporate Overview Panel */}
        <section className="lg:col-span-7 bg-navy-900 text-white rounded-2xl p-6 sm:p-8 shadow-lg border border-navy-800">
          <div className="inline-flex items-center gap-2 rounded-full bg-royal-600/20 border border-royal-500/40 px-3 py-1 text-xs font-medium text-blue-200 mb-5">
            <span>Phase 1 Architecture Initialized</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Telecom Business Master Data Collection Portal
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
            Unified enterprise platform connecting field data collection teams with administrative
            verification and approval workflows under strict role-based access control.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-navy-800/70 border border-white/10 p-4">
              <div className="flex items-center gap-2.5 text-blue-300 font-semibold text-sm">
                <Smartphone className="h-4 w-4" />
                <span>Field Collection</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                Responsive mobile-first forms for capturing and submitting telecom business master
                records.
              </p>
            </div>

            <div className="rounded-xl bg-navy-800/70 border border-white/10 p-4">
              <div className="flex items-center gap-2.5 text-blue-300 font-semibold text-sm">
                <UserCheck className="h-4 w-4" />
                <span>Admin Verification</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                Structured review queue for verifying, approving, or returning submitted records
                with full audit traceability.
              </p>
            </div>
          </div>
        </section>

        {/* Right Sign-In Shell & Live Health Panel */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-sm border border-slate-200">
            <div className="flex items-center gap-2.5 mb-1">
              <Lock className="h-4 w-4 text-royal-600" />
              <h2 className="text-lg font-semibold text-navy-900">Enterprise Sign-In</h2>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              JWT authentication &amp; RBAC endpoints will be activated in Phase 2.
            </p>

            <form
              onSubmit={(e) => e.preventDefault()}
              className="space-y-4"
              aria-label="Authentication scaffold"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Corporate Employee ID / Email
                </label>
                <input
                  type="text"
                  disabled
                  placeholder="Pending Phase 2 Auth Module"
                  className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
                  disabled
                  placeholder="••••••••••••"
                  className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed"
                />
              </div>

              <button
                type="button"
                disabled
                className="w-full rounded-lg bg-royal-600/60 text-white font-medium text-sm py-2.5 px-4 cursor-not-allowed"
              >
                Sign In (Enabled in Phase 2)
              </button>
            </form>
          </div>

          {/* Live Health-Check Status Card */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-royal-600" />
                <h3 className="text-sm font-semibold text-navy-900">System Health Status</h3>
              </div>
              <button
                type="button"
                onClick={health.refresh}
                disabled={health.loading}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-royal-600 hover:text-royal-700 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${health.loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-surface-50 px-3 py-2 border border-slate-200/80">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <Server className="h-3.5 w-3.5 text-slate-500" />
                  Backend API
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold ${
                    isHealthy
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {health.loading ? 'CHECKING' : health.apiStatus}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-surface-50 px-3 py-2 border border-slate-200/80">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <Database className="h-3.5 w-3.5 text-slate-500" />
                  MySQL / MariaDB
                </span>
                <span className="inline-flex items-center rounded-full px-2.5 py-0.5 font-medium bg-slate-100 text-slate-700 border border-slate-200">
                  {!health.dbConfigured
                    ? 'NOT CONFIGURED'
                    : health.dbConnected
                      ? 'CONNECTED'
                      : 'DISCONNECTED'}
                </span>
              </div>
            </div>

            {health.message && (
              <p className="mt-3 text-[11px] text-slate-500">{health.message}</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
