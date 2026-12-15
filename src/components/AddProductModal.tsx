import React, { useState, useEffect } from 'react';
import { X, Save, Boxes, Tag, DollarSign, AlertTriangle, MapPin, Hash, PackagePlus, Plus } from 'lucide-react';
import { Product, Category, Unit } from '../types';

interface AddProductModalProps {
  isOpen: boolean;
  productToEdit?: Product | null;
  allCategories?: Category[];
  onClose: () => void;
  onSaveProduct: (productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, editId?: string) => void;
  onAddCategory?: (categoryName: string) => boolean;
}

const DEFAULT_CATEGORIES: Category[] = [
  'Water Purifiers',
  'Filters & Cartridges',
  'Membranes',
  'Pumps & Motors',
  'Fittings & Tubings',
  'Cabinets & Bodies',
  'UV & Electricals',
];

const UNITS: Unit[] = ['Pcs', 'Sets', 'Boxes', 'Meters', 'Kits', 'Rolls'];

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  productToEdit,
  allCategories = DEFAULT_CATEGORIES,
  onClose,
  onSaveProduct,
  onAddCategory,
}) => {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Kent');
  const [category, setCategory] = useState<Category>('Water Purifiers');
  const [quantity, setQuantity] = useState<number>(10);
  const [unit, setUnit] = useState<Unit>('Pcs');
  const [purchasePrice, setPurchasePrice] = useState<number>(500);
  const [sellingPrice, setSellingPrice] = useState<number>(1200);
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const [sku, setSku] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState('');
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const categoryOptions = Array.from(new Set([...allCategories, category]));

  const handleAddNewCategoryInline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || !onAddCategory) return;
    const trimmed = newCatName.trim();
    const success = onAddCategory(trimmed);
    if (success) {
      setCategory(trimmed);
      setNewCatName('');
      setShowAddCat(false);
    }
  };

  useEffect(() => {
    if (productToEdit) {
      setName(productToEdit.name);
      setBrand(productToEdit.brand);
      setCategory(productToEdit.category);
      setQuantity(productToEdit.quantity);
      setUnit(productToEdit.unit);
      setPurchasePrice(productToEdit.purchasePrice);
      setSellingPrice(productToEdit.sellingPrice);
      setLowStockThreshold(productToEdit.lowStockThreshold);
      setSku(productToEdit.sku || '');
      setLocation(productToEdit.location || '');
    } else {
      setName('');
      setBrand('Kent');
      setCategory('Water Purifiers');
      setQuantity(10);
      setUnit('Pcs');
      setPurchasePrice(500);
      setSellingPrice(1200);
      setLowStockThreshold(5);
      setSku('');
      setLocation('');
    }
    setError('');
  }, [isOpen, productToEdit]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Please enter product name');
      return;
    }

    if (quantity < 0) {
      setError('Quantity cannot be negative');
      return;
    }

    if (purchasePrice < 0 || sellingPrice < 0) {
      setError('Prices cannot be negative');
      return;
    }

    onSaveProduct(
      {
        name: name.trim(),
        brand: brand.trim() || 'General',
        category,
        quantity,
        unit,
        purchasePrice,
        sellingPrice,
        lowStockThreshold,
        sku: sku.trim() || '',
        location: location.trim() || '',
      },
      productToEdit?.id
    );

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-sky-100 dark:border-slate-800 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-sky-700 via-blue-600 to-indigo-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black">
              <PackagePlus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-base font-extrabold leading-tight">
                {productToEdit ? 'Edit Product Details' : 'Add New Water Purifier / Part'}
              </h3>
              <p className="text-xs text-sky-100">AquaStock Catalog Inventory</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 text-rose-600 text-xs font-semibold flex items-center gap-2 border border-rose-200">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Product Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Product / Item Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Kent Grand Plus 8L RO+UV or 75 GPD Membrane"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Brand & Category Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Brand Name <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                placeholder="Kent, Aquaguard, Generic..."
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Category *
                </label>
                {onAddCategory && (
                  <button
                    type="button"
                    onClick={() => setShowAddCat(!showAddCat)}
                    className="text-[10px] font-extrabold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add New</span>
                  </button>
                )}
              </div>

              {showAddCat ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    placeholder="New Category Name"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    autoFocus
                    className="flex-1 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddNewCategoryInline}
                    className="px-2.5 py-1.5 bg-sky-600 text-white font-bold text-xs rounded-xl hover:bg-sky-500 transition shrink-0"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddCat(false)}
                    className="p-1 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Quantity & Unit */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Initial Stock Quantity *
              </label>
              <input
                type="number"
                min={0}
                required
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-black focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Measurement Unit *
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as Unit)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Purchase & Selling Prices */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Purchase Price (₹) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Selling Price (₹) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-black focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Low Stock Threshold */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Low Stock Alert Threshold (Quantity)
            </label>
            <input
              type="number"
              min={1}
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(parseInt(e.target.value) || 1)}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              App will trigger alert when stock falls at or below this value.
            </p>
          </div>

          {/* Optional SKU & Location */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                SKU / Model / HSN Code <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. KGP-8L or 8421"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Rack / Bin Location <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Rack A1, Shelf B2"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="w-full py-3 px-4 bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm rounded-2xl shadow-lg shadow-sky-600/20 active:scale-[0.98] transition flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{productToEdit ? 'Save Changes' : 'Add Product to Catalog'}</span>
          </button>

        </form>

      </div>
    </div>
  );
};
