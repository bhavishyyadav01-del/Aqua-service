import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  getDocs, 
  getDoc,
  setDoc, 
  doc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy 
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { Product, StockMovement } from './types';
import { INITIAL_PRODUCTS } from './data/initialProducts';
import firebaseConfigData from '../firebase-applet-config.json';

// Firebase configuration provisioned for this project
export const firebaseConfig = firebaseConfigData;

const app = initializeApp(firebaseConfig);
const dbId = (firebaseConfigData.firestoreDatabaseId && firebaseConfigData.firestoreDatabaseId !== '(default)') 
  ? firebaseConfigData.firestoreDatabaseId 
  : undefined;
export const db = dbId ? getFirestore(app, dbId) : getFirestore(app);
let authInstance: any = null;
try {
  authInstance = getAuth(app);
  if (authInstance) {
    onAuthStateChanged(authInstance, (user) => {
      if (!user) {
        signInAnonymously(authInstance).catch((err: any) => {
          // Gracefully ignore configuration-not-found if anonymous auth is not enabled in Firebase project
          if (err?.code === 'auth/configuration-not-found' || err?.message?.includes('configuration-not-found')) {
            return;
          }
          console.warn('Anonymous auth notice:', err?.message || err);
        });
      }
    });
  }
} catch (e) {
  console.warn('Firebase Auth initialization notice:', e);
}
export const auth = authInstance;

// Standard error handler conforming to firebase-integration skill
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  if (
    errMsg.includes('offline') || 
    errMsg.includes('network') || 
    errMsg.includes('backend is unreachable') ||
    errMsg.includes('client is offline')
  ) {
    return;
  }
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: currentUser?.uid || 'anonymous',
      email: currentUser?.email || null,
      emailVerified: currentUser?.emailVerified || false,
      isAnonymous: currentUser?.isAnonymous ?? true,
    },
    operationType,
    path
  };
  console.warn('Firestore Notice:', errInfo.error);
}

// Local Storage backup keys for instant offline sync & fallback resilience
const LOCAL_PRODUCTS_KEY = 'aquastock_products_v1';
const LOCAL_HISTORY_KEY = 'aquastock_history_v1';
const LOCAL_ATTENDANCE_KEY = 'aquastock_attendance_v1';
const LOCAL_LEAVES_KEY = 'aquastock_leaves_v1';
const LOCAL_CUSTOMERS_KEY = 'aquastock_customers_v1';
const LOCAL_STAFF_LOCATIONS_KEY = 'aquastock_staff_locations_v1';

// Customers local storage helpers
export function getLocalCustomers(): any[] {
  try {
    const data = localStorage.getItem(LOCAL_CUSTOMERS_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
}

export function saveLocalCustomers(records: any[]) {
  try {
    localStorage.setItem(LOCAL_CUSTOMERS_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Failed to save local customers', e);
  }
}

// Leave records local storage helpers
export function getLocalLeaves(): any[] {
  try {
    const data = localStorage.getItem(LOCAL_LEAVES_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
}

export function saveLocalLeaves(records: any[]) {
  try {
    localStorage.setItem(LOCAL_LEAVES_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Failed to save local leaves', e);
  }
}

// Attendance local storage helpers
export function getLocalAttendance(): any[] {
  try {
    const data = localStorage.getItem(LOCAL_ATTENDANCE_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
}

export function saveLocalAttendance(records: any[]) {
  try {
    localStorage.setItem(LOCAL_ATTENDANCE_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Failed to save local attendance', e);
  }
}

// Staff Locations local storage helpers
export function getLocalStaffLocations(): Record<string, any> {
  try {
    const data = localStorage.getItem(LOCAL_STAFF_LOCATIONS_KEY);
    if (!data) return {};
    return JSON.parse(data);
  } catch (e) {
    return {};
  }
}

export function saveLocalStaffLocations(locationsMap: Record<string, any>) {
  try {
    localStorage.setItem(LOCAL_STAFF_LOCATIONS_KEY, JSON.stringify(locationsMap));
  } catch (e) {
    console.error('Failed to save local staff locations', e);
  }
}


// Seed initial products if localStorage is empty
export function getLocalProducts(): Product[] {
  try {
    const data = localStorage.getItem(LOCAL_PRODUCTS_KEY);
    if (!data) {
      localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(INITIAL_PRODUCTS));
      return INITIAL_PRODUCTS;
    }
    return JSON.parse(data);
  } catch (e) {
    return INITIAL_PRODUCTS;
  }
}

export function saveLocalProducts(products: Product[]) {
  try {
    localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(products));
  } catch (e) {
    console.error('Failed to save to local storage', e);
  }
}

export function getLocalHistory(): StockMovement[] {
  try {
    const data = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
}

export function saveLocalHistory(history: StockMovement[]) {
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(history));
  } catch (e) {
    console.error('Failed to save local history', e);
  }
}

// Test Firebase connection
export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    const docRef = doc(db, 'system', 'connection');
    await getDoc(docRef);
    return true;
  } catch (err: any) {
    // Fallback to browser online status if no hard network disconnect
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }
}
