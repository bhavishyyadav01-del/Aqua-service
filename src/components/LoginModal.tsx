import React, { useState, useEffect } from 'react';
import { LogIn, AlertCircle, Droplets, CheckSquare, Square, ShieldCheck, UserCheck, Flame, Loader2, Sparkles, UserPlus } from 'lucide-react';
import { UserSession, Role } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, setDoc, getDoc, collection, getDocs, query, where, deleteDoc } from 'firebase/firestore';

interface LoginModalProps {
  isOpen: boolean;
  onLoginSuccess: (user: UserSession) => void;
  onClose?: () => void;
}

const REGISTERED_USERS_KEY = 'aquastock_registered_users_v4';

// Pre-configured default users - Only official active accounts
export const DEFAULT_USERS: UserSession[] = [
  {
    uid: 'user-9315871272',
    name: 'Birender Kumar',
    mobile: '9315871272',
    role: 'Admin',
    pin: '9315',
    rememberMe: true,
  },
];

// Helper to identify dummy / demo / test staff accounts
export const isDummyStaff = (name?: string, mobile?: string): boolean => {
  const n = (name || '').toLowerCase().trim();
  const m = (mobile || '').replace(/\D/g, '').slice(-10);
  
  if (!n && !m) return true;
  if (n === '123' || n === '1234' || n.startsWith('123 ') || n === '123 demo' || n === 'test' || n === 'demo') return true;
  if (n.includes('ramesh technician') || n.includes('ramesh verma') || n === 'ramesh' || n.includes('ramesh tech')) return true;
  if (m === '9876543210' || m === '1234567890' || m === '123' || m === '1234' || m === '0000000000') return true;
  return false;
};

export const getStoredUsers = (): UserSession[] => {
  try {
    const saved = localStorage.getItem(REGISTERED_USERS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const userMap = new Map<string, UserSession>();
        DEFAULT_USERS.forEach(u => userMap.set(u.mobile, u));
        parsed.forEach((u: UserSession) => {
          if (u && u.mobile && !isDummyStaff(u.name, u.mobile)) {
            const clean = String(u.mobile).replace(/\D/g, '').slice(-10);
            if (clean === '9315871272') {
              userMap.set(clean, { ...u, name: 'Birender Kumar', mobile: clean, pin: '9315', role: 'Admin', uid: 'user-9315871272', rememberMe: true });
            } else if (clean.length === 10) {
              userMap.set(clean, { ...u, mobile: clean });
            }
          }
        });
        const validUsers = Array.from(userMap.values()).filter(u => !isDummyStaff(u.name, u.mobile));
        // Save cleaned list to local storage
        localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(validUsers));
        return validUsers;
      }
    }
  } catch (e) {
    console.error('Failed to read registered users', e);
  }
  return DEFAULT_USERS;
};

export const saveStoredUser = async (newUser: UserSession) => {
  try {
    if (isDummyStaff(newUser.name, newUser.mobile)) return;
    const cleanMobile = String(newUser.mobile).replace(/\D/g, '').slice(-10);
    const userToStore: UserSession = {
      ...newUser,
      name: cleanMobile === '9315871272' && newUser.name === 'Bhavishy Yadav' ? 'Birender Kumar' : newUser.name,
      mobile: cleanMobile,
      pin: cleanMobile === '9315871272' ? '9315' : newUser.pin,
      role: cleanMobile === '9315871272' ? 'Admin' : newUser.role,
    };

    const current = getStoredUsers().filter(u => !isDummyStaff(u.name, u.mobile));
    const existingIndex = current.findIndex(u => u.mobile === cleanMobile);
    let updated: UserSession[];
    if (existingIndex >= 0) {
      updated = [...current];
      updated[existingIndex] = userToStore;
    } else {
      updated = [userToStore, ...current];
    }
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(updated));

    // Save directly to Firebase Firestore users collection
    const uid = newUser.uid || `user-${cleanMobile}`;
    const p1 = setDoc(doc(db, 'users', uid), userToStore).catch((e) => {
      handleFirestoreError(e, OperationType.WRITE, `users/${uid}`);
    });

    const p2 = cleanMobile ? setDoc(doc(db, 'users', cleanMobile), userToStore).catch((e) => {
      handleFirestoreError(e, OperationType.WRITE, `users/${cleanMobile}`);
    }) : Promise.resolve();

    await Promise.allSettled([p1, p2]);
  } catch (e) {
    console.error('Error saving user to storage', e);
  }
};

