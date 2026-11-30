import { Compass, LogOut, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';

export function Navbar({ onGoHome }) {
  const { user, logout } = useAuth();
  const { connected } = useSocket();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left group min-w-0"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-emerald-400 text-slate-950 shadow">
            <Compass className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-sm sm:text-base font-bold tracking-tight text-white group-hover:text-sky-300 transition">
              Collaborative Trip Map &amp; Debt Simplifier
            </span>
            <span className="hidden md:inline-block shrink-0 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
              MERN + Socket.io
            </span>
          </div>
        </button>

        {user ? (
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              title={connected ? 'Real-time Socket.io connected' : 'Socket reconnecting'}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                connected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {connected ? (
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{connected ? 'Live Sync' : 'Offline'}</span>
            </span>

            <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/90 py-1 pl-1.5 pr-3">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-slate-950"
                style={{ backgroundColor: user.avatarColor }}
              >
                {user.name.charAt(0).toUpperCase()}
              </span>
              <span className="text-xs font-medium text-slate-200 max-w-28 truncate">
                {user.name}
              </span>
            </div>

            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
