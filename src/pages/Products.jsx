import React, { useEffect, useState, useCallback } from 'react';
import { listProductsWithStock, bestSellingProducts, listCategories, createProduct, updateProduct, deleteProduct, createCategory, updateCategory, deleteCategory } from '../queries/products.js';
import { subscribeRealtime } from '../lib/realtime.js';
import { useBranch } from '../hooks/useBranch.jsx';

const CATEGORY_ICONS = [
  '📦', '🛒', '🛍️', '🧺', '🧴', '🧼', '🧻', '🧂', '🧃', '🥫', '🧀', '🥛',
  '🍞', '🥖', '🍎', '🍌', '🥕', '🥦', '🍗', '🥩', '🐟', '🧊', '💊', '🧸',
  '👕', '🔧', '🌸', '🎁',
  '🍔', '🍕', '🌭', '🌮', '🌯', '🍟', '🍝', '🍜', '🍛', '🍲', '🍚', '🥙',
  '🥗', '🍖', '🍤', '🥘',
  '☕', '🍵', '🧋', '🥤', '🍰', '🧁', '🍩', '🍪', '🥐', '🍫', '🍨', '🍦'
];

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [top, setTop] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [managingCategories, setManagingCategories] = useState(false);
  const { branchId, branches } = useBranch();

  const load = useCallback(async (s = search) => {
    const now = new Date();
    const monthFrom = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const [prods, bestSellers, cats] = await Promise.all([
      listProductsWithStock({ search: s, branchId }),
      bestSellingProducts({ from: monthFrom, to: now.toISOString(), limit: 8, branchId }),
      listCategories({ branchId })
    ]);
    setProducts(prods);
    setTop(bestSellers);
    setCategories(cats);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  useEffect(() => {
    load();
    let timer;
    const unsubscribe = subscribeRealtime(['products'], () => {
      clearTimeout(timer);
      timer = setTimeout(() => load(), 500);
    });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => load(search), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function handleDelete(id) {
    if (!window.confirm('هل أنت متأكد من الحذف؟')) return;
    try {
      await deleteProduct(id);
      load();
    } catch {
      alert('حدث خطأ، حاول مرة أخرى');
    }
  }

  if (loading) return <div className="page-loader"><div className="spinner" /></div>;

  const lowStock = products.filter((p) => Number(p.stock_quantity) <= Number(p.low_stock_threshold));

  return (
    <div>
      <div className="card card-pad" style={{ marginBottom: 18 }}>
        <h3 style={{ marginBottom: 14 }}>الأكثر مبيعاً (هذا الشهر)</h3>
        <div className="flex-col gap-8">
          {top.length === 0 ? (
            <div className="text-muted">لا توجد بيانات</div>
          ) : top.map((p, i) => (
            <div className="flex justify-between items-center" key={p.name} style={{ marginBottom: 6 }}>
              <div className="flex items-center gap-8">
                <span className="badge badge-muted">{i + 1}</span>
                <span>{p.name}</span>
              </div>
              <div className="mono-num text-muted">{p.qty} قطعة · {p.total.toFixed(2)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-between items-center flex-wrap gap-12" style={{ marginBottom: 14 }}>
        <div className="field" style={{ maxWidth: 260, marginBottom: 0 }}>
          <input className="input" placeholder="ابحث بالاسم أو الباركود..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex items-center gap-12">
          {lowStock.length > 0 && <span className="badge badge-warning">{lowStock.length} صنف بمخزون منخفض</span>}
          <button className="btn btn-ghost btn-sm" onClick={() => setManagingCategories(true)}>🗂️ إدارة الأقسام</button>
          <button className="btn btn-primary btn-sm" onClick={() => setEditing(null)}>+ منتج جديد</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>المنتج</th>
              {!branchId && <th>الفرع</th>}
              <th>القسم</th>
              <th>السعر</th>
              <th>الكمية</th>
              <th>الحالة</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const low = Number(p.stock_quantity) <= Number(p.low_stock_threshold);
              const out = Number(p.stock_quantity) <= 0;
              return (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-8">
                      <div style={{ width: 42, height: 42, borderRadius: 10, overflow: 'hidden', background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {p.image_url ? (
                          <img src={p.image_url} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        ) : (
                          <span style={{ fontSize: 18 }}>{p.categories?.icon || '📦'}</span>
                        )}
                      </div>
                      <strong>{p.name}</strong>
                    </div>
                  </td>
                  {!branchId && <td>{p.branches?.name || '—'}</td>}
                  <td>{p.categories ? `${p.categories.icon || ''} ${p.categories.name}` : <span className="text-muted">بدون قسم</span>}</td>
                  <td className="mono-num">{Number(p.price).toFixed(2)}</td>
                  <td className="mono-num">{Number(p.stock_quantity)} {p.unit}</td>
                  <td>
                    {out ? <span className="badge badge-danger">نفدت الكمية</span>
                      : low ? <span className="badge badge-warning">مخزون منخفض</span>
                      : <span className="badge badge-success">متوفر</span>}
                  </td>
                  <td>
                    <div className="flex gap-8">
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>✏️</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(p.id)}>🗑️</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {products.length === 0 && <div className="table-empty">لا توجد بيانات</div>}
      </div>

      {editing !== undefined && (
        <ProductModal
          product={editing}
          categories={categories}
          branches={branches}
          defaultBranchId={branchId}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); load(); }}
        />
      )}

      {managingCategories && (
        <CategoriesManagerModal
          categories={categories}
          branchId={branchId}
          onClose={() => setManagingCategories(false)}
          onChanged={load}
        />
      )}
    </div>
  );
}

function CategoriesManagerModal({ categories, branchId, onClose, onChanged }) {
  const [editingCategory, setEditingCategory] = useState(undefined); // undefined = closed, null = new, object = edit

  async function handleDeleteCategory(id) {
    if (!window.confirm('هل أنت متأكد من حذف هذا القسم؟')) return;
    try {
      await deleteCategory(id);
      onChanged();
    } catch (err) {
      const isFkError = err?.code === '23503' || /foreign key|violates|constraint/i.test(err?.message || '');
      alert(isFkError
        ? 'لا يمكن حذف هذا القسم لأنه مرتبط بمنتجات موجودة. عدّل منتجات القسم أولاً أو انقلها لقسم آخر.'
        : 'حدث خطأ، حاول مرة أخرى');
    }
  }

  function handleAddNew() {
    if (!branchId) {
      alert('اختر فرعًا محددًا أولًا لإضافة قسم له (الأقسام مستقلة لكل فرع)');
      return;
    }
    setEditingCategory(null);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header"><h3>إدارة الأقسام</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div className="flex justify-end" style={{ marginBottom: 12 }}>
            <button className="btn btn-primary btn-sm" onClick={handleAddNew}>+ قسم جديد</button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>القسم</th><th>إجراءات</th></tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span className="flex items-center gap-8">
                        <span style={{ width: 28, height: 28, borderRadius: 8, background: `${c.color || '#0F766E'}22`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c.icon}</span>
                        <strong>{c.name}</strong>
                      </span>
                    </td>
                    <td>
                      <div className="flex gap-8">
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditingCategory(c)}>✏️</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleDeleteCategory(c.id)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {categories.length === 0 && <div className="table-empty">لا توجد أقسام</div>}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>إغلاق</button>
        </div>
      </div>

      {editingCategory !== undefined && (
        <CategoryFormModal
          category={editingCategory}
          branchId={branchId}
          onClose={() => setEditingCategory(undefined)}
          onSaved={() => { setEditingCategory(undefined); onChanged(); }}
        />
      )}
    </div>
  );
}

function CategoryFormModal({ category, branchId, onClose, onSaved }) {
  const [name, setName] = useState(category?.name || '');
  const [nameEn, setNameEn] = useState(category?.name_en || '');
  const [color, setColor] = useState(category?.color || '#0F766E');
  const [icon, setIcon] = useState(category?.icon || '📦');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!name.trim()) return;
    setSaving(true);
    const payload = { name: name.trim(), name_en: nameEn.trim() || null, color, icon };
    try {
      if (category) await updateCategory(category.id, payload);
      else await createCategory(payload, branchId);
      onSaved();
    } catch {
      alert('حدث خطأ، حاول مرة أخرى');
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header"><h3>{category ? 'تعديل قسم' : 'قسم جديد'}</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div className="field"><label>اسم القسم</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label>الاسم بالإنجليزية</label><input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} /></div>
          <div className="field"><label>اللون</label><input className="input" type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ height: 42 }} /></div>
          <div className="field">
            <label>الأيقونة</label>
            <div className="flex gap-8" style={{ flexWrap: 'wrap', maxHeight: 180, overflowY: 'auto', padding: 4 }}>
              {CATEGORY_ICONS.map((ic) => (
                <button
                  type="button"
                  key={ic}
                  className="btn btn-ghost"
                  style={{ fontSize: 18, background: icon === ic ? 'var(--color-primary-light)' : undefined }}
                  onClick={() => setIcon(ic)}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" disabled={saving} onClick={handleSave}>حفظ</button>
        </div>
      </div>
    </div>
  );
}

function ProductModal({ product, categories, branches, defaultBranchId, onClose, onSaved }) {
  const showBranchField = !defaultBranchId;
  const [form, setForm] = useState({
    name: product?.name || '',
    name_en: product?.name_en || '',
    barcode: product?.barcode || '',
    category_id: product?.category_id || '',
    branch_id: product?.branch_id || defaultBranchId || (branches[0]?.id ?? ''),
    price: product?.price ?? 0,
    cost: product?.cost ?? 0,
    stock_quantity: product?.stock_quantity ?? 0,
    low_stock_threshold: product?.low_stock_threshold ?? 5,
    unit: product?.unit || 'قطعة',
    is_active: product?.is_active !== false
  });
  const [saving, setSaving] = useState(false);

  function set(key, value) { setForm((f) => ({ ...f, [key]: value })); }

  async function handleSave() {
    if (!form.name.trim() || !form.branch_id) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      name_en: form.name_en.trim() || null,
      barcode: form.barcode.trim() || null,
      category_id: form.category_id || null,
      price: Number(form.price),
      cost: Number(form.cost || 0),
      stock_quantity: Number(form.stock_quantity || 0),
      low_stock_threshold: Number(form.low_stock_threshold || 5),
      unit: form.unit.trim() || 'قطعة',
      is_active: form.is_active
    };
    if (!product) payload.branch_id = form.branch_id;
    try {
      if (product) await updateProduct(product.id, payload);
      else await createProduct(payload);
      onSaved();
    } catch (err) {
      alert(err.message?.includes('duplicate') ? 'الباركود مستخدم بالفعل في هذا الفرع' : 'حدث خطأ، حاول مرة أخرى');
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header"><h3>{product ? 'تعديل منتج' : 'منتج جديد'}</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          {showBranchField && (
            <div className="field">
              <label>الفرع</label>
              <select className="input" value={form.branch_id} onChange={(e) => set('branch_id', e.target.value)}>
                {branches.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
              </select>
            </div>
          )}
          <div className="field"><label>اسم المنتج</label><input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
          <div className="field"><label>الباركود</label><input className="input" value={form.barcode} onChange={(e) => set('barcode', e.target.value)} /></div>
          <div className="field">
            <label>القسم</label>
            <select className="input" value={form.category_id} onChange={(e) => set('category_id', e.target.value)}>
              <option value="">بدون قسم</option>
              {categories.map((c) => (<option key={c.id} value={c.id}>{c.icon} {c.name}</option>))}
            </select>
          </div>
          <div className="flex gap-12">
            <div className="field" style={{ flex: 1 }}><label>السعر</label><input className="input" type="number" step="0.01" value={form.price} onChange={(e) => set('price', e.target.value)} /></div>
            <div className="field" style={{ flex: 1 }}><label>التكلفة</label><input className="input" type="number" step="0.01" value={form.cost} onChange={(e) => set('cost', e.target.value)} /></div>
          </div>
          <div className="flex gap-12">
            <div className="field" style={{ flex: 1 }}><label>الكمية</label><input className="input" type="number" step="0.01" value={form.stock_quantity} onChange={(e) => set('stock_quantity', e.target.value)} /></div>
            <div className="field" style={{ flex: 1 }}><label>حد التنبيه</label><input className="input" type="number" step="0.01" value={form.low_stock_threshold} onChange={(e) => set('low_stock_threshold', e.target.value)} /></div>
          </div>
          <div className="flex gap-12">
            <div className="field" style={{ flex: 1 }}><label>الوحدة</label><input className="input" value={form.unit} onChange={(e) => set('unit', e.target.value)} /></div>
            <div className="field" style={{ flex: 1 }}>
              <label>الحالة</label>
              <select className="input" value={form.is_active ? 'true' : 'false'} onChange={(e) => set('is_active', e.target.value === 'true')}>
                <option value="true">مفعل</option>
                <option value="false">غير مفعل</option>
              </select>
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" disabled={saving} onClick={handleSave}>حفظ</button>
        </div>
      </div>
    </div>
  );
}