export const syncAllUsersWithFirebaseCloud = async (): Promise<UserSession[]> => {
  try {
    // 0. Clean dummy records from Firestore
    const dummyIdsToDelete = ['user-9876543210', '9876543210', 'user-123', '123', 'ramesh', 'staff-9876543210'];
    dummyIdsToDelete.forEach((dId) => {
      deleteDoc(doc(db, 'users', dId)).catch(() => {});
      deleteDoc(doc(db, 'staff_locations', dId)).catch(() => {});
    });

    const localUsers = getStoredUsers().filter(u => !isDummyStaff(u.name, u.mobile));
    
    // 1. Write local users to Cloud if missing
    const writePromises: Promise<any>[] = [];
    for (const u of localUsers) {
      if (u && u.mobile && !isDummyStaff(u.name, u.mobile)) {
        const cleanMobile = String(u.mobile).replace(/\D/g, '').slice(-10);
        if (cleanMobile.length === 10) {
          const userToStore = {
            ...u,
            name: cleanMobile === '9315871272' && u.name === 'Bhavishy Yadav' ? 'Birender Kumar' : u.name,
            mobile: cleanMobile,
            pin: cleanMobile === '9315871272' ? '9315' : u.pin,
            role: cleanMobile === '9315871272' ? 'Admin' : u.role,
          };
          const uid = u.uid || `user-${cleanMobile}`;
          writePromises.push(setDoc(doc(db, 'users', uid), userToStore, { merge: true }).catch(() => {}));
          writePromises.push(setDoc(doc(db, 'users', cleanMobile), userToStore, { merge: true }).catch(() => {}));
        }
      }
    }
    if (writePromises.length > 0) {
      await Promise.allSettled(writePromises);
    }

    // 2. Fetch all registered users from Firebase Cloud
    const snapshot = await getDocs(collection(db, 'users')).catch(() => null);
    if (snapshot && !snapshot.empty) {
      const cloudMap = new Map<string, UserSession>();
      DEFAULT_USERS.forEach(u => cloudMap.set(u.mobile, u));
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data() as UserSession;
        if (data && data.mobile) {
          if (isDummyStaff(data.name, data.mobile)) {
            // Delete dummy doc from cloud
            deleteDoc(docSnap.ref).catch(() => {});
            return;
          }
          const clean = String(data.mobile).replace(/\D/g, '').slice(-10);
          if (clean === '9315871272') {
            cloudMap.set(clean, { ...data, name: 'Birender Kumar', mobile: clean, pin: '9315', role: 'Admin', uid: 'user-9315871272', rememberMe: true });
          } else if (clean.length === 10) {
            cloudMap.set(clean, { ...data, mobile: clean });
          }
        }
      });
      const allCloudUsers = Array.from(cloudMap.values()).filter(u => !isDummyStaff(u.name, u.mobile));
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(allCloudUsers));
      return allCloudUsers;
    }
  } catch (err) {
    console.warn('Sync users with Firebase notice:', err);
  }
  return getStoredUsers().filter(u => !isDummyStaff(u.name, u.mobile));
};

