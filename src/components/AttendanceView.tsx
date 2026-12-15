import React, { useState, useEffect, useMemo } from 'react';
import { 
  MapPin, 
  Navigation, 
  RotateCw, 
  Calendar, 
  Phone, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Search, 
  Radio, 
  User, 
  Users, 
  FileText, 
  Check, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Sparkles,
  ShieldCheck,
  Building,
  Download,
  Printer,
  Lock,
  ShieldAlert,
  Activity,
  FileSpreadsheet,
  Package,
  History
} from 'lucide-react';
import { 
  UserSession, 
  AttendanceRecord, 
  StaffLocationData, 
  GPSLocation, 
  AttendanceStatus,
  Product,
  StockMovement
} from '../types';
import { printReportHtml } from '../utils/printReport';
import { reverseGeocode } from '../utils/reverseGeocode';
import { getStoredUsers, isDummyStaff } from './LoginModal';
import { db } from '../firebase';
import { collection, onSnapshot, deleteDoc, doc } from 'firebase/firestore';

interface AttendanceViewProps {
  user: UserSession | null;
  attendanceRecords: AttendanceRecord[];
  staffLocations: StaffLocationData[];
  onMarkAttendance: (
    staff: UserSession,
    dateStr: string,
    status: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE',
    notes?: string
  ) => Promise<void>;
  onUpdateLocation: (location: GPSLocation) => void;
  isOnline: boolean;
  products?: Product[];
  history?: StockMovement[];
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  user,
  attendanceRecords,
  staffLocations,
  onMarkAttendance,
  onUpdateLocation,
  isOnline,
  products,
  history,
}) => {
  const isAdmin = user?.role === 'Admin';

  if (!isAdmin) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4 my-8 max-w-md mx-auto">
        <ShieldAlert className="w-16 h-16 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Admin Access Only</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Staff attendance register and live GPS tracking features are available for Admin accounts only.
        </p>
      </div>
    );
  }
  const [activeTab, setActiveTab] = useState<'tracker' | 'register' | 'monthly'>('register');

  // Selected Date for Attendance Register (Default Today YYYY-MM-DD)
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Selected Month/Year for Monthly Report (Default current YYYY-MM)
  const [selectedMonthYear, setSelectedMonthYear] = useState<string>(() => {
    return new Date().toISOString().substring(0, 7);
  });

  // Search and Filter State
  const [searchTerm, setSearchTerm] = useState<string>('');
  
  // Selected Map Staff & History Staff
  const [selectedMapStaff, setSelectedMapStaff] = useState<StaffLocationData | null>(null);
  const [selectedHistoryStaff, setSelectedHistoryStaff] = useState<StaffLocationData | null>(null);

  // Manual GPS refresh state
  const [isGettingLocation, setIsGettingLocation] = useState<boolean>(false);
  const [locationSuccessMsg, setLocationSuccessMsg] = useState<string>('');

  // Get all registered users/staff members (Filtered to exclude demo/test names)
  const [allStaff, setAllStaff] = useState<UserSession[]>(() => getStoredUsers().filter(u => !isDummyStaff(u.name, u.mobile)));

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'users'), (snapshot) => {
      if (!snapshot.empty) {
        const staffMap = new Map<string, UserSession>();
        snapshot.docs.forEach((d) => {
          const u = d.data() as UserSession;
          if (u && u.mobile) {
            if (isDummyStaff(u.name, u.mobile)) {
              deleteDoc(d.ref).catch(() => {});
              return;
            }
            const clean = String(u.mobile).replace(/\D/g, '').slice(-10);
            if (clean.length === 10) {
              staffMap.set(clean, { ...u, mobile: clean });
            }
          }
        });
        const list = Array.from(staffMap.values()).filter(u => !isDummyStaff(u.name, u.mobile));
        if (list.length > 0) {
          setAllStaff(list);
          return;
        }
      }
      setAllStaff(getStoredUsers().filter(u => !isDummyStaff(u.name, u.mobile)));
    }, () => {
      setAllStaff(getStoredUsers().filter(u => !isDummyStaff(u.name, u.mobile)));
    });

    return () => unsub();
  }, []);

  // Quick One-Tap: Mark All Workers Present Today
  const handleMarkAllPresent = async () => {
    if (!isAdmin) return;
    const confirmMsg = `Are you sure you want to mark ALL ${allStaff.length} workers as PRESENT for ${selectedDate}?`;
    if (window.confirm(confirmMsg)) {
      for (const staff of allStaff) {
        await onMarkAttendance(staff, selectedDate, 'PRESENT', '1-Tap Admin Mass Mark');
      }
      alert(`✅ Successfully marked ALL ${allStaff.length} staff members as PRESENT for ${selectedDate}!`);
    }
  };

  // Generate WhatsApp Text Report for selected month
  const generateTextReport = () => {
    let report = `📋 *AQUA SERVICES ATTENDANCE REPORT*\n📅 Month: ${selectedMonthYear}\n-----------------------------------\n`;
    allStaff.forEach((s, idx) => {
      const recs = attendanceRecords.filter((r) => r.userUid === s.uid && r.date.startsWith(selectedMonthYear));
      const p = recs.filter((r) => r.status === 'PRESENT' || r.status === 'PUNCHED_IN' || r.status === 'PUNCHED_OUT').length;
      const a = recs.filter((r) => r.status === 'ABSENT').length;
      const hd = recs.filter((r) => r.status === 'HALF_DAY').length;
      const l = recs.filter((r) => r.status === 'LEAVE' || r.status === 'ON_LEAVE').length;
      report += `${idx + 1}. *${s.name}*: Present: ${p}d | Absent: ${a}d | HalfDay: ${hd}d | Leave: ${l}d\n`;
    });
    report += `-----------------------------------\nGenerated on ${new Date().toLocaleDateString('en-IN')}`;
    return report;
  };

  const handleCopyReport = () => {
    const text = generateTextReport();
    navigator.clipboard.writeText(text);
    alert('✅ Monthly Attendance Report copied! You can now paste and send it on WhatsApp.');
  };

  // Export Monthly Report as CSV File
  const handleExportCSV = () => {
    const headers = ['S.No', 'Staff Name', 'Mobile', 'Role', 'Present Days', 'Absent Days', 'Half Days', 'Leave Days', 'Attendance Rate %'];
    const rows = allStaff.map((s, idx) => {
      const recs = attendanceRecords.filter((r) => r.userUid === s.uid && r.date.startsWith(selectedMonthYear));
      const p = recs.filter((r) => r.status === 'PRESENT' || r.status === 'PUNCHED_IN' || r.status === 'PUNCHED_OUT').length;
      const a = recs.filter((r) => r.status === 'ABSENT').length;
      const hd = recs.filter((r) => r.status === 'HALF_DAY').length;
      const l = recs.filter((r) => r.status === 'LEAVE' || r.status === 'ON_LEAVE').length;
      const totalMarked = p + a + hd + l;
      const rate = totalMarked > 0 ? Math.round((p / totalMarked) * 100) : 0;
      return [idx + 1, `"${s.name}"`, `"${s.mobile}"`, `"${s.role}"`, p, a, hd, l, `"${rate}%"`].join(',');
    });

    const csvString = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Aqua_Services_Monthly_Report_${selectedMonthYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Monthly Report as Printable PDF Window
  const handleExportPDF = () => {
    const rowsHtml = allStaff.map((s, idx) => {
      const recs = attendanceRecords.filter((r) => r.userUid === s.uid && r.date.startsWith(selectedMonthYear));
      const p = recs.filter((r) => r.status === 'PRESENT' || r.status === 'PUNCHED_IN' || r.status === 'PUNCHED_OUT').length;
      const a = recs.filter((r) => r.status === 'ABSENT').length;
      const hd = recs.filter((r) => r.status === 'HALF_DAY').length;
      const l = recs.filter((r) => r.status === 'LEAVE' || r.status === 'ON_LEAVE').length;
      const totalMarked = p + a + hd + l;
      const rate = totalMarked > 0 ? Math.round((p / totalMarked) * 100) : 0;

      return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px; text-align: center; font-weight: bold;">${idx + 1}</td>
          <td style="padding: 10px; font-weight: bold; color: #0f172a;">${s.name}</td>
          <td style="padding: 10px; font-family: monospace;">${s.mobile}</td>
          <td style="padding: 10px; text-align: center;">${s.role}</td>
          <td style="padding: 10px; text-align: center; color: #059669; font-weight: bold;">${p}</td>
          <td style="padding: 10px; text-align: center; color: #dc2626; font-weight: bold;">${a}</td>
          <td style="padding: 10px; text-align: center; color: #d97706; font-weight: bold;">${hd}</td>
          <td style="padding: 10px; text-align: center; color: #2563eb; font-weight: bold;">${l}</td>
          <td style="padding: 10px; text-align: center; font-weight: bold; color: #0284c7;">${rate}%</td>
        </tr>
      `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Aqua Services - Monthly Attendance & GPS Report (${selectedMonthYear})</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 30px; color: #1e293b; background: #fff; }
          .logo { font-size: 22px; font-weight: 900; color: #0284c7; text-align: center; letter-spacing: -0.5px; }
          .sub { text-align: center; color: #64748b; font-size: 12px; font-weight: bold; margin-top: 4px; margin-bottom: 24px; text-transform: uppercase; }
          .card { border: 2px solid #e2e8f0; border-radius: 12px; padding: 15px; margin-bottom: 20px; display: flex; justify-content: space-between; font-size: 13px; background: #f8fafc; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
          th { background: #0284c7; color: white; padding: 10px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
          .footer { margin-top: 40px; display: flex; justify-content: space-between; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px; }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="logo">💧 AQUA SERVICES & STOCK MANAGEMENT</div>
        <div class="sub">Official Monthly Staff Attendance & GPS Activity Statement</div>

        <div class="card">
          <div><strong>Report Period:</strong> ${selectedMonthYear}</div>
          <div><strong>Total Workforce:</strong> ${allStaff.length} Registered Staff</div>
          <div><strong>Generated On:</strong> ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="text-align:center;">#</th>
              <th>Staff Name</th>
              <th>Mobile Number</th>
              <th style="text-align:center;">Role</th>
              <th style="text-align:center;">Present</th>
              <th style="text-align:center;">Absent</th>
              <th style="text-align:center;">Half Day</th>
              <th style="text-align:center;">Leave</th>
              <th style="text-align:center;">Attendance %</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="footer">
          <div>Aqua Services Water Purifier Systems</div>
          <div>Authorized Stamp / Signature: _______________________</div>
        </div>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    printReportHtml(htmlContent);
  };

  // Export Monthly Stock & Inventory Audit PDF
  const handleExportStockPDF = () => {
    const stockItems = products || [];
    if (stockItems.length === 0) {
      return;
    }

    // Filter stock movements for selected month
    const monthMovements = (history || []).filter((m) => {
      const dtStr = new Date(m.timestamp).toISOString().split('T')[0];
      return dtStr.startsWith(selectedMonthYear);
    });

    const totalInMonth = monthMovements.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0);
    const totalOutMonth = monthMovements.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0);

    const rowsHtml = stockItems.map((prod, idx) => {
      const prodMovements = monthMovements.filter(m => m.productId === prod.id || m.productName === prod.name);
      const inQty = prodMovements.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0);
      const outQty = prodMovements.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0);

      const isLow = prod.quantity <= prod.minThreshold;
      const isOut = prod.quantity === 0;

      return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 8px; text-align: center; font-weight: bold;">${idx + 1}</td>
          <td style="padding: 8px; font-weight: bold; color: #0f172a;">${prod.name}</td>
          <td style="padding: 8px; color: #475569;">${prod.category}</td>
          <td style="padding: 8px; text-align: center; font-weight: bold; color: ${isOut ? '#dc2626' : isLow ? '#d97706' : '#059669'};">
            ${prod.quantity} ${prod.unit}
          </td>
          <td style="padding: 8px; text-align: center; color: #059669; font-weight: bold;">+${inQty}</td>
          <td style="padding: 8px; text-align: center; color: #dc2626; font-weight: bold;">-${outQty}</td>
          <td style="padding: 8px; text-align: center;">
            <span style="padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; 
              background-color: ${isOut ? '#fef2f2' : isLow ? '#fffbeb' : '#f0fdf4'}; 
              color: ${isOut ? '#991b1b' : isLow ? '#92400e' : '#166534'};">
              ${isOut ? 'OUT OF STOCK' : isLow ? 'LOW STOCK' : 'IN STOCK'}
            </span>
          </td>
        </tr>
      `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Aqua Services - Monthly Stock Audit Report (${selectedMonthYear})</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 25px; color: #1e293b; background: #fff; }
          .logo { font-size: 20px; font-weight: 900; color: #0284c7; text-align: center; }
          .sub { text-align: center; color: #64748b; font-size: 11px; font-weight: bold; margin-top: 4px; margin-bottom: 20px; text-transform: uppercase; }
          .card-grid { display: flex; gap: 10px; margin-bottom: 15px; }
          .card { flex: 1; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; font-size: 11px; background: #f8fafc; text-align: center; }
          .card-title { color: #64748b; font-size: 9px; font-weight: bold; text-transform: uppercase; }
          .card-value { font-size: 16px; font-weight: 900; color: #0f172a; margin-top: 2px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 10px; }
          th { background: #0284c7; color: white; padding: 8px; text-align: left; font-size: 10px; text-transform: uppercase; }
          .footer { margin-top: 30px; display: flex; justify-content: space-between; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="logo">💧 AQUA SERVICES & WATER PURIFIER SYSTEMS</div>
        <div class="sub">Monthly Inventory & Stock Movement Audit Report (${selectedMonthYear})</div>
        <div class="card-grid">
          <div class="card">
            <div class="card-title">Total Product Catalog</div>
            <div class="card-value">${stockItems.length} Items</div>
          </div>
          <div class="card">
            <div class="card-title">Stock Received (+IN)</div>
            <div class="card-value" style="color: #059669;">+${totalInMonth}</div>
          </div>
          <div class="card">
            <div class="card-title">Dispatched (-OUT)</div>
            <div class="card-value" style="color: #dc2626;">-${totalOutMonth}</div>
          </div>
          <div class="card">
            <div class="card-title">Audit Date</div>
            <div class="card-value" style="font-size:12px;">${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="text-align:center;">#</th>
              <th>Product Name</th>
              <th>Category</th>
              <th style="text-align:center;">Current Stock</th>
              <th style="text-align:center;">Month In</th>
              <th style="text-align:center;">Month Out</th>
              <th style="text-align:center;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        <div class="footer">
          <div>Aqua Services Water Purifier Systems • Stock Audit</div>
          <div>Authorized Admin Signature: _______________________</div>
        </div>
        <script>
          window.onload = function() { window.print(); };
        </script>
      </body>
      </html>
    `;

    printReportHtml(htmlContent);
  };

  // Export Monthly Stock Report as CSV File
  const handleExportStockCSV = () => {
    const stockItems = products || [];
    if (stockItems.length === 0) {
      alert('No product stock items available to export.');
      return;
    }

    const monthMovements = (history || []).filter((m) => {
      const dtStr = new Date(m.timestamp).toISOString().split('T')[0];
      return dtStr.startsWith(selectedMonthYear);
    });

    const headers = ['S.No', 'Product Name', 'Category', 'Current Stock', 'Unit', 'Month In (+)', 'Month Out (-)', 'Status', 'Selling Price (INR)'];
    const rows = stockItems.map((prod, idx) => {
      const prodMovements = monthMovements.filter(m => m.productId === prod.id || m.productName === prod.name);
      const inQty = prodMovements.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0);
      const outQty = prodMovements.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0);
      const status = prod.quantity === 0 ? 'OUT OF STOCK' : prod.quantity <= prod.minThreshold ? 'LOW STOCK' : 'IN STOCK';

      return [
        idx + 1,
        `"${prod.name}"`,
        `"${prod.category}"`,
        prod.quantity,
        `"${prod.unit}"`,
        inQty,
        outQty,
        `"${status}"`,
        prod.sellingPrice || 0
      ].join(',');
    });

    const csvString = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Aqua_Services_Stock_Audit_${selectedMonthYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Share Monthly Stock Report on WhatsApp
  const handleShareStockWhatsApp = () => {
    const stockItems = products || [];
    if (stockItems.length === 0) {
      alert('No product stock items available to share.');
      return;
    }

    const monthMovements = (history || []).filter((m) => {
      const dtStr = new Date(m.timestamp).toISOString().split('T')[0];
      return dtStr.startsWith(selectedMonthYear);
    });

    const totalInMonth = monthMovements.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0);
    const totalOutMonth = monthMovements.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0);

    let text = `📦 *AQUA SERVICES MONTHLY STOCK REPORT*\n📅 Month: ${selectedMonthYear}\n-----------------------------------\n`;
    text += `📊 Total Catalog: ${stockItems.length} Products\n`;
    text += `📥 Monthly Inflow: +${totalInMonth} units | 📤 Dispatched: -${totalOutMonth} units\n-----------------------------------\n`;

    stockItems.forEach((prod, idx) => {
      const prodMovements = monthMovements.filter(m => m.productId === prod.id || m.productName === prod.name);
      const inQty = prodMovements.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0);
      const outQty = prodMovements.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0);
      const statusTag = prod.quantity === 0 ? '❌ OUT OF STOCK' : prod.quantity <= prod.minThreshold ? '⚠️ LOW STOCK' : '✅ IN STOCK';

      text += `${idx + 1}. *${prod.name}*\n   • Stock: *${prod.quantity} ${prod.unit}* [${statusTag}]\n   • Month In: +${inQty} | Out: -${outQty}\n`;
    });

    text += `-----------------------------------\nReport Generated on ${new Date().toLocaleDateString('en-IN')}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  // Quick Date Navigation
  const handleSetDate = (offsetDays: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + offsetDays);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  // Helper to fetch current location for current user
  const handleRefreshLocation = () => {
    if (!navigator.geolocation) return;
    setIsGettingLocation(true);
    setLocationSuccessMsg('');

    try {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (!pos || !pos.coords) {
            setIsGettingLocation(false);
            return;
          }
          const { latitude, longitude, accuracy } = pos.coords;
          const address = await reverseGeocode(latitude, longitude);

          const gps: GPSLocation = {
            latitude,
            longitude,
            accuracy: Math.round(accuracy || 0),
            address,
            timestamp: new Date().toISOString(),
          };

          onUpdateLocation(gps);
          setIsGettingLocation(false);
          setLocationSuccessMsg('✅ Live GPS updated!');
          setTimeout(() => setLocationSuccessMsg(''), 3000);
        },
        () => {
          setIsGettingLocation(false);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
      );
    } catch {
      setIsGettingLocation(false);
    }
  };

  // Filter staff members by search
  const filteredStaff = allStaff.filter(
    (s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.mobile.includes(searchTerm) ||
      s.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Get attendance map for selected date: userUid -> AttendanceRecord
  const dateAttendanceMap: Record<string, AttendanceRecord> = {};
  attendanceRecords.forEach((r) => {
    if (r.date === selectedDate) {
      dateAttendanceMap[r.userUid] = r;
    }
  });

  // Daily Summary Stats for selected date
  const totalStaffCount = allStaff.length;
  let presentCount = 0;
  let absentCount = 0;
  let halfDayCount = 0;
  let leaveCount = 0;

  allStaff.forEach((s) => {
    const rec = dateAttendanceMap[s.uid];
    if (rec) {
      if (rec.status === 'PRESENT' || rec.status === 'PUNCHED_IN' || rec.status === 'PUNCHED_OUT') presentCount++;
      else if (rec.status === 'ABSENT') absentCount++;
      else if (rec.status === 'HALF_DAY') halfDayCount++;
      else if (rec.status === 'LEAVE' || rec.status === 'ON_LEAVE') leaveCount++;
    }
  });

  // Calculate Monthly Summary Stats for selected Month
  const monthAttendanceRecords = attendanceRecords.filter((r) => r.date.startsWith(selectedMonthYear));

  // Deduplicate live GPS locations by Staff Name / User - Show ONLY ONE Live GPS card per person (Latest update)
  const uniqueStaffLocations = useMemo(() => {
    const locMap = new Map<string, StaffLocationData>();

    (staffLocations || []).forEach((loc) => {
      if (!loc || isDummyStaff(loc.userName, loc.userMobile)) return;
      const cleanName = (loc.userName || '').trim().toLowerCase();
      const cleanMobile = (loc.userMobile || '').replace(/\D/g, '').slice(-10);
      const key = cleanName || cleanMobile || loc.userUid;
      if (!key) return;

      const existing = locMap.get(key);
      if (!existing) {
        locMap.set(key, loc);
      } else {
        const existingTime = new Date(existing.lastUpdated || 0).getTime();
        const currentTime = new Date(loc.lastUpdated || 0).getTime();
        if (currentTime > existingTime) {
          // Also merge or preserve locationHistory if newer entry has fewer or none
          const mergedHistory = (loc.locationHistory && loc.locationHistory.length > 0)
            ? loc.locationHistory
            : existing.locationHistory;
          locMap.set(key, { ...loc, locationHistory: mergedHistory });
        }
      }
    });

    return Array.from(locMap.values()).sort(
      (a, b) => new Date(b.lastUpdated || 0).getTime() - new Date(a.lastUpdated || 0).getTime()
    );
  }, [staffLocations]);

  return (
    <div className="space-y-4 pb-20">
      
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-sky-800 via-indigo-900 to-slate-900 text-white rounded-2xl p-3.5 shadow-md border border-sky-700/40 relative overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200 border border-sky-400/30 text-[10px] font-extrabold uppercase">
              <Radio className="w-3 h-3 text-sky-300 animate-pulse" />
              <span>Staff Attendance & GPS Location</span>
            </div>
            <h2 className="text-base sm:text-lg font-black tracking-tight mt-0.5">
              Staff Attendance & Working Hours Location
            </h2>
          </div>

          <button
            onClick={handleRefreshLocation}
            disabled={isGettingLocation}
            className="px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1 transition active:scale-95 shrink-0"
            title="Refresh Live Location"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isGettingLocation ? 'animate-spin' : ''}`} />
            <span>GPS</span>
          </button>
        </div>

        {locationSuccessMsg && (
          <div className="mt-1 text-[10px] font-bold text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded-lg inline-block">
            {locationSuccessMsg}
          </div>
        )}


        {/* View Switcher Tabs */}
        <div className={`grid ${isAdmin ? 'grid-cols-3' : 'grid-cols-2'} gap-1 p-1 bg-black/30 backdrop-blur-md rounded-xl mt-2.5 border border-white/10 text-xs font-black`}>
          <button
            onClick={() => setActiveTab('register')}
            className={`py-1.5 px-1 rounded-lg transition flex items-center justify-center gap-1 ${
              activeTab === 'register'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-sky-100 hover:bg-white/10'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-amber-300" />
            <span>Register</span>
          </button>

          {isAdmin && (
            <button
              onClick={() => setActiveTab('tracker')}
              className={`py-1.5 px-1 rounded-lg transition flex items-center justify-center gap-1 relative ${
                activeTab === 'tracker'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-sky-100 hover:bg-white/10'
              }`}
            >
              <Radio className="w-3.5 h-3.5 text-emerald-300" />
              <span>Live GPS Map</span>
            </button>
          )}

          <button
            onClick={() => setActiveTab('monthly')}
            className={`py-1.5 px-1 rounded-lg transition flex items-center justify-center gap-1 ${
              activeTab === 'monthly'
                ? 'bg-sky-500 text-white shadow-sm'
                : 'text-sky-100 hover:bg-white/10'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-indigo-300" />
            <span>Report</span>
          </button>
        </div>
      </div>

      {/* ==================== TAB 1: DATE-WISE ATTENDANCE REGISTER ==================== */}
      {activeTab === 'register' && (
        <div className="space-y-4">
          
          {/* Date Picker & Quick Navigator Bar */}
          <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-sky-500" />
                <span>Select Attendance Date:</span>
              </label>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleSetDate(-1)}
                  className="p-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                  title="Previous Day"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-2.5 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
                />
                <button
                  onClick={() => handleSetDate(1)}
                  className="p-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                  title="Next Day"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Preset Buttons */}
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => setSelectedDate(todayStr)}
                className={`px-3 py-1 rounded-xl text-[11px] font-black transition ${
                  selectedDate === todayStr
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                Today ({new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})
              </button>

              <button
                onClick={() => handleSetDate(-1)}
                className="px-3 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
              >
                Yesterday
              </button>

              {isAdmin ? (
                <div className="ml-auto text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Admin Mark Enabled</span>
                </div>
              ) : (
                <div className="ml-auto text-[10px] font-bold text-slate-400">
                  Read Only
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions Bar (1-Tap Mark All Present) */}
          {isAdmin && (
            <div className="p-3 bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-700 text-white rounded-2xl shadow-md flex items-center justify-between gap-2 border border-emerald-400/40">
              <div>
                <div className="text-xs font-black flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>1-Tap Daily Attendance</span>
                </div>
                <p className="text-[10px] text-emerald-100 font-medium">Mark all {allStaff.length} workers present for {selectedDate}</p>
              </div>

              <button
                onClick={handleMarkAllPresent}
                className="px-3.5 py-2 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 font-black text-xs shadow-md transition active:scale-95 shrink-0 flex items-center gap-1"
              >
                <span>⚡ Mark All Present</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-5 gap-1.5 text-center">
            <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700">
              <span className="block text-[9px] font-bold text-slate-400 uppercase">Staff</span>
              <span className="text-sm font-black text-slate-800 dark:text-slate-100">{totalStaffCount}</span>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-950/50 p-2 rounded-2xl border border-emerald-200 dark:border-emerald-800/60">
              <span className="block text-[9px] font-extrabold text-emerald-700 dark:text-emerald-400 uppercase">Present</span>
              <span className="text-sm font-black text-emerald-800 dark:text-emerald-200">{presentCount}</span>
            </div>
            <div className="bg-rose-50 dark:bg-rose-950/50 p-2 rounded-2xl border border-rose-200 dark:border-rose-800/60">
              <span className="block text-[9px] font-extrabold text-rose-700 dark:text-rose-400 uppercase">Absent</span>
              <span className="text-sm font-black text-rose-800 dark:text-rose-200">{absentCount}</span>
            </div>
            <div className="bg-amber-50 dark:bg-amber-950/50 p-2 rounded-2xl border border-amber-200 dark:border-amber-800/60">
              <span className="block text-[9px] font-extrabold text-amber-700 dark:text-amber-400 uppercase">Half Day</span>
              <span className="text-sm font-black text-amber-800 dark:text-amber-200">{halfDayCount}</span>
            </div>
            <div className="bg-blue-50 dark:bg-blue-950/50 p-2 rounded-2xl border border-blue-200 dark:border-blue-800/60">
              <span className="block text-[9px] font-extrabold text-blue-700 dark:text-blue-400 uppercase">Leave</span>
              <span className="text-sm font-black text-blue-800 dark:text-blue-200">{leaveCount}</span>
            </div>
          </div>

          {/* Search Staff Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search staff by name or mobile..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
            />
          </div>

          {/* Staff Member Attendance Marking Cards */}
          <div className="space-y-2.5">
            {filteredStaff.map((staff) => {
              const currentRecord = dateAttendanceMap[staff.uid];
              const currentStatus: AttendanceStatus | 'UNMARKED' = currentRecord
                ? (currentRecord.status === 'PUNCHED_IN' || currentRecord.status === 'PUNCHED_OUT' ? 'PRESENT' : (currentRecord.status === 'ON_LEAVE' ? 'LEAVE' : currentRecord.status))
                : 'UNMARKED';

              return (
                <div
                  key={staff.uid}
                  className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs">
                        {staff.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-black text-xs text-slate-900 dark:text-slate-100 truncate">
                            {staff.name}
                          </h4>
                          {staff.role === 'Admin' && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[9px] font-black uppercase">
                              Admin
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          📱 {staff.mobile}
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="shrink-0">
                      {currentStatus === 'PRESENT' && (
                        <span className="px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 text-[10px] font-black uppercase border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>Present</span>
                        </span>
                      )}
                      {currentStatus === 'ABSENT' && (
                        <span className="px-2.5 py-1 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-200 text-[10px] font-black uppercase border border-rose-300 dark:border-rose-800 flex items-center gap-1">
                          <X className="w-3 h-3 text-rose-600" />
                          <span>Absent</span>
                        </span>
                      )}
                      {currentStatus === 'HALF_DAY' && (
                        <span className="px-2.5 py-1 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 text-[10px] font-black uppercase border border-amber-300 dark:border-amber-800 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>Half Day</span>
                        </span>
                      )}
                      {currentStatus === 'LEAVE' && (
                        <span className="px-2.5 py-1 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 text-[10px] font-black uppercase border border-blue-300 dark:border-blue-800 flex items-center gap-1">
                          <FileText className="w-3 h-3 text-blue-600" />
                          <span>Leave</span>
                        </span>
                      )}
                      {currentStatus === 'UNMARKED' && (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 text-[10px] font-bold uppercase">
                          Not Marked
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Integrated Monthly Stats for this Staff Member */}
                  {(() => {
                    const staffMonthRecs = monthAttendanceRecords.filter((r) => r.userUid === staff.uid);
                    const mP = staffMonthRecs.filter((r) => r.status === 'PRESENT' || r.status === 'PUNCHED_IN' || r.status === 'PUNCHED_OUT').length;
                    const mA = staffMonthRecs.filter((r) => r.status === 'ABSENT').length;
                    const mHD = staffMonthRecs.filter((r) => r.status === 'HALF_DAY').length;
                    const mL = staffMonthRecs.filter((r) => r.status === 'LEAVE' || r.status === 'ON_LEAVE').length;

                    return (
                      <div className="p-2 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between text-[10px]">
                        <span className="font-extrabold text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          <FileText className="w-3 h-3 text-indigo-500" />
                          <span>Month ({selectedMonthYear}) Report:</span>
                        </span>

                        <div className="flex items-center gap-2 font-black">
                          <span className="text-emerald-600 dark:text-emerald-400">Present: {mP}d</span>
                          <span className="text-rose-600 dark:text-rose-400">Absent: {mA}d</span>
                          <span className="text-amber-600 dark:text-amber-400">Half Day: {mHD}d</span>
                          <span className="text-blue-600 dark:text-blue-400">Leave: {mL}d</span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Admin Attendance Action Buttons */}
                  {isAdmin ? (
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      <button
                        onClick={() => onMarkAttendance(staff, selectedDate, 'PRESENT')}
                        className={`py-1.5 px-1 rounded-xl text-[10px] font-black transition flex items-center justify-center gap-1 border ${
                          currentStatus === 'PRESENT'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        <span>Present</span>
                      </button>

                      <button
                        onClick={() => onMarkAttendance(staff, selectedDate, 'ABSENT')}
                        className={`py-1.5 px-1 rounded-xl text-[10px] font-black transition flex items-center justify-center gap-1 border ${
                          currentStatus === 'ABSENT'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                            : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                        }`}
                      >
                        <X className="w-3 h-3" />
                        <span>Absent</span>
                      </button>

                      <button
                        onClick={() => onMarkAttendance(staff, selectedDate, 'HALF_DAY')}
                        className={`py-1.5 px-1 rounded-xl text-[10px] font-black transition flex items-center justify-center gap-1 border ${
                          currentStatus === 'HALF_DAY'
                            ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        <span>Half Day</span>
                      </button>

                      <button
                        onClick={() => onMarkAttendance(staff, selectedDate, 'LEAVE')}
                        className={`py-1.5 px-1 rounded-xl text-[10px] font-black transition flex items-center justify-center gap-1 border ${
                          currentStatus === 'LEAVE'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                            : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 hover:bg-blue-100'
                        }`}
                      >
                        <FileText className="w-3 h-3" />
                        <span>Leave</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 pt-1">
                      {currentRecord ? (
                        <span>Marked as <strong className="text-slate-800 dark:text-slate-200">{currentStatus}</strong> on {selectedDate}</span>
                      ) : (
                        <span>Attendance not marked yet for this date</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: LIVE MAP TRACKER (ADMIN ONLY) ==================== */}
      {activeTab === 'tracker' && (
        <div className="space-y-4">
          {!isAdmin ? (
            /* Locked Screen for Staff Members */
            <div className="p-6 bg-white dark:bg-slate-800 rounded-3xl border border-amber-200 dark:border-amber-800/60 shadow-xl text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700/60 flex items-center justify-center mx-auto shadow-md">
                <Lock className="w-8 h-8 stroke-[2.5]" />
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                  GPS Dashboard Restricted to Admin Only
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  Only <strong>Admin</strong> users can access the full live GPS tracking dashboard and live staff map movement view.
                </p>
              </div>

              <div className="p-3.5 bg-sky-50 dark:bg-sky-950/50 rounded-2xl border border-sky-200 dark:border-sky-800/60 text-left space-y-2">
                <div className="flex items-center gap-2 text-sky-800 dark:text-sky-300 text-xs font-black">
                  <Activity className="w-4 h-4 text-sky-500 animate-pulse" />
                  <span>Working Hours GPS Sync</span>
                </div>
                <p className="text-[11px] text-sky-700 dark:text-sky-400">
                  Location updates every 30 minutes during working hours (9:00 AM – 9:00 PM) or when navigation is used.
                </p>
                <div className="pt-1 flex items-center justify-between border-t border-sky-200/60 dark:border-sky-800/60">
                  <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">Sync Status:</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white">
                    🟢 Active (9 AM - 9 PM)
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Admin Full Live GPS Map & Movement Dashboard */
            <>
              {/* Automatic Live Detection Notice */}
              <div className="p-3.5 bg-gradient-to-r from-emerald-900/90 via-teal-900/80 to-slate-900 text-white rounded-2xl border border-emerald-500/30 shadow-lg flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-400/40 flex items-center justify-center shrink-0">
                    <Radio className="w-5 h-5 text-emerald-300 animate-pulse" />
                  </div>
                  <div>
                    <div className="text-xs font-black flex items-center gap-2">
                      <span>Admin GPS Location Dashboard</span>
                      <span className="px-1.5 py-0.2 bg-emerald-500 text-slate-950 rounded text-[9px] font-black uppercase">Working Hours</span>
                    </div>
                    <p className="text-[10px] text-emerald-200/90 mt-0.5">
                      Updated every 30 minutes (9:00 AM – 9:00 PM) or on demand.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleRefreshLocation}
                  disabled={isGettingLocation}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 shadow-md transition"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${isGettingLocation ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Embedded Interactive Map for Selected Staff */}
              {selectedMapStaff && (
                <div className="bg-white dark:bg-slate-800 p-3 rounded-3xl border border-sky-300 dark:border-sky-800 shadow-xl space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-sky-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                        {selectedMapStaff.userName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-black text-xs text-slate-900 dark:text-slate-100 truncate">
                          {selectedMapStaff.userName} ({selectedMapStaff.userMobile})
                        </h4>
                        <p className="text-[10px] text-slate-500 truncate">
                          📍 {selectedMapStaff.address || 'Live Location'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`https://www.google.com/maps?q=${selectedMapStaff.latitude},${selectedMapStaff.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[10px] font-extrabold flex items-center gap-1 shadow-xs hover:bg-emerald-500"
                      >
                        <span>Google Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        onClick={() => setSelectedMapStaff(null)}
                        className="p-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="h-56 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 relative">
                    <iframe
                      title="Staff GPS Map"
                      width="100%"
                      height="100%"
                      frameBorder="0"
                      scrolling="no"
                      marginHeight={0}
                      marginWidth={0}
                      src={`https://maps.google.com/maps?q=${selectedMapStaff.latitude},${selectedMapStaff.longitude}&z=16&output=embed`}
                    />
                  </div>
                </div>
              )}

              {/* Active Staff Location Cards */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
                  <span>Active Staff GPS ({uniqueStaffLocations.length})</span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold">1 Live Card Per Person</span>
                </div>

                {uniqueStaffLocations.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                    <MapPin className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400">No staff location signals received yet</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      When staff members open or run the app, their background GPS signal broadcasts here.
                    </p>
                  </div>
                ) : (
                  uniqueStaffLocations.map((loc) => {
                    const mapsUrl = `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`;
                    const updatedAgoMin = Math.round(
                      (new Date().getTime() - new Date(loc.lastUpdated).getTime()) / 60000
                    );
                    const historyCount = loc.locationHistory?.length || 0;

                    return (
                      <div
                        key={loc.userName || loc.userUid}
                        className="p-3.5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-black text-sm flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
                              {loc.userName.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h4 className="font-black text-sm text-slate-900 dark:text-slate-100 truncate">
                                  {loc.userName}
                                </h4>
                                <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[9px] font-black uppercase flex items-center gap-0.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                                  Live GPS
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                📱 {loc.userMobile} • Updated {updatedAgoMin < 1 ? 'Just now' : `${updatedAgoMin}m ago`}
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => setSelectedMapStaff(loc)}
                            className="px-2.5 py-1 rounded-xl bg-sky-100 hover:bg-sky-200 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[10px] font-black flex items-center gap-1 shrink-0"
                          >
                            <MapPin className="w-3 h-3 text-sky-500" />
                            <span>Map Preview</span>
                          </button>
                        </div>

                        <div className="p-2.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold text-slate-400 uppercase">
                              Current Locality / Address
                            </div>
                            <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                              {loc.address || `Lat: ${loc.latitude.toFixed(5)}, Long: ${loc.longitude.toFixed(5)}`}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-2">
                            <button
                              onClick={() => setSelectedHistoryStaff(loc)}
                              className="px-2.5 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-slate-200 rounded-xl text-[10px] font-black flex items-center gap-1 transition"
                            >
                              <History className="w-3 h-3 text-sky-500" />
                              <span>30-Min History ({historyCount})</span>
                            </button>

                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-[10px] font-black shadow-md flex items-center gap-1.5 shrink-0 transition hover:from-emerald-500 hover:to-teal-500"
                            >
                              <Navigation className="w-3 h-3" />
                              <span>Navigate</span>
                              <ExternalLink className="w-3 h-3 opacity-70" />
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* 30-Min Location History Modal */}
              {selectedHistoryStaff && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
                    <div className="p-4 bg-gradient-to-r from-sky-900 via-indigo-900 to-slate-900 text-white flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <History className="w-4 h-4 text-sky-300" />
                          <h3 className="font-black text-sm">{selectedHistoryStaff.userName} - Location History</h3>
                        </div>
                        <p className="text-[10px] text-sky-200 mt-0.5">
                          Logs captured every 30 minutes during working hours (9 AM – 9 PM)
                        </p>
                      </div>
                      <button
                        onClick={() => setSelectedHistoryStaff(null)}
                        className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
                      {(!selectedHistoryStaff.locationHistory || selectedHistoryStaff.locationHistory.length === 0) ? (
                        <div className="p-8 text-center text-slate-500 space-y-1">
                          <Clock className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                          <p className="text-xs font-bold">No 30-minute interval logs recorded yet</p>
                          <p className="text-[10px] text-slate-400">
                            Location is automatically logged every 30 minutes during working hours.
                          </p>
                        </div>
                      ) : (
                        selectedHistoryStaff.locationHistory.map((item, idx) => {
                          const timeStr = new Date(item.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          });
                          const dateStr = new Date(item.timestamp).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          });
                          const itemMapsUrl = `https://www.google.com/maps?q=${item.latitude},${item.longitude}`;

                          return (
                            <div
                              key={idx}
                              className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 rounded-lg text-[10px] font-black">
                                    ⏰ {timeStr} ({dateStr})
                                  </span>
                                  {item.accuracy !== undefined && (
                                    <span className="text-[10px] text-slate-400">
                                      ±{item.accuracy}m
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 mt-1 truncate">
                                  📍 {item.address || `Lat: ${item.latitude.toFixed(5)}, Long: ${item.longitude.toFixed(5)}`}
                                </div>
                              </div>

                              <a
                                href={itemMapsUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-white rounded-xl text-[10px] font-black flex items-center gap-1 shrink-0 shadow-xs"
                              >
                                <span>Maps</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="p-3 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 text-center">
                      <button
                        onClick={() => setSelectedHistoryStaff(null)}
                        className="w-full py-2 bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 text-white rounded-xl text-xs font-bold"
                      >
                        Close History
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 3: MONTHLY REPORT ==================== */}
      {activeTab === 'monthly' && (
        <div className="space-y-4">
          
          {/* Top Report Control Card */}
          <div className="p-3.5 bg-gradient-to-r from-sky-800 via-indigo-900 to-slate-900 text-white rounded-2xl border border-sky-500/30 shadow-md space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-black text-sm flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-sky-300" />
                  <span>Monthly Attendance & GPS Report</span>
                </h3>
                <p className="text-[10px] text-sky-200 mt-0.5">Export statement for all {allStaff.length} workers</p>
              </div>

              {/* Month Picker */}
              <div className="shrink-0">
                <input
                  type="month"
                  value={selectedMonthYear}
                  onChange={(e) => setSelectedMonthYear(e.target.value)}
                  className="px-2.5 py-1 bg-white/10 text-white border border-white/20 rounded-xl text-xs font-black focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>
            </div>

            {/* Action Export Buttons Bar */}
            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/10">
              <button
                onClick={handleExportCSV}
                className="py-2 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-md transition active:scale-95 flex items-center justify-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export CSV</span>
              </button>

              <button
                onClick={handleExportPDF}
                className="py-2 px-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-black text-xs shadow-md transition active:scale-95 flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>Export PDF</span>
              </button>

              <button
                onClick={handleCopyReport}
                className="py-2 px-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-black text-xs shadow-md transition active:scale-95 flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>WhatsApp</span>
              </button>
            </div>
          </div>

          {/* Detailed Monthly Breakdown Cards */}
          <div className="space-y-2.5">
            {allStaff.map((staff) => {
              const staffRecords = monthAttendanceRecords.filter((r) => r.userUid === staff.uid);
              const pCount = staffRecords.filter((r) => r.status === 'PRESENT' || r.status === 'PUNCHED_IN' || r.status === 'PUNCHED_OUT').length;
              const aCount = staffRecords.filter((r) => r.status === 'ABSENT').length;
              const hdCount = staffRecords.filter((r) => r.status === 'HALF_DAY').length;
              const lCount = staffRecords.filter((r) => r.status === 'LEAVE' || r.status === 'ON_LEAVE').length;
              const totalDaysMarked = pCount + aCount + hdCount + lCount;
              const attendanceRate = totalDaysMarked > 0 ? Math.round((pCount / totalDaysMarked) * 100) : 0;

              return (
                <div
                  key={staff.uid}
                  className="p-3.5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-black text-xs text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <span>{staff.name}</span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[9px] font-bold">
                          {staff.role}
                        </span>
                      </h4>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">📱 {staff.mobile}</p>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                        {pCount} Days Present
                      </div>
                      <div className="text-[10px] font-bold text-sky-600 dark:text-sky-400">
                        {attendanceRate}% Rate
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-extrabold pt-1 border-t border-slate-100 dark:border-slate-700/60">
                    <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl text-emerald-800 dark:text-emerald-300 border border-emerald-200/50">
                      Present: {pCount}
                    </div>
                    <div className="p-1.5 bg-rose-50 dark:bg-rose-950/40 rounded-xl text-rose-800 dark:text-rose-300 border border-rose-200/50">
                      Absent: {aCount}
                    </div>
                    <div className="p-1.5 bg-amber-50 dark:bg-amber-950/40 rounded-xl text-amber-800 dark:text-amber-300 border border-amber-200/50">
                      Half Day: {hdCount}
                    </div>
                    <div className="p-1.5 bg-blue-50 dark:bg-blue-950/40 rounded-xl text-blue-800 dark:text-blue-300 border border-blue-200/50">
                      Leave: {lCount}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ================= STOCK REPORT SECTION BELOW MONTHLY ATTENDANCE ================= */}
          <div className="pt-4 border-t-2 border-slate-200/80 dark:border-slate-700/80 space-y-3 mt-6">
            {/* Header & Export PDF Card */}
            <div className="p-3.5 bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white rounded-2xl border border-emerald-500/30 shadow-md space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-black text-sm flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-emerald-300" />
                    <span>Monthly Stock Audit & Inventory Report</span>
                  </h3>
                  <p className="text-[10px] text-emerald-200 mt-0.5">
                    Live stock status & monthly movement statement ({selectedMonthYear})
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  <button
                    onClick={handleShareStockWhatsApp}
                    className="py-1.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md transition active:scale-95 flex items-center gap-1"
                    title="Share Stock Report on WhatsApp"
                  >
                    <span>📲 WhatsApp</span>
                  </button>
                  <button
                    onClick={handleExportStockCSV}
                    className="py-1.5 px-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-black text-xs shadow-md transition active:scale-95 flex items-center gap-1"
                    title="Export Stock Report as CSV"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    onClick={handleExportStockPDF}
                    className="py-1.5 px-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs shadow-md transition active:scale-95 flex items-center gap-1"
                    title="Export Stock Report as PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>

              {/* Quick Stock Metrics */}
              {products && (
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/10 text-center">
                  <div className="p-1.5 bg-white/10 rounded-xl">
                    <div className="text-[9px] text-emerald-200 uppercase font-extrabold">Total Catalog</div>
                    <div className="text-sm font-black text-white">{products.length} Items</div>
                  </div>
                  <div className="p-1.5 bg-white/10 rounded-xl">
                    <div className="text-[9px] text-emerald-200 uppercase font-extrabold">In Stock Units</div>
                    <div className="text-sm font-black text-emerald-300">
                      {products.reduce((acc, p) => acc + p.quantity, 0)} Units
                    </div>
                  </div>
                  <div className="p-1.5 bg-white/10 rounded-xl">
                    <div className="text-[9px] text-amber-200 uppercase font-extrabold">Low Stock Alerts</div>
                    <div className="text-sm font-black text-amber-300">
                      {products.filter(p => p.quantity <= p.minThreshold).length} Items
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Stock Items List / Table */}
            <div className="space-y-2">
              {(products || []).length === 0 ? (
                <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl text-center text-xs text-slate-500 font-bold">
                  No product items found in stock inventory.
                </div>
              ) : (
                (products || []).map((prod) => {
                  const isLow = prod.quantity <= prod.minThreshold;
                  const isOut = prod.quantity === 0;

                  // Calculate movements for selected month
                  const monthMovements = (history || []).filter((m) => {
                    const dtStr = new Date(m.timestamp).toISOString().split('T')[0];
                    return dtStr.startsWith(selectedMonthYear) && (m.productId === prod.id || m.productName === prod.name);
                  });
                  const inQty = monthMovements.filter(m => m.type === 'IN').reduce((acc, m) => acc + m.quantity, 0);
                  const outQty = monthMovements.filter(m => m.type === 'OUT').reduce((acc, m) => acc + m.quantity, 0);

                  return (
                    <div
                      key={prod.id}
                      className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-2xs flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-black text-xs text-slate-900 dark:text-slate-100 truncate">
                            {prod.name}
                          </h4>
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[9px] font-bold shrink-0">
                            {prod.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[10px] font-bold text-slate-500">
                          <span className="text-emerald-600 dark:text-emerald-400">+{inQty} In</span>
                          <span className="text-rose-600 dark:text-rose-400">-{outQty} Out</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className={`text-xs font-black ${isOut ? 'text-rose-600' : isLow ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {prod.quantity} {prod.unit}
                        </div>
                        <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-black uppercase mt-0.5 ${
                          isOut ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' : 
                          isLow ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' : 
                          'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                        }`}>
                          {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
