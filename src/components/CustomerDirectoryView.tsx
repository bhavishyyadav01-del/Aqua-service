import React, { useState } from 'react';
import { 
  Users, 
  MapPin, 
  Phone, 
  Search, 
  ExternalLink, 
  PlusCircle, 
  Navigation, 
  Calendar, 
  Wrench, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  User, 
  RotateCw,
  Building,
  Edit2,
  ShieldCheck,
  IndianRupee,
  Clock,
  ChevronDown,
  ChevronUp,
  Package,
  FileText
} from 'lucide-react';
import { CustomerRecord, GPSLocation, StockMovement, UserSession } from '../types';
import { reverseGeocode } from '../utils/reverseGeocode';

interface CustomerDirectoryViewProps {
  user: UserSession | null;
  customers: CustomerRecord[];
  history?: StockMovement[];
  onAddCustomer: (customer: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateCustomer: (id: string, updates: Partial<CustomerRecord>) => Promise<void>;
}

export const CustomerDirectoryView: React.FC<CustomerDirectoryViewProps> = ({
  user,
  customers,
  history = [],
  onAddCustomer,
  onUpdateCustomer,
}) => {
  const isAdmin = user?.role === 'Admin';

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedMapCustomer, setSelectedMapCustomer] = useState<CustomerRecord | null>(null);
  const [expandedCustomerHistoryId, setExpandedCustomerHistoryId] = useState<string | null>(null);

