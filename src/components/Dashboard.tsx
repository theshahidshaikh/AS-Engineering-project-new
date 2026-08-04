import React, { useMemo, useState } from 'react';
import { Quotation, Material, Customer, InvoiceRecord } from '../types';
import { 
  Users, 
  Coins, 
  Flame, 
  RotateCcw,
  Filter
} from 'lucide-react';
import { formatDateToDDMMYYYY } from '../utils/calculations';


interface DashboardProps {
  quotations: Quotation[];
  invoices: InvoiceRecord[];
  materials: Material[];
  customers: Customer[];
  onViewQuote: (quote: Quotation) => void;
  onViewInvoice: (invoice: InvoiceRecord) => void;
  onCreateQuote: () => void;
  onCreateInvoice: () => void;
  onLoadDemoData?: () => void;
}

// Invoice calculation helper
export function getInvoiceCalculations(invoice: InvoiceRecord, steelFilter: string = 'ALL') {
  let subTotal = 0;
  let totalCgst = 0;
  let totalSgst = 0;

  invoice.products.forEach(p => {
    // If a steel filter is active in invoice level calculation, filter products accordingly
    if (steelFilter !== 'ALL') {
      const pGrade = detectGrade(p.productName).toUpperCase();
      const sFilter = steelFilter.toUpperCase();
      if (!pGrade.includes(sFilter) && !sFilter.includes(pGrade)) {
        return;
      }
    }
    const rowAmount = p.quantity * p.rate;
    subTotal += rowAmount;
    const cgstVal = rowAmount * ((p.gstPercent / 2) / 100);
    const sgstVal = rowAmount * ((p.gstPercent / 2) / 100);
    totalCgst += cgstVal;
    totalSgst += sgstVal;
  });

  const tempGrand = subTotal + totalCgst + totalSgst;
  const grandTotal = Math.round(tempGrand);
  const gstAmount = totalCgst + totalSgst;
  return {
    subTotal,
    gstAmount,
    grandTotal
  };
}

// Robust helper to detect steel alloy grade from product names
export function detectGrade(name: string): string {
  const u = name.toUpperCase();
  if (u.includes('316')) return 'SS316';
  if (u.includes('JINDAL 202') || u.includes('202 J4') || u.includes('202J4')) return 'JINDAL 202 J4';
  if (u.includes('JINDAL 304')) return 'JINDAL 304';
  if (u.includes('304')) return 'SS304';
  if (u.includes('202')) return 'SS202';
  return 'OTHER GRADE';
}

