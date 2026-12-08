import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldAlert } from 'lucide-react';
import leoaxisLogo from '../../assets/leoaxis-logo.webp';
import {
  loginToDashboard,
  verifyDashboardSession,
} from '../../services/businessSearchApi';

import {
  DASHBOARD_LOGIN_EVENT,
  DASHBOARD_LOGOUT_EVENT,
  DASHBOARD_SESSION_STORAGE_KEY,
  getStoredDashboardToken,
} from '../../services/workspaceApi';

const SESSION_STORAGE_KEY = DASHBOARD_SESSION_STORAGE_KEY;
export { DASHBOARD_LOGIN_EVENT, DASHBOARD_LOGOUT_EVENT };

interface StoredDashboardSession {
  token: string;
  email: string;
  expiresAt: number;
}

function readStoredSession(): StoredDashboardSession | null {
  try {
    if (!getStoredDashboardToken()) return null;
    const raw =
      window.sessionStorage.getItem(SESSION_STORAGE_KEY) ||
      window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDashboardSession>;
    if (!parsed.token || !parsed.email || !parsed.expiresAt) return null;
    if (parsed.expiresAt * 1000 <= Date.now()) return null;
    return {
      token: parsed.token,
      email: parsed.email,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

function saveStoredSession(session: StoredDashboardSession): void {
  try {
    const serialized = JSON.stringify(session);
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
    window.localStorage.setItem(SESSION_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearDashboardSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    window.dispatchEvent(new Event(DASHBOARD_LOGOUT_EVENT));
  } catch {
    // Ignore storage errors
  }
}

interface DashboardLoginGateProps {
  children: ReactNode;
  onBackToLanding: () => void;
}

export function DashboardLoginGate({
  children,
  onBackToLanding,
}: DashboardLoginGateProps) {
  const [session, setSession] = useState<StoredDashboardSession | null>(() =>
    readStoredSession()
  );
  const [checking, setChecking] = useState<boolean>(() => Boolean(readStoredSession()));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleLogout = () => {
      setSession(null);
      setEmail('');
      setPassword('');
      setErrorMessage(null);
    };
    window.addEventListener(DASHBOARD_LOGOUT_EVENT, handleLogout);
    return () => window.removeEventListener(DASHBOARD_LOGOUT_EVENT, handleLogout);
  }, []);

  useEffect(() => {
    let active = true;
    const current = readStoredSession();
    if (!current) {
      setChecking(false);
      return;
    }

    void verifyDashboardSession(current.token).then((res) => {
      if (!active) return;
      if (res.ok && res.data.authenticated) {
        setSession(current);
      } else if (!res.ok && res.statusCode === 401) {
        clearDashboardSession();
        setSession(null);
      }
      setChecking(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    const res = await loginToDashboard(trimmedEmail, password);
    setSubmitting(false);

    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }

    const nextSession: StoredDashboardSession = {
      token: res.data.token,
      email: res.data.email,
      expiresAt: res.data.expires_at,
    };
    saveStoredSession(nextSession);
    setSession(nextSession);
    window.dispatchEvent(new Event(DASHBOARD_LOGIN_EVENT));
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f1f1f1] p-4">
        <div className="rounded-3xl border border-[#e3e3e3] bg-white px-8 py-7 text-center shadow-sm space-y-3">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0099ff]" aria-hidden="true" />
          <p className="text-[13.5px] font-medium text-[#0d0d0d]">
            Verifying workspace access...
          </p>
        </div>
      </div>
    );
  }

  if (session) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f1f1f1] px-4 py-10">
      <div className="w-full max-w-[430px] rounded-[28px] border border-[#e3e3e3] bg-white p-7 sm:p-9 shadow-[0_24px_70px_-28px_rgba(0,0,0,0.2)]">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2.5">
            <img
              src={leoaxisLogo}
              alt="LeoAxis logo"
              className="h-9 w-9 rounded-xl object-contain"
              width={36}
              height={36}
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display-leo text-[17px] font-bold uppercase tracking-[0.02em] text-[#0d0d0d]">
                  LeoAxis
                </span>
                <span className="rounded-full bg-[#0099ff]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0099ff]">
                  Lead AI
                </span>
              </div>
              <p className="text-[11px] text-[#575757]">Protected Workspace Access</p>
            </div>
          </div>

          <span className="grid place-items-center h-9 w-9 rounded-full bg-[#f4f6f8] text-[#0d0d0d]">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <h1 className="font-display-leo text-[22px] font-semibold text-[#0d0d0d]">
          Dashboard Sign In
        </h1>
        <p className="mt-1 text-[13px] text-[#575757]">
          Enter your authorized workspace email and password to open the dashboard.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-800"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <label className="block">
            <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
              Workspace Email
            </span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter authorized email"
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] px-3.5 py-2.5 text-[13.5px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
              Password
            </span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] pl-3.5 pr-10 py-2.5 text-[13.5px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#737373] hover:text-[#0d0d0d] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[13.5px] font-semibold py-2.5 px-5 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verifying credentials...</span>
              </>
            ) : (
              <span>Sign In to Dashboard</span>
            )}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#ececec] flex items-center justify-between text-[12px] text-[#737373]">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 font-medium text-[#575757] hover:text-[#0d0d0d] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
          <span>Authorized access only</span>
        </div>
      </div>
    </div>
  );
}
