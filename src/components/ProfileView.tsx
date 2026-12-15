import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  UserCheck, 
  Phone, 
  LogOut, 
  RefreshCw, 
  Database, 
  CheckCircle2, 
  UserPlus,
  Trash2,
  Edit2
} from 'lucide-react';
import { UserSession, Role } from '../types';
import { getStoredUsers, saveStoredUser, deleteStoredUser, syncAllUsersWithFirebaseCloud, isDummyStaff } from './LoginModal';
import { db, firebaseConfig } from '../firebase';
import { collection, onSnapshot, deleteDoc } from 'firebase/firestore';

interface ProfileViewProps {
  user: UserSession | null;
  isOnline: boolean;
  onLogout: () => void;
  onSwitchUser: (newUser: UserSession) => void;
  onSeedInitialData: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  isOnline,
  onLogout,
  onSeedInitialData,
}) => {
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [registeredUsers, setRegisteredUsers] = useState<UserSession[]>([]);
  const [editingMobile, setEditingMobile] = useState<string | null>(null);
  
  const [staffName, setStaffName] = useState('');
  const [staffMobile, setStaffMobile] = useState('');
  const [staffPin, setStaffPin] = useState('');
  const [staffRole, setStaffRole] = useState<Role>('Staff');
  const [msg, setMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Subscribe live to Firebase Firestore users collection
  useEffect(() => {
    syncAllUsersWithFirebaseCloud();

    const unsub = onSnapshot(collection(db, 'users'), (snapshot) => {
      const userMap = new Map<string, UserSession>();
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data() as UserSession;
        if (data && data.mobile) {
          if (isDummyStaff(data.name, data.mobile)) {
            deleteDoc(docSnap.ref).catch(() => {});
            return;
          }
          const clean = String(data.mobile).replace(/\D/g, '').slice(-10);
          if (clean.length === 10) {
            userMap.set(clean, { ...data, mobile: clean });
          }
        }
      });
      const usersList = Array.from(userMap.values()).filter(u => !isDummyStaff(u.name, u.mobile));
      if (usersList.length > 0) {
        setRegisteredUsers(usersList);
      } else {
        const stored = getStoredUsers().filter(u => !isDummyStaff(u.name, u.mobile));
        setRegisteredUsers(stored);
        if (stored.length > 0) {
          syncAllUsersWithFirebaseCloud();
        }
      }
    }, (err) => {
      console.warn('Firebase users subscription notice:', err);
      setRegisteredUsers(getStoredUsers().filter(u => !isDummyStaff(u.name, u.mobile)));
    });

    return () => unsub();
  }, []);

  const handleAddStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setIsSaving(true);

    if (!staffName.trim() || staffMobile.length < 10 || staffPin.length < 4) {
      setMsg('Please fill valid name, 10-digit mobile, and 4-digit PIN');
      setIsSaving(false);
      return;
    }

    const cleanMobile = staffMobile.replace(/\D/g, '').slice(-10);
    const createdStaff: UserSession = {
      uid: editingMobile ? `staff-${editingMobile}` : `staff-${cleanMobile}`,
      name: staffName.trim(),
      mobile: cleanMobile,
      pin: staffPin,
      role: staffRole,
      rememberMe: true,
    };

    try {
      await saveStoredUser(createdStaff);
      setShowAddStaff(false);
      setEditingMobile(null);
      setStaffName('');
      setStaffMobile('');
      setStaffPin('');
      setStaffRole('Staff');
      setMsg(editingMobile ? `Updated account for ${createdStaff.name}!` : `Account created & saved to Firebase for ${createdStaff.name}!`);
    } catch (err) {
      console.error('Error saving staff account', err);
      setMsg('Failed to sync user with Firebase cloud.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditUser = (usr: UserSession) => {
    setEditingMobile(usr.mobile);
    setStaffName(usr.name);
    setStaffMobile(usr.mobile);
    setStaffPin(usr.pin);
    setStaffRole(usr.role);
    setShowAddStaff(true);
  };

  const handleDeleteUser = async (mobileToDelete: string, name: string) => {
    try {
      await deleteStoredUser(mobileToDelete);
      setMsg(`Account for ${name} removed from Firebase.`);
    } catch (err) {
      console.error('Delete error', err);
    }
  };

  return (
    <div className="pb-28 space-y-5 animate-in fade-in duration-300">
      
      {/* Active User Card */}
      <div className="bg-gradient-to-br from-sky-700 via-blue-800 to-indigo-900 rounded-3xl p-6 text-white shadow-xl border border-sky-400/30 space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center font-black text-2xl text-white shadow-inner shrink-0">
            {user?.role === 'Admin' ? <ShieldCheck className="w-10 h-10 text-amber-300" /> : <UserCheck className="w-10 h-10 text-sky-200" />}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${
                user?.role === 'Admin' ? 'bg-amber-400 text-amber-950' : 'bg-sky-300 text-sky-950'
              }`}>
                {user?.role || 'Guest'}
              </span>
            </div>

            <h2 className="text-xl font-black text-white truncate mt-1">
              {user?.name || 'Authorized User'}
            </h2>

            <div className="text-sm text-sky-100 font-mono flex items-center gap-2 mt-1">
              <Phone className="w-4 h-4 text-sky-300" />
              <span>+91 {user?.mobile || ''}</span>
            </div>
          </div>
        </div>

        {/* Quick Sign Out Action */}
        <div className="pt-3 border-t border-white/20">
          <button
            onClick={onLogout}
            className="w-full py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 font-black text-sm text-white transition flex items-center justify-center gap-2 shadow-md border border-rose-300/40 active:scale-98"
          >
            <LogOut className="w-5 h-5" />
            <span>Sign Out ({user?.name.split(' ')[0] || 'User'})</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-2xl text-xs font-semibold border border-emerald-200 dark:border-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {/* Staff & Technician Accounts Management (ADMIN ONLY) */}
      {user?.role === 'Admin' && (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-sky-600" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Staff & Technician Accounts
                </h3>
                <p className="text-xs text-slate-500">Real-time Firebase Cloud synchronized login accounts</p>
              </div>
            </div>

            <button
              onClick={() => {
                if (showAddStaff) {
                  setShowAddStaff(false);
                  setEditingMobile(null);
                  setStaffName('');
                  setStaffMobile('');
                  setStaffPin('');
                } else {
                  setShowAddStaff(true);
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold shadow-sm hover:bg-sky-500 transition"
            >
              {showAddStaff ? 'Cancel' : '+ Add Staff'}
            </button>
          </div>

          {/* Form to Create or Edit Staff */}
          {showAddStaff && (
            <form onSubmit={handleAddStaffSubmit} className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="text-xs font-extrabold text-sky-600 dark:text-sky-400">
                {editingMobile ? '✏️ Edit Technician Account' : '➕ Register New Staff / Technician'}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Technician / Staff Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter technician name"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    required
                    disabled={!!editingMobile}
                    placeholder="Enter 10-digit mobile"
                    value={staffMobile}
                    onChange={(e) => setStaffMobile(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    4-Digit Security PIN
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    required
                    placeholder="PIN"
                    value={staffPin}
                    onChange={(e) => setStaffPin(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Access Role
                </label>
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as Role)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <option value="Staff">Staff / Service Technician (Stock In/Out)</option>
                  <option value="Admin">Admin / Store Manager (Full Control)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-sm transition disabled:opacity-50"
              >
                {isSaving ? 'Saving to Firebase Cloud...' : editingMobile ? 'Save Changes' : 'Create & Register Account in Firebase'}
              </button>
            </form>
          )}

          {/* List of Registered Accounts (Admin View) */}
          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Firebase Synchronized Accounts ({registeredUsers.length})
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {registeredUsers.length === 0 ? (
                <div className="text-xs text-slate-400 p-3 text-center bg-slate-50 dark:bg-slate-900/40 rounded-xl">
                  No account registered yet. Use "+ Add Staff" above to add technicians.
                </div>
              ) : (
                registeredUsers.map((u) => (
                  <div
                    key={u.mobile}
                    className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-xs gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase ${
                          u.role === 'Admin' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'
                        }`}>
                          {u.role}
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-slate-100 truncate">
                          {u.name}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        +91 {u.mobile} • PIN: <span className="font-bold text-slate-700 dark:text-slate-300">{u.pin}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditUser(u)}
                        className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-100 dark:hover:bg-slate-800 transition"
                        title="Edit Account"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u.mobile, u.name)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-100 dark:hover:bg-slate-800 transition"
                        title="Delete Account"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Database & Sync Diagnostics (ADMIN ONLY) */}
      {user?.role === 'Admin' && (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                Firebase Cloud Engine
              </h3>
              <p className="text-xs text-slate-500">Live Database Status & Sync Controls</p>
            </div>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-100 dark:border-slate-700/60 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-medium">Firebase Project ID:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{firebaseConfig.projectId || 'nice-acre-vds98'}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-medium">Sync Status:</span>
              <span className={`font-bold flex items-center gap-1 ${isOnline ? 'text-emerald-600' : 'text-amber-500'}`}>
                <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span>{isOnline ? 'Connected & Synchronized' : 'Offline Mode'}</span>
              </span>
            </div>
          </div>

          {/* Seed Catalog Button */}
          <button
            onClick={onSeedInitialData}
            className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-700 hover:bg-sky-50 dark:hover:bg-slate-600 text-sky-700 dark:text-sky-200 font-bold text-xs rounded-2xl transition border border-slate-200 dark:border-slate-600 flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4 text-sky-600" />
            <span>Reset / Re-Seed Water Purifier Catalog</span>
          </button>
        </div>
      )}

    </div>
  );
};