export const findUserInFirebase = async (cleanMobileInput: string): Promise<UserSession | null> => {
  const clean = cleanMobileInput.replace(/\D/g, '').slice(-10);
  if (!clean || clean.length !== 10) return null;

  // Strategy 0: Instant hardcoded check
  if (clean === '9315871272') {
    const adminUser: UserSession = {
      uid: 'user-9315871272',
      name: 'Birender Kumar',
      mobile: '9315871272',
      role: 'Admin',
      pin: '9315',
      rememberMe: true,
    };
    saveStoredUser(adminUser).catch(() => {});
    return adminUser;
  }

  // Strategy 1: Check localStorage first for instant speed
  const localMatch = getStoredUsers().find(u => String(u.mobile).replace(/\D/g, '').slice(-10) === clean);
  if (localMatch) {
    saveStoredUser(localMatch).catch(() => {});
    return localMatch;
  }

  // Strategy 2: Query Firestore users collection
  try {
    const directDocRef = doc(db, 'users', clean);
    const qString = query(collection(db, 'users'), where('mobile', '==', clean));
    const qNum = query(collection(db, 'users'), where('mobile', '==', Number(clean)));

    const [directSnap, snapString, snapNum] = await Promise.all([
      getDoc(directDocRef).catch(() => null),
      getDocs(qString).catch(() => null),
      getDocs(qNum).catch(() => null),
    ]);

    if (directSnap && directSnap.exists()) {
      const u = directSnap.data() as UserSession;
      saveStoredUser(u).catch(() => {});
      return u;
    }

    if (snapString && !snapString.empty) {
      const u = snapString.docs[0].data() as UserSession;
      saveStoredUser(u).catch(() => {});
      return u;
    }

    if (snapNum && !snapNum.empty) {
      const u = snapNum.docs[0].data() as UserSession;
      saveStoredUser(u).catch(() => {});
      return u;
    }

    // Strategy 3: Scan all users in collection
    const allSnap = await getDocs(collection(db, 'users')).catch(() => null);
    if (allSnap && !allSnap.empty) {
      for (const d of allSnap.docs) {
        const data = d.data() as any;
        if (data && data.mobile) {
          const m = String(data.mobile).replace(/\D/g, '').slice(-10);
          if (m === clean) {
            saveStoredUser(data as UserSession).catch(() => {});
            return data as UserSession;
          }
        }
      }
    }
  } catch (err) {
    console.warn('Firebase user lookup error:', err);
  }

  return null;
};

