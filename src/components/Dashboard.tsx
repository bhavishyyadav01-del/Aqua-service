import React, { useState } from 'react';
import { 
  TrendingUp, 
  AlertTriangle, 
  Boxes, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Sparkles, 
  Layers, 
  Search, 
  ChevronRight,
  ShieldAlert,
  Clock,
  CircleDollarSign,
  MapPin,
  Radio,
  Plus,
  Trash2,
  FolderPlus,
  X
} from 'lucide-react';
import { Product, StockMovement, InventoryStats, UserSession, Category } from '../types';

interface DashboardProps {
  products: Product[];
  history: StockMovement[];
  stats: InventoryStats;
  user: UserSession | null;
  allCategories?: Category[];
  onNavigateToStock: (categoryFilter?: Category, lowStockOnly?: boolean) => void;
  onQuickStockIn: (product?: Product) => void;
  onQuickStockOut: (product?: Product) => void;
  onAddNewProduct: () => void;
  onAddCategory?: (categoryName: string) => boolean;
  onDeleteCategory?: (categoryName: string) => boolean;
  onNavigateToAttendance?: () => void;
  onNavigateToHistory?: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  products,
  history,
  stats,
  user,
  allCategories = [],
  onNavigateToStock,
  onQuickStockIn,
  onQuickStockOut,
  onAddNewProduct,
  onAddCategory,
  onDeleteCategory,
  onNavigateToAttendance,
  onNavigateToHistory,
}) => {
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const lowStockItems = products.filter(p => p.quantity <= p.lowStockThreshold);

  // Group products by Category
  const categoryCounts: Record<string, { count: number; totalQty: number }> = {};
  products.forEach(p => {
    if (!categoryCounts[p.category]) {
      categoryCounts[p.category] = { count: 0, totalQty: 0 };
    }
    categoryCounts[p.category].count += 1;
    categoryCounts[p.category].totalQty += p.quantity;
  });

  // Unique merged list of categories
  const categoriesList = Array.from(new Set([...allCategories, ...Object.keys(categoryCounts)]));

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || !onAddCategory) return;
    const success = onAddCategory(newCatName.trim());
    if (success) {
      setNewCatName('');
      setShowAddCategoryModal(false);
    }
  };

  return (
    <div className="pb-28 space-y-5 animate-in fade-in duration-300">
      
      {/* 2 BIG PRIMARY ACTION BUTTONS AT THE VERY TOP FOR EASY 1-TAP ACTION */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={() => onQuickStockOut()}
          className="p-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-slate-950 font-black text-lg shadow-xl hover:brightness-110 active:scale-98 transition flex items-center justify-between border-2 border-amber-300"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center shadow-md shrink-0">
              <ArrowUpRight className="w-7 h-7 stroke-[3]" />
            </div>
            <div className="text-left">
              <div className="text-xl font-black text-slate-950 leading-tight">⚡ STOCK OUT</div>
              <div className="text-xs font-bold text-slate-900">Sell / Give Items & GPS Record</div>
            </div>
          </div>
          <ChevronRight className="w-6 h-6 text-slate-950" />
        </button>

        {user?.role === 'Admin' && (
          <button
            onClick={() => onQuickStockIn()}
            className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white font-black text-lg shadow-xl hover:brightness-110 active:scale-98 transition flex items-center justify-between border-2 border-emerald-400"
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white text-emerald-700 flex items-center justify-center shadow-md shrink-0">
                <ArrowDownLeft className="w-7 h-7 stroke-[3]" />
              </div>
              <div className="text-left">
                <div className="text-xl font-black text-white leading-tight">📥 STOCK IN</div>
                <div className="text-xs font-bold text-emerald-100">Add New Received Stock</div>
              </div>
            </div>
            <ChevronRight className="w-6 h-6 text-white" />
          </button>
        )}
      </div>

      {/* Quick Stat Bar */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => onNavigateToStock()}
          className="p-4 bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 shadow-sm hover:border-sky-500 transition text-left"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">All Items</span>
            <Boxes className="w-5 h-5 text-sky-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {stats.totalProducts} <span className="text-xs text-slate-500 font-bold">Items</span>
          </div>
          <div className="text-xs font-bold text-sky-600 dark:text-sky-400 mt-1 flex items-center gap-1">
            <span>Open Catalog</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>

        <button
          onClick={() => onNavigateToStock(undefined, true)}
          className={`p-4 rounded-2xl border-2 shadow-sm transition text-left ${
            stats.lowStockCount > 0
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 dark:border-rose-700'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-rose-600 mb-1">
            <span className="text-xs font-extrabold text-rose-800 dark:text-rose-300">Low Stock Warning</span>
            <AlertTriangle className="w-5 h-5 text-rose-600 animate-bounce" />
          </div>
          <div className="text-2xl font-black text-rose-700 dark:text-rose-300">
            {stats.lowStockCount} <span className="text-xs text-rose-600 font-bold">Items</span>
          </div>
          <div className="text-xs font-bold text-rose-700 dark:text-rose-300 mt-1 flex items-center gap-1">
            <span>Check Items</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* Low Stock Alert List (Compact & Fast) */}
      {lowStockItems.length > 0 && (
        <div className="bg-rose-50 dark:bg-rose-950/40 rounded-2xl p-3 border border-rose-200 dark:border-rose-900/60 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <h3 className="text-xs font-black text-rose-950 dark:text-rose-100">Low Stock Alert ({lowStockItems.length})</h3>
            </div>
            <button
              onClick={() => onNavigateToStock(undefined, true)}
              className="text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:underline"
            >
              View All →
            </button>
          </div>

          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {lowStockItems.slice(0, 3).map((p) => (
              <div
                key={p.id}
                className="bg-white dark:bg-slate-800 p-2 px-2.5 rounded-xl border border-rose-200/80 dark:border-slate-700 flex items-center justify-between gap-2 shadow-2xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {p.name}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">
                    Brand: {p.brand}
                  </div>
                </div>
                
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 font-extrabold text-[11px]">
                    {p.quantity} {p.unit}
                  </span>
                  <button
                    onClick={() => onQuickStockIn(p)}
                    className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-xs transition active:scale-95"
                  >
                    + Restock
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Categories List with Add & Delete Options */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-3 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-sky-600" />
            <span>Stock Categories</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddCategoryModal(true)}
              className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-0.5"
            >
              <Plus className="w-3 h-3" />
              <span>Add Category</span>
            </button>
            {user?.role === 'Admin' && (
              <button
                onClick={onAddNewProduct}
                className="text-[11px] font-extrabold text-sky-600 dark:text-sky-400 hover:underline"
              >
                + Add Item
              </button>
            )}
          </div>
        </div>

        {/* Modal / Popup for Adding Category */}
        {showAddCategoryModal && (
          <form onSubmit={handleCreateCategory} className="p-2.5 bg-sky-50/80 dark:bg-slate-900 rounded-xl border border-sky-200 dark:border-slate-700 space-y-2 animate-in fade-in">
            <div className="flex items-center justify-between text-xs font-black text-sky-900 dark:text-sky-200">
              <span className="flex items-center gap-1">
                <FolderPlus className="w-3.5 h-3.5 text-sky-600" />
                Add New Category
              </span>
              <button type="button" onClick={() => setShowAddCategoryModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. RO Filters, UV Lamps..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                autoFocus
                className="flex-1 px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-lg shadow-2xs transition shrink-0"
              >
                Save
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {categoriesList.map((cat) => {
            const data = categoryCounts[cat] || { count: 0, totalQty: 0 };
            return (
              <div
                key={cat}
                className="p-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-left transition flex items-center justify-between gap-2 shadow-2xs group"
              >
                <div
                  onClick={() => onNavigateToStock(cat)}
                  className="min-w-0 flex-1 cursor-pointer"
                >
                  <div className="text-xs font-black text-slate-900 dark:text-slate-100 group-hover:text-sky-600 transition truncate">
                    {cat}
                  </div>
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {data.count} Products • <span className="text-sky-700 dark:text-sky-300 font-bold">{data.totalQty} Units</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onDeleteCategory && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        onDeleteCategory(cat);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition active:scale-95"
                      title={`Delete "${cat}" category (PIN 1234 required)`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <div
                    onClick={() => onNavigateToStock(cat)}
                    className="w-6 h-6 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 flex items-center justify-center font-bold text-[11px] cursor-pointer group-hover:bg-sky-600 group-hover:text-white transition"
                  >
                    →
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Movement Activity Log */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-3 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>Recent Activity Logs</span>
          </h3>
          {onNavigateToHistory && (
            <button
              onClick={onNavigateToHistory}
              className="text-xs font-bold text-sky-600 hover:text-sky-700 dark:text-sky-400 flex items-center gap-0.5 hover:underline"
            >
              <span>View All Logs ({history.length})</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="p-4 text-center text-slate-500 text-[11px] font-medium">
            No stock movements recorded yet. Use Stock IN or Stock OUT to log items.
          </div>
        ) : (
          <div className="space-y-1.5">
            {history.slice(0, 5).map((log) => (
              <div
                key={log.id}
                onClick={onNavigateToHistory}
                className="p-2 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2 cursor-pointer hover:border-sky-400 dark:hover:border-sky-600 transition"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-[10px] shrink-0 ${
                    log.type === 'IN' 
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' 
                      : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                  }`}>
                    {log.type === 'IN' ? '+IN' : '-OUT'}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {log.productName}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate font-medium">
                      {log.reason} {log.customerName ? `• ${log.customerName}` : `• By ${log.userName}`}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className={`text-xs font-black ${
                    log.type === 'IN' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                  }`}>
                    {log.type === 'IN' ? '+' : '-'}{log.quantity} {log.unit}
                  </div>
                  <div className="text-[9px] font-mono text-slate-400">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
