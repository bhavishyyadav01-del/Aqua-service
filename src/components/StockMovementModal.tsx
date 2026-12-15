import React, { useState, useEffect } from 'react';
import { 
  X, 
  ArrowDownLeft, 
  ArrowUpRight, 
  AlertCircle, 
  PackageCheck, 
  Hash, 
  User,
  Boxes,
  MapPin,
  Phone,
  Wrench,
  ShieldAlert,
  IndianRupee,
  Plus,
  Trash2,
  ShoppingCart,
  Navigation,
  RotateCw
} from 'lucide-react';
import { Product, MovementType, MovementReason, UserSession, PaymentStatus, GPSLocation } from '../types';
import { reverseGeocode } from '../utils/reverseGeocode';

export interface DispatchItem {
  productId: string;
  productName: string;
  brand: string;
  quantity: number;
  unit: string;
  sellingPrice: number;
  stockAvailable: number;
}

export interface StockMovementBatchData {
  type: MovementType;
  items: {
    productId: string;
    quantity: number;
  }[];
  reason: MovementReason;
  referenceNo?: string;
  notes?: string;
  serviceDone?: string;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  customerLocation?: GPSLocation;
  paymentStatus?: PaymentStatus;
  amountCollected?: number;
  amountPaid?: number;
  balanceAmount?: number;
}

interface StockMovementModalProps {
  isOpen: boolean;
  type: MovementType;
  selectedProduct?: Product | null;
  products: Product[];
  user: UserSession | null;
  onClose: () => void;
  onSubmitMovement: (data: StockMovementBatchData) => void;
}

const REASONS_IN: MovementReason[] = [
  'New Stock Purchase',
  'Inventory Adjustment',
  'Warranty Exchange',
];

const REASONS_OUT: MovementReason[] = [
  'Customer Sale',
  'Service Installation',
  'Filter Replacement',
  'Warranty Exchange',
  'Damaged / Expired',
  'Inventory Adjustment',
];

const SERVICE_PRESETS = [
  'PAID SERVICE',
  'AMC RENEW',
  'M/S',
  'UNDER WARRANTY',
  'GENERAL SPARE PART SALE',
  'New RO Installation',
];

