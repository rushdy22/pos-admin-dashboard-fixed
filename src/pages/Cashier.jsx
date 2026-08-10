import React, { useEffect, useState, useCallback } from 'react';
import { listProductsWithStock, listCategories, getProductByBarcode } from '../queries/products.js';
import { createSale, markInvoicePrinted } from '../queries/sales.js';
import { findCustomerByPhone } from '../queries/customers.js';
import { printReceipt } from '../lib/receipt.js';
import { useBranch } from '../hooks/useBranch.jsx';
import { subscribeRealtime } from '../lib/realtime.js';

export default function Cashier({ profile }) {
  const { branchId, branches } = useBranch();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [invoice, setInvoice] = useState(null); // { sale, items }
  const [toast, setToastMsg] = useState('');

  const load = useCallback(async () => {
    if (!branchId) { setLoading(false); return; }
    const [prods, cats] = await Promise.all([
      listProductsWithStock({ branchId, onlyActive: true }),
      listCategories({ branchId })
    ]);
    setProducts(prods);
    setCategories(cats);
    setLoading(false);
  }, [branchId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let timer;
    const unsubscribe = subscribeRealtime(['products'], () => {
      clearTimeout(timer);
      timer = setTimeout(load, 400);
    });
    return unsubscribe;
  }, [load]);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2600);
  }

  const filtered = products.filter((p) => {
    const matchCat = !activeCategory || p.category_id === activeCategory;
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || (p.barcode || '').includes(search);
    return matchCat && matchSearch;
  });

  function addToCart(product) {
    const stock = Number(product.stock_quantity);
    setCart((prev) => {
      const existing = prev.find((c) => c.id === product.id);
      if (existing) {
        if (existing.qty + 1 > stock) { showToast('الكمية المتوفرة غير كافية'); return prev; }
        return prev.map((c) => (c.id === product.id ? { ...c, qty: c.qty + 1 } : c));
      }
      if (stock <= 0) { showToast('الكمية المتوفرة غير كافية'); return prev; }
      return [...prev, { id: product.id, name: product.name, price: Number(product.price), cost: Number(product.cost || 0), qty: 1, stock, unit: product.unit }];
    });
  }

  function changeQty(id, delta) {
    setCart((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c)).filter((c) => c.qty > 0);
      return next;
    });
  }

  function removeItem(id) {
    setCart((prev) => prev.filter((c) => c.id !== id));
  }

  async function handleBarcodeEnter(e) {
    if (e.key !== 'Enter') return;
    const value = search.trim();
    if (!value) return;
    try {
      const product = await getProductByBarcode(value, branchId);
      if (product) { addToCart(product); setSearch(''); }
      else showToast('لم يتم العثور على منتج بهذا الباركود');
    } catch {
      showToast('حدث خطأ، حاول مرة أخرى');
    }
  }

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  if (!branchId) {
    return (
      <div className="empty-state">
        <div className="empty-icon">🏬</div>
        <div style={{ fontWeight: 700, fontSize: 15 }}>اختر فرعًا محددًا</div>
        <div className="text-muted" style={{ marginTop: 6 }}>اختر فرعًا من القائمة أعلى الصفحة لبدء عمليات البيع</div>
      </div>
    );
  }

  if (loading) return <div className="page-loader"><div className="spinner" /></div>;

  return (
    <div className="cashier-layout">
      <div>
        <div className="field" style={{ marginBottom: 10 }}>
          <input
            className="input"
            placeholder="امسح الباركود أو ابحث عن منتج..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleBarcodeEnter}
          />
        </div>
        <div className="pill-row" style={{ marginBottom: 12 }}>
          <button className={`pill ${activeCategory === '' ? 'active' : ''}`} onClick={() => setActiveCategory('')}>الكل</button>
          {categories.map((c) => (
            <button key={c.id} className={`pill ${activeCategory === c.id ? 'active' : ''}`} onClick={() => setActiveCategory(c.id)}>
              {c.icon} {c.name}
            </button>
          ))}
        </div>
        <div className="product-grid">
          {filtered.length === 0 && <div className="empty-state" style={{ gridColumn: '1/-1' }}><div className="empty-icon">🔍</div>لا توجد بيانات</div>}
          {filtered.map((p) => (
            <button key={p.id} className="product-tile" disabled={Number(p.stock_quantity) <= 0} onClick={() => addToCart(p)}>
              <div className="p-icon">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                ) : (
                  p.categories?.icon || '📦'
                )}
              </div>
              <div className="p-name">{p.name}</div>
              <div className="p-price">{Number(p.price).toFixed(2)}</div>
              <div className="p-stock">الكمية: {Number(p.stock_quantity)} {p.unit}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="cart-panel">
        <div className="cart-header">
          <h3>سلة المبيعات</h3>
          {cart.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setCart([])}>🗑️ تفريغ</button>}
        </div>
        <div className="cart-items">
          {cart.length === 0 ? (
            <div className="empty-state"><div className="empty-icon">🛒</div>السلة فارغة</div>
          ) : cart.map((item) => (
            <div className="cart-item" key={item.id}>
              <div className="ci-info">
                <div className="ci-name">{item.name}</div>
                <div className="ci-price">{item.price.toFixed(2)} × {item.qty} = <strong>{(item.price * item.qty).toFixed(2)}</strong></div>
              </div>
              <div className="qty-control">
                <button onClick={() => changeQty(item.id, -1)}>−</button>
                <span>{item.qty}</span>
                <button onClick={() => { if (item.qty + 1 > item.stock) { showToast('الكمية المتوفرة غير كافية'); return; } changeQty(item.id, 1); }}>+</button>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => removeItem(item.id)}>✕</button>
            </div>
          ))}
        </div>
        <div className="cart-summary">
          <div className="summary-row total-row"><span>الإجمالي</span><span className="mono-num">{subtotal.toFixed(2)}</span></div>
        </div>
        <div className="cart-footer">
          <button className="btn btn-primary btn-block" disabled={cart.length === 0} onClick={() => setCheckoutOpen(true)}>إتمام البيع</button>
        </div>
      </div>

      {checkoutOpen && (
        <CheckoutModal
          cart={cart}
          branchId={branchId}
          profile={profile}
          storeName={branches.find((b) => b.id === branchId)?.name}
          onClose={() => setCheckoutOpen(false)}
          onDone={(sale, items) => {
            setCheckoutOpen(false);
            setCart([]);
            load();
            setInvoice({ sale, items });
          }}
        />
      )}

      {invoice && (
        <InvoiceModal
          sale={invoice.sale}
          items={invoice.items}
          storeName={branches.find((b) => b.id === branchId)?.name}
          onClose={() => setInvoice(null)}
        />
      )}

      {toast && <div className="toast toast-error" style={{ position: 'fixed', bottom: 90, insetInlineEnd: 16, background: 'var(--color-danger)', color: '#fff', padding: '10px 16px', borderRadius: 10, fontWeight: 700, zIndex: 200 }}>{toast}</div>}
    </div>
  );
}