export default function Dashboard({
  quotations,
  invoices,
  materials,
  customers,
  onViewQuote,
  onViewInvoice,
  onCreateQuote,
  onCreateInvoice,
  onLoadDemoData,
}: DashboardProps) {
  // 1. Advanced Filters State
  const [datePreset, setDatePreset] = useState<string>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('2026-01-01');
  const [customEndDate, setCustomEndDate] = useState<string>('2026-06-30');
  
  const customerFilter = 'ALL' as string;
  const steelFilter = 'ALL' as string;

  // Compute actual date constraints based on selected range preset
  const resolvedDates = useMemo(() => {
    const today = new Date();
    let start = '';
    let end = today.toISOString().split('T')[0];

    if (datePreset === 'today') {
      const todayStr = today.toISOString().split('T')[0];
      start = todayStr;
      end = todayStr;
    } else if (datePreset === 'all') {
      start = '1970-01-01';
      end = '2100-12-31';
    } else if (datePreset === 'thisMonth') {
      const s = new Date(today.getFullYear(), today.getMonth(), 1);
      start = s.toISOString().split('T')[0];
    } else if (datePreset === '7days') {
      const s = new Date();
      s.setDate(today.getDate() - 7);
      start = s.toISOString().split('T')[0];
    } else if (datePreset === '30days') {
      const s = new Date();
      s.setDate(today.getDate() - 30);
      start = s.toISOString().split('T')[0];
    } else if (datePreset === '90days') {
      const s = new Date();
      s.setDate(today.getDate() - 90);
      start = s.toISOString().split('T')[0];
    } else if (datePreset === 'custom') {
      start = customStartDate;
      end = customEndDate;
    }
    return { start, end };
  }, [datePreset, customStartDate, customEndDate]);

  // 2. Filter core datasets dynamically based on start date, end date, customer, and steel alloy
  const filteredQuotations = useMemo(() => {
    return quotations.filter(q => {
      // Date Check
      const qDate = q.date || q.created_at.split('T')[0];
      const isWithinDate = qDate >= resolvedDates.start && qDate <= resolvedDates.end;
      if (!isWithinDate) return false;

      // Customer name match
      if (customerFilter !== 'ALL') {
        if (q.customer_name.trim().toUpperCase() !== customerFilter.trim().toUpperCase()) {
          return false;
        }
      }

      // Steel grade match
      if (steelFilter !== 'ALL') {
        const qGrade = detectGrade(q.material_grade_name || '');
        const target = steelFilter.toUpperCase();
        if (!qGrade.toUpperCase().includes(target) && !target.includes(qGrade.toUpperCase())) {
          return false;
        }
      }

      return true;
    });
  }, [quotations, resolvedDates, customerFilter, steelFilter]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      // Date Check (DD/MM/YYYY to YYYY-MM-DD or created_at)
      let invDate = '';
      const parts = inv.invoiceDate.split('/');
      if (parts.length === 3) {
        invDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
      } else {
        invDate = inv.created_at.split('T')[0];
      }
      const isWithinDate = invDate >= resolvedDates.start && invDate <= resolvedDates.end;
      if (!isWithinDate) return false;

      // Customer match
      if (customerFilter !== 'ALL') {
        if (inv.customerName.trim().toUpperCase() !== customerFilter.trim().toUpperCase()) {
          return false;
        }
      }

      // Steel grade match (at least one invoice product must match, or filters out)
      if (steelFilter !== 'ALL') {
        const hasMatchingAlloy = inv.products.some(p => {
          const pg = detectGrade(p.productName).toUpperCase();
          const target = steelFilter.toUpperCase();
          return pg.includes(target) || target.includes(pg);
        });
        if (!hasMatchingAlloy) return false;
      }

      return true;
    });
  }, [invoices, resolvedDates, customerFilter, steelFilter]);

  // 3. Stats Calculations based on active filtered items
  const activeQuotesCount = filteredQuotations.length;
  const activeInvoicesCount = filteredInvoices.length;

  const totalBillingAmount = useMemo(() => {
    return filteredInvoices.reduce((sum, inv) => {
      // Let standard subcalculation limit row amounts to the selected steel filter if applicable
      return sum + getInvoiceCalculations(inv, steelFilter).grandTotal;
    }, 0);
  }, [filteredInvoices, steelFilter]);

  const totalUniqueCustomersCount = useMemo(() => {
    const unique = new Set<string>();
    filteredQuotations.forEach(q => unique.add(q.customer_name.trim().toUpperCase()));
    filteredInvoices.forEach(inv => unique.add(inv.customerName.trim().toUpperCase()));
    return unique.size;
  }, [filteredQuotations, filteredInvoices]);

  // Aggregate Top Customers within current filtered range
  const topCustomersData = useMemo(() => {
    const clientSpent: Record<string, number> = {};
    filteredInvoices.forEach(inv => {
      const bill = getInvoiceCalculations(inv, steelFilter).grandTotal;
      const name = inv.customerName.trim();
      clientSpent[name] = (clientSpent[name] || 0) + bill;
    });

    return Object.entries(clientSpent)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [filteredInvoices, steelFilter]);

  // Material (Steel Grade) Allocation within current filtered scope
  const steelDistributionData = useMemo(() => {
    const usage: Record<string, number> = {};
    // Populate SS grades from quotes
    filteredQuotations.forEach(q => {
      const g = detectGrade(q.material_grade_name || '');
      usage[g] = (usage[g] || 0) + 1;
    });
    // Populate SS grades from invoices
    filteredInvoices.forEach(inv => {
      inv.products.forEach(p => {
        const g = detectGrade(p.productName);
        usage[g] = (usage[g] || 0) + p.quantity;
      });
    });

    const totalWeightSum = Object.values(usage).reduce((a, b) => a + b, 0) || 1;
    const colors = ['#2563EB', '#0EA5E9', '#F59E0B', '#10B981', '#8B5CF6', '#EC4899'];

    return Object.entries(usage)
      .map(([name, count], index) => ({
        name,
        count,
        percentage: Math.round((count / totalWeightSum) * 100),
        color: colors[index % colors.length]
      }))
      .sort((a, b) => b.count - a.count);
  }, [filteredQuotations, filteredInvoices]);

  return (
    <div id="enhanced-bi-dashboard" className="space-y-6">
      
      {/* 1. Header Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:justify-end items-stretch sm:items-center gap-2">
        <button
          onClick={onCreateQuote}
          className="px-3.5 py-2 sm:py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-all shadow-sm cursor-pointer text-center"
        >
          + New Spec Quote
        </button>
        <button
          onClick={onCreateInvoice}
          className="px-3.5 py-2 sm:py-1.5 text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-lg transition-all shadow-sm cursor-pointer text-center"
        >
          + GST Invoice
        </button>
      </div>

      {/* 2. Advanced Date Filter Bar Card */}
      <div className="bg-slate-100/70 border border-slate-200 p-3.5 sm:p-5 rounded-2xl shadow-xs space-y-4 text-slate-800">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <Filter className="h-4 w-4 text-blue-600" />
          <h3 className="text-xs font-bold tracking-widest uppercase text-slate-700">Control Deck</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          
          {/* Date Preset Selection */}
          <div className="sm:col-span-1 space-y-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date Interval Preset</label>
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value)}
              className="w-full bg-white border border-slate-200/80 p-2 sm:p-1.5 rounded text-xs text-slate-800 font-semibold tracking-tight focus:outline-none focus:border-blue-500 cursor-pointer shadow-xs"
            >
              <option value="today">☀️ Today's Records</option>
              <option value="all">📁 All Records (Unrestricted)</option>
              <option value="thisMonth">📅 This Calendar Month</option>
              <option value="7days">🗓️ Last 7 Days Interval</option>
              <option value="30days">🗓️ Last 30 Days Interval</option>
              <option value="90days">🗓️ Last 90 Days Interval</option>
              <option value="custom">⚙️ Custom Range Specifics</option>
            </select>
          </div>

          {/* Dynamic Custom Date Picker inputs */}
          <div className={`sm:col-span-2 grid grid-cols-1 xs:grid-cols-2 gap-2 transition-all ${datePreset === 'custom' ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Start Limit</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="w-full bg-white border border-slate-200/80 p-1.5 sm:p-1 rounded text-xs text-slate-800 font-mono focus:outline-none focus:border-blue-500 shadow-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">End Limit</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="w-full bg-white border border-slate-200/80 p-1.5 sm:p-1 rounded text-xs text-slate-800 font-mono focus:outline-none focus:border-blue-500 shadow-xs"
              />
            </div>
          </div>

        </div>

        {/* Display Active Constraints Bar */}
        <div className="pt-1 text-[10px] text-slate-500 font-mono flex flex-wrap gap-x-4 gap-y-1 font-semibold">
          <span>📅 Date Span: <span className="text-blue-600 font-bold">{datePreset === 'all' ? 'All Time (Jan - Dec)' : `${formatDateToDDMMYYYY(resolvedDates.start)} to ${formatDateToDDMMYYYY(resolvedDates.end)}`}</span></span>
        </div>
      </div>

      {/* 3. Bento Metric Scorecards (Filters applied) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        
        {/* Billing Value */}
        <div className="p-4 bg-white border border-slate-200 rounded-xl relative hover:shadow-md transition-all flex items-start justify-between">
          <div className="space-y-1.5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Active Billing Value</p>
            <h3 className="text-2xl font-black text-slate-900 font-mono tracking-tight">₹{totalBillingAmount.toLocaleString('en-IN')}</h3>
            <span className="text-[9px] font-extrabold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full inline-block">Taxable Cumulative</span>
          </div>
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
            <Coins className="h-5 w-5" />
          </div>
        </div>

        {/* Unique Clients */}
        <div className="p-4 bg-white border border-slate-200 rounded-xl relative hover:shadow-md transition-all flex items-start justify-between">
          <div className="space-y-1.5">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Active Customers</p>
            <h3 className="text-2xl font-black text-slate-850 font-mono tracking-tight">{totalUniqueCustomersCount}</h3>
            <span className="text-[9px] font-extrabold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full inline-block">With transactions</span>
          </div>
          <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl">
            <Users className="h-5 w-5" />
          </div>
        </div>

      </div>

      {/* 4. Rank Lists: Top Customers & Material Alloys */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Top customers by active billing value */}
        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-2">
            <div>
              <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider font-sans">Active Top Billing Client Accounts</h4>
              <p className="text-[10px] text-slate-400 font-medium font-sans">
                Ranked index representing absolute closed billing values within current filter range
              </p>
            </div>
            <Coins className="h-4 w-4 text-emerald-500" />
          </div>

          <div className="space-y-4">
            {topCustomersData.length === 0 ? (
              <p className="text-xs text-slate-400 italic text-center py-6">No client ledger transactions matching current criteria.</p>
            ) : (
              topCustomersData.map((client, index) => {
                const max = topCustomersData[0]?.value || 1;
                const percent = Math.round((client.value / max) * 100);
                return (
                  <div key={index} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded bg-slate-100 flex items-center justify-center text-[10px] text-slate-700 font-black">
                          {index + 1}
                        </span>
                        <span className="truncate max-w-[200px]">{client.name}</span>
                      </div>
                      <span className="font-mono text-slate-900">₹{client.value.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div 
                        className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* SS Alloy Material Allocation */}
        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-2">
            <div>
              <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider font-sans">SS Alloy Materials Allocation</h4>
              <p className="text-[10px] text-slate-400 font-medium font-sans">
                Frequency allocations of grades from matching drafts & invoice orders
              </p>
            </div>
            <Flame className="h-4 w-4 text-orange-500" />
          </div>

          <div className="space-y-4">
            {steelDistributionData.length === 0 ? (
              <p className="text-xs text-slate-400 italic text-center py-6">No material metrics recorded in filter limits.</p>
            ) : (
              steelDistributionData.map((alloy, index) => (
                <div key={index} className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: alloy.color }} />
                      {alloy.name}
                    </span>
                    <span className="font-mono text-slate-500 text-[11px]">{alloy.count} items ({alloy.percentage}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div 
                      className="h-full rounded-full transition-all duration-500" 
                      style={{ backgroundColor: alloy.color, width: `${alloy.percentage}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
