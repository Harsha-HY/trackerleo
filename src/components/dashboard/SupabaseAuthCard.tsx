import { useState } from 'react';
import { Cloud, Database, Loader2, LogIn, LogOut, UserPlus, X } from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { profileService } from '../../services';

export function SupabaseAuthCard() {
  const { supabaseStatus, userEmail, refreshWorkspaceData, signOutSupabase } =
    useLeadsWorkspace();
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  if (supabaseStatus === 'not-configured') {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setSubmitting(true);

    if (mode === 'signin') {
      const res = await profileService.signInWithPassword(email, password);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setModalOpen(false);
      await refreshWorkspaceData();
      return;
    }

    const res = await profileService.signUpWithPassword(email, password, fullName);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }

    if (res.data.emailConfirmationRequired) {
      setInfoMessage(
        'Account created. Check your email inbox to confirm your address, then sign in.'
      );
      setMode('signin');
      return;
    }

    setModalOpen(false);
    await refreshWorkspaceData();
  };

  return (
    <>
      {supabaseStatus === 'connected' ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-[12.5px] text-emerald-900">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>
              <strong>Supabase Cloud Storage Active</strong>
              {userEmail ? ` • Signed in as ${userEmail}` : ''} — All discovered leads and notes
              save directly to PostgreSQL.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void signOutSupabase()}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11.5px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
          >
            <LogOut className="h-3 w-3" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      ) : (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0099ff]/30 bg-[#0099ff]/10 px-4 py-3 text-[12.5px] text-[#0d0d0d]">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-[#0077ff] shrink-0" aria-hidden="true" />
            <span>
              <strong>Supabase Configured</strong> — Sign in or create an account so leads are
              saved in <strong>Supabase PostgreSQL</strong> instead of browser local storage.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setError('');
              setInfoMessage('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-4 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign In / Create Account</span>
          </button>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="supabase-auth-title"
        >
          <div
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />

          <div className="relative z-10 w-full max-w-[440px] rounded-3xl border border-[#e3e3e3] bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="supabase-auth-title"
                  className="font-display-leo text-[19px] font-semibold text-[#0d0d0d]"
                >
                  {mode === 'signin' ? 'Sign In to LeoAxis Cloud' : 'Create LeoAxis Account'}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#575757]">
                  Connect your workspace to Supabase PostgreSQL storage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close sign-in dialog"
                className="grid place-items-center h-8 w-8 rounded-full bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#f1f5f9] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                }}
                className={`rounded-xl py-2 text-[12.5px] font-semibold cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-[#0d0d0d] shadow-sm'
                    : 'text-[#64748b] hover:text-[#0d0d0d]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                }}
                className={`rounded-xl py-2 text-[12.5px] font-semibold cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-[#0d0d0d] shadow-sm'
                    : 'text-[#64748b] hover:text-[#0d0d0d]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              {mode === 'signup' && (
                <label className="block">
                  <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                    Full Name (optional)
                  </span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Harsha"
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2.5 text-[13px] text-[#0d0d0d]"
                  />
                </label>
              )}

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                  Email Address
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2.5 text-[13px] text-[#0d0d0d]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                  Password
                </span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2.5 text-[13px] text-[#0d0d0d]"
                />
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-[12.5px] text-rose-800"
                >
                  {error}
                </div>
              )}

              {infoMessage && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[12.5px] text-emerald-800"
                >
                  {infoMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0099ff] hover:bg-[#0077ff] text-white py-2.5 text-[13.5px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{mode === 'signin' ? 'Signing in...' : 'Creating account...'}</span>
                  </>
                ) : mode === 'signin' ? (
                  <>
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>Sign In</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Create Account</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
