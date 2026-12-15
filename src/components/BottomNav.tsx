import React from 'react';
import { LayoutDashboard, Boxes, History, User, Plus, ArrowUpRight, ArrowDownLeft, MapPin, Users, Calendar } from 'lucide-react';
import { UserSession } from '../types';

export type TabType = 'dashboard' | 'inventory' | 'customers' | 'attendance' | 'history' | 'profile';


interface BottomNavProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  onQuickStockIn: () => void;
  onQuickStockOut: () => void;
  lowStockCount: number;
  user?: UserSession | null;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  setActiveTab,
  onQuickStockIn,
  onQuickStockOut,
  lowStockCount,
  user,
}) => {
  const [showQuickMenu, setShowQuickMenu] = React.useState(false);
  const isAdmin = user?.role === 'Admin';

  const handleFabClick = () => {
    if (!isAdmin) {
      onQuickStockOut();
    } else {
      setShowQuickMenu(!showQuickMenu);
    }
  };

  return (
    <>
      {/* Quick Action FAB Popup Overlay (Admin Only) */}
      {showQuickMenu && isAdmin && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 transition-opacity" onClick={() => setShowQuickMenu(false)}>
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-72 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-sky-100 dark:border-slate-700 p-3 z-50 flex flex-col gap-2.5 animate-in fade-in slide-in-from-bottom-4">
            <div className="text-xs font-semibold text-slate-400 dark:text-slate-400 px-2 uppercase tracking-wider">
              Quick Stock Entry
            </div>
            
            <button
              onClick={() => {
                setShowQuickMenu(false);
                onQuickStockIn();
              }}
              className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold text-sm hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition border border-emerald-200 dark:border-emerald-800/40"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-md">
                <ArrowDownLeft className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="font-bold">Stock IN (Receive)</div>
                <div className="text-xs font-normal text-emerald-600 dark:text-emerald-400">Add purchase / new arrival stock</div>
              </div>
            </button>

            <button
              onClick={() => {
                setShowQuickMenu(false);
                onQuickStockOut();
              }}
              className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold text-sm hover:bg-amber-100 dark:hover:bg-amber-900/50 transition border border-amber-200 dark:border-amber-800/40"
            >
              <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-md">
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="font-bold">Stock OUT (Issue)</div>
                <div className="text-xs font-normal text-amber-600 dark:text-amber-400">Sales, service install, filter replacement</div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white dark:bg-slate-900 border-t-2 border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="max-w-md mx-auto px-2 h-20 flex items-center justify-around relative">
          
          {/* Dashboard Tab */}
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl transition ${
              activeTab === 'dashboard'
                ? 'text-sky-600 dark:text-sky-400 font-black'
                : 'text-slate-600 dark:text-slate-400 font-bold hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <LayoutDashboard className={`w-6 h-6 ${activeTab === 'dashboard' ? 'scale-110' : ''}`} />
            <span className="text-xs mt-1">Home</span>
          </button>

          {/* Inventory Tab */}
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl transition relative ${
              activeTab === 'inventory'
                ? 'text-sky-600 dark:text-sky-400 font-black'
                : 'text-slate-600 dark:text-slate-400 font-bold hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Boxes className={`w-6 h-6 ${activeTab === 'inventory' ? 'scale-110' : ''}`} />
            <span className="text-xs mt-1">Stock</span>
            {lowStockCount > 0 && (
              <span className="absolute top-1 right-2 w-5 h-5 rounded-full bg-rose-600 text-white text-xs font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                {lowStockCount > 9 ? '9+' : lowStockCount}
              </span>
            )}
          </button>

          {/* Customers Directory Tab */}
          <button
            onClick={() => setActiveTab('customers')}
            className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl transition ${
              activeTab === 'customers'
                ? 'text-sky-600 dark:text-sky-400 font-black'
                : 'text-slate-600 dark:text-slate-400 font-bold hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Users className={`w-6 h-6 ${activeTab === 'customers' ? 'scale-110' : ''}`} />
            <span className="text-xs mt-1">Clients</span>
          </button>

          {/* Center Floating Action Button (FAB) */}
          <div className="relative -top-6">
            <button
              onClick={handleFabClick}
              className={`w-14 h-14 rounded-full bg-gradient-to-tr from-sky-600 to-blue-600 text-white flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition transform border-4 border-white dark:border-slate-900 ring-2 ring-sky-400 ${
                showQuickMenu ? 'rotate-45 bg-rose-600' : ''
              }`}
              aria-label="Quick Stock Action"
            >
              <Plus className="w-8 h-8 stroke-[3]" />
            </button>
          </div>

          {/* Attendance / GPS Tab (Admin Only) */}
          {isAdmin && (
            <button
              onClick={() => setActiveTab('attendance')}
              className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl transition relative ${
                activeTab === 'attendance'
                  ? 'text-sky-600 dark:text-sky-400 font-black'
                  : 'text-slate-600 dark:text-slate-400 font-bold hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <MapPin className={`w-6 h-6 ${activeTab === 'attendance' ? 'scale-110' : ''}`} />
              <span className="text-xs mt-1">GPS</span>
              <span className="absolute top-1 right-2 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse" />
            </button>
          )}

          {/* History Tab */}
          <button
            onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl transition ${
              activeTab === 'history'
                ? 'text-sky-600 dark:text-sky-400 font-black'
                : 'text-slate-600 dark:text-slate-400 font-bold hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <History className={`w-6 h-6 ${activeTab === 'history' ? 'scale-110' : ''}`} />
            <span className="text-xs mt-1">Logs</span>
          </button>

          {/* Profile Tab */}
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex flex-col items-center justify-center w-16 h-16 rounded-xl transition ${
              activeTab === 'profile'
                ? 'text-sky-600 dark:text-sky-400 font-black'
                : 'text-slate-600 dark:text-slate-400 font-bold hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <User className={`w-6 h-6 ${activeTab === 'profile' ? 'scale-110' : ''}`} />
            <span className="text-xs mt-1">Account</span>
          </button>

        </div>
      </nav>
    </>
  );
};
