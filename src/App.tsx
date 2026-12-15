import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  onSnapshot, 
  setDoc, 
  doc, 
  updateDoc, 
  deleteDoc, 
  query, 
  orderBy, 
  getDocs 
} from 'firebase/firestore';
import { 
  db, 
  handleFirestoreError, 
  OperationType, 
  getLocalProducts, 
  saveLocalProducts, 
  getLocalHistory, 
  saveLocalHistory, 
  getLocalAttendance,
  saveLocalAttendance,
  getLocalLeaves,
  saveLocalLeaves,
  getLocalCustomers,
  saveLocalCustomers,
  getLocalStaffLocations,
  saveLocalStaffLocations,
  testFirestoreConnection 
} from './firebase';
import { Product, StockMovement, UserSession, InventoryStats, Category, DEFAULT_CATEGORIES, MovementType, MovementReason, AttendanceRecord, StaffLocationData, GPSLocation, LeaveRecord, LeaveType, LeaveStatus, CustomerRecord } from './types';
import { INITIAL_PRODUCTS } from './data/initialProducts';
import { Header } from './components/Header';
import { BottomNav, TabType } from './components/BottomNav';
import { Dashboard } from './components/Dashboard';
import { StockList } from './components/StockList';
import { StockMovementModal, StockMovementBatchData } from './components/StockMovementModal';
import { AddProductModal } from './components/AddProductModal';
import { HistoryLog } from './components/HistoryLog';
import { ProfileView } from './components/ProfileView';
import { LoginModal, isDummyStaff } from './components/LoginModal';
import { AttendanceView } from './components/AttendanceView';
import { CustomerDirectoryView } from './components/CustomerDirectoryView';


// Helper to remove undefined properties before saving to Firestore
function cleanForFirestore<T extends Record<string, any>>(obj: T): T {
  const cleaned: any = {};
  Object.keys(obj).forEach((key) => {
    const val = obj[key];
    if (val !== undefined) {
      if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
        cleaned[key] = cleanForFirestore(val);
      } else {
        cleaned[key] = val;
      }
    }
  });
  return cleaned as T;
}

const USER_SESSION_KEY = 'aquastock_user_session_v1';
const DARK_MODE_KEY = 'aquastock_dark_mode_v1';

