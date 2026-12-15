export type Role = 'Admin' | 'Staff';

export interface UserSession {
  uid: string;
  mobile: string;
  name: string;
  role: Role;
  pin: string;
  rememberMe: boolean;
  updatedAt?: string;
}

export type Category = string;

export const DEFAULT_CATEGORIES: string[] = [
  'Water Purifiers',
  'Filters & Cartridges',
  'Membranes',
  'Pumps & Motors',
  'Fittings & Tubings',
  'Cabinets & Bodies',
  'UV & Electricals',
];

export type Unit = 'Pcs' | 'Sets' | 'Boxes' | 'Meters' | 'Kits' | 'Rolls';

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  quantity: number;
  unit: Unit;
  purchasePrice: number;
  sellingPrice: number;
  lowStockThreshold: number;
  sku?: string;
  location?: string;
  createdAt: string;
  updatedAt: string;
}

export type MovementType = 'IN' | 'OUT';

export type PaymentStatus = 
  | 'Paid Cash'
  | 'Paid Online (UPI)'
  | 'Partial / Balance Pending'
  | 'Warranty / Free Service';

export type MovementReason = 
  | 'New Stock Purchase'
  | 'Customer Sale'
  | 'Service Installation'
  | 'Filter Replacement'
  | 'Warranty Exchange'
  | 'Damaged / Expired'
  | 'Inventory Adjustment';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  category: Category;
  brand: string;
  unit: Unit;
  type: MovementType;
  quantity: number;
  previousQty: number;
  newQty: number;
  reason: MovementReason;
  referenceNo?: string; // Service Ticket / Invoice # / Job Card
  notes?: string;
  userName: string;
  userMobile: string;
  userRole: Role;
  timestamp: string; // ISO string

  // Customer & Service details for Stock OUT
  serviceDone?: string;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  customerLocation?: GPSLocation;
  paymentStatus?: PaymentStatus;
  amountCollected?: number; // Total Bill Amount
  amountPaid?: number; // Money Paid
  balanceAmount?: number; // Money Balance
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  address: string;
  location?: GPSLocation;
  lastServiceOrProduct?: string;
  lastVisitDate: string;
  totalVisits: number;
  totalSpent?: number;
  notes?: string;
  amcStartDate?: string;
  amcEndDate?: string;
  amcAmountPaid?: number;
  amcBalance?: number;
  amcStatus?: 'ACTIVE' | 'EXPIRED' | 'NO_AMC';
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface InventoryStats {
  totalProducts: number;
  totalQuantity: number;
  totalPurchaseValue: number;
  totalSellingValue: number;
  lowStockCount: number;
  todayMovementsCount: number;
}

export interface GPSLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
  address?: string;
  timestamp: string;
}

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE' | 'PUNCHED_IN' | 'PUNCHED_OUT' | 'ON_LEAVE';

export interface AttendanceRecord {
  id: string;
  userUid: string;
  userName: string;
  userMobile: string;
  userRole: Role;
  date: string; // YYYY-MM-DD
  punchInTime?: string; // ISO string
  punchInLocation?: GPSLocation;
  punchOutTime?: string; // ISO string
  punchOutLocation?: GPSLocation;
  status: AttendanceStatus;
  workNote?: string;
  markedBy?: string;
  workingHours?: number; // In hours
}

export type LeaveType = 'Casual Leave' | 'Sick Leave' | 'Half Day' | 'Emergency Leave' | 'Paid Leave';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface LeaveRecord {
  id: string;
  userUid: string;
  userName: string;
  userMobile: string;
  userRole: Role;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  leaveType: LeaveType;
  reason: string;
  status: LeaveStatus;
  appliedAt: string; // ISO string
  approvedBy?: string;
}

export interface StaffLocationData {
  userUid: string;
  userName: string;
  userMobile: string;
  userRole: Role;
  latitude: number;
  longitude: number;
  accuracy?: number;
  address?: string;
  lastUpdated: string; // ISO string
  isPunchedIn: boolean;
  batteryLevel?: number;
  locationHistory?: GPSLocation[];
}

