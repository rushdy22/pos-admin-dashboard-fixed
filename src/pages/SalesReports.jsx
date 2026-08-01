import React, { useEffect, useState, useCallback } from 'react';
import DateRangeTabs from '../components/DateRangeTabs.jsx';
import StatCard from '../components/StatCard.jsx';
import { salesReport, topProducts } from '../queries/sales.js';
import { subscribeRealtime } from '../lib/realtime.js';
import { useBranch } from '../hooks/useBranch.jsx';

function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function endOfDay(d) { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; }
function isoDate(d) { return d.toISOString().slice(0, 10); }

export default function SalesReports() {
  const [range, setRange] = useState('today');
  const [customFrom, setCustomFrom] = useState(isoDate(new Date()));
  const [customTo, setCustomTo] = useState(isoDate(new Date()));
  const [report, setReport] = useState(null);
  const [top, setTop] = useState([]);
  const [loading, setLoading] = useState(true);
  const { branchId } = useBranch();

  function getRangeDates() {
    const now = new Date();
    if (range === 'today') return { from: startOfDay(now).toISOString(), to: endOfDay(now).toISOString() };
    if (range === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      return { from: first.toISOString(), to: last.toISOString() };
    }
    return { from: new Date(customFrom + 'T00:00:00').toISOString(), to: new Date(customTo + 'T23:59:59').toISOString() };
  }

  const load = useCallback(async () => {
    const { from, to } = getRangeDates();
    const [rep, tp] = await Promise.all([salesReport({ from, to, branchId }), topProducts({ from, to, limit: 8, branchId })]);
    setReport(rep);
    setTop(tp);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, customFrom, customTo, branchId]);

  useEffect(() => {
    load();
    let timer;
    const unsubscribe = subscribeRealtime(['sales'], () => {
      clearTimeout(timer);
      timer = setTimeout(load, 500);
    });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [load]);

  if (loading || !report) {
    return <div className="page-loader"><div className="spinner" /></div>;
  }

  const maxDay = Math.max(...report.byDay.map(([, v]) => v), 1);

  return (
    <div>
      <DateRangeTabs
        range={range}
        onChange={setRange}
        customFrom={customFrom}
        customTo={customTo}
        onCustomChange={(k, v) => (k === 'from' ? setCustomFrom(v) : setCustomTo(v))}
        onApplyCustom={load}
      />

      <div className="stats-grid" style={{ marginBottom: 20 }}>
        <StatCard icon="💰" label="إجمالي المبيعات" value={report.totalSales.toFixed(2)} />
        <StatCard icon="🧾" label="عدد الفواتير" value={report.totalOrders} />
        <StatCard icon="📈" label="متوسط الفاتورة" value={report.avgOrder.toFixed(2)} />
        <StatCard icon="💴" label="نقدي / بطاقة / أخرى" value={`${report.cashCount} / ${report.cardCount} / ${report.otherCount}`} />
      </div>

      <div className="flex gap-16 flex-wrap" style={{ alignItems: 'flex-start' }}>
        <div className="card card-pad" style={{ flex: '1 1 340px' }}>
          <h3 style={{ marginBottom: 14 }}>المبيعات حسب اليوم</h3>
          <div className="flex-col gap-8">
            {report.byDay.length === 0 ? (
              <div className="text-muted">لا توجد بيانات</div>
            ) : report.byDay.map(([day, val]) => (
              <div className="bar-row" key={day} style={{ marginBottom: 8 }}>
                <div style={{ width: 90, fontSize: 12 }} className="text-muted mono-num">{day}</div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${(val / maxDay) * 100}%` }} /></div>
                <div style={{ width: 80, textAlign: 'end' }} className="mono-num">{val.toFixed(2)}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="card card-pad" style={{ flex: '1 1 260px' }}>
          <h3 style={{ marginBottom: 14 }}>الأكثر مبيعاً</h3>
          <div className="flex-col gap-10">
            {top.length === 0 ? (
              <div className="text-muted">لا توجد بيانات</div>
            ) : top.map((p, i) => (
              <div className="flex justify-between items-center" key={p.name} style={{ marginBottom: 8 }}>
                <div className="flex items-center gap-8">
                  <span className="badge badge-muted">{i + 1}</span>
                  <span>{p.name}</span>
                </div>
                <div className="mono-num text-muted">{p.qty} قطعة</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <h3 style={{ margin: '20px 0 12px' }}>الفواتير</h3>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>رقم الفاتورة</th>
              {!branchId && <th>الفرع</th>}
              <th>التاريخ</th>
              <th>الكاشير</th>
              <th>الإجمالي</th>
              <th>طريقة الدفع</th>
            </tr>
          </thead>
          <tbody>
            {report.sales.map((s) => (
              <tr key={s.id}>
                <td className="mono-num"><strong>{s.invoice_number}</strong></td>
                {!branchId && <td>{s.branches?.name || '—'}</td>}
                <td className="mono-num">{new Date(s.created_at).toLocaleString('ar-EG')}</td>
                <td>{s.profiles?.full_name || '—'}</td>
                <td className="mono-num">{Number(s.total).toFixed(2)}</td>
                <td>{s.payment_method}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {report.sales.length === 0 && <div className="table-empty">لا توجد بيانات</div>}
      </div>
    </div>
  );
}