export default function App() {
  // Authentication Session
  const [user, setUser] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem(USER_SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(!user);

  // App Theme
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Navigation State
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<Category | undefined>(undefined);
  const [selectedLowStockFilter, setSelectedLowStockFilter] = useState<boolean>(false);

  // Data States
  const [products, setProducts] = useState<Product[]>(() => getLocalProducts());
  const [history, setHistory] = useState<StockMovement[]>(() => getLocalHistory());
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(() => getLocalAttendance());
  const [leaveRecords, setLeaveRecords] = useState<LeaveRecord[]>(() => getLocalLeaves());
  const [customers, setCustomers] = useState<CustomerRecord[]>(() => getLocalCustomers());
  const [staffLocations, setStaffLocations] = useState<StaffLocationData[]>(() => Object.values(getLocalStaffLocations()));
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Categories State
  const CATEGORIES_KEY = 'aquastock_categories_v2';
  const [categories, setCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(CATEGORIES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_CATEGORIES;
  });

  const handleAddCategory = (newCatName: string): boolean => {
    const trimmed = newCatName.trim();
    if (!trimmed) return false;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      alert(`Category "${trimmed}" already exists.`);
      return false;
    }

    const pin = window.prompt(`Enter Security PIN (1234) to add category "${trimmed}":`);
    if (pin === null) return false;

    if (pin.trim() !== '1234') {
      alert('Incorrect Security PIN! Use PIN: 1234');
      return false;
    }

    const updated = [...categories, trimmed];
    setCategories(updated);
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.warn('LocalStorage error saving categories:', err);
    }
    return true;
  };

  const handleDeleteCategory = (catToDelete: string): boolean => {
    if (categories.length <= 1) {
      alert('At least one category must remain in the stock catalog.');
      return false;
    }

    const associatedProducts = products.filter((p) => p.category === catToDelete);
    const associatedCount = associatedProducts.length;

    let promptMsg = `Enter Security PIN (1234) to delete category "${catToDelete}":`;
    if (associatedCount > 0) {
      promptMsg = `Category "${catToDelete}" has ${associatedCount} product(s).\nDeleting this category will also remove these ${associatedCount} product(s).\n\nEnter Security PIN (1234) to proceed:`;
    }

    const pin = window.prompt(promptMsg);
    if (pin === null) return false;

    if (pin.trim() !== '1234') {
      alert('Incorrect Security PIN! Use PIN: 1234');
      return false;
    }

    // Delete associated products if any
    if (associatedCount > 0) {
      const remainingProducts = products.filter((p) => p.category !== catToDelete);
      setProducts(remainingProducts);
      saveLocalProducts(remainingProducts);

      associatedProducts.forEach(async (p) => {
        try {
          await deleteDoc(doc(db, 'products', p.id));
        } catch (err) {
          console.warn('Error deleting associated product from Firestore:', err);
        }
      });
    }

    const updated = categories.filter((c) => c !== catToDelete);
    setCategories(updated);
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.warn('LocalStorage error deleting category:', err);
    }

    if (selectedCategoryFilter === catToDelete) {
      setSelectedCategoryFilter(undefined);
    }
    return true;
  };


  // Modals
  const [movementModal, setMovementModal] = useState<{
    isOpen: boolean;
    type: MovementType;
    product: Product | null;
  }>({
    isOpen: false,
    type: 'IN',
    product: null,
  });

  const [addProductModal, setAddProductModal] = useState<{
    isOpen: boolean;
    productToEdit: Product | null;
  }>({
    isOpen: false,
    productToEdit: null,
  });

  // Persist Theme Changes
  useEffect(() => {
    try {
      localStorage.setItem(DARK_MODE_KEY, String(darkMode));
      if (darkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {
      console.error('Failed to save dark mode setting', e);
    }
  }, [darkMode]);

  // Seed initial products and history to Firestore if cloud database is empty
  const seedInitialDataToFirestore = async () => {
    try {
      setIsSyncing(true);
      for (const p of INITIAL_PRODUCTS) {
        await setDoc(doc(db, 'products', p.id), cleanForFirestore(p), { merge: true });
      }
      
      const local = getLocalHistory();
      if (local && local.length > 0) {
        for (const item of local) {
          await setDoc(doc(db, 'stock_history', item.id), cleanForFirestore(item), { merge: true });
        }
      } else {
        const sampleMovement: StockMovement = {
          id: `mov-${Date.now()}`,
          productId: INITIAL_PRODUCTS[0].id,
          productName: INITIAL_PRODUCTS[0].name,
          category: INITIAL_PRODUCTS[0].category,
          brand: INITIAL_PRODUCTS[0].brand,
          unit: INITIAL_PRODUCTS[0].unit,
          type: 'IN',
          quantity: INITIAL_PRODUCTS[0].quantity,
          previousQty: 0,
          newQty: INITIAL_PRODUCTS[0].quantity,
          reason: 'New Stock Purchase',
          referenceNo: 'INV-2026-001',
          notes: 'Initial Aqua Services Stock catalog import',
          userName: user?.name || 'Birender Kumar',
          userMobile: user?.mobile || '9315871272',
          userRole: user?.role || 'Admin',
          timestamp: new Date().toISOString(),
        };
        await setDoc(doc(db, 'stock_history', sampleMovement.id), cleanForFirestore(sampleMovement), { merge: true });
        setHistory([sampleMovement]);
        saveLocalHistory([sampleMovement]);
      }
      setIsSyncing(false);
    } catch (err) {
      setIsSyncing(false);
      console.warn('Error seeding initial data to Firestore:', err);
    }
  };

  // Real-time Firestore Listeners
  useEffect(() => {
    setIsSyncing(true);

    // Test connectivity
    testFirestoreConnection().then(connected => {
      setIsOnline(connected);
    });

    // 1. Subscribe to Products
    const productsRef = collection(db, 'products');
    const unsubProducts = onSnapshot(
      productsRef,
      (snapshot) => {
        setIsSyncing(false);
        if (!snapshot.empty) {
          const list: Product[] = [];
          snapshot.forEach((doc) => {
            list.push({ id: doc.id, ...doc.data() } as Product);
          });
          setProducts(list);
          saveLocalProducts(list);
        } else {
          // Seed if Firestore collection is blank
          seedInitialDataToFirestore();
        }
      },
      (error) => {
        setIsSyncing(false);
        handleFirestoreError(error, OperationType.GET, 'products');
      }
    );

    // 2. Subscribe to Stock Movement History
    const historyRef = collection(db, 'stock_history');
    
    const unsubHistory = onSnapshot(
      historyRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const logs: StockMovement[] = [];
          snapshot.forEach((doc) => {
            logs.push({ id: doc.id, ...doc.data() } as StockMovement);
          });
          logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          setHistory(logs);
          saveLocalHistory(logs);
        } else {
          const local = getLocalHistory();
          if (local && local.length > 0) {
            setHistory(local);
            // Upload local stock movements to Firestore
            local.forEach(async (item) => {
              try {
                await setDoc(doc(db, 'stock_history', item.id), cleanForFirestore(item), { merge: true });
              } catch (e) {
                console.warn('Error uploading history log to Firebase', e);
              }
            });
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'stock_history');
        const local = getLocalHistory();
        if (local && local.length > 0) {
          setHistory(local);
        }
      }
    );

    // 3. Subscribe to Attendance Records
    const attendanceRef = collection(db, 'attendance');
    const unsubAttendance = onSnapshot(
      attendanceRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const records: AttendanceRecord[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as AttendanceRecord;
            if (data && isDummyStaff(data.userName, data.userMobile)) {
              deleteDoc(docSnap.ref).catch(() => {});
              return;
            }
            records.push({ id: docSnap.id, ...data } as AttendanceRecord);
          });
          records.sort((a, b) => new Date(b.punchInTime || 0).getTime() - new Date(a.punchInTime || 0).getTime());
          setAttendanceRecords(records);
          saveLocalAttendance(records);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'attendance');
      }
    );

    // 4. Subscribe to Leave Applications
    const leavesRef = collection(db, 'leaves');
    const unsubLeaves = onSnapshot(
      leavesRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list: LeaveRecord[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as LeaveRecord;
            if (data && isDummyStaff(data.userName, data.userMobile)) {
              deleteDoc(docSnap.ref).catch(() => {});
              return;
            }
            list.push({ id: docSnap.id, ...data } as LeaveRecord);
          });
          list.sort((a, b) => new Date(b.appliedAt || 0).getTime() - new Date(a.appliedAt || 0).getTime());
          setLeaveRecords(list);
          saveLocalLeaves(list);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'leaves');
      }
    );

    // 5. Subscribe to Staff Live 24/7 Locations
    const locationsRef = collection(db, 'staff_locations');
    const unsubLocations = onSnapshot(
      locationsRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const map: Record<string, StaffLocationData> = {};
          snapshot.forEach((docSnap) => {
            const loc = docSnap.data() as StaffLocationData;
            if (loc && isDummyStaff(loc.userName, loc.userMobile)) {
              deleteDoc(docSnap.ref).catch(() => {});
              return;
            }
            map[docSnap.id] = loc;
          });
          
          // Deduplicate by Name/Mobile - Keep 1 latest location per staff member
          const cleanMap = new Map<string, StaffLocationData>();
          Object.values(map).forEach((loc) => {
            if (!loc || isDummyStaff(loc.userName, loc.userMobile)) return;
            const key = (loc.userName || '').trim().toLowerCase() || (loc.userMobile || '').replace(/\D/g, '').slice(-10) || loc.userUid;
            if (!key) return;
            const existing = cleanMap.get(key);
            if (!existing || new Date(loc.lastUpdated || 0).getTime() > new Date(existing.lastUpdated || 0).getTime()) {
              cleanMap.set(key, loc);
            }
          });
          const deduplicated = Array.from(cleanMap.values()).sort(
            (a, b) => new Date(b.lastUpdated || 0).getTime() - new Date(a.lastUpdated || 0).getTime()
          );
          
          setStaffLocations(deduplicated);
          saveLocalStaffLocations(map);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'staff_locations');
      }
    );

    // 6. Subscribe to Customers Directory
    const customersRef = collection(db, 'customers');
    const unsubCustomers = onSnapshot(
      customersRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const list: CustomerRecord[] = [];
          snapshot.forEach((doc) => {
            list.push({ id: doc.id, ...doc.data() } as CustomerRecord);
          });
          list.sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
          setCustomers(list);
          saveLocalCustomers(list);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'customers');
      }
    );

    return () => {
      unsubProducts();
      unsubHistory();
      unsubAttendance();
      unsubLeaves();
      unsubLocations();
      unsubCustomers();
    };
  }, []);

  // Inventory Statistics
  const stats: InventoryStats = useMemo(() => {
    const totalProducts = products.length;
    let totalQuantity = 0;
    let totalPurchaseValue = 0;
    let totalSellingValue = 0;
    let lowStockCount = 0;

    products.forEach((p) => {
      totalQuantity += p.quantity;
      totalPurchaseValue += p.purchasePrice * p.quantity;
      totalSellingValue += p.sellingPrice * p.quantity;
      if (p.quantity <= p.lowStockThreshold) {
        lowStockCount++;
      }
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayMovementsCount = history.filter((h) => h.timestamp.startsWith(todayStr)).length;

    return {
      totalProducts,
      totalQuantity,
      totalPurchaseValue,
      totalSellingValue,
      lowStockCount,
      todayMovementsCount,
    };
  }, [products, history]);

  // Handle User Login
  const handleLoginSuccess = (loggedInUser: UserSession) => {
    setUser(loggedInUser);
    setIsLoginModalOpen(false);
    if (loggedInUser.rememberMe) {
      try {
        localStorage.setItem(USER_SESSION_KEY, JSON.stringify(loggedInUser));
      } catch (e) {
        console.error('Failed to save session', e);
      }
    }
  };

  // Handle Logout
  const handleLogout = () => {
    setUser(null);
    try {
      localStorage.removeItem(USER_SESSION_KEY);
    } catch (e) {
      console.error('Failed to remove session', e);
    }
    setIsLoginModalOpen(true);
  };

  // Handle Stock Movement (Stock IN or Stock OUT)
  const handleStockMovementSubmit = async (data: StockMovementBatchData) => {
    // Admin check for Stock IN
    if (data.type === 'IN' && user?.role !== 'Admin') {
      alert('Unauthorized: Stock IN inventory can only be logged by an Admin.');
      return;
    }

    if (!data.items || data.items.length === 0) return;

    const timestamp = new Date().toISOString();
    const sharedRef = data.referenceNo || (data.items.length > 1 ? `JOB-${Date.now().toString().slice(-6)}` : undefined);

    let updatedProductsList = [...products];
    const newMovementLogs: StockMovement[] = [];

    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      const targetProduct = updatedProductsList.find((p) => p.id === item.productId);
      if (!targetProduct) continue;

      const previousQty = targetProduct.quantity;
      const newQty = data.type === 'IN' ? previousQty + item.quantity : previousQty - item.quantity;

      const updatedProduct: Product = {
        ...targetProduct,
        quantity: newQty,
        updatedAt: timestamp,
      };

      updatedProductsList = updatedProductsList.map((p) => (p.id === targetProduct.id ? updatedProduct : p));

      const logId = `mov-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`;
      const logEntry: StockMovement = {
        id: logId,
        productId: targetProduct.id,
        productName: targetProduct.name,
        category: targetProduct.category,
        brand: targetProduct.brand,
        unit: targetProduct.unit,
        type: data.type,
        quantity: item.quantity,
        previousQty,
        newQty,
        reason: data.reason,
        referenceNo: sharedRef,
        notes: data.notes,
        userName: user?.name || 'Staff User',
        userMobile: user?.mobile || '9876543210',
        userRole: user?.role || 'Staff',
        timestamp,

        // Customer & Service details for Stock OUT
        serviceDone: data.serviceDone,
        customerName: data.customerName,
        customerAddress: data.customerAddress,
        customerPhone: data.customerPhone,
        customerLocation: data.customerLocation,
        paymentStatus: data.paymentStatus,
        // Assign the payment details to the first log item
        amountCollected: i === 0 ? (data.amountCollected || 0) : 0,
        amountPaid: i === 0 ? (data.amountPaid !== undefined ? data.amountPaid : data.amountCollected || 0) : 0,
        balanceAmount: i === 0 ? (data.balanceAmount !== undefined ? data.balanceAmount : 0) : 0,
      };

      newMovementLogs.push(logEntry);
    }

    // Save or update Customer Location Record for Stock OUT
    if (data.type === 'OUT' && data.customerName && data.customerPhone) {
      const custPhone = data.customerPhone.replace(/\D/g, '');
      const custId = `cust-${custPhone || Date.now()}`;
      const existingCust = customers.find(c => c.id === custId || c.phone === data.customerPhone);

      const firstItemName = data.items.length > 0
        ? (updatedProductsList.find(p => p.id === data.items[0].productId)?.name || 'Water Purifier Service')
        : 'Water Purifier Service';

      const customerRecord: CustomerRecord = {
        id: custId,
        name: data.customerName,
        phone: data.customerPhone,
        address: data.customerAddress || 'Customer Address',
        location: data.customerLocation || existingCust?.location,
        lastServiceOrProduct: `${data.serviceDone || 'Service'} (${firstItemName})`,
        lastVisitDate: timestamp,
        totalVisits: (existingCust?.totalVisits || 0) + 1,
        totalSpent: (existingCust?.totalSpent || 0) + (data.amountCollected || 0),
        notes: existingCust?.notes,
        amcStartDate: existingCust?.amcStartDate,
        amcEndDate: existingCust?.amcEndDate,
        amcAmountPaid: existingCust?.amcAmountPaid,
        amcBalance: existingCust?.amcBalance,
        amcStatus: existingCust?.amcStatus,
        createdAt: existingCust?.createdAt || timestamp,
        updatedAt: timestamp,
        createdBy: user?.name,
      };

      const newCustomersList = [customerRecord, ...customers.filter(c => c.id !== custId)];
      setCustomers(newCustomersList);
      saveLocalCustomers(newCustomersList);

      try {
        await setDoc(doc(db, 'customers', custId), cleanForFirestore(customerRecord));
      } catch (err) {
        console.error('Error saving customer location record', err);
      }
    }

    // Optimistic state update
    const updatedHistoryList = [...newMovementLogs, ...history];

    setProducts(updatedProductsList);
    setHistory(updatedHistoryList);
    saveLocalProducts(updatedProductsList);
    saveLocalHistory(updatedHistoryList);

    // Sync to Firestore
    for (const log of newMovementLogs) {
      try {
        await setDoc(doc(db, 'products', log.productId), {
          quantity: log.newQty,
          updatedAt: timestamp,
        }, { merge: true });
      } catch (prodErr) {
        console.warn('Error updating product qty in Firestore:', prodErr);
      }

      try {
        await setDoc(doc(db, 'stock_history', log.id), cleanForFirestore(log), { merge: true });
      } catch (histErr) {
        handleFirestoreError(histErr, OperationType.WRITE, `stock_history/${log.id}`);
      }
    }
  };

  // Handle Add / Edit Product
  const handleSaveProduct = async (
    productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
    editId?: string
  ) => {
    const now = new Date().toISOString();

    if (editId) {
      // Edit
      const existing = products.find((p) => p.id === editId);
      if (!existing) return;

      const updated: Product = {
        ...existing,
        ...productData,
        updatedAt: now,
      };

      const newList = products.map((p) => (p.id === editId ? updated : p));
      setProducts(newList);
      saveLocalProducts(newList);

      try {
        await setDoc(doc(db, 'products', editId), updated);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${editId}`);
      }
    } else {
      // Create New
      const newProd: Product = {
        ...productData,
        id: `prod-${Date.now()}`,
        createdAt: now,
        updatedAt: now,
      };

      const newList = [newProd, ...products];
      setProducts(newList);
      saveLocalProducts(newList);

      try {
        await setDoc(doc(db, 'products', newProd.id), newProd);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${newProd.id}`);
      }
    }
  };

  // Handle Delete Product
  const handleDeleteProduct = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    const prodName = target ? target.name : 'this item';

    const pin = window.prompt(`Enter Security PIN (1234) to delete "${prodName}":`);
    if (pin === null) return;

    if (pin.trim() !== '1234') {
      alert('Incorrect Security PIN! Use PIN: 1234');
      return;
    }

    const newList = products.filter((p) => p.id !== productId);
    setProducts(newList);
    saveLocalProducts(newList);

    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  };

  // Navigation helpers
  const handleNavigateToStock = (categoryFilter?: Category, lowStockOnly = false) => {
    setSelectedCategoryFilter(categoryFilter);
    setSelectedLowStockFilter(lowStockOnly);
    setActiveTab('inventory');
  };

  // Admin Mark Attendance Date-Wise for staff
  const handleMarkAttendance = async (
    staff: UserSession,
    dateStr: string,
    status: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE',
    notes?: string
  ) => {
    if (!user) return;
    const nowIso = new Date().toISOString();
    const recordId = `att-${staff.uid}-${dateStr}`;

    const existingRec = attendanceRecords.find(
      (r) => r.userUid === staff.uid && r.date === dateStr
    );

    const attRecord: AttendanceRecord = {
      id: recordId,
      userUid: staff.uid,
      userName: staff.name,
      userMobile: staff.mobile,
      userRole: staff.role,
      date: dateStr,
      status,
      markedBy: user.name,
      workNote: notes || existingRec?.workNote || `Marked ${status} by Admin ${user.name}`,
    };

    const updatedList = [
      attRecord,
      ...attendanceRecords.filter((r) => r.id !== recordId && !(r.userUid === staff.uid && r.date === dateStr))
    ];

    setAttendanceRecords(updatedList);
    saveLocalAttendance(updatedList);

    try {
      await setDoc(doc(db, 'attendance', recordId), attRecord);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `attendance/${recordId}`);
    }
  };

  // Handle Attendance Punch IN
  const handlePunchIn = async (location: GPSLocation, note?: string) => {
    if (!user) return;
    const nowIso = new Date().toISOString();
    const todayStr = nowIso.split('T')[0];

    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}`,
      userUid: user.uid,
      userName: user.name,
      userMobile: user.mobile,
      userRole: user.role,
      date: todayStr,
      punchInTime: nowIso,
      punchInLocation: location,
      status: 'PUNCHED_IN',
      workNote: note,
    };

    const updatedList = [newRecord, ...attendanceRecords];
    setAttendanceRecords(updatedList);
    saveLocalAttendance(updatedList);

    try {
      await setDoc(doc(db, 'attendance', newRecord.id), newRecord);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `attendance/${newRecord.id}`);
    }

    // Update staff live location
    const locData: StaffLocationData = {
      userUid: user.uid,
      userName: user.name,
      userMobile: user.mobile,
      userRole: user.role,
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      address: location.address,
      lastUpdated: nowIso,
      isPunchedIn: true,
    };

    const newLocations = staffLocations.filter((s) => s.userUid !== user.uid);
    newLocations.push(locData);
    setStaffLocations(newLocations);

    try {
      await setDoc(doc(db, 'staff_locations', user.uid), locData);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staff_locations/${user.uid}`);
    }
  };

  // Handle Attendance Punch OUT
  const handlePunchOut = async (location: GPSLocation, note?: string) => {
    if (!user) return;
    const nowIso = new Date().toISOString();
    const todayStr = nowIso.split('T')[0];

    const activeRec = attendanceRecords.find(
      (r) => r.userUid === user.uid && r.date === todayStr && r.status === 'PUNCHED_IN'
    );

    if (activeRec) {
      const updatedRec: AttendanceRecord = {
        ...activeRec,
        punchOutTime: nowIso,
        punchOutLocation: location,
        status: 'PUNCHED_OUT',
        workNote: note ? (activeRec.workNote ? `${activeRec.workNote} | Out: ${note}` : note) : activeRec.workNote,
      };

      const updatedList = attendanceRecords.map((r) => (r.id === activeRec.id ? updatedRec : r));
      setAttendanceRecords(updatedList);
      saveLocalAttendance(updatedList);

      try {
        await updateDoc(doc(db, 'attendance', activeRec.id), {
          punchOutTime: nowIso,
          punchOutLocation: location,
          status: 'PUNCHED_OUT',
          workNote: updatedRec.workNote || '',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `attendance/${activeRec.id}`);
      }
    }

    // Update staff location status
    const locData: StaffLocationData = {
      userUid: user.uid,
      userName: user.name,
      userMobile: user.mobile,
      userRole: user.role,
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      address: location.address,
      lastUpdated: nowIso,
      isPunchedIn: false,
    };

    const newLocations = staffLocations.filter((s) => s.userUid !== user.uid);
    newLocations.push(locData);
    setStaffLocations(newLocations);

    try {
      await setDoc(doc(db, 'staff_locations', user.uid), locData);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staff_locations/${user.uid}`);
    }
  };

  // Handle Apply Leave
  const handleApplyLeave = async (startDate: string, endDate: string, leaveType: LeaveType, reason: string) => {
    if (!user) return;
    const nowIso = new Date().toISOString();

    const newLeave: LeaveRecord = {
      id: `leave-${Date.now()}`,
      userUid: user.uid,
      userName: user.name,
      userMobile: user.mobile,
      userRole: user.role,
      startDate,
      endDate,
      leaveType,
      reason,
      status: 'PENDING',
      appliedAt: nowIso,
    };

    const updatedList = [newLeave, ...leaveRecords];
    setLeaveRecords(updatedList);
    saveLocalLeaves(updatedList);

    try {
      await setDoc(doc(db, 'leaves', newLeave.id), newLeave);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `leaves/${newLeave.id}`);
    }
  };

  // Handle Approve Leave (Admin)
  const handleApproveLeave = async (leaveId: string) => {
    if (!user) return;

    const updatedList = leaveRecords.map((l) =>
      l.id === leaveId ? { ...l, status: 'APPROVED' as LeaveStatus, approvedBy: user.name } : l
    );
    setLeaveRecords(updatedList);
    saveLocalLeaves(updatedList);

    try {
      await updateDoc(doc(db, 'leaves', leaveId), {
        status: 'APPROVED',
        approvedBy: user.name,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leaves/${leaveId}`);
    }
  };

  // Handle Reject Leave (Admin)
  const handleRejectLeave = async (leaveId: string) => {
    if (!user) return;

    const updatedList = leaveRecords.map((l) =>
      l.id === leaveId ? { ...l, status: 'REJECTED' as LeaveStatus, approvedBy: user.name } : l
    );
    setLeaveRecords(updatedList);
    saveLocalLeaves(updatedList);

    try {
      await updateDoc(doc(db, 'leaves', leaveId), {
        status: 'REJECTED',
        approvedBy: user.name,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leaves/${leaveId}`);
    }
  };

  // Handle Add Customer manually
  const handleAddCustomer = async (custData: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const id = `cust-${custData.phone.replace(/\D/g, '') || Date.now()}`;

    const newCust: CustomerRecord = {
      id,

      name: custData.name || "",
      phone: custData.phone || "",
      address: custData.address || "",
      location: custData.location,

      lastServiceOrProduct: custData.lastServiceOrProduct || "",
      lastVisitDate: custData.lastVisitDate || now,

      totalVisits: custData.totalVisits || 0,
      totalSpent: custData.totalSpent || 0,

      notes: custData.notes || "",

      amcStartDate: custData.amcStartDate || "",
      amcEndDate: custData.amcEndDate || "",
      amcAmountPaid: custData.amcAmountPaid || 0,
      amcBalance: custData.amcBalance || 0,
      amcStatus: custData.amcStatus || "NO_AMC",

      createdBy: custData.createdBy || "",
      createdAt: now,
      updatedAt: now,
    };

    const updated = [newCust, ...customers.filter((c) => c.id !== id)];

    setCustomers(updated);
    saveLocalCustomers(updated);

    try {
      await setDoc(doc(db, "customers", id), newCust);
      console.log("Customer Firebase Saved");
    } catch (err) {
      console.error("Customer Firebase save failed:", err);
      handleFirestoreError(err, OperationType.WRITE, `customers/${id}`);
    }
  };

  // Handle Update Customer
  const handleUpdateCustomer = async (id: string, updates: Partial<CustomerRecord>) => {
    const now = new Date().toISOString();
    const existing = customers.find((c) => c.id === id);
    if (!existing) return;

    const updatedCust: CustomerRecord = {
      ...existing,
      ...updates,
      updatedAt: now,
    };

    const updatedList = customers.map((c) => (c.id === id ? updatedCust : c));
    setCustomers(updatedList);
    saveLocalCustomers(updatedList);

    try {
      await setDoc(doc(db, 'customers', id), updatedCust);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${id}`);
    }
  };

  // Global Automatic Background Location Tracker for logged-in Staff
  useEffect(() => {
    if (!user || !navigator.geolocation) return;

    const updateGpsPosition = async (pos: GeolocationPosition) => {
      const { latitude, longitude, accuracy } = pos.coords;
      let address = `Lat: ${latitude.toFixed(5)}, Long: ${longitude.toFixed(5)}`;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`);
        if (res.ok) {
          const data = await res.json();
          if (data.display_name) {
            address = data.display_name.split(',').slice(0, 3).join(',');
          }
        }
      } catch {
        // ignore fallback
      }

      const gpsData: GPSLocation = {
        latitude,
        longitude,
        accuracy: Math.round(accuracy),
        address,
        timestamp: new Date().toISOString(),
      };

      handleUpdateLocation(gpsData);
    };

    // Get immediate position
    navigator.geolocation.getCurrentPosition(
      updateGpsPosition,
      (err) => console.log('Auto GPS init notice:', err.message),
      { enableHighAccuracy: true, timeout: 15000 }
    );

    // Watch position continuously
    const watchId = navigator.geolocation.watchPosition(
      updateGpsPosition,
      (err) => console.warn('Auto GPS watch notice:', err.message),
      { enableHighAccuracy: true, timeout: 30000, maximumAge: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [user?.uid]);

  // Handle Continuous Location Ping
  const handleUpdateLocation = (location: GPSLocation) => {
    if (!user) return;

    const locData: StaffLocationData = {
      userUid: user.uid,
      userName: user.name,
      userMobile: user.mobile,
      userRole: user.role,
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      address: location.address,
      lastUpdated: new Date().toISOString(),
      isPunchedIn: true, // Auto active staff location
    };

    setDoc(doc(db, 'staff_locations', user.uid), locData).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 font-sans selection:bg-sky-500 selection:text-white">
      
      {/* Top Header - Shown on Dashboard (Home) and Profile (Account) */}
      {(activeTab === 'dashboard' || activeTab === 'profile') && (
        <Header
          user={user}
          isOnline={isOnline}
          isSyncing={isSyncing}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          onLogout={handleLogout}
          onOpenProfile={() => {
            if (!user) {
              setIsLoginModalOpen(true);
            } else {
              setActiveTab('profile');
            }
          }}
        />
      )}

      {/* Main View Container */}
      <main className="max-w-md mx-auto px-4 pt-4">
        {activeTab === 'dashboard' && (
          <Dashboard
            products={products}
            history={history}
            stats={stats}
            user={user}
            allCategories={categories}
            onNavigateToStock={handleNavigateToStock}
            onNavigateToAttendance={() => setActiveTab('attendance')}
            onNavigateToHistory={() => setActiveTab('history')}
            onQuickStockIn={(product) => {
              setMovementModal({ isOpen: true, type: 'IN', product: product || null });
            }}
            onQuickStockOut={(product) => {
              setMovementModal({ isOpen: true, type: 'OUT', product: product || null });
            }}
            onAddNewProduct={() => {
              setAddProductModal({ isOpen: true, productToEdit: null });
            }}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        )}

        {activeTab === 'inventory' && (
          <StockList
            products={products}
            user={user}
            allCategories={categories}
            initialCategory={selectedCategoryFilter}
            initialLowStockOnly={selectedLowStockFilter}
            onStockIn={(product) => {
              setMovementModal({ isOpen: true, type: 'IN', product });
            }}
            onStockOut={(product) => {
              setMovementModal({ isOpen: true, type: 'OUT', product });
            }}
            onEditProduct={(product) => {
              setAddProductModal({ isOpen: true, productToEdit: product });
            }}
            onDeleteProduct={handleDeleteProduct}
            onAddNewProduct={() => {
              setAddProductModal({ isOpen: true, productToEdit: null });
            }}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        )}

        {activeTab === 'customers' && (
          <CustomerDirectoryView
            user={user}
            customers={customers}
            history={history}
            onAddCustomer={handleAddCustomer}
            onUpdateCustomer={handleUpdateCustomer}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceView
            user={user}
            attendanceRecords={attendanceRecords}
            staffLocations={user?.role === "Admin" ? staffLocations : []}
            onMarkAttendance={handleMarkAttendance}
            onUpdateLocation={handleUpdateLocation}
            isOnline={isOnline}
            products={products}
            history={history}
          />
        )}

        {activeTab === 'history' && (
          <HistoryLog history={history} />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            isOnline={isOnline}
            onLogout={handleLogout}
            onSwitchUser={handleLoginSuccess}
            onSeedInitialData={seedInitialDataToFirestore}
          />
        )}
      </main>

      {/* Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onQuickStockIn={() => {
          if (user?.role !== 'Admin') {
            setMovementModal({ isOpen: true, type: 'OUT', product: null });
          } else {
            setMovementModal({ isOpen: true, type: 'IN', product: null });
          }
        }}
        onQuickStockOut={() => {
          setMovementModal({ isOpen: true, type: 'OUT', product: null });
        }}
        lowStockCount={stats.lowStockCount}
      />

      {/* Login Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* Stock IN / OUT Movement Modal */}
      <StockMovementModal
        isOpen={movementModal.isOpen}
        type={movementModal.type}
        selectedProduct={movementModal.product}
        products={products}
        user={user}
        onClose={() => setMovementModal({ ...movementModal, isOpen: false })}
        onSubmitMovement={handleStockMovementSubmit}
      />

      {/* Add / Edit Product Modal */}
      <AddProductModal
        isOpen={addProductModal.isOpen}
        productToEdit={addProductModal.productToEdit}
        allCategories={categories}
        onClose={() => setAddProductModal({ ...addProductModal, isOpen: false })}
        onSaveProduct={handleSaveProduct}
        onAddCategory={handleAddCategory}
      />

    </div>
  );
}
