import {
  AlertCircle,
  ClipboardCheck,
  Eye,
  EyeOff,
  Headphones,
  Layers,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  X
} from 'lucide-react';
import { useState } from 'react';
import pratapLogo from '../../assets/brand/cropped-logo-1-2 (1).png';
import { useAuth } from './useAuth.js';

const FEATURE_CARDS = [
  {
    step: '1. COLLECT',
    description: 'Capture accurate field information.',
    icon: ClipboardCheck,
    accentClass: 'text-cyan-accent bg-cyan-accent/15 border-cyan-accent/30'
  },
  {
    step: '2. VERIFY',
    description: 'Validate submitted records.',
    icon: ShieldCheck,
    accentClass: 'text-green-accent bg-green-accent/15 border-green-accent/30'
  },
  {
    step: '3. GOVERN',
    description: 'Maintain reliable business master data.',
    icon: Layers,
    accentClass: 'text-cyan-accent bg-cyan-accent/15 border-cyan-accent/30'
  }
];

export function LoginPage() {
  const { login, connectionError } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({ identifier: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [supportModalMode, setSupportModalMode] = useState(null); // 'forgot' | 'support' | null

  function validateForm() {
    const errors = { identifier: '', password: '' };
    if (!identifier.trim()) {
      errors.identifier = 'Please enter your Employee ID or corporate email.';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }
    setFieldErrors(errors);
    return !errors.identifier && !errors.password;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setAuthError('');

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    try {
      await login({
        identifier: identifier.trim(),
        password,
        rememberMe
      });
    } catch (error) {
      setAuthError(
        error?.message || 'Unable to sign in. Please check your credentials and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-surface-50">
      {/* LEFT PANEL: Deep Navy Brand & Value Proposition */}
      <section className="relative overflow-hidden bg-navy-900 text-white px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 flex flex-col justify-between">
        {/* Subtle Geometric Background Graphics */}
        <div className="pointer-events-none select-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-cyan-accent/10 blur-3xl" />
          <div className="absolute -bottom-28 right-0 h-80 w-80 rounded-full bg-green-accent/10 blur-3xl" />
          <svg
            className="absolute inset-0 h-full w-full opacity-[0.07]"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <pattern id="bmc-grid" width="36" height="36" patternUnits="userSpaceOnUse">
                <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#48C5E5" strokeWidth="0.75" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#bmc-grid)" />
          </svg>
          <svg
            className="absolute bottom-0 left-0 w-full h-36 opacity-25"
            viewBox="0 0 600 140"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,110 C150,40 340,145 600,65 L600,140 L0,140 Z"
              fill="url(#bmc-wave-grad)"
            />
            <defs>
              <linearGradient id="bmc-wave-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#48C5E5" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#72D99A" stopOpacity="0.3" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Top Brand + Corporate Heading */}
        <div className="relative z-10 max-w-xl mx-auto lg:mx-0 w-full">
          <div className="inline-flex items-center rounded-xl bg-white px-4 py-2 shadow-md">
            <img
              src={pratapLogo}
              alt="Pratap Company Logo"
              className="h-9 sm:h-11 w-auto object-contain"
            />
          </div>

          <div className="mt-6 lg:mt-10 h-1 w-14 rounded-full bg-gradient-to-r from-green-accent to-cyan-accent" />

          <h1 className="mt-4 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
            Business Master Collection
          </h1>

          <p className="mt-3 text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-lg">
            Enterprise telecom business master data governance platform connecting field collection
            teams with administrative verification and approval workflows.
          </p>
        </div>

        {/* Three Feature Cards (Compact horizontal grid on mobile/tablet, clean stack on desktop) */}
        <div className="relative z-10 mt-7 lg:mt-10 max-w-xl mx-auto lg:mx-0 w-full grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3 sm:gap-3.5">
          {FEATURE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.step}
                className="flex items-start gap-3.5 rounded-xl bg-navy-800/75 border border-white/10 px-4 py-3.5 backdrop-blur-xs shadow-xs"
              >
                <div
                  className={`shrink-0 h-9 w-9 rounded-lg border flex items-center justify-center ${card.accentClass}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-sm font-semibold tracking-wide text-white">
                    {card.step}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-300 leading-snug">{card.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Left Panel Bottom Legal Note (hidden on small mobile to keep compact) */}
        <div className="relative z-10 mt-8 hidden lg:flex items-center justify-between text-xs text-slate-300/80 border-t border-white/10 pt-4 max-w-xl">
          <span>Telecom Enterprise Master Data Platform</span>
          <span>Role-Based Access Control</span>
        </div>
      </section>

      {/* RIGHT PANEL: Light Blue-Grey Surface & White Login Card */}
      <section className="relative flex items-center justify-center bg-surface-50 px-4 py-8 sm:px-8 sm:py-12 lg:px-12 overflow-hidden">
        {/* Subtle Ambient Corner Accents matching Reference */}
        <div className="pointer-events-none select-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-cyan-accent/15 blur-3xl" />
          <div className="absolute -bottom-24 -right-12 h-72 w-72 rounded-full bg-green-accent/15 blur-3xl" />
        </div>

        <div className="relative z-10 w-full max-w-[440px]">
          <div className="bg-white rounded-2xl border border-border-soft shadow-[0_20px_50px_-14px_rgba(16,46,70,0.14)] p-6 sm:p-8 lg:p-9">
            <div className="h-1 w-12 rounded-full bg-gradient-to-r from-green-accent to-cyan-accent mb-5" />

            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-navy-900 leading-snug">
              Sign in to Business Master Collection
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
              Access your enterprise workspace using your Employee ID or corporate email.
            </p>

            {(authError || connectionError) && (
              <div
                role="alert"
                className={`mt-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs sm:text-sm ${
                  authError
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <AlertCircle
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    authError ? 'text-red-600' : 'text-amber-600'
                  }`}
                />
                <span>{authError || connectionError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {/* Employee ID / Email */}
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-semibold text-navy-900 mb-1.5"
                >
                  Employee ID / Email
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <Mail className="h-4 w-4 text-navy-800/70" />
                  </span>
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (fieldErrors.identifier) {
                        setFieldErrors((prev) => ({ ...prev, identifier: '' }));
                      }
                    }}
                    placeholder="Employee ID / Email Address"
                    aria-invalid={Boolean(fieldErrors.identifier)}
                    aria-describedby={fieldErrors.identifier ? 'identifier-error' : undefined}
                    className={`w-full rounded-xl border bg-surface-50/50 pl-10 pr-3.5 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.identifier
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                        : 'border-border-soft focus:border-cyan-accent focus:ring-cyan-accent/25'
                    }`}
                  />
                </div>
                {fieldErrors.identifier && (
                  <p id="identifier-error" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.identifier}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-navy-900 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <Lock className="h-4 w-4 text-navy-800/70" />
                  </span>
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }
                    }}
                    placeholder="Password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                    className={`w-full rounded-xl border bg-surface-50/50 pl-10 pr-11 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.password
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                        : 'border-border-soft focus:border-cyan-accent focus:ring-cyan-accent/25'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-500 hover:text-navy-900 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="password-error" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between pt-0.5 text-xs sm:text-sm">
                <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-border-soft accent-navy-900 cursor-pointer"
                  />
                  <span>Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => setSupportModalMode('forgot')}
                  className="font-medium text-navy-900 hover:text-cyan-700 underline decoration-cyan-accent/60 underline-offset-4 transition-colors cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Sign In Button */}
              <button
                type="submit"
                disabled={submitting}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 hover:bg-navy-800 active:bg-navy-950 disabled:opacity-65 disabled:cursor-not-allowed text-white font-semibold text-sm py-3 px-4 shadow-md shadow-navy-900/15 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-accent focus:ring-offset-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-accent" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4 text-green-accent" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>

            {/* Support & Security Footer */}
            <div className="mt-6 pt-5 border-t border-border-soft flex flex-col items-center gap-3 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => setSupportModalMode('support')}
                className="inline-flex items-center gap-1.5 font-medium text-navy-900 hover:text-cyan-700 transition-colors cursor-pointer"
              >
                <Headphones className="h-3.5 w-3.5 text-cyan-accent" />
                <span>Contact Support</span>
              </button>

              <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-green-accent" />
                <span>Secure Access</span>
                <span className="text-border-soft">|</span>
                <span>&copy; PRATAP</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Support / Forgot Password Modal */}
      {supportModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="support-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-border-soft p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="h-1 w-10 rounded-full bg-gradient-to-r from-green-accent to-cyan-accent mb-3" />
                <h3 id="support-modal-title" className="text-base font-bold text-navy-900">
                  {supportModalMode === 'forgot'
                    ? 'Password Reset Assistance'
                    : 'Enterprise IT Support'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSupportModalMode(null)}
                aria-label="Close dialog"
                className="rounded-lg p-1 text-slate-400 hover:text-navy-900 hover:bg-surface-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {supportModalMode === 'forgot'
                ? 'For security governance, self-service password resets are disabled. Please contact your Master Administrator or Super Administrator with your Employee ID to reset your account credentials.'
                : 'Account provisioning and access permissions are managed centrally by your Master Administrator or Super Administrator.'}
            </p>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSupportModalMode(null)}
                className="rounded-lg bg-navy-900 hover:bg-navy-800 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
