import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  Plus, 
  ArrowDownLeft, 
  ArrowUpRight, 
  AlertTriangle, 
  Edit, 
  Trash2, 
  MapPin, 
  Tag, 
  CheckCircle2, 
  X,
  SlidersHorizontal,
  ChevronDown,
  CircleDollarSign,
  Boxes
} from 'lucide-react';
import { Product, Category, UserSession } from '../types';

interface StockListProps {
  products: Product[];
  user: UserSession | null;
  allCategories?: Category[];
  initialCategory?: Category;
  initialLowStockOnly?: boolean;
  onStockIn: (product?: Product) => void;
  onStockOut: (product?: Product) => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onAddNewProduct: () => void;
  onAddCategory?: (categoryName: string) => boolean;
  onDeleteCategory?: (categoryName: string) => boolean;
}

const DEFAULT_CATEGORIES_LIST: Category[] = [
  'Water Purifiers',
  'Filters & Cartridges',
  'Membranes',
  'Pumps & Motors',
  'Fittings & Tubings',
  'Cabinets & Bodies',
  'UV & Electricals',
];

export const StockList: React.FC<StockListProps> = ({
  products,
  user,
  allCategories = DEFAULT_CATEGORIES_LIST,
  initialCategory,
  initialLowStockOnly = false,
  onStockIn,
  onStockOut,
  onEditProduct,
  onDeleteProduct,
  onAddNewProduct,
  onAddCategory,
  onDeleteCategory,
}) => {
  const [showAddCatPrompt, setShowAddCatPrompt] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');

  const activeCategoriesList = Array.from(
    new Set([...allCategories, ...products.map((p) => p.category)])
  );

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatInput.trim() || !onAddCategory) return;
    const success = onAddCategory(newCatInput.trim());
    if (success) {
      setNewCatInput('');
      setShowAddCatPrompt(false);
    }
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'ALL'>(initialCategory || 'ALL');
  const [lowStockOnly, setLowStockOnly] = useState<boolean>(initialLowStockOnly);
  const [sortBy, setSortBy] = useState<'name' | 'stockAsc' | 'priceDesc'>('name');

  // Filtered & Sorted products
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        // Search term filter
        if (searchTerm.trim()) {
          const query = searchTerm.toLowerCase();
          const matchName = p.name.toLowerCase().includes(query);
          const matchBrand = p.brand.toLowerCase().includes(query);
          const matchSku = p.sku?.toLowerCase().includes(query) || false;
          const matchCat = p.category.toLowerCase().includes(query);
          if (!matchName && !matchBrand && !matchSku && !matchCat) return false;
        }

        // Category filter
        if (selectedCategory !== 'ALL' && p.category !== selectedCategory) {
          return false;
        }

        // Low stock filter
        if (lowStockOnly && p.quantity > p.lowStockThreshold) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'stockAsc') return a.quantity - b.quantity;
        if (sortBy === 'priceDesc') return b.sellingPrice - a.sellingPrice;
        return a.name.localeCompare(b.name);
      });
  }, [products, searchTerm, selectedCategory, lowStockOnly, sortBy]);

  // Total Stock Valuation
  const totalSellingVal = useMemo(() => products.reduce((sum, p) => sum + (p.sellingPrice * p.quantity), 0), [products]);
  const totalPurchaseVal = useMemo(() => products.reduce((sum, p) => sum + (p.purchasePrice * p.quantity), 0), [products]);
  const totalUnits = useMemo(() => products.reduce((sum, p) => sum + p.quantity, 0), [products]);

  const [showMonthlyReport, setShowMonthlyReport] = useState(false);
  const [copiedReportMsg, setCopiedReportMsg] = useState(false);

  // Category wise summary for report
  const categoryReport = useMemo(() => {
    return activeCategoriesList.map((cat) => {
      const catProducts = products.filter((p) => p.category === cat);
      const itemsCount = catProducts.length;
      const totalUnits = catProducts.reduce((sum, p) => sum + p.quantity, 0);
      const totalValuation = catProducts.reduce((sum, p) => sum + (p.sellingPrice * p.quantity), 0);
      return { category: cat, itemsCount, totalUnits, totalValuation };
    });
  }, [products, activeCategoriesList]);

  const lowStockProductsList = useMemo(() => {
    return products.filter((p) => p.quantity <= p.lowStockThreshold);
  }, [products]);

  // Generate WhatsApp / Text format report
  const generateMonthlyStockText = () => {
    const monthStr = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    let text = `📦 *AQUA SERVICES MONTHLY STOCK REPORT*\n📅 Month: ${monthStr}\n-----------------------------------\n`;
    text += `🔹 Total Catalog Items: ${products.length}\n`;
    text += `🔹 Total Available Units: ${totalUnits.toLocaleString('en-IN')}\n`;
    if (user?.role === 'Admin') {
      text += `💰 Total Stock Selling Value: ₹${totalSellingVal.toLocaleString('en-IN')}\n`;
    }
    text += `⚠️ Low Stock Items: ${lowStockProductsList.length}\n`;
    text += `-----------------------------------\n`;
    text += `*CATEGORY BREAKDOWN:*\n`;
    categoryReport.forEach((c) => {
      text += `• *${c.category}*: ${c.itemsCount} items (${c.totalUnits} units)\n`;
    });
    if (lowStockProductsList.length > 0) {
      text += `-----------------------------------\n`;
      text += `*⚠️ LOW STOCK ALERT ITEMS:*\n`;
      lowStockProductsList.forEach((p) => {
        text += `• ${p.name}: ${p.quantity} ${p.unit} left (Min: ${p.lowStockThreshold})\n`;
      });
    }
    text += `-----------------------------------\nGenerated on ${new Date().toLocaleDateString('en-IN')}`;
    return text;
  };

  const handleCopyReport = () => {
    const text = generateMonthlyStockText();
    navigator.clipboard.writeText(text);
    setCopiedReportMsg(true);
    setTimeout(() => setCopiedReportMsg(false), 3000);
  };

  const handleShareWhatsApp = () => {
    const text = generateMonthlyStockText();
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="pb-24 space-y-4 animate-in fade-in duration-300">
      
      {/* Total Stock Overview & Valuation Banner (Admin Only) */}
      {user?.role === 'Admin' && (
        <div className="p-3 rounded-xl bg-slate-800 dark:bg-slate-900 text-white shadow-xs border border-slate-700/80 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Boxes className="w-4 h-4 text-sky-400" />
              <h2 className="text-xs font-black tracking-wide text-white uppercase">Stock Overview</h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="bg-slate-700/50 dark:bg-slate-800/60 rounded-lg p-2 border border-slate-600/50">
              <div className="text-[10px] font-bold text-sky-300 flex items-center gap-1 mb-0.5">
                <CircleDollarSign className="w-3 h-3 text-sky-400" />
                <span>Stock Value</span>
              </div>
              <div className="text-base font-black tracking-tight text-white">
                ₹{totalSellingVal.toLocaleString('en-IN')}
              </div>
              <div className="text-[9px] text-slate-300 font-medium mt-0.5">
                Cost: ₹{totalPurchaseVal.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-slate-700/50 dark:bg-slate-800/60 rounded-lg p-2 border border-slate-600/50">
              <div className="text-[10px] font-bold text-sky-300 flex items-center gap-1 mb-0.5">
                <Boxes className="w-3 h-3 text-sky-400" />
                <span>Available Units</span>
              </div>
              <div className="text-base font-black tracking-tight text-white">
                {totalUnits.toLocaleString()} <span className="text-[10px] text-slate-300 font-bold">Units</span>
              </div>
              <div className="text-[9px] text-slate-300 font-medium mt-0.5">
                Ready for dispatch
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Top Search & Filter Bar - Sticky at Top */}
      <div className="space-y-2.5 sticky top-0 z-30 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-md -mx-4 px-4 pt-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex items-center gap-2">
          
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search product, brand, SKU..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 dark:text-slate-100 shadow-sm"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Multi Stock OUT Quick Button */}
          <button
            onClick={() => onStockOut()}
            className="px-3 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs shadow-md shadow-amber-600/20 transition flex items-center gap-1.5 shrink-0"
            title="Dispatch Multiple Items / Service OUT"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Multi</span>
            <span>Stock OUT</span>
          </button>

          {/* Low Stock Toggle Button */}
          <button
            onClick={() => setLowStockOnly(!lowStockOnly)}
            className={`px-3 py-2.5 rounded-2xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 border ${
              lowStockOnly
                ? 'bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-600/20'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <AlertTriangle className={`w-3.5 h-3.5 ${lowStockOnly ? 'text-white' : 'text-rose-500'}`} />
            <span>Low Stock</span>
          </button>

          {/* Add Product Button (Admin) */}
          {user?.role === 'Admin' && (
            <button
              onClick={onAddNewProduct}
              className="p-2.5 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-md shadow-sky-600/20 transition shrink-0"
              title="Add New Product"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}

        </div>

        {/* Scrollable Category Chips & Add Category Action */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition shrink-0 border-2 ${
              selectedCategory === 'ALL'
                ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700'
            }`}
          >
            All Items ({products.length})
          </button>

          {activeCategoriesList.map((cat) => {
            const count = products.filter(p => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition shrink-0 border-2 flex items-center gap-1.5 ${
                  selectedCategory === cat
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                }`}
              >
                <span>{cat}</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${
                  selectedCategory === cat ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}

          <button
            onClick={() => setShowAddCatPrompt(!showAddCatPrompt)}
            className="px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-2 border-dashed border-emerald-400 dark:border-emerald-700 hover:bg-emerald-100 transition shrink-0 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Category</span>
          </button>
        </div>

        {/* Quick Category Add Inline Prompt */}
        {showAddCatPrompt && (
          <form onSubmit={handleCreateCategory} className="p-2 bg-emerald-50/90 dark:bg-slate-800 rounded-xl border border-emerald-300 dark:border-slate-700 flex items-center gap-2 animate-in fade-in">
            <input
              type="text"
              placeholder="New Category Name (e.g. Copper Cartridges)"
              value={newCatInput}
              onChange={(e) => setNewCatInput(e.target.value)}
              autoFocus
              className="flex-1 px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow-2xs transition"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setShowAddCatPrompt(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* Results Header Count & Sort */}
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
        <span>Showing {filteredProducts.length} items</span>
        
        <div className="flex items-center gap-1.5">
          <span>Sort:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-transparent text-slate-800 dark:text-slate-200 font-bold focus:outline-none cursor-pointer"
          >
            <option value="name">Name (A-Z)</option>
            <option value="stockAsc">Stock (Low to High)</option>
            <option value="priceDesc">Price (High to Low)</option>
          </select>
        </div>
      </div>

      {/* Product Cards List */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 text-center border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-400">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No products found</h3>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            Try resetting search keywords or category filters to view available inventory.
          </p>
          <button
            onClick={() => {
              setSearchTerm('');
              setSelectedCategory('ALL');
              setLowStockOnly(false);
            }}
            className="px-4 py-2 bg-sky-600 text-white font-bold text-xs rounded-xl hover:bg-sky-500 transition"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredProducts.map((product) => {
            const isLow = product.quantity <= product.lowStockThreshold;
            const isOut = product.quantity === 0;

            return (
              <div
                key={product.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl p-2.5 sm:p-3 border transition shadow-2xs hover:shadow-sm ${
                  isOut
                    ? 'border-rose-300 dark:border-rose-900/80 bg-rose-50/20'
                    : isLow
                    ? 'border-amber-300 dark:border-amber-800/80'
                    : 'border-slate-200/80 dark:border-slate-700/80'
                }`}
              >
                {/* Compact Product Header & Stock Badge */}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="px-1.5 py-0.2 rounded bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-extrabold text-[9px] tracking-wide border border-sky-200/60 dark:border-sky-800/60 uppercase shrink-0">
                        {product.brand}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 truncate">
                        {product.category}
                      </span>
                      {product.location && (
                        <span className="text-[9px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-700/60 px-1.5 py-0.2 rounded flex items-center gap-0.5 shrink-0">
                          <MapPin className="w-2.5 h-2.5 text-sky-500" />
                          <span>{product.location}</span>
                        </span>
                      )}
                    </div>

                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 mt-0.5 break-words leading-snug">
                      {product.name}
                    </h4>
                  </div>

                  {/* Stock Quantity Badge */}
                  <div className="text-right shrink-0">
                    <div
                      className={`px-2 py-0.5 rounded-xl font-black text-[11px] inline-flex items-center gap-1 shadow-2xs ${
                        isOut
                          ? 'bg-rose-600 text-white'
                          : isLow
                          ? 'bg-amber-500 text-white'
                          : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800'
                      }`}
                    >
                      {isLow && <AlertTriangle className="w-3 h-3" />}
                      <span>{product.quantity} {product.unit}</span>
                    </div>
                  </div>
                </div>

                {/* Price & Action Row */}
                <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2 text-xs">
                    {user?.role === 'Admin' ? (
                      <>
                        <div>
                          <span className="font-black text-slate-900 dark:text-slate-100 text-xs">
                            ₹{product.sellingPrice.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium">
                          (Cost: ₹{product.purchasePrice.toLocaleString('en-IN')})
                        </div>
                      </>
                    ) : (
                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        Brand: {product.brand}
                      </div>
                    )}
                  </div>

                  {/* Quick Action Buttons */}
                  <div className="flex items-center gap-1 shrink-0">
                    {user?.role === 'Admin' && (
                      <button
                        onClick={() => onStockIn(product)}
                        className="py-0.5 px-2 rounded-md bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-[9px] transition flex items-center gap-0.5"
                        title="Stock IN"
                      >
                        <ArrowDownLeft className="w-2.5 h-2.5" />
                        <span>IN</span>
                      </button>
                    )}

                    <button
                      onClick={() => onStockOut(product)}
                      disabled={product.quantity === 0}
                      className={`py-0.5 px-2 rounded-md font-bold text-[9px] transition flex items-center gap-0.5 ${
                        product.quantity === 0
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                          : 'bg-amber-600 hover:bg-amber-500 active:scale-95 text-white'
                      }`}
                      title="Stock OUT"
                    >
                      <ArrowUpRight className="w-2.5 h-2.5" />
                      <span>OUT</span>
                    </button>

                    <div className="flex items-center gap-0.5 border-l border-slate-200 dark:border-slate-700 pl-1">
                      {user?.role === 'Admin' && (
                        <button
                          onClick={() => onEditProduct(product)}
                          className="p-1 rounded-md text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition"
                          title="Edit product"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => onDeleteProduct(product.id)}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                        title="Delete product (Requires PIN 1234)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* ==================== MONTHLY STOCK REPORT MODAL ==================== */}
      {showMonthlyReport && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800">
            
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-sky-800 via-indigo-900 to-slate-900 text-white flex items-center justify-between shrink-0">
              <div>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950 font-black text-[10px] uppercase">
                  Monthly Report
                </span>
                <h3 className="text-base font-black tracking-tight text-white mt-1">
                  📦 Stock Report ({new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })})
                </h3>
              </div>

              <button
                onClick={() => setShowMonthlyReport(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              
              {/* Key Stats Bar */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Total Items</div>
                  <div className="text-lg font-black text-slate-900 dark:text-slate-100">{products.length} Products</div>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Available Units</div>
                  <div className="text-lg font-black text-sky-600 dark:text-sky-400">{totalUnits.toLocaleString('en-IN')} Units</div>
                </div>

                {user?.role === 'Admin' && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 col-span-2">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Total Stock Value</div>
                    <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">₹{totalSellingVal.toLocaleString('en-IN')}</div>
                  </div>
                )}
              </div>

              {/* Category Wise Breakdown */}
              <div className="space-y-2">
                <h4 className="font-extrabold text-slate-900 dark:text-slate-100 text-xs flex items-center justify-between">
                  <span>Category Breakdown</span>
                  <span className="text-[10px] text-slate-500 font-normal">{activeCategoriesList.length} Categories</span>
                </h4>

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {categoryReport.map((c) => (
                    <div
                      key={c.category}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">{c.category}</div>
                        <div className="text-[10px] text-slate-500">{c.itemsCount} items</div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-slate-900 dark:text-slate-100 text-xs">{c.totalUnits} Units</div>
                        {user?.role === 'Admin' && (
                          <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            ₹{c.totalValuation.toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Low Stock Warning Summary */}
              {lowStockProductsList.length > 0 && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-2xl border border-rose-200 dark:border-rose-900/60 space-y-1.5">
                  <div className="font-extrabold text-rose-800 dark:text-rose-200 text-xs flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    <span>Low Stock Warning ({lowStockProductsList.length} items)</span>
                  </div>

                  <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                    {lowStockProductsList.map((p) => (
                      <div key={p.id} className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex justify-between">
                        <span className="truncate pr-2">{p.name}</span>
                        <span className="font-black text-rose-600 shrink-0">{p.quantity} {p.unit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer Actions */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopyReport}
                className="flex-1 py-2.5 px-3 rounded-2xl bg-white dark:bg-slate-700 hover:bg-slate-100 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-extrabold text-xs shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5"
              >
                <span>{copiedReportMsg ? '✅ Copied!' : '📋 Copy Report'}</span>
              </button>

              <button
                onClick={handleShareWhatsApp}
                className="flex-1 py-2.5 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md shadow-emerald-600/20 transition active:scale-95 flex items-center justify-center gap-1.5"
              >
                <span>📲 Share on WhatsApp</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
