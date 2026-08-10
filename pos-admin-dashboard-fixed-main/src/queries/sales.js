import { supabase } from '../lib/supabase.js';
import { findOrCreateCustomer, recordCustomerPurchase } from './customers.js';

export async function createSale({
  branchId,
  cashierId,
  cart,
  discount = 0,
  tax = 0,
  paidAmount,
  paymentMethod,
  customerName,
  customerPhone,
  notes
}) {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const total = Math.max(subtotal - discount + tax, 0);
  const change = Math.max((paidAmount ?? total) - total, 0);

  let customer = null;
  if (customerPhone) {
    customer = await findOrCreateCustomer({ name: customerName, phone: customerPhone, branchId });
  }

  const { data: sale, error: saleError } = await supabase
    .from('sales')
    .insert({
      branch_id: branchId,
      cashier_id: cashierId,
      customer_id: customer?.id || null,
      subtotal,
      discount,
      tax,
      total,
      paid_amount: paidAmount ?? total,
      change_amount: change,
      payment_method: paymentMethod,
      customer_name: customerName || null,
      notes: notes || null
    })
    .select()
    .single();
  if (saleError) throw saleError;

  const items = cart.map((item) => ({
    sale_id: sale.id,
    branch_id: branchId,
    product_id: item.id,
    product_name: item.name,
    quantity: item.qty,
    unit_price: item.price,
    unit_cost: item.cost || 0,
    discount: item.discount || 0,
    total: item.price * item.qty - (item.discount || 0)
  }));

  const { error: itemsError } = await supabase.from('sale_items').insert(items);
  if (itemsError) throw itemsError;

  if (customer) {
    try {
      await recordCustomerPurchase(customer.id, total);
    } catch {
      /* non-fatal */
    }
  }

  return sale;
}

export async function markInvoicePrinted(saleId) {
  const { data: inv } = await supabase.from('invoices').select('printed_count').eq('sale_id', saleId).single();
  await supabase
    .from('invoices')
    .update({ printed_count: (inv?.printed_count || 0) + 1, last_printed_at: new Date().toISOString() })
    .eq('sale_id', saleId);
}

export async function salesReport({ from, to, branchId = null }) {
  let query = supabase
    .from('sales')
    .select('*, profiles(full_name), branches(name)')
    .gte('created_at', from)
    .lte('created_at', to)
    .eq('status', 'completed')
    .order('created_at', { ascending: false });
  if (branchId) query = query.eq('branch_id', branchId);
  const { data: sales, error } = await query;
  if (error) throw error;

  const totalSales = sales.reduce((s, x) => s + Number(x.total), 0);
  const totalOrders = sales.length;
  const avgOrder = totalOrders ? totalSales / totalOrders : 0;
  const cashCount = sales.filter((s) => s.payment_method === 'cash').length;
  const cardCount = sales.filter((s) => s.payment_method === 'card').length;
  const otherCount = sales.filter((s) => s.payment_method !== 'cash' && s.payment_method !== 'card').length;

  const byDay = {};
  for (const s of sales) {
    const day = s.created_at.slice(0, 10);
    byDay[day] = (byDay[day] || 0) + Number(s.total);
  }

  return {
    totalSales,
    totalOrders,
    avgOrder,
    cashCount,
    cardCount,
    otherCount,
    byDay: Object.entries(byDay).sort((a, b) => a[0].localeCompare(b[0])),
    sales
  };
}

export async function salesByBranch({ from, to }) {
  const { data: sales, error } = await supabase
    .from('sales')
    .select('total, branch_id, branches(name)')
    .gte('created_at', from)
    .lte('created_at', to)
    .eq('status', 'completed');
  if (error) throw error;

  const grouped = {};
  for (const s of sales) {
    const key = s.branch_id;
    if (!grouped[key]) grouped[key] = { branchId: key, name: s.branches?.name || 'غير معروف', invoices: 0, total: 0 };
    grouped[key].invoices += 1;
    grouped[key].total += Number(s.total);
  }
  return Object.values(grouped).sort((a, b) => b.total - a.total);
}

export async function topProducts({ from, to, limit = 10, branchId = null }) {
  let salesQuery = supabase
    .from('sales')
    .select('id')
    .gte('created_at', from)
    .lte('created_at', to)
    .eq('status', 'completed');
  if (branchId) salesQuery = salesQuery.eq('branch_id', branchId);
  const { data: sales, error: sErr } = await salesQuery;
  if (sErr) throw sErr;
  const saleIds = sales.map((s) => s.id);
  if (!saleIds.length) return [];

  const { data: items, error } = await supabase
    .from('sale_items')
    .select('product_name, quantity, total')
    .in('sale_id', saleIds);
  if (error) throw error;

  const grouped = {};
  for (const it of items) {
    if (!grouped[it.product_name]) grouped[it.product_name] = { name: it.product_name, qty: 0, total: 0 };
    grouped[it.product_name].qty += Number(it.quantity);
    grouped[it.product_name].total += Number(it.total);
  }
  return Object.values(grouped).sort((a, b) => b.qty - a.qty).slice(0, limit);
}
