import React from 'react';
import { Droplet, ShieldCheck, UserCheck, Moon, Sun } from 'lucide-react';
import { UserSession } from '../types';

interface HeaderProps {
  user: UserSession | null;
  isOnline: boolean;
  isSyncing: boolean;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
  onLogout: () => void;
  onOpenProfile: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  isOnline,
  isSyncing,
  darkMode,
  setDarkMode,
  onLogout,
  onOpenProfile,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-sky-700 dark:bg-slate-900 text-white shadow-sm border-b border-sky-600/40 dark:border-slate-800 transition-colors">
      <div className="max-w-md mx-auto px-3.5 py-2 flex items-center justify-between gap-2">
        {/* Brand & Clean Logo */}
        <div className="flex items-center gap-2 cursor-pointer" onClick={onOpenProfile}>
          <div className="w-8 h-8 rounded-xl bg-sky-600/80 dark:bg-sky-950 flex items-center justify-center text-sky-100 border border-sky-400/30 dark:border-sky-800 shrink-0">
            <Droplet className="w-4 h-4 text-cyan-200 fill-cyan-300/80" />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-tight leading-none text-white">
              Aqua Services
            </h1>
            <p className="text-[10px] text-sky-100 dark:text-slate-400 font-semibold mt-0.5">Water Purifier Sales & Service</p>
          </div>
        </div>

        {/* Right Actions & Status */}
        <div className="flex items-center gap-1.5">
          {/* Cloud Sync Status Indicator */}
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
            isOnline 
              ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/40' 
              : 'bg-amber-500/20 text-amber-100 border-amber-400/40'
          }`} title={isOnline ? 'Firebase Cloud Synchronized' : 'Offline Mode'}>
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="hidden sm:inline">{isSyncing ? 'Syncing...' : isOnline ? 'Online' : 'Offline'}</span>
          </div>

          {/* Theme Toggle */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-1.5 rounded-lg bg-sky-800/60 dark:bg-slate-800 hover:bg-sky-800 dark:hover:bg-slate-700 transition text-sky-100"
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-sky-200" />}
          </button>

          {/* User Profile Pill / Login */}
          {user ? (
            <button
              onClick={onOpenProfile}
              className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-sky-800/80 dark:bg-slate-800 hover:bg-sky-800 dark:hover:bg-slate-700 border border-sky-500/30 dark:border-slate-700 text-xs font-bold transition text-white"
            >
              <div className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                user.role === 'Admin' ? 'bg-amber-400 text-amber-950' : 'bg-sky-400 text-sky-950'
              }`}>
                {user.role === 'Admin' ? <ShieldCheck className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
              </div>
              <span className="max-w-[70px] truncate text-[11px] font-extrabold">{user.name.split(' ')[0]}</span>
            </button>
          ) : (
            <button
              onClick={onOpenProfile}
              className="px-2.5 py-1 rounded-lg bg-white text-sky-800 font-extrabold text-[11px] shadow-xs hover:bg-sky-50 transition"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
