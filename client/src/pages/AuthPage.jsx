import { useEffect, useState } from 'react';
import { Compass, Eye, EyeOff, MapPin, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoUsers, setDemoUsers] = useState([]);

  useEffect(() => {
    api
      .get('/auth/demo-users')
      .then((res) => setDemoUsers(res.users || []))
      .catch(() => setDemoUsers([]));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemoLogin = async (demoEmail) => {
    setError('');
    setSubmitting(true);
    try {
      await login(demoEmail, 'demo1234');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Left Hero Column */}
      <div className="lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.14),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(52,211,153,0.12),transparent_50%)]">
        <div>
          <div className="inline-flex items-center gap-2.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1.5 text-xs font-semibold text-sky-300">
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Collaborative Trip Map &amp; Debt Simplifier</span>
          </div>
          <h1 className="mt-6 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
            Plan the map together. Simplify every rupee.
          </h1>
          <p className="mt-4 max-w-xl text-base text-slate-300 leading-relaxed">
            Pin stops live on an interactive route map, upvote activities in real time across tabs,
            and watch our Minimum Cash Flow algorithm collapse messy group IOUs into the fewest
            possible payouts.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <MapPin className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <h2 className="mt-2.5 text-sm font-semibold text-slate-100">Live Geo Routes</h2>
            <p className="mt-1 text-xs text-slate-400">
              Click-to-pin Leaflet map with Day polylines &amp; MongoDB 2dsphere nearby queries.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <Users className="h-5 w-5 text-emerald-400" aria-hidden="true" />
            <h2 className="mt-2.5 text-sm font-semibold text-slate-100">Socket.io Sync</h2>
            <p className="mt-1 text-xs text-slate-400">
              Share a 6-character code. Votes, stops, and expenses sync live across tabs.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <ShieldCheck className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h2 className="mt-2.5 text-sm font-semibold text-slate-100">Debt Simplifier</h2>
            <p className="mt-1 text-xs text-slate-400">
              Exact-paise Minimum Cash Flow graph eliminates redundant group transfers.
            </p>
          </div>
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 shadow-2xl">
          <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                mode === 'login'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                mode === 'register'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' ? (
              <div>
                <label htmlFor="full-name" className="block text-sm font-medium text-slate-200">
                  Full name
                </label>
                <span className="block text-xs text-slate-400 mt-0.5 mb-1">
                  Shown to friends on live map pins and expense splits
                </span>
                <input
                  id="full-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  enterKeyHint="next"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
                <span className="field-error">Enter at least 2 characters.</span>
              </div>
            ) : null}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-200">
                Email address
              </label>
              <span className="block text-xs text-slate-400 mt-0.5 mb-1">
                Format: you@example.com
              </span>
              <input
                id="email"
                name="email"
                type="email"
                required
                spellCheck={false}
                autoComplete="username"
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahul@example.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
              <span className="field-error">Enter a valid email address.</span>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-200">
                Password
              </label>
              <span className="block text-xs text-slate-400 mt-0.5 mb-1">
                Minimum 6 characters
              </span>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  enterKeyHint="done"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 pr-11 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-2 flex items-center px-1.5 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <span className="field-error">Password must be at least 6 characters.</span>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          {demoUsers.length > 0 ? (
            <div className="mt-6 border-t border-slate-800 pt-5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Quick Demo Accounts (for 2-Tab Live Sync)</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Sessions are per-tab—open another tab and pick a different friend!
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {demoUsers.map((demo) => (
                  <button
                    key={demo._id}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleQuickDemoLogin(demo.email)}
                    className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-left text-xs transition hover:border-sky-500/50 hover:bg-slate-800"
                  >
                    <span
                      className="h-6 w-6 shrink-0 rounded-full flex items-center justify-center font-bold text-slate-950 text-[11px]"
                      style={{ backgroundColor: demo.avatarColor }}
                    >
                      {demo.name.charAt(0)}
                    </span>
                    <span className="truncate font-medium text-slate-200">{demo.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