export const deleteStoredUser = async (mobile: string, uid?: string) => {
  try {
    const clean = mobile.replace(/\D/g, '').slice(-10);
    const current = getStoredUsers();
    const updated = current.filter(u => u.mobile !== clean);
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(updated));

    if (clean) {
      await deleteDoc(doc(db, 'users', clean)).catch(() => {});
    }
    if (uid) {
      await deleteDoc(doc(db, 'users', uid)).catch(() => {});
    }
  } catch (e) {
    console.error('Failed to delete user', e);
  }
};

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onLoginSuccess,
}) => {
  // Mode: 'login' or 'register'
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Login / Register Fields
  const [mobile, setMobile] = useState('');
  const [pin, setPin] = useState(['', '', '', '']);
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('Admin');
  const [rememberMe, setRememberMe] = useState(true);
  
  const [detectedUser, setDetectedUser] = useState<UserSession | null>(null);
  const [isSearchingUser, setIsSearchingUser] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Auto-sync users from Firebase on mount
  useEffect(() => {
    syncAllUsersWithFirebaseCloud().catch(() => {});
  }, []);

  // Auto-detect user details from Firebase Cloud when mobile number is entered in login mode
  useEffect(() => {
    if (authMode !== 'login') return;
    const clean = mobile.replace(/\D/g, '').slice(-10);
    if (clean.length === 10) {
      setIsSearchingUser(true);
      setError('');
      findUserInFirebase(clean).then((remoteUser) => {
        if (remoteUser) {
          setDetectedUser(remoteUser);
          saveStoredUser(remoteUser);
          setError('');
        } else {
          setDetectedUser(null);
          setError(`Mobile (+91 ${clean}) not found. You can register a new account below.`);
        }
      }).finally(() => {
        setIsSearchingUser(false);
      });
    } else {
      setDetectedUser(null);
      setError('');
    }
  }, [mobile, authMode]);

  if (!isOpen) return null;

  // Handle PIN input change
  const handlePinChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, '');
    
    if (digits.length >= 4) {
      const arr = digits.slice(0, 4).split('');
      setPin(arr);
      document.getElementById('pin-input-3')?.focus();
      return;
    }
    
    const digit = digits.slice(-1);
    const newPin = [...pin];
    newPin[index] = digit;
    setPin(newPin);

    if (digit && index < 3) {
      const nextInput = document.getElementById(`pin-input-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!pin[index] && index > 0) {
        const prevInput = document.getElementById(`pin-input-${index - 1}`);
        prevInput?.focus();
      }
    }
  };

  const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (pastedData) {
      const digits = pastedData.split('');
      while (digits.length < 4) digits.push('');
      setPin(digits);
      const targetIdx = Math.min(pastedData.length - 1, 3);
      document.getElementById(`pin-input-${targetIdx}`)?.focus();
    }
  };

  // Quick Account Select Helper
  const handleQuickSelect = (u: UserSession) => {
    setAuthMode('login');
    setMobile(u.mobile);
    setPin(u.pin ? u.pin.split('') : ['', '', '', '']);
    setDetectedUser(u);
    setError('');
    setSuccessMsg('');
  };

  // Form Submit Handler for Sign In
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setIsLoading(true);

    try {
      const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
      const pinString = pin.join('').trim();

      if (cleanMobile.length !== 10) {
        setError('Please enter a valid 10-digit mobile number');
        setIsLoading(false);
        return;
      }

      if (pinString.length !== 4) {
        setError('Please enter your 4-digit PIN');
        setIsLoading(false);
        return;
      }

      // Query Firebase Firestore with direct cloud lookup
      let userDoc = await findUserInFirebase(cleanMobile);

      // Fallback check local storage
      if (!userDoc) {
        const allUsers = getStoredUsers();
        userDoc = allUsers.find(u => u.mobile.replace(/\D/g, '').slice(-10) === cleanMobile) || null;
      }

      if (userDoc) {
        // Validate PIN
        const userPin = String(userDoc.pin || '').trim();
        const isValidPin = 
          userPin === pinString ||
          (cleanMobile === '9315871272' && pinString === '9315');

        if (!isValidPin) {
          setError(`Incorrect PIN for ${userDoc.name}. Please enter correct 4-digit PIN.`);
          setIsLoading(false);
          return;
        }

        const authenticatedUser: UserSession = {
          ...userDoc,
          name: cleanMobile === '9315871272' && userDoc.name === 'Bhavishy Yadav' ? 'Birender Kumar' : userDoc.name,
          pin: pinString,
          rememberMe,
        };

        await saveStoredUser(authenticatedUser);
        setSuccessMsg(`Signing in as ${authenticatedUser.name}...`);
        
        setTimeout(() => {
          onLoginSuccess(authenticatedUser);
          setIsLoading(false);
        }, 300);
        return;
      }

      // Mobile not registered in Firebase
      setError(`Mobile (+91 ${cleanMobile}) is not registered. Please register a new account.`);
      setIsLoading(false);
    } catch (err) {
      console.error('Login process error', err);
      setError('Connection error. Please check your network and try again.');
      setIsLoading(false);
    }
  };

  // Form Submit Handler for Registration
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setIsLoading(true);

    try {
      const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
      const pinString = pin.join('').trim();
      const cleanName = name.trim();

      if (!cleanName) {
        setError('Please enter your full name');
        setIsLoading(false);
        return;
      }

      if (cleanMobile.length !== 10) {
        setError('Please enter a valid 10-digit mobile number');
        setIsLoading(false);
        return;
      }

      if (pinString.length !== 4) {
        setError('Please set a 4-digit security PIN');
        setIsLoading(false);
        return;
      }

      // Check if user already exists
      const existing = await findUserInFirebase(cleanMobile);
      if (existing) {
        setError(`Mobile number +91 ${cleanMobile} is already registered (${existing.name}). Please Sign In.`);
        setIsLoading(false);
        return;
      }

      const newUser: UserSession = {
        uid: `user-${cleanMobile}`,
        name: cleanName,
        mobile: cleanMobile,
        pin: pinString,
        role: role,
        rememberMe: true,
      };

      await saveStoredUser(newUser);
      setSuccessMsg(`Account created successfully for ${newUser.name}!`);

      setTimeout(() => {
        onLoginSuccess(newUser);
        setIsLoading(false);
      }, 400);

    } catch (err) {
      console.error('Registration error', err);
      setError('Failed to create account. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-sky-100 dark:border-slate-800 overflow-hidden">
        
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 p-5 text-center relative">
          <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center mx-auto mb-2 text-white shadow-inner">
            <Droplets className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-black tracking-tight text-white">Aqua Services</h2>
          <p className="text-[11px] text-sky-200/90 font-semibold mt-0.5">
            {authMode === 'login' ? 'Stock Management & Service Register' : 'Create New Account'}
          </p>

          {/* Tab Switcher */}
          <div className="flex bg-black/20 p-1 rounded-xl mt-3 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setError('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-1.5 rounded-lg transition ${
                authMode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-white/80 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setError('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-1.5 rounded-lg transition ${
                authMode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-white/80 hover:text-white'
              }`}
            >
              Register
            </button>
          </div>
        </div>

        {/* Quick Demo Accounts Chips */}
        {authMode === 'login' && (
          <div className="px-5 pt-3.5 pb-1 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Quick Demo Accounts:</span>
            </div>
            <div className="flex gap-2">
              {DEFAULT_USERS.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => handleQuickSelect(u)}
                  className={`flex-1 p-2 rounded-xl border text-left transition text-xs ${
                    mobile === u.mobile
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-sky-300'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span className="truncate">{u.name}</span>
                    <span className={`px-1 py-0.2 rounded text-[9px] font-extrabold ${
                      u.role === 'Admin' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                    }`}>
                      {u.role}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    PIN: {u.pin}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Form Body */}
        <form onSubmit={authMode === 'login' ? handleLoginSubmit : handleRegisterSubmit} className="p-5 space-y-3.5">
          
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-center gap-2 border border-rose-200 dark:border-rose-800/40">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2 border border-emerald-200 dark:border-emerald-800">
              <CheckSquare className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Registration specific fields: Name & Role */}
          {authMode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Account Role
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('Admin')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
                      role === 'Admin'
                        ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('Staff')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
                      role === 'Staff'
                        ? 'bg-sky-600 text-white border-sky-700 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Staff</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Auto-detected Firebase User Banner for Login */}
          {authMode === 'login' && isSearchingUser ? (
            <div className="p-2 bg-sky-50 dark:bg-sky-950/30 rounded-xl flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
              <span>Checking Firebase database...</span>
            </div>
          ) : authMode === 'login' && detectedUser ? (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-2.5 animate-in fade-in">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 font-bold">
                {detectedUser.role === 'Admin' ? <ShieldCheck className="w-4 h-4 text-amber-300" /> : <UserCheck className="w-4 h-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase ${
                    detectedUser.role === 'Admin' ? 'bg-amber-400 text-amber-950' : 'bg-sky-200 text-sky-950'
                  }`}>
                    {detectedUser.role}
                  </span>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">Firebase Verified</span>
                </div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                  {detectedUser.name}
                </div>
              </div>
            </div>
          ) : null}

          {/* Mobile Number Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Mobile Number
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400 border-r border-slate-200 dark:border-slate-700 pr-2">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                autoComplete="tel"
                placeholder="10-digit mobile number"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full pl-14 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm font-bold tracking-wider focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          {/* 4 Digit PIN Input */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {authMode === 'login' ? '4-Digit Security PIN' : 'Create 4-Digit PIN'}
              </label>
            </div>
            
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((idx) => (
                <input
                  key={idx}
                  id={`pin-input-${idx}`}
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  autoComplete="current-password"
                  value={pin[idx]}
                  onChange={(e) => handlePinChange(idx, e.target.value)}
                  onKeyDown={(e) => handlePinKeyDown(idx, e)}
                  onPaste={handlePinPaste}
                  className="w-full h-12 text-center text-xl font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100 shadow-inner"
                />
              ))}
            </div>
          </div>

          {/* Keep me signed in */}
          {authMode === 'login' && (
            <div className="flex items-center justify-between pt-0.5">
              <label
                onClick={() => setRememberMe(!rememberMe)}
                className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 cursor-pointer select-none"
              >
                {rememberMe ? (
                  <CheckSquare className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>Keep me signed in on this device</span>
              </label>
            </div>
          )}

          {/* Action Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 px-4 bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white font-extrabold text-sm rounded-xl shadow-md shadow-sky-600/20 active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : authMode === 'login' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            <span>{authMode === 'login' ? 'Sign In' : 'Create Account & Sign In'}</span>
          </button>

          {/* Switch Prompt */}
          <div className="pt-2 text-center">
            {authMode === 'login' ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="font-bold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Register New Account
                </button>
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="font-bold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Sign In
                </button>
              </p>
            )}
          </div>

        </form>

      </div>
    </div>
  );
};