  // Add Customer Form state
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);

  const [name, setName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [lastService, setLastService] = useState<string>('RO Installation & Service');
  const [gpsLocation, setGpsLocation] = useState<GPSLocation | null>(null);

  // AMC details state
  const [amcStartDate, setAmcStartDate] = useState<string>('');
  const [amcEndDate, setAmcEndDate] = useState<string>('');
  const [amcAmountPaid, setAmcAmountPaid] = useState<string>('');
  const [amcBalance, setAmcBalance] = useState<string>('');

  const [isGettingGps, setIsGettingGps] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Handle GPS location capture for manual customer entry
  const handleFetchGps = () => {
    if (!navigator.geolocation) {
      setMsg({ text: 'Geolocation is not supported by your browser.', type: 'error' });
      return;
    }
    setIsGettingGps(true);
    try {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (!pos || !pos.coords) {
            setIsGettingGps(false);
            return;
          }
          const { latitude, longitude, accuracy } = pos.coords;
          const addr = await reverseGeocode(latitude, longitude);

          const gps: GPSLocation = {
            latitude,
            longitude,
            accuracy: Math.round(accuracy || 0),
            address: addr,
            timestamp: new Date().toISOString(),
          };

          setGpsLocation(gps);
          if (!address) setAddress(addr);
          setIsGettingGps(false);
        },
        (err) => {
          setIsGettingGps(false);
          console.warn('GPS fetch error:', err?.message);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
      );
    } catch {
      setIsGettingGps(false);
    }
  };

  // Open Edit modal
  const handleOpenEdit = (cust: CustomerRecord) => {
    setEditingCustomer(cust);
    setName(cust.name);
    setPhone(cust.phone);
    setAddress(cust.address);
    setNotes(cust.notes || '');
    setLastService(cust.lastServiceOrProduct || 'RO Service');
    setGpsLocation(cust.location || null);

    setAmcStartDate(cust.amcStartDate || '');
    setAmcEndDate(cust.amcEndDate || '');
    setAmcAmountPaid(cust.amcAmountPaid !== undefined ? cust.amcAmountPaid.toString() : '');
    setAmcBalance(cust.amcBalance !== undefined ? cust.amcBalance.toString() : '');

    setShowAddModal(true);
  };

  // Close form
  const handleCloseForm = () => {
    setShowAddModal(false);
    setEditingCustomer(null);
    setName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setGpsLocation(null);
    setAmcStartDate('');
    setAmcEndDate('');
    setAmcAmountPaid('');
    setAmcBalance('');
    setMsg(null);
  };

  // Compute AMC status
  const calculateAmcStatus = (endDate?: string): 'ACTIVE' | 'EXPIRED' | 'NO_AMC' => {
    if (!endDate) return 'NO_AMC';
    const end = new Date(endDate);
    const now = new Date();
    return end >= now ? 'ACTIVE' : 'EXPIRED';
  };

  // Submit Customer Add or Edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setMsg({ text: 'Customer name is required.', type: 'error' });
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      setMsg({ text: 'Valid 10-digit mobile number is required.', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    setMsg(null);

    const paidNum = amcAmountPaid ? parseFloat(amcAmountPaid) : undefined;
    const balNum = amcBalance ? parseFloat(amcBalance) : undefined;
    const status = calculateAmcStatus(amcEndDate);

    try {
      if (editingCustomer) {
        await onUpdateCustomer(editingCustomer.id, {
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          notes: notes.trim() || undefined,
          lastServiceOrProduct: lastService,
          location: gpsLocation || editingCustomer.location,
          amcStartDate: amcStartDate || undefined,
          amcEndDate: amcEndDate || undefined,
          amcAmountPaid: paidNum,
          amcBalance: balNum,
          amcStatus: status,
          updatedAt: new Date().toISOString(),
        });
        setMsg({ text: '✅ Customer & AMC details updated successfully!', type: 'success' });
      } else {
        await onAddCustomer({
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          notes: notes.trim() || undefined,
          lastServiceOrProduct: lastService,
          lastVisitDate: new Date().toISOString(),
          totalVisits: 1,
          location: gpsLocation || undefined,
          amcStartDate: amcStartDate || undefined,
          amcEndDate: amcEndDate || undefined,
          amcAmountPaid: paidNum,
          amcBalance: balNum,
          amcStatus: status,
          createdBy: user?.name,
        });
        setMsg({ text: '✅ New Customer added with GPS & AMC Details!', type: 'success' });
      }

      setTimeout(() => {
        handleCloseForm();
      }, 1000);
    } catch (err: any) {
      setMsg({ text: err.message || 'Failed to save customer', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered customer list
  const filteredCustomers = customers.filter((cust) => {
    const q = searchTerm.toLowerCase();
    return (
      cust.name.toLowerCase().includes(q) ||
      cust.phone.includes(q) ||
      cust.address.toLowerCase().includes(q) ||
      (cust.lastServiceOrProduct || '').toLowerCase().includes(q) ||
      (cust.notes || '').toLowerCase().includes(q)
    );
  });

  // Helper to find synced work/service logs for a customer by mobile number
  const getCustomerWorkHistory = (custPhone: string) => {
    const cleanPhone = custPhone.replace(/\D/g, '');
    return history.filter(
      (h) =>
        h.type === 'OUT' &&
        h.customerPhone &&
        h.customerPhone.replace(/\D/g, '').includes(cleanPhone)
    );
  };

  return (
    <div className="space-y-4 pb-20">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-sky-800 via-blue-800 to-indigo-900 text-white rounded-2xl p-3.5 shadow-md border border-sky-700/50 relative overflow-hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200 border border-sky-400/30 text-[10px] font-extrabold uppercase">
              <Users className="w-3 h-3 text-sky-300" />
              <span>Customer Database & AMC</span>
            </div>
            <h2 className="text-base sm:text-lg font-black tracking-tight mt-0.5">
              Total Customers ({customers.length})
            </h2>
          </div>

          <button
            onClick={() => {
              handleCloseForm();
              setShowAddModal(true);
            }}
            className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1 transition active:scale-95 shrink-0"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>+ Add</span>
          </button>
        </div>
      </div>

      {/* Search & Stats Bar */}
      <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search name, mobile no, locality, or notes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="px-3 py-1.5 bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 rounded-xl border border-sky-200 dark:border-sky-800 text-xs font-black shrink-0">
          {filteredCustomers.length} Total Customers
        </div>
      </div>

      {/* Selected Customer Embedded Map Modal */}
      {selectedMapCustomer && (
        <div className="bg-white dark:bg-slate-800 p-3 rounded-3xl border border-sky-300 dark:border-sky-800 shadow-xl space-y-2 animate-in fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-sky-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                {selectedMapCustomer.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <h4 className="font-black text-xs text-slate-900 dark:text-slate-100 truncate">
                  {selectedMapCustomer.name} ({selectedMapCustomer.phone})
                </h4>
                <p className="text-[10px] text-slate-500 truncate">
                  📍 {selectedMapCustomer.address}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedMapCustomer.location ? (
                <a
                  href={`https://www.google.com/maps?q=${selectedMapCustomer.location.latitude},${selectedMapCustomer.location.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[10px] font-extrabold flex items-center gap-1 shadow-xs hover:bg-emerald-500"
                >
                  <span>Google Navigation</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedMapCustomer.address)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-xl bg-sky-600 text-white text-[10px] font-extrabold flex items-center gap-1 shadow-xs hover:bg-sky-500"
                >
                  <span>Search Map</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}

              <button
                onClick={() => setSelectedMapCustomer(null)}
                className="p-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="h-60 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 relative">
            {selectedMapCustomer.location ? (
              <iframe
                title="Customer GPS Map"
                width="100%"
                height="100%"
                frameBorder="0"
                scrolling="no"
                marginHeight={0}
                marginWidth={0}
                src={`https://maps.google.com/maps?q=${selectedMapCustomer.location.latitude},${selectedMapCustomer.location.longitude}&z=16&output=embed`}
              />
            ) : (
              <iframe
                title="Customer Address Map"
                width="100%"
                height="100%"
                frameBorder="0"
                scrolling="no"
                marginHeight={0}
                marginWidth={0}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(selectedMapCustomer.address)}&z=15&output=embed`}
              />
            )}
          </div>
        </div>
      )}

      {/* Customer Add / Edit Modal Overlay */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto p-4 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <User className="w-4 h-4 text-sky-500" />
                <span>{editingCustomer ? 'Edit Customer & AMC Record' : 'Add New Customer Record'}</span>
              </h3>
              <button onClick={handleCloseForm} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {msg && (
              <div className={`p-2.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
                msg.type === 'success' 
                  ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border border-emerald-300' 
                  : 'bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-300'
              }`}>
                {msg.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
                <span>{msg.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              
              {/* Basic Customer Info */}
              <div className="space-y-2">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Customer Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Anil Verma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="e.g. 9812345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-700 dark:text-slate-300">
                      Address / Locality <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleFetchGps}
                      disabled={isGettingGps}
                      className="text-[10px] font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
                    >
                      <Navigation className={`w-3 h-3 ${isGettingGps ? 'animate-spin' : ''}`} />
                      <span>{isGettingGps ? 'Capturing GPS...' : 'Auto-Fill Live GPS'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Flat 302, Green Avenue, Indirapuram, Ghaziabad"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />

                  {gpsLocation && (
                    <div className="mt-1.5 p-2 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl border border-emerald-300 dark:border-emerald-800 text-[10px] text-emerald-800 dark:text-emerald-200 font-bold flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Navigation className="w-3 h-3 text-emerald-600" />
                        GPS Saved: {gpsLocation.latitude.toFixed(5)}, {gpsLocation.longitude.toFixed(5)}
                      </span>
                      <span className="text-[9px] text-emerald-600">Google Map Ready</span>
                    </div>
                  )}
                </div>
              </div>

              {/* AMC (Annual Maintenance Contract) Section */}
              <div className="p-3 bg-indigo-50/70 dark:bg-indigo-950/50 rounded-2xl border border-indigo-200 dark:border-indigo-800/60 space-y-2">
                <div className="text-xs font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5 uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>AMC Contract & Payment Details</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-indigo-950 dark:text-indigo-300 mb-0.5">
                      AMC Start Date (From)
                    </label>
                    <input
                      type="date"
                      value={amcStartDate}
                      onChange={(e) => setAmcStartDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-indigo-950 dark:text-indigo-300 mb-0.5">
                      AMC End Date (To)
                    </label>
                    <input
                      type="date"
                      value={amcEndDate}
                      onChange={(e) => setAmcEndDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-indigo-950 dark:text-indigo-300 mb-0.5">
                      AMC Amount Paid (₹)
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 2500"
                      value={amcAmountPaid}
                      onChange={(e) => setAmcAmountPaid(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-indigo-950 dark:text-indigo-300 mb-0.5">
                      Balance Pending (₹)
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 500"
                      value={amcBalance}
                      onChange={(e) => setAmcBalance(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-xl text-mono font-bold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Service & Notes */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Last Product / Service Done
                </label>
                <input
                  type="text"
                  placeholder="e.g. Kent Grand Plus RO Installation / Filter Replacement"
                  value={lastService}
                  onChange={(e) => setLastService(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Landmark / Special Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Near Mother Dairy booth, Gate 2 key code..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black shadow-md transition disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save Customer Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer List Cards */}
      <div className="space-y-3">
        {filteredCustomers.length === 0 ? (
          <div className="p-8 text-center bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
            <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-600 dark:text-slate-400">No customer records found</p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Customers automatically save here when stock is checked out, or you can add them manually.
            </p>
          </div>
        ) : (
          filteredCustomers.map((cust) => {
            const hasGps = !!cust.location;
            const mapsUrl = hasGps
              ? `https://www.google.com/maps?q=${cust.location!.latitude},${cust.location!.longitude}`
              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cust.address)}`;

            const customerWorkLogs = getCustomerWorkHistory(cust.phone);
            const isHistoryExpanded = expandedCustomerHistoryId === cust.id;

            // AMC status determination
            const amcStatus = cust.amcStatus || calculateAmcStatus(cust.amcEndDate);

            return (
              <div
                key={cust.id}
                className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2 transition hover:shadow-md"
              >
                {/* Header Info */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-blue-500 text-white font-black text-sm flex items-center justify-center shadow-xs shrink-0">
                      {cust.name.charAt(0)}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1 flex-wrap">
                        <h4 className="font-black text-sm text-slate-900 dark:text-slate-100 truncate">
                          {cust.name}
                        </h4>
                        
                        {/* AMC Status Pill */}
                        {amcStatus === 'ACTIVE' && (
                          <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border border-emerald-300 text-[9px] font-black uppercase flex items-center gap-0.5">
                            <ShieldCheck className="w-2.5 h-2.5 text-emerald-600" />
                            Active
                          </span>
                        )}
                        {amcStatus === 'EXPIRED' && (
                          <span className="px-1.5 py-0.2 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-200 border border-rose-300 text-[9px] font-black uppercase flex items-center gap-0.5">
                            <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
                            Expired
                          </span>
                        )}
                        {hasGps && (
                          <span className="px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 text-[9px] font-black uppercase flex items-center gap-0.5">
                            <Navigation className="w-2.5 h-2.5 text-sky-600" />
                            GPS
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <a href={`tel:${cust.phone}`} className="font-mono font-bold text-sky-600 dark:text-sky-400 hover:underline">
                          📱 {cust.phone}
                        </a>
                        <span>•</span>
                        <span>Visits: {cust.totalVisits || customerWorkLogs.length || 1}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleOpenEdit(cust)}
                      className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
                      title="Edit Customer & AMC"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => setSelectedMapCustomer(cust)}
                      className="px-2 py-1 rounded-xl bg-sky-100 hover:bg-sky-200 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center gap-1"
                    >
                      <MapPin className="w-3 h-3 text-sky-500" />
                      <span>Map</span>
                    </button>
                  </div>
                </div>

                {/* Address & Navigation Action */}
                <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                      Address / Locality
                    </div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                      {cust.address}
                    </div>
                    {cust.notes && (
                      <div className="text-[10px] text-amber-700 dark:text-amber-400 font-medium truncate mt-0.5">
                        📌 {cust.notes}
                      </div>
                    )}
                  </div>

                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1 shrink-0 transition"
                  >
                    <span>Navigate</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* AMC Contract Details Box */}
                {(cust.amcStartDate || cust.amcEndDate || cust.amcAmountPaid !== undefined || cust.amcBalance !== undefined) && (
                  <div className="p-3 bg-indigo-50/80 dark:bg-indigo-950/40 rounded-2xl border border-indigo-200/70 dark:border-indigo-800/50 space-y-1.5 text-xs">
                    <div className="text-[10px] font-black text-indigo-900 dark:text-indigo-300 uppercase tracking-wider flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                      <span>AMC Validity & Payment Status</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                      <div>
                        <span className="text-slate-500 text-[10px] block">Validity Period:</span>
                        <span>
                          {cust.amcStartDate ? new Date(cust.amcStartDate).toLocaleDateString('en-IN') : 'N/A'} -{' '}
                          {cust.amcEndDate ? new Date(cust.amcEndDate).toLocaleDateString('en-IN') : 'N/A'}
                        </span>
                      </div>

                      <div>
                        <span className="text-slate-500 text-[10px] block">Paid / Balance:</span>
                        <span className="font-mono">
                          ₹{cust.amcAmountPaid || 0}{' '}
                          <span className={`${(cust.amcBalance || 0) > 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-emerald-600'}`}>
                            (Due: ₹{cust.amcBalance || 0})
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Synced Work History Collapsible Header */}
                <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => setExpandedCustomerHistoryId(isHistoryExpanded ? null : cust.id)}
                    className="w-full flex items-center justify-between py-1 text-xs font-black text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    <span className="flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-sky-500" />
                      <span>Work & Service History ({customerWorkLogs.length} Records)</span>
                    </span>
                    {isHistoryExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {/* Expanded Work Logs List */}
                  {isHistoryExpanded && (
                    <div className="mt-2 space-y-2 animate-in fade-in">
                      {customerWorkLogs.length === 0 ? (
                        <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl text-center text-[11px] text-slate-500">
                          No direct stock out history recorded yet for this mobile number.
                        </div>
                      ) : (
                        customerWorkLogs.map((log) => (
                          <div
                            key={log.id}
                            className="p-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between font-extrabold text-[11px]">
                              <span className="text-slate-900 dark:text-slate-100 flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-sky-500" />
                                {new Date(log.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 text-[10px]">
                                {log.serviceDone || log.reason || 'Service'}
                              </span>
                            </div>

                            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                              📦 <span className="font-bold">{log.productName}</span> (Qty: {log.quantity})
                            </div>

                            <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                              <span>Staff: {log.userName}</span>
                              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                ₹{log.amountCollected || 0} ({log.paymentStatus || 'Paid'})
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