export const StockMovementModal: React.FC<StockMovementModalProps> = ({
  isOpen,
  type,
  selectedProduct,
  products,
  user,
  onClose,
  onSubmitMovement,
}) => {
  const isAdmin = user?.role === 'Admin';

  const [productId, setProductId] = useState<string>('');
  const [movementType, setMovementType] = useState<MovementType>(type);
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState<MovementReason>('Customer Sale');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');

  // Multi-Item Cart for Stock OUT
  const [dispatchItems, setDispatchItems] = useState<DispatchItem[]>([]);

  // Stock OUT specific service and customer fields
  const [serviceDone, setServiceDone] = useState<string>('PAID SERVICE');
  const [customService, setCustomService] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerLocation, setCustomerLocation] = useState<GPSLocation | null>(null);
  const [isGettingCustomerGps, setIsGettingCustomerGps] = useState<boolean>(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid Cash');
  const [amountCollected, setAmountCollected] = useState<number>(0);
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [balanceAmount, setBalanceAmount] = useState<number>(0);
  const [isCustomAmount, setIsCustomAmount] = useState<boolean>(false);

  const handleFetchCustomerGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation not supported by browser.');
      return;
    }
    setIsGettingCustomerGps(true);
    try {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (!pos || !pos.coords) {
            setIsGettingCustomerGps(false);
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
          setCustomerLocation(gps);
          if (!customerAddress) {
            setCustomerAddress(addr);
          }
          setIsGettingCustomerGps(false);
        },
        (err) => {
          setIsGettingCustomerGps(false);
          console.warn('GPS fetch error:', err?.message);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
      );
    } catch {
      setIsGettingCustomerGps(false);
    }
  };

  useEffect(() => {
    const initialType = (!isAdmin && type === 'IN') ? 'OUT' : type;
    setMovementType(initialType);

    if (selectedProduct) {
      setProductId(selectedProduct.id);
      setDispatchItems([{
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        brand: selectedProduct.brand,
        quantity: 1,
        unit: selectedProduct.unit,
        sellingPrice: selectedProduct.sellingPrice,
        stockAvailable: selectedProduct.quantity,
      }]);
    } else if (products.length > 0) {
      setProductId(products[0].id);
      setDispatchItems([]);
    }

    setQuantity(1);
    setError('');
    setCustomerName('');
    setCustomerAddress('');
    setCustomerPhone('');
    setCustomerLocation(null);
    setServiceDone('PAID SERVICE');
    setCustomService('');
    setPaymentStatus('Paid Cash');
    setAmountCollected(0);
    setAmountPaid(0);
    setBalanceAmount(0);
    setIsCustomAmount(false);

    if (initialType === 'IN') {
      setReason('New Stock Purchase');
    } else {
      setReason('Customer Sale');
      // Auto-fetch GPS location immediately for fast stock out
      if (navigator.geolocation) {
        setIsGettingCustomerGps(true);
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const { latitude, longitude, accuracy } = pos.coords;
            let addr = `Lat: ${latitude.toFixed(4)}, Long: ${longitude.toFixed(4)}`;
            try {
              const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`);
              if (res.ok) {
                const data = await res.json();
                if (data.display_name) {
                  addr = data.display_name.split(',').slice(0, 3).join(',');
                }
              }
            } catch {
              // fallback
            }
            const gps: GPSLocation = {
              latitude,
              longitude,
              accuracy: Math.round(accuracy),
              address: addr,
              timestamp: new Date().toISOString(),
            };
            setCustomerLocation(gps);
            setCustomerAddress((prev) => prev || addr);
            setIsGettingCustomerGps(false);
          },
          () => {
            setIsGettingCustomerGps(false);
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      }
    }
  }, [isOpen, type, selectedProduct, products, isAdmin]);

  // Recalculate default total amount collected whenever dispatchItems changes
  useEffect(() => {
    if (movementType === 'OUT') {
      let total = amountCollected;
      if (!isCustomAmount) {
        if (dispatchItems.length > 0) {
          total = dispatchItems.reduce((sum, item) => sum + (item.sellingPrice * item.quantity), 0);
        } else {
          const p = products.find((prod) => prod.id === productId);
          if (p) {
            total = p.sellingPrice * quantity;
          }
        }
        setAmountCollected(total);
      }

      if (paymentStatus === 'Paid Cash' || paymentStatus === 'Paid Online (UPI)') {
        setAmountPaid(total);
        setBalanceAmount(0);
      } else if (paymentStatus === 'Warranty / Free Service') {
        setAmountCollected(0);
        setAmountPaid(0);
        setBalanceAmount(0);
      } else if (paymentStatus === 'Partial / Balance Pending') {
        const currentPaid = Math.min(amountPaid, total);
        setBalanceAmount(Math.max(0, total - currentPaid));
      }
    }
  }, [dispatchItems, productId, quantity, products, movementType, isCustomAmount, paymentStatus]);

  const handlePaymentStatusChange = (status: PaymentStatus) => {
    setPaymentStatus(status);
    if (status === 'Paid Cash' || status === 'Paid Online (UPI)') {
      setAmountPaid(amountCollected);
      setBalanceAmount(0);
    } else if (status === 'Warranty / Free Service') {
      setAmountCollected(0);
      setAmountPaid(0);
      setBalanceAmount(0);
    } else if (status === 'Partial / Balance Pending') {
      const initialPaid = amountPaid > 0 && amountPaid < amountCollected ? amountPaid : 0;
      setAmountPaid(initialPaid);
      setBalanceAmount(Math.max(0, amountCollected - initialPaid));
    }
  };

  const handleBillAmountChange = (val: number) => {
    setIsCustomAmount(true);
    setAmountCollected(val);
    if (paymentStatus === 'Paid Cash' || paymentStatus === 'Paid Online (UPI)') {
      setAmountPaid(val);
      setBalanceAmount(0);
    } else {
      setBalanceAmount(Math.max(0, val - amountPaid));
    }
  };

  const handleAmountPaidChange = (paid: number) => {
    setAmountPaid(paid);
    setBalanceAmount(Math.max(0, amountCollected - paid));
  };

  const handleBalanceAmountChange = (bal: number) => {
    setBalanceAmount(bal);
    setAmountPaid(Math.max(0, amountCollected - bal));
  };

  if (!isOpen) return null;

  const currentProduct = products.find((p) => p.id === productId);
  const currentQty = currentProduct?.quantity || 0;
  const newQty = movementType === 'IN' ? currentQty + quantity : currentQty - quantity;

  // Add selected item to multi-product dispatch list
  const handleAddProductToDispatch = () => {
    if (!currentProduct) return;

    if (quantity <= 0) {
      setError('Quantity must be at least 1');
      return;
    }

    if (quantity > currentProduct.quantity) {
      setError(`Only ${currentProduct.quantity} ${currentProduct.unit} available in stock for ${currentProduct.name}`);
      return;
    }

    setError('');

    // Check if already in list
    const existingIndex = dispatchItems.findIndex(i => i.productId === currentProduct.id);
    if (existingIndex >= 0) {
      const updated = [...dispatchItems];
      const newTotalQty = updated[existingIndex].quantity + quantity;
      if (newTotalQty > currentProduct.quantity) {
        setError(`Cannot exceed stock limit (${currentProduct.quantity} ${currentProduct.unit}) for ${currentProduct.name}`);
        return;
      }
      updated[existingIndex].quantity = newTotalQty;
      setDispatchItems(updated);
    } else {
      setDispatchItems([
        ...dispatchItems,
        {
          productId: currentProduct.id,
          productName: currentProduct.name,
          brand: currentProduct.brand,
          quantity: quantity,
          unit: currentProduct.unit,
          sellingPrice: currentProduct.sellingPrice,
          stockAvailable: currentProduct.quantity,
        }
      ]);
    }

    setQuantity(1);
  };

  const handleRemoveDispatchItem = (prodId: string) => {
    setDispatchItems(dispatchItems.filter(i => i.productId !== prodId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Role Enforcement Check for Stock IN
    if (movementType === 'IN' && !isAdmin) {
      setError('🔒 Unauthorized: Stock IN inventory can ONLY be added by an Admin.');
      return;
    }

    // Determine items list
    let finalItemsList: { productId: string; quantity: number }[] = [];

    if (movementType === 'OUT') {
      if (dispatchItems.length > 0) {
        finalItemsList = dispatchItems.map(i => ({ productId: i.productId, quantity: i.quantity }));
      } else if (currentProduct) {
        if (quantity <= 0) {
          setError('Quantity must be at least 1');
          return;
        }
        if (quantity > currentProduct.quantity) {
          setError(`Cannot issue ${quantity} ${currentProduct.unit}. Only ${currentProduct.quantity} available.`);
          return;
        }
        finalItemsList = [{ productId: currentProduct.id, quantity }];
      } else {
        setError('Please select at least one product for stock dispatch.');
        return;
      }

      // Optional customer info for fast Stock OUT
      const finalCustomerName = customerName.trim() || 'Walk-in / On-Site Service Customer';
      const finalCustomerPhone = customerPhone.trim();
      const finalCustomerAddress = customerAddress.trim() || customerLocation?.address || 'On-Field Location';
    } else {
      // Stock IN
      if (!currentProduct) {
        setError('Please select a valid product');
        return;
      }
      if (quantity <= 0) {
        setError('Quantity must be at least 1');
        return;
      }
      finalItemsList = [{ productId: currentProduct.id, quantity }];
    }

    const finalService = serviceDone === 'Other' ? customService.trim() : serviceDone;

    onSubmitMovement({
      type: movementType,
      items: finalItemsList,
      reason,
      referenceNo: referenceNo.trim() || undefined,
      notes: notes.trim() || undefined,
      ...(movementType === 'OUT' && {
        serviceDone: finalService || 'General Service',
        customerName: customerName.trim() || 'Walk-in / Service Customer',
        customerAddress: customerAddress.trim() || customerLocation?.address || 'Field Location',
        customerPhone: customerPhone.trim() || undefined,
        customerLocation: customerLocation || undefined,
        paymentStatus,
        amountCollected: amountCollected || 0,
        amountPaid: paymentStatus === 'Warranty / Free Service' ? 0 : (paymentStatus === 'Partial / Balance Pending' ? amountPaid : amountCollected),
        balanceAmount: paymentStatus === 'Partial / Balance Pending' ? balanceAmount : 0,
      }),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 bg-slate-900/80 backdrop-blur-sm animate-in fade-in">
      {/* Compact Dialog Box */}
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto max-h-[85vh] flex flex-col">
        
        {/* Compact Header Banner */}
        <div className={`px-3 py-2 text-white flex items-center justify-between shrink-0 ${
          movementType === 'IN'
            ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
            : 'bg-gradient-to-r from-amber-600 to-orange-600'
        }`}>
          <div className="flex items-center gap-1.5">
            <div className="w-7 h-7 rounded-lg bg-white/20 backdrop-blur-md flex items-center justify-center font-black shrink-0">
              {movementType === 'IN' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="text-xs font-extrabold leading-tight">
                Stock {movementType === 'IN' ? 'IN' : 'OUT (Dispatch)'}
              </h3>
              <p className="text-[9px] text-white/80">
                {user?.name || 'Staff'} ({user?.role || 'Staff'})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-full bg-white/10 hover:bg-white/20 transition text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Form Body - Compact padding & text */}
        <form onSubmit={handleSubmit} className="p-2.5 space-y-2.5 overflow-y-auto flex-1 text-xs">
          
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-[11px] font-semibold flex items-center gap-2 border border-rose-200 dark:border-rose-800/40">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Toggle IN / OUT Buttons (Admin Only) */}
          {isAdmin && (
            <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  setMovementType('IN');
                  setReason('New Stock Purchase');
                  setError('');
                }}
                className={`flex-1 py-1 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1 ${
                  movementType === 'IN'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                <span>Stock IN (Receive)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMovementType('OUT');
                  setReason('Customer Sale');
                  setError('');
                }}
                className={`flex-1 py-1 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1 ${
                  movementType === 'OUT'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Stock OUT (Service)</span>
              </button>
            </div>
          )}

          {!isAdmin && movementType === 'IN' && (
            <div className="p-2 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 rounded-xl border border-amber-200 dark:border-amber-800 flex items-center gap-2 text-[10px]">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              <span>Stock IN is restricted to Admin users. Ask Admin to add incoming stock.</span>
            </div>
          )}

          {/* Product Picker & Quantity Row */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-extrabold text-slate-800 dark:text-slate-200">
                {movementType === 'OUT' ? 'Select Stock Product / Spare Part' : 'Product to Receive'}
              </label>
              {currentProduct && (
                <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400">
                  In Stock: {currentProduct.quantity} {currentProduct.unit}
                </span>
              )}
            </div>

            <div className="relative">
              <Boxes className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full pl-8 pr-7 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.brand}] {p.name} (Stock: {p.quantity}) — ₹{p.sellingPrice}
                  </option>
                ))}
              </select>
            </div>

            {/* Quantity Controls & Add to Dispatch List Button */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-extrabold text-base hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition flex items-center justify-center border border-slate-200 dark:border-slate-700"
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-14 h-8 text-center font-extrabold text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-extrabold text-base hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition flex items-center justify-center border border-slate-200 dark:border-slate-700"
                >
                  +
                </button>
              </div>

              {movementType === 'OUT' ? (
                <button
                  type="button"
                  onClick={handleAddProductToDispatch}
                  className="flex-1 h-8 px-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] rounded-xl shadow-xs transition flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add to Dispatch</span>
                </button>
              ) : (
                <div className="flex-1 text-[10px] text-slate-500 dark:text-slate-400 font-medium text-right">
                  Forecast Qty: <span className="font-extrabold text-emerald-600 dark:text-emerald-400">{newQty} {currentProduct?.unit}</span>
                </div>
              )}
            </div>
          </div>

          {/* MULTI-ITEM DISPATCH LIST (For Stock OUT) */}
          {movementType === 'OUT' && (
            <div className="p-2.5 bg-amber-50/60 dark:bg-amber-950/20 rounded-2xl border border-amber-200/80 dark:border-amber-800/60 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1 font-extrabold text-amber-900 dark:text-amber-200">
                  <ShoppingCart className="w-3.5 h-3.5 text-amber-600" />
                  <span>Selected Dispatch Items ({dispatchItems.length})</span>
                </div>
                {dispatchItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDispatchItems([])}
                    className="text-[10px] text-rose-600 hover:underline font-bold"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {dispatchItems.length === 0 ? (
                <div className="p-2 text-center text-[10px] text-slate-500 italic bg-white/60 dark:bg-slate-900/60 rounded-xl border border-dashed border-amber-300/60">
                  Multiple items can be added for 1 customer job (e.g. Filter + Membrane + Pre-Filter).
                  If empty, the selected item above will be issued.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                  {dispatchItems.map((item) => (
                    <div
                      key={item.productId}
                      className="p-2 bg-white dark:bg-slate-800 rounded-xl border border-amber-200 dark:border-slate-700 flex items-center justify-between text-[11px] gap-2 shadow-2xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                          {item.productName}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-2">
                          <span>{item.brand}</span>
                          <span>• ₹{item.sellingPrice} / unit</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-bold">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-950 dark:bg-amber-900 dark:text-amber-100 text-[10px]">
                          {item.quantity} {item.unit} = ₹{item.sellingPrice * item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDispatchItem(item.productId)}
                          className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* DEDICATED CUSTOMER & SERVICE ENTRY (Stock OUT) */}
          {movementType === 'OUT' && (
            <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-extrabold text-[11px]">
                <Wrench className="w-3.5 h-3.5 text-amber-600" />
                <span>Customer & Service Installation Details</span>
              </div>

              {/* Service Done Preset Chips */}
              <div className="flex flex-wrap gap-1">
                {SERVICE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setServiceDone(preset)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition border ${
                      serviceDone === preset
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {serviceDone === 'Other' && (
                <input
                  type="text"
                  required
                  placeholder="Specify custom service..."
                  value={customService}
                  onChange={(e) => setCustomService(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100"
                />
              )}

              {/* Customer Name & Phone Grid */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                    Customer Name <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Customer Name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full pl-8 pr-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                    Mobile No. <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="tel"
                      maxLength={10}
                      placeholder="9812345678"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full pl-8 pr-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Customer Address */}
              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300">
                    Address / Locality <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleFetchCustomerGps}
                    disabled={isGettingCustomerGps}
                    className="text-[10px] font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
                  >
                    <Navigation className={`w-3 h-3 ${isGettingCustomerGps ? 'animate-spin' : ''}`} />
                    <span>{isGettingCustomerGps ? 'Detecting Location...' : 'Re-Detect GPS Location'}</span>
                  </button>
                </div>
                <div className="relative">
                  <MapPin className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Auto-filled with GPS or enter address"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    className="w-full pl-8 pr-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100"
                  />
                </div>

                {customerLocation ? (
                  <div className="mt-1.5 p-2 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl border border-emerald-300 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-200 font-bold flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                      <span>📍 GPS Recorded: {customerLocation.latitude.toFixed(4)}, {customerLocation.longitude.toFixed(4)}</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100 text-[9px] uppercase font-black">
                      Verified
                    </span>
                  </div>
                ) : (
                  <div className="mt-1.5 p-1.5 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800 text-[10px] text-amber-800 dark:text-amber-200 font-medium flex items-center justify-between">
                    <span>{isGettingCustomerGps ? '📍 Detecting current GPS location...' : '📍 Location will be auto-attached'}</span>
                  </div>
                )}
              </div>

              {/* Payment Details Section */}
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                      Payment Mode
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => handlePaymentStatusChange(e.target.value as PaymentStatus)}
                      className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="Paid Cash">Paid Cash</option>
                      <option value="Paid Online (UPI)">Paid Online (UPI)</option>
                      <option value="Partial / Balance Pending">Partial / Balance Pending</option>
                      <option value="Warranty / Free Service">Warranty / Free Service</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                      Total Bill Amount (₹)
                    </label>
                    <div className="relative">
                      <IndianRupee className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={amountCollected}
                        onChange={(e) => handleBillAmountChange(parseFloat(e.target.value) || 0)}
                        className="w-full pl-8 pr-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-black focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Partial Payment Money Paid and Money Balance Inputs */}
                {paymentStatus === 'Partial / Balance Pending' && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-extrabold text-amber-700 dark:text-amber-400 uppercase tracking-wide">
                      <span>Partial Breakdown</span>
                      <span className="bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 px-1.5 py-0.2 rounded font-bold">
                        Pending: ₹{balanceAmount}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-400 mb-0.5">
                          Money Paid (₹)
                        </label>
                        <div className="relative">
                          <IndianRupee className="absolute left-2.5 top-2 w-3.5 h-3.5 text-emerald-500" />
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={amountPaid}
                            onChange={(e) => handleAmountPaidChange(parseFloat(e.target.value) || 0)}
                            className="w-full pl-8 pr-2 py-1.5 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded-xl text-xs font-mono font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 text-emerald-900 dark:text-emerald-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-rose-700 dark:text-rose-400 mb-0.5">
                          Money Balance (₹)
                        </label>
                        <div className="relative">
                          <IndianRupee className="absolute left-2.5 top-2 w-3.5 h-3.5 text-rose-500" />
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={balanceAmount}
                            onChange={(e) => handleBalanceAmountChange(parseFloat(e.target.value) || 0)}
                            className="w-full pl-8 pr-2 py-1.5 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 rounded-xl text-xs font-mono font-black focus:outline-none focus:ring-2 focus:ring-rose-500 text-rose-900 dark:text-rose-100"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Reason & Reference No Row */}
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                Purpose Reason
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as MovementReason)}
                className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                {(movementType === 'IN' ? REASONS_IN : REASONS_OUT).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                Job Card / Ref No.
              </label>
              <div className="relative">
                <Hash className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="JOB-2026"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  className="w-full pl-8 pr-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Additional Notes */}
          <div>
            <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
              Service Notes <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Filter kit replaced. TDS set to 40."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
            />
          </div>

          {/* Submit Action Button */}
          <button
            type="submit"
            disabled={movementType === 'IN' && !isAdmin}
            className={`w-full py-2.5 px-3 font-bold text-xs text-white rounded-xl shadow-md transition active:scale-[0.98] flex items-center justify-center gap-1.5 ${
              movementType === 'IN'
                ? isAdmin
                  ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20'
                  : 'bg-slate-400 cursor-not-allowed shadow-none'
                : 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/20'
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            <span>
              {movementType === 'IN'
                ? isAdmin
                  ? 'Confirm Stock IN (+ Received)'
                  : 'Stock IN Restricted (Admin Only)'
                : dispatchItems.length > 1
                ? `Confirm Dispatch (${dispatchItems.length} Products)`
                : 'Confirm Service & Stock OUT'}
            </span>
          </button>

        </form>

      </div>
    </div>
  );
};