function CheckoutModal({ cart, branchId, profile, storeName, onClose, onDone }) {
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [knownCustomer, setKnownCustomer] = useState(null);
  const [saving, setSaving] = useState(false);

  const total = Math.max(subtotal - Number(discount || 0) + Number(tax || 0), 0);
  const change = Math.max(Number(paidAmount || total) - total, 0);

  useEffect(() => {
    if (customerPhone.trim().length < 6) { setKnownCustomer(null); return; }
    const t = setTimeout(async () => {
      try {
        const existing = await findCustomerByPhone(customerPhone.trim(), branchId);
        setKnownCustomer(existing);
        if (existing && !customerName.trim()) setCustomerName(existing.name);
      } catch { /* ignore */ }
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerPhone]);

  async function handleConfirm() {
    const paid = Number(paidAmount || total);
    if (paid < total) { alert('المبلغ المدفوع غير كافٍ'); return; }
    setSaving(true);
    try {
      const sale = await createSale({
        branchId,
        cashierId: profile.id,
        cart,
        discount: Number(discount || 0),
        tax: Number(tax || 0),
        paidAmount: paid,
        paymentMethod,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim()
      });
      const items = cart.map((c) => ({ product_name: c.name, quantity: c.qty, unit_price: c.price, total: c.price * c.qty }));
      onDone(sale, items);
    } catch {
      alert('حدث خطأ أثناء إتمام البيع');
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header"><h3>إتمام البيع</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div className="field"><label>اسم العميل (اختياري)</label><input className="input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} /></div>
          <div className="field"><label>رقم الهاتف</label><input className="input" type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} /></div>
          {knownCustomer && (
            <div className="card card-pad" style={{ background: 'var(--color-success-light)', border: 'none', marginBottom: 14, padding: '10px 14px' }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>👤 عميل سابق: {knownCustomer.name}</div>
              <div className="text-muted" style={{ fontSize: 12 }}>إجمالي مشترياته: {Number(knownCustomer.total_purchases).toFixed(2)} · الزيارات: {knownCustomer.visits_count}</div>
            </div>
          )}
          <div className="flex gap-12">
            <div className="field" style={{ flex: 1 }}><label>الخصم</label><input className="input" type="number" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} /></div>
            <div className="field" style={{ flex: 1 }}><label>الضريبة</label><input className="input" type="number" step="0.01" value={tax} onChange={(e) => setTax(e.target.value)} /></div>
          </div>
          <div className="field">
            <label>طريقة الدفع</label>
            <select className="input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="cash">نقدي</option>
              <option value="card">بطاقة</option>
              <option value="mixed">مختلط</option>
            </select>
          </div>
          <div className="field"><label>المبلغ المدفوع</label><input className="input" type="number" step="0.01" placeholder={total.toFixed(2)} value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} /></div>
          <div className="card card-pad" style={{ background: 'var(--color-primary-light)', border: 'none' }}>
            <div className="summary-row"><span>المجموع الفرعي</span><span className="mono-num">{subtotal.toFixed(2)}</span></div>
            <div className="summary-row total-row"><span>الإجمالي</span><span className="mono-num">{total.toFixed(2)}</span></div>
            <div className="summary-row"><span>الباقي</span><span className="mono-num">{change.toFixed(2)}</span></div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" disabled={saving} onClick={handleConfirm}>{saving ? '...جارٍ الحفظ' : 'إتمام البيع'}</button>
        </div>
      </div>
    </div>
  );
}

function InvoiceModal({ sale, items, storeName, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header"><h3>فاتورة {sale.invoice_number}</h3><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div className="empty-state">
            <div className="empty-icon">✅</div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>تمت العملية بنجاح</div>
            <div className="text-muted" style={{ marginTop: 6 }}>الإجمالي: {Number(sale.total).toFixed(2)}</div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>إغلاق</button>
          <button
            className="btn btn-primary"
            onClick={async () => {
              printReceipt(sale, items, storeName);
              try { await markInvoicePrinted(sale.id); } catch { /* ignore */ }
            }}
          >
            🖨️ طباعة
          </button>
        </div>
      </div>
    </div>
  );
}
