import React, { useState, useMemo } from 'react';
import { 
  History, 
  Search, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Download, 
  Calendar, 
  User, 
  Hash, 
  X,
  MapPin,
  Phone,
  Wrench,
  Printer,
  CreditCard,
  IndianRupee,
  CheckCircle2
} from 'lucide-react';
import { StockMovement, MovementType } from '../types';
import { printReportHtml } from '../utils/printReport';

interface HistoryLogProps {
  history: StockMovement[];
  onClearHistory?: () => void;
}

export const HistoryLog: React.FC<HistoryLogProps> = ({ history, onClearHistory }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<MovementType | 'ALL'>('ALL');

  // Filter history
  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      // Type filter
      if (selectedType !== 'ALL' && item.type !== selectedType) {
        return false;
      }

      // Search term filter
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchProduct = item.productName.toLowerCase().includes(query);
        const matchUser = item.userName.toLowerCase().includes(query);
        const matchReason = item.reason.toLowerCase().includes(query);
        const matchRef = item.referenceNo?.toLowerCase().includes(query) || false;
        const matchNotes = item.notes?.toLowerCase().includes(query) || false;

        // Stock OUT specific matching
        const matchCustomerName = item.customerName?.toLowerCase().includes(query) || false;
        const matchCustomerAddr = item.customerAddress?.toLowerCase().includes(query) || false;
        const matchCustomerPhone = item.customerPhone?.includes(query) || false;
        const matchService = item.serviceDone?.toLowerCase().includes(query) || false;
        const matchPayment = item.paymentStatus?.toLowerCase().includes(query) || false;

        if (
          !matchProduct &&
          !matchUser &&
          !matchReason &&
          !matchRef &&
          !matchNotes &&
          !matchCustomerName &&
          !matchCustomerAddr &&
          !matchCustomerPhone &&
          !matchService &&
          !matchPayment
        ) {
          return false;
        }
      }

      return true;
    });
  }, [history, selectedType, searchTerm]);

  // Export CSV Report
  const handleExportCSV = () => {
    if (filteredHistory.length === 0) return;

    const headers = [
      'Date',
      'Time',
      'Product Name',
      'Category',
      'Movement Type',
      'Quantity',
      'Previous Qty',
      'New Qty',
      'Reason',
      'Service Done',
      'Customer Name',
      'Customer Address',
      'Customer Mobile',
      'Payment Status',
      'Amount Collected (₹)',
      'Ref No',
      'Notes',
      'User Name',
      'Role',
    ];

    const rows = filteredHistory.map(item => {
      const dt = new Date(item.timestamp);
      return [
        dt.toLocaleDateString(),
        dt.toLocaleTimeString(),
        `"${item.productName.replace(/"/g, '""')}"`,
        `"${item.category}"`,
        item.type,
        item.quantity,
        item.previousQty,
        item.newQty,
        `"${item.reason}"`,
        `"${item.serviceDone || ''}"`,
        `"${item.customerName || ''}"`,
        `"${item.customerAddress || ''}"`,
        `"${item.customerPhone || ''}"`,
        `"${item.paymentStatus || ''}"`,
        item.amountCollected || 0,
        `"${item.referenceNo || ''}"`,
        `"${item.notes || ''}"`,
        `"${item.userName}"`,
        item.userRole,
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Aqua_Services_Stock_Movement_History_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export PDF Report
  const handleExportPDF = () => {
    if (filteredHistory.length === 0) return;

    const rowsHtml = filteredHistory.map((item, idx) => {
      const dt = new Date(item.timestamp);
      const isIN = item.type === 'IN';
      return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 8px; text-align: center; font-weight: bold;">${idx + 1}</td>
          <td style="padding: 8px;">${dt.toLocaleDateString('en-IN')} ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
          <td style="padding: 8px; font-weight: bold; color: #0f172a;">${item.productName}</td>
          <td style="padding: 8px; text-align: center;">
            <span style="color: ${isIN ? '#059669' : '#dc2626'}; font-weight: bold;">
              ${isIN ? '+' : '-'}${item.quantity}
            </span>
          </td>
          <td style="padding: 8px;">${item.customerName || item.reason || '-'}</td>
          <td style="padding: 8px; text-align: center;">${item.serviceDone || '-'}</td>
          <td style="padding: 8px; text-align: center; font-weight: bold; color: #0284c7;">
            ${item.amountCollected ? `₹${item.amountCollected}` : '-'}
          </td>
          <td style="padding: 8px;">${item.userName} (${item.userRole})</td>
        </tr>
      `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Aqua Services - Stock Movement Report</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 25px; color: #1e293b; background: #fff; }
          .logo { font-size: 20px; font-weight: 900; color: #0284c7; text-align: center; }
          .sub { text-align: center; color: #64748b; font-size: 11px; font-weight: bold; margin-top: 4px; margin-bottom: 20px; text-transform: uppercase; }
          .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; margin-bottom: 15px; display: flex; justify-content: space-between; font-size: 12px; background: #f8fafc; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th { background: #0284c7; color: white; padding: 8px; text-align: left; font-size: 10px; text-transform: uppercase; }
          .footer { margin-top: 30px; display: flex; justify-content: space-between; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="logo">💧 AQUA SERVICES & STOCK MANAGEMENT</div>
        <div class="sub">Stock Audit & Dispatch History Statement</div>
        <div class="card">
          <div><strong>Total Records:</strong> ${filteredHistory.length} Entries</div>
          <div><strong>Generated On:</strong> ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="text-align:center;">#</th>
              <th>Date & Time</th>
              <th>Product</th>
              <th style="text-align:center;">Qty</th>
              <th>Customer / Reason</th>
              <th style="text-align:center;">Service</th>
              <th style="text-align:center;">Amount</th>
              <th>Logged By</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        <div class="footer">
          <div>Aqua Services Water Purifier Systems</div>
          <div>Authorized Signature: _______________________</div>
        </div>
        <script>
          window.onload = function() { window.print(); };
        </script>
      </body>
      </html>
    `;

    printReportHtml(htmlContent);
  };

  return (
    <div className="pb-24 space-y-4 animate-in fade-in duration-300">
      
      {/* Header & Controls */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-3 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-300 flex items-center justify-center font-bold shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                Stock Audit & Dispatch Logs
              </h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Synchronized history logs ({filteredHistory.length} entries)
              </p>
            </div>
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleExportCSV}
              disabled={filteredHistory.length === 0}
              className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-sky-50 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold text-[11px] transition flex items-center gap-1 border border-slate-200 dark:border-slate-600 disabled:opacity-50"
              title="Export CSV Report"
            >
              <Download className="w-3 h-3 text-sky-600" />
              <span>CSV</span>
            </button>

            <button
              onClick={handleExportPDF}
              disabled={filteredHistory.length === 0}
              className="px-2 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] transition flex items-center gap-1 border border-sky-500 shadow-xs disabled:opacity-50"
              title="Print / Export PDF Report"
            >
              <Printer className="w-3 h-3 text-white" />
              <span>PDF</span>
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by product, customer, phone, or service..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-8 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Type Tabs */}
        <div className="flex rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5 border border-slate-200 dark:border-slate-800 text-[11px]">
          <button
            onClick={() => setSelectedType('ALL')}
            className={`flex-1 py-1 font-bold rounded-md transition ${
              selectedType === 'ALL'
                ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            All Logs ({history.length})
          </button>

          <button
            onClick={() => setSelectedType('IN')}
            className={`flex-1 py-1 font-bold rounded-md transition flex items-center justify-center gap-1 ${
              selectedType === 'IN'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <ArrowDownLeft className="w-3 h-3" />
            <span>Stock IN</span>
          </button>

          <button
            onClick={() => setSelectedType('OUT')}
            className={`flex-1 py-1 font-bold rounded-md transition flex items-center justify-center gap-1 ${
              selectedType === 'OUT'
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <ArrowUpRight className="w-3 h-3" />
            <span>Stock OUT</span>
          </button>
        </div>
      </div>

      {/* History Log Feed */}
      {filteredHistory.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 text-center border border-slate-200 dark:border-slate-700 shadow-xs space-y-1.5">
          <History className="w-7 h-7 mx-auto text-slate-300" />
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">No movement logs found</h3>
          <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
            Transactions and customer installations will automatically record here.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredHistory.map((item) => {
            const dateObj = new Date(item.timestamp);
            const dateStr = dateObj.toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });
            const timeStr = dateObj.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            });

            const isIN = item.type === 'IN';

            return (
              <div
                key={item.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl p-3 border shadow-xs space-y-2.5 ${
                  isIN 
                    ? 'border-emerald-200 dark:border-emerald-900/60' 
                    : 'border-rose-200 dark:border-rose-900/60'
                }`}
              >
                {/* Header Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black shrink-0 ${
                      isIN
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                    }`}>
                      {isIN ? <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                          {item.productName}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black tracking-wide uppercase shrink-0 ${
                          isIN 
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' 
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                        }`}>
                          {isIN ? 'STOCK IN' : 'STOCK OUT'}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate flex items-center gap-1 mt-0.5">
                        <span>{item.reason}</span>
                        {item.serviceDone && (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">
                            • {item.serviceDone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quantity Delta Badge */}
                  <div className="text-right shrink-0">
                    <div className={`text-sm font-black ${
                      isIN ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}>
                      {isIN ? '+' : '-'}{item.quantity} {item.unit}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {item.previousQty} → {item.newQty}
                    </div>
                  </div>
                </div>

                {/* STOCK OUT CUSTOMER CARD */}
                {!isIN && (item.customerName || item.customerAddress) && (
                  <div className="p-2.5 bg-rose-50/60 dark:bg-rose-950/30 rounded-xl border border-rose-200/60 dark:border-rose-900/40 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 font-black text-slate-900 dark:text-slate-100 truncate">
                        <User className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span className="truncate">Customer: {item.customerName || 'N/A'}</span>
                      </div>

                      {/* Payment Status Badge */}
                      {item.paymentStatus && (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                          item.paymentStatus === 'Paid Cash'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : item.paymentStatus === 'Paid Online (UPI)'
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                            : item.paymentStatus === 'Partial / Balance Pending'
                            ? 'bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100'
                            : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                        }`}>
                          {item.paymentStatus}
                        </span>
                      )}
                    </div>

                    {/* Address & Phone */}
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <div className="flex items-center gap-1 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{item.customerAddress || 'No address provided'}</span>
                      </div>

                      {item.customerAddress && (
                        <a
                          href={
                            item.customerLocation
                              ? `https://www.google.com/maps?q=${item.customerLocation.latitude},${item.customerLocation.longitude}`
                              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.customerAddress)}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 shrink-0 shadow-xs"
                          title="Open Google Maps Navigation"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Map</span>
                        </a>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-rose-200/50 dark:border-rose-900/40 flex-wrap gap-2">
                      {item.customerPhone ? (
                        <a
                          href={`tel:${item.customerPhone}`}
                          className="flex items-center gap-1 font-mono font-bold text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          <span>+91 {item.customerPhone}</span>
                        </a>
                      ) : (
                        <span className="text-slate-400 italic">No mobile provided</span>
                      )}

                      {item.amountCollected !== undefined && (
                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          <div className="font-extrabold text-slate-800 dark:text-slate-200">
                            <span className="text-slate-400 font-normal">Bill:</span> ₹{item.amountCollected}
                          </div>

                          <div className="font-extrabold text-emerald-600 dark:text-emerald-400">
                            <span className="text-slate-400 font-normal">Paid:</span> ₹{item.amountPaid !== undefined ? item.amountPaid : item.amountCollected}
                          </div>

                          {(item.balanceAmount !== undefined ? item.balanceAmount > 0 : (item.paymentStatus === 'Partial / Balance Pending')) && (
                            <div className="font-black bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 px-1.5 py-0.5 rounded text-[10px]">
                              Due: ₹{item.balanceAmount !== undefined ? item.balanceAmount : (item.amountCollected - (item.amountPaid || 0))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Details Footer Bar */}
                <div className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-900/60 p-2 rounded-xl text-slate-600 dark:text-slate-300 flex-wrap gap-2">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{dateStr} at {timeStr}</span>
                  </div>

                  <div className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                    <User className="w-3.5 h-3.5 text-sky-500" />
                    <span>Tech: {item.userName}</span>
                  </div>

                  {item.referenceNo && (
                    <div className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-lg border border-indigo-200/50 dark:border-indigo-800/40">
                      Ref: {item.referenceNo}
                    </div>
                  )}
                </div>

                {/* Optional Notes */}
                {item.notes && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-900/40 px-2.5 py-1 rounded-lg italic border border-slate-100 dark:border-slate-800">
                    "{item.notes}"
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};
