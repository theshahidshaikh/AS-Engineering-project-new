import React, { useMemo, useState } from 'react';
import { Quotation, InvoiceRecord, Material, Customer } from '../types';
import { 
  FileText, 
  Coins, 
  Users, 
  TrendingUp, 
  Search, 
  Calendar, 
  Filter, 
  ArrowLeft, 
  Printer, 
  Receipt,
  PieChart as PieIcon,
  ShoppingBag,
  Flame,
  ArrowRightLeft,
  Download,
  Percent,
  Layers
} from 'lucide-react';
import { getInvoiceCalculations } from './Dashboard';
import { formatDateToDDMMYYYY } from '../utils/calculations';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  Cell,
  PieChart,
  Pie
} from 'recharts';

interface QuotationReportProps {
  quotations: Quotation[];
  materials: Material[];
}

export function QuotationReport({ quotations, materials }: QuotationReportProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMaterial, setSelectedMaterial] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Process filters
  const filteredData = useMemo(() => {
    return quotations.filter(q => {
      const qDate = q.date || q.created_at.split('T')[0];
      const matchesSearch = q.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            q.quote_no.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesMaterial = selectedMaterial ? q.material_grade_id === selectedMaterial : true;
      const matchesStart = startDate ? qDate >= startDate : true;
      const matchesEnd = endDate ? qDate <= endDate : true;
      return matchesSearch && matchesMaterial && matchesStart && matchesEnd;
    });
  }, [quotations, searchTerm, selectedMaterial, startDate, endDate]);

  // Aggregate metrics
  const stats = useMemo(() => {
    const total = filteredData.length;
    const totalVal = filteredData.reduce((sum, q) => sum + q.final_pipe_price, 0);
    const avgProfit = total > 0 ? (filteredData.reduce((sum, q) => sum + (q.profit_amount || 0), 0) / total) : 0;
    const avgPrice = total > 0 ? (totalVal / total) : 0;
    return { total, totalVal, avgProfit, avgPrice };
  }, [filteredData]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center md:sticky md:top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-5 px-5 -mt-5 pt-5 pb-4 border-b border-slate-200/85">
        <div>
          <h2 className="text-xl font-black text-slate-905 tracking-tight uppercase font-sans">Quotation Metrics Audit</h2>
          <p className="text-xs text-slate-500 font-medium">Verify structural pipe quotes, margin parameters, and weight distributions.</p>
        </div>
        <button
          onClick={() => window.print()}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 font-bold text-white rounded-lg transition-colors flex items-center space-x-1.5 text-xs cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Print Audit</span>
        </button>
      </div>

      {/* Audit Filters Bar */}
      <div className="p-4 bg-white border border-slate-200/80 rounded-xl shadow-2xs gap-3 grid grid-cols-1 md:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search customer or quote..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-800 font-semibold border border-slate-200 rounded-lg bg-white"
          />
        </div>

        <div>
          <select
            value={selectedMaterial}
            onChange={(e) => setSelectedMaterial(e.target.value)}
            className="w-full px-3 py-1.5 text-xs text-slate-800 font-semibold border border-slate-200 rounded-lg bg-white"
          >
            <option value="">All Alloy Grades</option>
            {materials.map(m => (
              <option key={m.id} value={m.id}>{m.grade_name}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-1/2 px-2 py-1.5 text-xs text-slate-700 font-medium border border-slate-200 rounded-lg bg-white"
            placeholder="Start Date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-1/2 px-2 py-1.5 text-xs text-slate-700 font-medium border border-slate-200 rounded-lg bg-white"
            placeholder="End Date"
          />
        </div>

        <button
          onClick={() => {
            setSearchTerm('');
            setSelectedMaterial('');
            setStartDate('');
            setEndDate('');
          }}
          className="w-full py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          Reset All Filters
        </button>
      </div>

      {/* Summary figures */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Quotes Audited</p>
          <h3 className="text-xl font-bold text-slate-900 font-mono mt-0.5">{stats.total} entries</h3>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Audit Value Sum</p>
          <h3 className="text-xl font-bold text-emerald-600 font-mono mt-0.5">₹{stats.totalVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Average Pipe Price</p>
          <h3 className="text-xl font-bold text-blue-600 font-mono mt-0.5">₹{stats.avgPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Average Profit Markup</p>
          <h3 className="text-xl font-bold text-purple-600 font-mono mt-0.5">₹{stats.avgProfit.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}/KG</h3>
        </div>
      </div>

      {/* Report Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono font-extrabold text-slate-450 uppercase tracking-wider">
                <th className="py-2.5 px-4">Quote No</th>
                <th className="py-2.5 px-4">Customer Name</th>
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4 font-mono text-center">Product Detail</th>
                <th className="py-2.5 px-4 text-center">Dimension (OD × Thickness)</th>
                <th className="py-2.5 px-4 text-right">Raw Rate/KG</th>
                <th className="py-2.5 px-4 text-right">Pipe Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-semibold text-[11px] text-slate-800">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 italic font-mono">No matching quote records matching your filters.</td>
                </tr>
              ) : (
                filteredData.map(q => (
                  <tr key={q.id} className="hover:bg-slate-50/50">
                    <td className="py-2 px-4 font-mono text-blue-600">{q.quote_no}</td>
                    <td className="py-2 px-4">{q.customer_name}</td>
                    <td className="py-2 px-4 font-mono text-slate-500">{formatDateToDDMMYYYY(q.date)}</td>
                    <td className="py-2 px-4 text-center">
                      <span className="bg-slate-100 px-2 py-0.5 border border-slate-200 rounded font-bold text-slate-600 leading-none">
                        {q.material_grade_name}
                      </span>
                    </td>
                    <td className="py-2 px-4 text-center font-mono text-slate-500">{q.outer_diameter}mm × {q.thickness}mm</td>
                    <td className="py-2 px-4 text-right font-mono text-slate-600">₹{q.rm_rate_per_kg}/KG</td>
                    <td className="py-2 px-4 text-right font-mono text-slate-900 font-bold">₹{q.final_pipe_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface InvoiceReportProps {
  invoices: InvoiceRecord[];
}

export function InvoiceReport({ invoices }: InvoiceReportProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Sift invoices
  const filteredData = useMemo(() => {
    return invoices.filter(inv => {
      let invDateISO = inv.created_at.split('T')[0];
      const parts = inv.invoiceDate.split('/');
      if (parts.length === 3) {
        invDateISO = `${parts[2]}-${parts[1]}-${parts[0]}`;
      }

      const matchesSearch = inv.customerName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            inv.invoiceNo.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStart = startDate ? invDateISO >= startDate : true;
      const matchesEnd = endDate ? invDateISO <= endDate : true;
      return matchesSearch && matchesStart && matchesEnd;
    });
  }, [invoices, searchTerm, startDate, endDate]);

  // Sums
  const invoiceTotals = useMemo(() => {
    let subtotalSum = 0;
    let gstSum = 0;
    let grandtotalSum = 0;

    filteredData.forEach(inv => {
      const calcs = getInvoiceCalculations(inv);
      subtotalSum += calcs.subTotal;
      gstSum += calcs.gstAmount;
      grandtotalSum += calcs.grandTotal;
    });

    return {
      count: filteredData.length,
      subtotal: subtotalSum,
      gst: gstSum,
      grand: grandtotalSum
    };
  }, [filteredData]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center sticky top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-5 px-5 -mt-5 pt-5 pb-4 border-b border-slate-200/85">
        <div>
          <h2 className="text-xl font-black text-slate-905 tracking-tight uppercase font-sans">GST Billing Tax Ledger Audit</h2>
          <p className="text-xs text-slate-500 font-medium">Detailed tracking of SGST/CGST tax liabilities, sub-totalling weights, and ledger logs.</p>
        </div>
        <button
          onClick={() => window.print()}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 font-bold text-white rounded-lg transition-colors flex items-center space-x-1.5 text-xs cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Export Bill Audit</span>
        </button>
      </div>

      {/* Filter panel */}
      <div className="p-4 bg-white border border-slate-200/80 rounded-xl shadow-2xs gap-3 grid grid-cols-1 md:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search memo or customer name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-800 font-semibold border border-slate-200 rounded-lg bg-white"
          />
        </div>

        <div className="flex gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-1/2 px-2 py-1.5 text-xs text-slate-700 font-medium border border-slate-200 rounded-lg bg-white"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-1/2 px-2 py-1.5 text-xs text-slate-700 font-medium border border-slate-200 rounded-lg bg-white"
          />
        </div>

        <button
          onClick={() => {
            setSearchTerm('');
            setStartDate('');
            setEndDate('');
          }}
          className="w-full py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          Reset Filters
        </button>
      </div>

      {/* Metrics audit widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Invoices Issued</p>
          <h3 className="text-xl font-bold text-slate-800 font-mono mt-0.5">{invoiceTotals.count} memo logs</h3>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Taxable Base Total</p>
          <h3 className="text-xl font-bold text-slate-900 font-mono mt-0.5">₹{invoiceTotals.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</h3>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">CGST/SGST Taxes Collected</p>
          <h3 className="text-xl font-bold text-amber-600 font-mono mt-0.5">₹{invoiceTotals.gst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</h3>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Grand Total Revenue</p>
          <h3 className="text-xl font-bold text-emerald-600 font-mono mt-0.5">₹{invoiceTotals.grand.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</h3>
        </div>
      </div>

      {/* Detailed Report lines */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto animate-fade-in">
          <table className="w-full text-left text-xs text-slate-705">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono font-extrabold text-slate-455 uppercase tracking-wider">
                <th className="py-2.5 px-4">Invoice No</th>
                <th className="py-2.5 px-4">Client Name</th>
                <th className="py-2.5 px-4">GST REGISTRATION</th>
                <th className="py-2.5 px-4 font-mono text-center">Date Issued</th>
                <th className="py-2.5 px-4 text-right">Taxable Subtotal</th>
                <th className="py-2.5 px-4 text-right">GST Collected (18%)</th>
                <th className="py-2.5 px-4 text-right">Invoice Sum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-semibold text-[11px] text-slate-805">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 italic">No tax memos recorded in this timeline range.</td>
                </tr>
              ) : (
                filteredData.map(inv => {
                  const calcs = getInvoiceCalculations(inv);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-mono text-amber-600 font-bold">{inv.invoiceNo}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-905">{inv.customerName}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-500 select-all">{inv.customerGst || 'N/A'}</td>
                      <td className="py-2.5 px-4 text-center font-mono text-slate-500">{formatDateToDDMMYYYY(inv.invoiceDate)}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-700">₹{calcs.subTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-amber-600">₹{calcs.gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-950 font-extrabold">₹{calcs.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface RevenueReportProps {
  invoices: InvoiceRecord[];
}

export function RevenueReport({ invoices }: RevenueReportProps) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Sift invoices by date
  const filteredData = useMemo(() => {
    return invoices.filter(inv => {
      let invDateISO = inv.created_at.split('T')[0];
      const parts = inv.invoiceDate.split('/');
      if (parts.length === 3) {
        invDateISO = `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
      const matchesStart = startDate ? invDateISO >= startDate : true;
      const matchesEnd = endDate ? invDateISO <= endDate : true;
      return matchesStart && matchesEnd;
    });
  }, [invoices, startDate, endDate]);

  // Let's build full financial analytical trends over the last several months
  const monthlyData = useMemo(() => {
    const monthlySum: Record<string, { subtotal: number; gst: number; grand: number; count: number }> = {};
    
    filteredData.forEach(inv => {
      const calcs = getInvoiceCalculations(inv);
      // invoiceDate format is "DD/MM/YYYY" or ISO. Let's parse
      let monthLabel = 'Unknown';
      const parts = inv.invoiceDate.split('/');
      if (parts.length === 3) {
        const year = parts[2];
        const monthNum = parseInt(parts[1], 10);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        monthLabel = `${months[monthNum - 1]} ${year}`;
      } else {
        const d = new Date(inv.created_at);
        if (!isNaN(d.getTime())) {
          monthLabel = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        }
      }

      if (!monthlySum[monthLabel]) {
        monthlySum[monthLabel] = { subtotal: 0, gst: 0, grand: 0, count: 0 };
      }
      monthlySum[monthLabel].subtotal += calcs.subTotal;
      monthlySum[monthLabel].gst += calcs.gstAmount;
      monthlySum[monthLabel].grand += calcs.grandTotal;
      monthlySum[monthLabel].count += 1;
    });

    return Object.entries(monthlySum).map(([month, data]) => ({
      month,
      ...data
    }));
  }, [filteredData]);

  const stats = useMemo(() => {
    let totalRev = 0;
    let totalTax = 0;
    let totalTaxable = 0;
    filteredData.forEach(inv => {
      const calcs = getInvoiceCalculations(inv);
      totalRev += calcs.grandTotal;
      totalTax += calcs.gstAmount;
      totalTaxable += calcs.subTotal;
    });
    const avgInvoice = filteredData.length > 0 ? (totalRev / filteredData.length) : 0;
    return { totalRev, totalTax, totalTaxable, avgInvoice };
  }, [filteredData]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center md:sticky md:top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-5 px-5 -mt-5 pt-5 pb-4 border-b border-slate-200/85">
        <div>
          <h2 className="text-xl font-black text-slate-905 tracking-tight uppercase font-sans">Revenue Report</h2>
          <p className="text-xs text-slate-500 font-medium">Overview of monthly sales, taxable values, and tax collection trends.</p>
        </div>
        <div className="flex items-center space-x-1 font-mono text-[10px] text-slate-500 bg-slate-50 px-2.5 py-1 border border-slate-200 rounded">
          <span>REVENUE DATA</span>
        </div>
      </div>

      {/* Date Filter Panel */}
      <div className="p-4 bg-white border border-slate-200/80 rounded-xl shadow-2xs flex flex-col sm:flex-row items-center gap-3">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-sans flex items-center gap-1">
          <Calendar className="h-3 w-3 text-blue-500" />
          Filter by Date
        </span>
        <div className="flex gap-2 w-full sm:w-auto">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full sm:w-40 px-2 py-1.5 text-xs text-slate-700 font-medium border border-slate-200 rounded-lg bg-white"
          />
          <span className="text-slate-400 text-xs self-center">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full sm:w-40 px-2 py-1.5 text-xs text-slate-700 font-medium border border-slate-200 rounded-lg bg-white"
          />
        </div>
        {(startDate || endDate) && (
          <button
            onClick={() => {
              setStartDate('');
              setEndDate('');
            }}
            className="w-full sm:w-auto px-4 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold border border-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Clear Date
          </button>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">Total Revenue</span>
          <h3 className="text-2xl font-black text-slate-900 font-mono mt-1">₹{stats.totalRev.toLocaleString('en-IN')}</h3>
          <p className="text-[10px] text-slate-500 font-medium mt-1">Total value including GST</p>
        </div>
        {/* KPI 2 */}
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">Taxable Value</span>
          <h3 className="text-2xl font-black text-slate-800 font-mono mt-1">₹{stats.totalTaxable.toLocaleString('en-IN')}</h3>
          <p className="text-[10px] text-slate-500 font-medium mt-1">Total value excluding GST</p>
        </div>
        {/* KPI 3 */}
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">GST Amount</span>
          <h3 className="text-2xl font-black text-amber-500 font-mono mt-1">₹{stats.totalTax.toLocaleString('en-IN')}</h3>
          <p className="text-[10px] text-slate-505 font-medium mt-1">Total tax collected (18%)</p>
        </div>
        {/* KPI 4 */}
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">Average Invoice Value</span>
          <h3 className="text-2xl font-black text-blue-600 font-mono mt-1">₹{stats.avgInvoice.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</h3>
          <p className="text-[10px] text-slate-505 font-medium mt-1">Average amount per invoice</p>
        </div>
      </div>

      {/* MoM Revenue Graph Chart using Recharts */}
      <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-sans mb-4">Monthly Sales trends</h4>
        <div className="h-72 w-full">
          {monthlyData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-405 italic text-xs">No invoices found for this period.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 20, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={10} tickLine={false} tickFormatter={(v) => `₹${v >= 1000 ? v/1000 + 'k' : v}`} />
                <Tooltip 
                  contentStyle={{ background: '#0F172A', border: 'none', borderRadius: '8px', color: '#FFF', fontSize: '10px' }}
                  labelStyle={{ fontWeight: 'bold' }}
                />
                <Legend iconSize={10} iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
                <Bar dataKey="subtotal" fill="#2563EB" name="Taxable Value (Without Tax)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="gst" fill="#F59E0B" name="GST Amount" radius={[4, 4, 0, 0]} />
                <Bar dataKey="grand" fill="#10B981" name="Total Amount" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// GST REPORT MODULE FOR TAX REGULATORY FILING
// ==========================================

interface GSTReportProps {
  invoices: InvoiceRecord[];
}

export function GSTReport({ invoices }: GSTReportProps) {
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'b2b' | 'b2cs' | 'hsn' | 'rates'>('overview');
  const [datePreset, setDatePreset] = useState<string>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('2026-04-01');
  const [customEndDate, setCustomEndDate] = useState<string>('2026-06-30');
  const [gstinSearch, setGstinSearch] = useState<string>('');

  // Date Parsing helper copied and hardened from rest of app
  const getInvoiceDateISO = (inv: InvoiceRecord) => {
    let invDateISO = inv.created_at.split('T')[0];
    const parts = inv.invoiceDate.split('/');
    if (parts.length === 3) {
      invDateISO = `${parts[2]}-${parts[1]}-${parts[0]}`;
    } else if (inv.invoiceDate.includes('-')) {
      invDateISO = inv.invoiceDate; // handles YYYY-MM-DD
    }
    return invDateISO;
  };

  // Compute actual date constraints based on selected range preset
  const resolvedDates = useMemo(() => {
    const today = new Date();
    let start = '';
    let end = today.toISOString().split('T')[0];

    // Current fiscal boundary check helper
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
    } else if (datePreset === 'q1') { // April - June
      start = `${today.getFullYear()}-04-01`;
      end = `${today.getFullYear()}-06-30`;
    } else if (datePreset === 'q2') { // July - September
      start = `${today.getFullYear()}-07-01`;
      end = `${today.getFullYear()}-09-30`;
    } else if (datePreset === 'q3') { // October - December
      start = `${today.getFullYear()}-10-01`;
      end = `${today.getFullYear()}-12-31`;
    } else if (datePreset === 'q4') { // January - March next/curr
      const yr = today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear();
      start = `${yr + 1}-01-01`;
      end = `${yr + 1}-03-31`;
    } else if (datePreset === 'custom') {
      start = customStartDate;
      end = customEndDate;
    }

    return { start, end };
  }, [datePreset, customStartDate, customEndDate]);

  // Filtered invoices based on date range selection
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      const invDateISO = getInvoiceDateISO(inv);
      const inRange = invDateISO >= resolvedDates.start && invDateISO <= resolvedDates.end;
      return inRange;
    });
  }, [invoices, resolvedDates]);

  // General CSV Downloader Utility
  const downloadCSV = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const content = [
      headers.join(','),
      ...rows.map(row => 
        row.map(val => {
          const strVal = val === null || val === undefined ? '' : String(val);
          return `"${strVal.replace(/"/g, '""')}"`;
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.style.display = 'none';
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Extract B2B Invoices (Business-to-Business) - Customers with validated GST number
  const b2bList = useMemo(() => {
    const list: any[] = [];
    filteredInvoices.forEach(inv => {
      const clientGst = (inv.customerGst || '').trim();
      if (clientGst.length > 0) {
        // Compute item groups to align columns
        let subTotal = 0;
        let cgst = 0;
        let sgst = 0;
        const ratesSet = new Set<number>();

        inv.products.forEach(p => {
          const rowAmount = p.lengthMm ? (p.lengthMm * p.rate * p.quantity) : (p.rate * p.quantity);
          subTotal += rowAmount;
          cgst += rowAmount * ((p.gstPercent / 2) / 100);
          sgst += rowAmount * ((p.gstPercent / 2) / 100);
          ratesSet.add(p.gstPercent);
        });

        const totalGst = cgst + sgst;
        const invoiceValue = subTotal + totalGst;

        list.push({
          id: inv.id,
          invoiceNo: inv.invoiceNo,
          invoiceDate: inv.invoiceDate,
          customerName: inv.customerName,
          customerGst: clientGst,
          taxableValue: subTotal,
          cgst,
          sgst,
          totalGst,
          invoiceValue: Math.round(invoiceValue),
          rates: Array.from(ratesSet),
          ewayBill: inv.ewayBillNo || '-'
        });
      }
    });

    if (gstinSearch) {
      const query = gstinSearch.toLowerCase();
      return list.filter(item => 
        item.customerGst.toLowerCase().includes(query) || 
        item.customerName.toLowerCase().includes(query) ||
        item.invoiceNo.toLowerCase().includes(query)
      );
    }
    return list;
  }, [filteredInvoices, gstinSearch]);

  // Extract B2CS (Business-to-Consumer Small) - Unregistered users categorized by GST rate and PLACE OF SUPPLY
  const b2csGroupedList = useMemo(() => {
    // Under GSTR-1, unregistered sales are summarized by tax rate and Place of Supply (POS)
    const groups: { [key: string]: { pos: string; rate: number; taxable: number; cgst: number; sgst: number; totalGst: number } } = {};

    filteredInvoices.forEach(inv => {
      const clientGst = (inv.customerGst || '').trim();
      if (clientGst.length === 0) {
        // Unregistered customer
        const posState = "Local State (Intrastate)"; // Since Interstate is not directly stored, map to Local State
        inv.products.forEach(p => {
          const rowAmount = p.lengthMm ? (p.lengthMm * p.rate * p.quantity) : (p.rate * p.quantity);
          const rate = p.gstPercent;
          const cgst = rowAmount * ((rate / 2) / 100);
          const sgst = rowAmount * ((rate / 2) / 100);
          const totalGst = cgst + sgst;

          const key = `${posState}_${rate}`;
          if (groups[key]) {
            groups[key].taxable += rowAmount;
            groups[key].cgst += cgst;
            groups[key].sgst += sgst;
            groups[key].totalGst += totalGst;
          } else {
            groups[key] = {
              pos: posState,
              rate,
              taxable: rowAmount,
              cgst,
              sgst,
              totalGst
            };
          }
        });
      }
    });

    return Object.values(groups);
  }, [filteredInvoices]);

  // Detailed Consumer invoice transactions list for visual reporting and tracing
  const b2csInvoicesList = useMemo(() => {
    const list: any[] = [];
    filteredInvoices.forEach(inv => {
      const clientGst = (inv.customerGst || '').trim();
      if (clientGst.length === 0) {
        let subTotal = 0;
        let cgst = 0;
        let sgst = 0;
        inv.products.forEach(p => {
          const rowAmount = p.lengthMm ? (p.lengthMm * p.rate * p.quantity) : (p.rate * p.quantity);
          subTotal += rowAmount;
          cgst += rowAmount * ((p.gstPercent / 2) / 100);
          sgst += rowAmount * ((p.gstPercent / 2) / 100);
        });

        list.push({
          id: inv.id,
          invoiceNo: inv.invoiceNo,
          invoiceDate: inv.invoiceDate,
          customerName: inv.customerName,
          taxableValue: subTotal,
          cgst,
          sgst,
          totalGst: cgst + sgst,
          invoiceValue: Math.round(subTotal + cgst + sgst)
        });
      }
    });
    return list;
  }, [filteredInvoices]);

  // GSTR-1 Section 12: HSN-wise itemized summary
  const hsnGroupedList = useMemo(() => {
    const groups: { [hsn: string]: { hsnCode: string; description: string; uqc: string; quantity: number; totalValue: number; taxable: number; cgst: number; sgst: number; totalTax: number } } = {};

    filteredInvoices.forEach(inv => {
      inv.products.forEach(p => {
        const hsnRaw = (p.hsnCode || '').trim();
        const hsn = hsnRaw.length > 0 ? hsnRaw : '7304'; // default pipes to HSN 7304 (Tubes and Pipes of Iron or Steel)
        const desc = hsn === '7304' ? 'IRON OR STEEL TUBES AND PIPES' : (hsn === '9988' ? 'FABRICATION SERVICES' : 'OTHER INDUSTRIAL METAL PRODUCTS');
        
        const rowAmount = p.lengthMm ? (p.lengthMm * p.rate * p.quantity) : (p.rate * p.quantity);
        const cgst = rowAmount * ((p.gstPercent / 2) / 100);
        const sgst = rowAmount * ((p.gstPercent / 2) / 100);
        const totalTax = cgst + sgst;
        const totalVal = rowAmount + totalTax;

        if (groups[hsn]) {
          groups[hsn].quantity += p.quantity;
          groups[hsn].taxable += rowAmount;
          groups[hsn].cgst += cgst;
          groups[hsn].sgst += sgst;
          groups[hsn].totalTax += totalTax;
          groups[hsn].totalValue += totalVal;
        } else {
          groups[hsn] = {
            hsnCode: hsn,
            description: desc,
            uqc: 'NOS',
            quantity: p.quantity,
            totalValue: totalVal,
            taxable: rowAmount,
            cgst,
            sgst,
            totalTax
          };
        }
      });
    });

    return Object.values(groups);
  }, [filteredInvoices]);

  // GSTR-3B Table 3.1 Rate-wise Outward Taxable Supplies Breakdown
  const rateWiseSummaryList = useMemo(() => {
    const groups: { [rate: number]: { rate: number; taxable: number; cgst: number; sgst: number; totalTax: number; grossValue: number } } = {};

    filteredInvoices.forEach(inv => {
      inv.products.forEach(p => {
        const rowAmount = p.lengthMm ? (p.lengthMm * p.rate * p.quantity) : (p.rate * p.quantity);
        const rate = p.gstPercent;
        const cgst = rowAmount * ((rate / 2) / 100);
        const sgst = rowAmount * ((rate / 2) / 100);
        const totalTax = cgst + sgst;
        const grossVal = rowAmount + totalTax;

        if (groups[rate]) {
          groups[rate].taxable += rowAmount;
          groups[rate].cgst += cgst;
          groups[rate].sgst += sgst;
          groups[rate].totalTax += totalTax;
          groups[rate].grossValue += grossVal;
        } else {
          groups[rate] = {
            rate,
            taxable: rowAmount,
            cgst,
            sgst,
            totalTax,
            grossValue: grossVal
          };
        }
      });
    });

    return Object.values(groups).sort((a, b) => b.rate - a.rate);
  }, [filteredInvoices]);

  // General statistics block calculations for summary charts & KPI cards
  const summaryStats = useMemo(() => {
    let grandRevenue = 0;
    let grandTaxable = 0;
    let grandCgst = 0;
    let grandSgst = 0;
    let b2bCount = 0;
    let b2cCount = 0;
    let b2bTaxable = 0;
    let b2cTaxable = 0;

    filteredInvoices.forEach(inv => {
      const clientGst = (inv.customerGst || '').trim();
      let subTotal = 0;
      let cgst = 0;
      let sgst = 0;

      inv.products.forEach(p => {
        const rowAmount = p.lengthMm ? (p.lengthMm * p.rate * p.quantity) : (p.rate * p.quantity);
        subTotal += rowAmount;
        cgst += rowAmount * ((p.gstPercent / 2) / 100);
        sgst += rowAmount * ((p.gstPercent / 2) / 100);
      });

      const totalGst = cgst + sgst;
      grandRevenue += (subTotal + totalGst);
      grandTaxable += subTotal;
      grandCgst += cgst;
      grandSgst += sgst;

      if (clientGst.length > 0) {
        b2bCount++;
        b2bTaxable += subTotal;
      } else {
        b2cCount++;
        b2cTaxable += subTotal;
      }
    });

    return {
      totalReceipts: filteredInvoices.length,
      grandRevenue: Math.round(grandRevenue),
      grandTaxable,
      grandCgst,
      grandSgst,
      totalTax: grandCgst + grandSgst,
      b2bCount,
      b2cCount,
      b2bTaxable,
      b2cTaxable,
      b2bShare: grandTaxable > 0 ? (b2bTaxable / grandTaxable) * 100 : 0,
      b2cShare: grandTaxable > 0 ? (b2cTaxable / grandTaxable) * 100 : 0
    };
  }, [filteredInvoices]);

  // Recharts Monthly GST liability trending model mapping
  const monthlyGstTrend = useMemo(() => {
    const trendMap: { [monthKey: string]: { month: string; taxable: number; cgst: number; sgst: number; totalGst: number } } = {};

    filteredInvoices.forEach(inv => {
      const dateISO = getInvoiceDateISO(inv);
      const parts = dateISO.split('-');
      if (parts.length < 2) return;
      
      const year = parts[0];
      const monthIndex = parseInt(parts[1], 10) - 1;
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const displayKey = `${monthNames[monthIndex]} ${year}`;

      let subTotal = 0;
      let cgst = 0;
      let sgst = 0;

      inv.products.forEach(p => {
        const rowAmount = p.lengthMm ? (p.lengthMm * p.rate * p.quantity) : (p.rate * p.quantity);
        subTotal += rowAmount;
        cgst += rowAmount * ((p.gstPercent / 2) / 100);
        sgst += rowAmount * ((p.gstPercent / 2) / 100);
      });

      if (trendMap[displayKey]) {
        trendMap[displayKey].taxable += subTotal;
        trendMap[displayKey].cgst += cgst;
        trendMap[displayKey].sgst += sgst;
        trendMap[displayKey].totalGst += (cgst + sgst);
      } else {
        trendMap[displayKey] = {
          month: displayKey,
          taxable: subTotal,
          cgst,
          sgst,
          totalGst: cgst + sgst
        };
      }
    });

    return Object.values(trendMap);
  }, [filteredInvoices]);

  // CSV Exporters For GSTR-1 & GSTR-3B filings
  const handleExportB2B = () => {
    const headers = [
      'GSTIN/UIN of Recipient',
      'Receiver Name',
      'Invoice Number',
      'Invoice Date',
      'Invoice Value (₹)',
      'Place Of Supply',
      'Reverse Charge',
      'Applicable % of Tax Rate',
      'Invoice Type',
      'E-Commerce GSTIN',
      'Taxable Value (₹)',
      'Central Tax (CGST) Amount (₹)',
      'State/UT Tax (SGST) Amount (₹)',
      'Total GST (₹)',
      'Eway Bill Number'
    ];
    
    const rows = b2bList.map(item => [
      item.customerGst,
      item.customerName,
      item.invoiceNo,
      item.invoiceDate,
      item.invoiceValue,
      'Intrastate (Local State)',
      'N',
      item.rates.join(', '),
      'Regular',
      '',
      item.taxableValue.toFixed(2),
      item.cgst.toFixed(2),
      item.sgst.toFixed(2),
      item.totalGst.toFixed(2),
      item.ewayBill
    ]);

    downloadCSV(`GSTR1_B2B_Report_${datePreset}.csv`, headers, rows);
  };

  const handleExportB2CSGrouped = () => {
    const headers = [
      'Place Of Supply (State)',
      'Applicable GST % Rate',
      'Total Taxable Value (₹)',
      'CGST Share (₹)',
      'SGST Share (₹)',
      'Total Consolidated Tax (₹)'
    ];

    const rows = b2csGroupedList.map(item => [
      item.pos,
      item.rate,
      item.taxable.toFixed(2),
      item.cgst.toFixed(2),
      item.sgst.toFixed(2),
      item.totalGst.toFixed(2)
    ]);

    downloadCSV(`GSTR1_B2CS_Grouped_Report_${datePreset}.csv`, headers, rows);
  };

  const handleExportHSN = () => {
    const headers = [
      'HSN Code',
      'Description of Goods/Services',
      'Unit Quantity Code (UQC)',
      'Total Quantity',
      'Total Value (₹)',
      'Taxable Value (₹)',
      'Central Tax (CGST) (₹)',
      'State/UT Tax (SGST) (₹)',
      'Total Tax Amount (₹)'
    ];

    const rows = hsnGroupedList.map(item => [
      item.hsnCode,
      item.description,
      item.uqc,
      item.quantity,
      item.totalValue.toFixed(2),
      item.taxable.toFixed(2),
      item.cgst.toFixed(2),
      item.sgst.toFixed(2),
      item.totalTax.toFixed(2)
    ]);

    downloadCSV(`GSTR1_HSN_Summary_${datePreset}.csv`, headers, rows);
  };

  const handleExport3B = () => {
    const headers = [
      'Tax Rate Band',
      'Outward Taxable Value (Base) (₹)',
      'Central Tax (CGST) Amount (₹)',
      'State/UT Tax (SGST) Amount (₹)',
      'Integrated Tax (IGST) Amount (₹)',
      'Total Tax Liability (₹)',
      'Gross Supply Value (₹)'
    ];

    const rows = rateWiseSummaryList.map(item => [
      `${item.rate}% GST`,
      item.taxable.toFixed(2),
      item.cgst.toFixed(2),
      item.sgst.toFixed(2),
      '0.00',
      item.totalTax.toFixed(2),
      item.grossValue.toFixed(2)
    ]);

    downloadCSV(`GSTR3B_Rates_Report_${datePreset}.csv`, headers, rows);
  };

  return (
    <div className="space-y-6">
      
      {/* Title Header with Regulatory Metadata badge */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4 bg-white p-5 rounded-2xl shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-md uppercase tracking-wider mb-1.5 border border-emerald-200/50">
            <Receipt className="h-3 w-3" />
            <span>Filing-Ready GST Dashboard</span>
          </div>
          <h2 className="text-xl font-black text-slate-800 tracking-tight font-sans">GST Returns Compliant Reporting Panel</h2>
          <p className="text-xs text-slate-500 font-medium">Extract, categorize, and download GSTR-1 & GSTR-3B offline-ready report logs for flawless Indian tax compliance.</p>
        </div>
        
        {/* Date Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <span className="absolute left-2.5 top-2.5 text-slate-400">
              <Calendar className="h-3.5 w-3.5" />
            </span>
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value)}
              className="pl-8.5 pr-8 py-2 text-xs font-bold border border-slate-200 rounded-lg bg-white text-slate-700 shadow-xs focus:ring-1 focus:ring-blue-500 transition-all appearance-none cursor-pointer"
            >
              <option value="all">Financial Lifetime</option>
              <option value="thisMonth">Current Month</option>
              <option value="today">Today's Transactions</option>
              <option value="q1">Q1 (April - June)</option>
              <option value="q2">Q2 (July - Sept)</option>
              <option value="q3">Q3 (Oct - Dec)</option>
              <option value="q4">Q4 (Jan - March)</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>

          {datePreset === 'custom' && (
            <div className="flex items-center gap-1.5 border border-slate-200 bg-white p-1 rounded-lg shadow-xs">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2 py-1 text-xs text-slate-700 focus:outline-none bg-transparent"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2 py-1 text-xs text-slate-700 focus:outline-none bg-transparent"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest font-mono">Gross Sales Volume</span>
            <h3 className="text-xl font-black text-slate-800 font-mono mt-1">₹{summaryStats.grandRevenue.toLocaleString('en-IN')}</h3>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold mt-3 pt-2 border-t border-slate-100 flex justify-between items-center">
            <span>Invoices issued:</span>
            <span className="text-slate-800 font-bold">{summaryStats.totalReceipts}</span>
          </div>
        </div>
        
        {/* KPI 2 */}
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest font-mono">TOTAL Taxable Purchase Value</span>
            <h3 className="text-xl font-black text-blue-600 font-mono mt-1">₹{summaryStats.grandTaxable.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</h3>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold mt-3 pt-2 border-t border-slate-100 flex justify-between items-center">
            <span>B2B Taxable base:</span>
            <span className="text-blue-600 font-bold">₹{summaryStats.b2bTaxable.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div>
            <span className="text-[9px] font-black text-amber-500 uppercase tracking-widest font-mono">Total GST Liability</span>
            <h3 className="text-xl font-black text-amber-500 font-mono mt-1">₹{summaryStats.totalTax.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</h3>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold mt-3 pt-2 border-t border-slate-100 flex justify-between items-center">
            <span>CGST / SGST (50:50):</span>
            <span className="text-amber-600 font-bold">₹{(summaryStats.totalTax/2).toLocaleString('en-IN', { maximumFractionDigits: 0 })} each</span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
          <div>
            <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest font-mono">Taxpayer Distribution</span>
            <div className="flex items-baseline space-x-1.5 mt-1">
              <span className="text-base font-black text-emerald-600 font-mono">B2B: {summaryStats.b2bCount}</span>
              <span className="text-xs text-slate-400 font-bold">/</span>
              <span className="text-xs font-bold text-slate-500 font-mono">B2C: {summaryStats.b2cCount}</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-500 font-semibold mt-3 pt-2 border-t border-slate-100">
            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden flex">
              <div className="bg-emerald-500 h-full" style={{ width: `${summaryStats.b2bShare}%` }}></div>
              <div className="bg-slate-350 h-full" style={{ width: `${summaryStats.b2cShare}%` }}></div>
            </div>
            <div className="flex justify-between mt-1 text-[8.5px] font-bold">
              <span className="text-emerald-600">B2B Share: {summaryStats.b2bShare.toFixed(0)}%</span>
              <span className="text-slate-550">B2C Share: {summaryStats.b2cShare.toFixed(0)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sub tabs navigation */}
      <div className="flex overflow-x-auto border-b border-slate-250 pb-px scrollbar-none">
        <button
          onClick={() => setActiveSubTab('overview')}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'overview'
              ? 'border-blue-600 text-blue-700 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-850 hover:border-slate-300 font-semibold'
          }`}
        >
          Returns Dashboard
        </button>
        <button
          onClick={() => setActiveSubTab('b2b')}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'b2b'
              ? 'border-blue-600 text-blue-700 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-850 hover:border-slate-300 font-semibold'
          }`}
        >
          GSTR-1 B2B (Registered)
        </button>
        <button
          onClick={() => setActiveSubTab('b2cs')}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'b2cs'
              ? 'border-blue-600 text-blue-700 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-850 hover:border-slate-300 font-semibold'
          }`}
        >
          GSTR-1 B2CS (Consumer)
        </button>
        <button
          onClick={() => setActiveSubTab('hsn')}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'hsn'
              ? 'border-blue-600 text-blue-700 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-850 hover:border-slate-300 font-semibold'
          }`}
        >
          GSTR-1 HSN Summary
        </button>
        <button
          onClick={() => setActiveSubTab('rates')}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'rates'
              ? 'border-blue-600 text-blue-700 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-850 hover:border-slate-300 font-semibold'
          }`}
        >
          GSTR-3B Rate Summary
        </button>
      </div>

      {/* RENDER ACTIVE SUB TAB */}
      {activeSubTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* GST Liability trend graph */}
          <div className="lg:col-span-2 bg-white border border-slate-200 p-5 rounded-2xl shadow-xs">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider font-sans mb-4">GST Tax Liability Trend (CGST + SGST split)</h4>
            <div className="h-72 w-full">
              {monthlyGstTrend.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400 italic font-mono text-xs">No transaction records detected for this filtered quarter/range.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyGstTrend} margin={{ top: 20, right: 10, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F8FAFC" />
                    <XAxis dataKey="month" stroke="#94A3B8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94A3B8" fontSize={10} tickLine={false} tickFormatter={(v) => `₹${v >= 1000 ? (v/1000).toFixed(0) + 'k' : v}`} />
                    <Tooltip 
                      contentStyle={{ background: '#0F172A', border: 'none', borderRadius: '8px', color: '#FFF', fontSize: '10px' }}
                      labelStyle={{ fontWeight: 'bold' }}
                    />
                    <Legend iconSize={10} iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
                    <Bar dataKey="taxable" fill="#64748B" name="Taxable Turnover" stackId="totals" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="totalGst" fill="#F59E0B" name="GST Liability" stackId="totals2" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Quick Actions Panel */}
          <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider font-sans mb-3 flex items-center gap-1.5 border-b pb-2">
                <Percent className="h-4 w-4 text-emerald-500" />
                <span>GST Filing Exporters</span>
              </h4>
              <p className="text-[11px] text-slate-500 leading-relaxed mb-4">Download Excel-compatible GSTR filing CSV schemas pre-populated with your invoice entries. Click the buttons below to export.</p>
              
              <div className="space-y-2.5">
                <button
                  onClick={handleExportB2B}
                  disabled={b2bList.length === 0}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 hover:text-blue-600 transition-all cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                  <div className="flex items-center space-x-2">
                    <span className="h-2 w-2 rounded-full bg-blue-500"></span>
                    <span>1. Export GSTR-1 B2B CSV</span>
                  </div>
                  <Download className="h-4 w-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                </button>

                <button
                  onClick={handleExportB2CSGrouped}
                  disabled={b2csGroupedList.length === 0}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 hover:text-amber-600 transition-all cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                  <div className="flex items-center space-x-2">
                    <span className="h-2 w-2 rounded-full bg-amber-500"></span>
                    <span>2. Export GSTR-1 B2CS CSV</span>
                  </div>
                  <Download className="h-4 w-4 text-slate-400 group-hover:text-amber-500 transition-colors" />
                </button>

                <button
                  onClick={handleExportHSN}
                  disabled={hsnGroupedList.length === 0}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 hover:text-indigo-600 transition-all cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                  <div className="flex items-center space-x-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-500"></span>
                    <span>3. Export GSTR-1 HSN CSV</span>
                  </div>
                  <Download className="h-4 w-4 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                </button>

                <button
                  onClick={handleExport3B}
                  disabled={rateWiseSummaryList.length === 0}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 hover:text-emerald-600 transition-all cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                  <div className="flex items-center space-x-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                    <span>4. Export GSTR-3B Rate CSV</span>
                  </div>
                  <Download className="h-4 w-4 text-slate-400 group-hover:text-emerald-500 transition-colors" />
                </button>
              </div>
            </div>
            
            <div className="mt-4 pt-4 border-t border-slate-100 text-[10px] text-slate-450 italic font-medium leading-relaxed">
              * Note: Intrastate taxes are split 50% CGST (Central) and 50% SGST (State). Verify all customer GSTIN details before quarterly submission.
            </div>
          </div>

        </div>
      )}

      {/* RENDER GSTR-1 B2B TAB */}
      {activeSubTab === 'b2b' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider font-sans mb-1">GSTR-1 Section 4: Business-to-Business Supplies</h4>
              <p className="text-[10.5px] text-slate-500 font-semibold">Displays invoices issued to registered taxpayers. Filtered Count: <strong>{b2bList.length}</strong> invoices.</p>
            </div>
            
            <div className="flex items-center gap-2">
              <div className="relative">
                <span className="absolute left-2.5 top-2.5 text-slate-400">
                  <Search className="h-3.5 w-3.5" />
                </span>
                <input
                  type="text"
                  placeholder="Search GSTIN/Name/No..."
                  value={gstinSearch}
                  onChange={(e) => setGstinSearch(e.target.value)}
                  className="pl-8.5 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 w-44 focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <button
                onClick={handleExportB2B}
                disabled={b2bList.length === 0}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs cursor-pointer inline-flex items-center space-x-1.5 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export B2B CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            {b2bList.length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic text-xs font-mono">No registered business (B2B) invoices found inside the selected date filters.</div>
            ) : (
              <table className="w-full text-left border-collapse text-slate-700">
                <thead>
                  <tr className="bg-slate-50 text-[9.5px] font-black uppercase text-slate-450 tracking-wider">
                    <th className="py-2.5 px-4">Recipient GSTIN</th>
                    <th className="py-2.5 px-4">Client</th>
                    <th className="py-2.5 px-4 text-center">Inv No</th>
                    <th className="py-2.5 px-4 text-center">Inv Date</th>
                    <th className="py-2.5 px-4 text-right">Taxable (₹)</th>
                    <th className="py-2.5 px-4 text-right">CGST (₹)</th>
                    <th className="py-2.5 px-4 text-right">SGST (₹)</th>
                    <th className="py-2.5 px-4 text-right">Total GST (₹)</th>
                    <th className="py-2.5 px-4 text-right">Gross Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-mono">
                  {b2bList.map((item, index) => (
                    <tr key={item.id || index} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 text-slate-900 font-bold">{item.customerGst}</td>
                      <td className="py-3 px-4 font-sans font-bold text-slate-800">{item.customerName}</td>
                      <td className="py-3 px-4 text-center text-blue-600 font-bold">{item.invoiceNo}</td>
                      <td className="py-3 px-4 text-center">{item.invoiceDate}</td>
                      <td className="py-3 px-4 text-right font-semibold">₹{item.taxableValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 text-right text-slate-500">₹{item.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 text-right text-slate-500">₹{item.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 text-right text-amber-500 font-semibold">₹{item.totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 text-right text-slate-900 font-black">₹{item.invoiceValue.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  {/* Totals Summary Row */}
                  <tr className="bg-slate-50/80 font-black border-t-2 border-slate-200 text-slate-900">
                    <td colSpan={4} className="py-3 px-4 font-sans text-right">TOTAL B2B:</td>
                    <td className="py-3 px-4 text-right">₹{b2bList.reduce((acc, c) => acc + c.taxableValue, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-right text-slate-700">₹{b2bList.reduce((acc, c) => acc + c.cgst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-right text-slate-700">₹{b2bList.reduce((acc, c) => acc + c.sgst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-right text-amber-600">₹{b2bList.reduce((acc, c) => acc + c.totalGst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-right text-blue-600">₹{b2bList.reduce((acc, c) => acc + c.invoiceValue, 0).toLocaleString('en-IN')}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* RENDER GSTR-1 B2CS TAB */}
      {activeSubTab === 'b2cs' && (
        <div className="space-y-6">
          
          {/* Grouped POS Summary */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider font-sans mb-1">GSTR-1 Section 7: Outward Supplies to Unregistered Persons (B2CS Grouped)</h4>
                <p className="text-[10.5px] text-slate-500 font-semibold">Summarized by State Place of Supply & Tax Rate band for direct GSTR-1 utility inputs.</p>
              </div>
              <button
                onClick={handleExportB2CSGrouped}
                disabled={b2csGroupedList.length === 0}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs cursor-pointer inline-flex items-center space-x-1.5 disabled:opacity-50 self-end sm:self-auto"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export B2CS Grouped CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              {b2csGroupedList.length === 0 ? (
                <div className="p-8 text-center text-slate-400 italic text-xs font-mono">No unregistered customer supplies found inside selected range.</div>
              ) : (
                <table className="w-full text-left border-collapse text-slate-700">
                  <thead>
                    <tr className="bg-slate-50 text-[9.5px] font-black uppercase text-slate-450 tracking-wider">
                      <th className="py-2.5 px-4 font-sans">Place Of Supply State</th>
                      <th className="py-2.5 px-4 text-center font-sans">Applicable Tax Rate (%)</th>
                      <th className="py-2.5 px-4 text-right">Taxable Turnover Value (₹)</th>
                      <th className="py-2.5 px-4 text-right">Central Tax CGST (₹)</th>
                      <th className="py-2.5 px-4 text-right">State Tax SGST (₹)</th>
                      <th className="py-2.5 px-4 text-right">Integrated Tax IGST (₹)</th>
                      <th className="py-2.5 px-4 text-right">Combined Tax Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-mono">
                    {b2csGroupedList.map((item, index) => (
                      <tr key={index} className="hover:bg-slate-50/60 transition-colors font-medium">
                        <td className="py-3 px-4 font-sans font-bold text-slate-800">{item.pos}</td>
                        <td className="py-3 px-4 text-center font-bold text-slate-900">{item.rate}% GST</td>
                        <td className="py-3 px-4 text-right">₹{item.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="py-3 px-2 text-right text-slate-500">₹{item.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="py-3 px-2 text-right text-slate-500">₹{item.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="py-3 px-2 text-right text-slate-400">₹0.00</td>
                        <td className="py-3 px-4 text-right text-amber-500 font-bold">₹{item.totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    ))}
                    {/* Totals Rule */}
                    <tr className="bg-slate-50/80 font-black border-t-2 border-slate-200 text-slate-900">
                      <td colSpan={2} className="py-3 px-4 font-sans text-right">TOTAL EXCLUDING GSTIN:</td>
                      <td className="py-3 px-4 text-right">₹{b2csGroupedList.reduce((acc, c) => acc + c.taxable, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-2 text-right text-slate-700">₹{b2csGroupedList.reduce((acc, c) => acc + c.cgst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-2 text-right text-slate-700">₹{b2csGroupedList.reduce((acc, c) => acc + c.sgst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-2 text-right text-slate-400">₹0.00</td>
                      <td className="py-3 px-4 text-right text-amber-600">₹{b2csGroupedList.reduce((acc, c) => acc + c.totalGst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Tracer Individual B2C Invoices */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-5 border-b border-indigo-50/50">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider font-sans mb-1">Audit Ledger: Detailed Consumer Invoices Stream</h4>
              <p className="text-[10.5px] text-slate-500 font-semibold">Verify individual transactions mapped to B2C calculations. Total: <strong>{b2csInvoicesList.length}</strong> invoices.</p>
            </div>
            
            <div className="overflow-x-auto max-h-96">
              {b2csInvoicesList.length === 0 ? (
                <div className="p-6 text-center text-slate-450 italic text-xs font-mono">No detailed retail sales.</div>
              ) : (
                <table className="w-full text-left border-collapse text-slate-600 text-xs font-mono">
                  <thead>
                    <tr className="bg-slate-50 text-[9px] text-slate-400 uppercase tracking-widest font-black">
                      <th className="py-2 px-4 whitespace-nowrap">Inv No</th>
                      <th className="py-2 px-4 whitespace-nowrap">Inv Date</th>
                      <th className="py-2 px-4 whitespace-nowrap">Customer Name</th>
                      <th className="py-2 px-4 text-right whitespace-nowrap">Taxable Amount (₹)</th>
                      <th className="py-2 px-4 text-right whitespace-nowrap">GST (₹)</th>
                      <th className="py-2 px-4 text-right whitespace-nowrap font-sans">Rounded Grand (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {b2csInvoicesList.map((item, index) => (
                      <tr key={index} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-2 px-4 font-bold text-slate-800">{item.invoiceNo}</td>
                        <td className="py-2 px-4">{item.invoiceDate}</td>
                        <td className="py-2 px-4 font-sans font-medium text-slate-700">{item.customerName}</td>
                        <td className="py-2 px-4 text-right">₹{item.taxableValue.toFixed(2)}</td>
                        <td className="py-2 px-4 text-right text-amber-500">₹{item.totalGst.toFixed(2)}</td>
                        <td className="py-2 px-4 text-right font-black text-slate-800">₹{item.invoiceValue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

        </div>
      )}

      {/* RENDER HSN SUMMARY TAB */}
      {activeSubTab === 'hsn' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider font-sans mb-1">GSTR-1 Section 12: HSN-wise Summary of Outward Supplies</h4>
              <p className="text-[10.5px] text-slate-500 font-semibold">Aggregates items sold based on unified HSN codes. Auto-identifies <strong>HSN 7304</strong> for Pipes and Tubes and <strong>HSN 9988</strong> for Labor services.</p>
            </div>
            <button
              onClick={handleExportHSN}
              disabled={hsnGroupedList.length === 0}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs cursor-pointer inline-flex items-center space-x-1.5 disabled:opacity-50 self-end sm:self-auto"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export HSN CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {hsnGroupedList.length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic text-xs font-mono">No inventory transactions cataloged in the selected period.</div>
            ) : (
              <table className="w-full text-left border-collapse text-slate-700">
                <thead>
                  <tr className="bg-slate-50 text-[9.5px] font-black uppercase text-slate-450 tracking-wider">
                    <th className="py-2.5 px-4 font-sans">HSN Code</th>
                    <th className="py-2.5 px-4 font-sans">Description</th>
                    <th className="py-2.5 px-4 text-center">UQC</th>
                    <th className="py-2.5 px-4 text-right">Total Quantity</th>
                    <th className="py-2.5 px-4 text-right">Taxable Value (₹)</th>
                    <th className="py-2.5 px-4 text-right">Central Tax CGST (₹)</th>
                    <th className="py-2.5 px-4 text-right">State Tax SGST (₹)</th>
                    <th className="py-2.5 px-4 text-right">Combined GST (₹)</th>
                    <th className="py-2.5 px-4 text-right">Total Value (Gross) (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-mono">
                  {hsnGroupedList.map((item, index) => (
                    <tr key={index} className="hover:bg-slate-50/60 transition-colors font-medium">
                      <td className="py-3 px-4 font-black text-slate-900">{item.hsnCode}</td>
                      <td className="py-3 px-4 font-sans font-semibold text-slate-650 text-[11px]">{item.description}</td>
                      <td className="py-3 px-4 text-center font-bold text-slate-400">{item.uqc}</td>
                      <td className="py-3 px-4 text-right font-bold text-slate-800">{item.quantity}</td>
                      <td className="py-3 px-4 text-right">₹{item.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 text-right text-slate-500 font-normal">₹{item.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 text-right text-slate-500 font-normal">₹{item.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 text-right text-amber-500 font-bold">₹{item.totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3 px-4 text-right text-slate-900 font-black">₹{item.totalValue.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50/80 font-black border-t-2 border-slate-200 text-slate-900">
                    <td colSpan={3} className="py-3 px-4 font-sans text-right">HSN TOTALS:</td>
                    <td className="py-3 px-4 text-right text-slate-800">{hsnGroupedList.reduce((acc, c) => acc + c.quantity, 0)}</td>
                    <td className="py-3 px-4 text-right">₹{hsnGroupedList.reduce((acc, c) => acc + c.taxable, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-right text-slate-700">₹{hsnGroupedList.reduce((acc, c) => acc + c.cgst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-right text-slate-700">₹{hsnGroupedList.reduce((acc, c) => acc + c.sgst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-right text-amber-600 font-bold">₹{hsnGroupedList.reduce((acc, c) => acc + c.totalTax, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3 px-4 text-right text-blue-600 font-black">₹{hsnGroupedList.reduce((acc, c) => acc + c.totalValue, 0).toLocaleString('en-IN')}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* RENDER GSTR-3B RATE SUMMARY */}
      {activeSubTab === 'rates' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider font-sans mb-1">GSTR-3B Section 3.1: Details of Outward Supplies (Rate-wise Grouping)</h4>
              <p className="text-[10.5px] text-slate-500 font-semibold">Consolidates total taxable base values & matching GST distributions (CGST + SGST split) aligned to standard Indian tax rate bands.</p>
            </div>
            <button
              onClick={handleExport3B}
              disabled={rateWiseSummaryList.length === 0}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs cursor-pointer inline-flex items-center space-x-1.5 disabled:opacity-50 self-end sm:self-auto"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export GSTR-3B Rate CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {rateWiseSummaryList.length === 0 ? (
              <div className="p-8 text-center text-slate-400 italic text-xs font-mono">No transactional data to summarize for GSTR-3B rates.</div>
            ) : (
              <table className="w-full text-left border-collapse text-slate-700">
                <thead>
                  <tr className="bg-slate-50 text-[9.5px] font-black uppercase text-slate-450 tracking-wider">
                    <th className="py-2.5 px-4 font-sans">GST Rate Band</th>
                    <th className="py-2.5 px-4 text-right">Taxable Outward Supplies (₹)</th>
                    <th className="py-2.5 px-4 text-right">Central Tax CGST (₹)</th>
                    <th className="py-2.5 px-4 text-right">State/UT Tax SGST (₹)</th>
                    <th className="py-2.5 px-4 text-right">Integrated Tax IGST (₹)</th>
                    <th className="py-2.5 px-4 text-right">Total Liability Tax portion (₹)</th>
                    <th className="py-2.5 px-4 text-right">Gross Sales Turnover (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-mono">
                  {rateWiseSummaryList.map((item, index) => (
                    <tr key={index} className="hover:bg-slate-50/60 transition-colors font-medium">
                      <td className="py-3.5 px-4 font-black text-slate-900 font-sans text-xs">{item.rate}% GST Segment Outward supply</td>
                      <td className="py-3.5 px-4 text-right font-black">₹{item.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3.5 px-4 text-right text-slate-500">₹{item.cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3.5 px-4 text-right text-slate-500">₹{item.sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3.5 px-4 text-right text-slate-400 font-normal">₹0.00</td>
                      <td className="py-3.5 px-4 text-right text-amber-500 font-bold">₹{item.totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="py-3.5 px-4 text-right text-slate-800 font-black">₹{item.grossValue.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50/80 font-black border-t-2 border-slate-200 text-slate-900">
                    <td className="py-3.5 px-4 font-sans text-right">CONSOLIDATED RATING TOT:</td>
                    <td className="py-3.5 px-4 text-right text-blue-600 text-xs">₹{rateWiseSummaryList.reduce((acc, c) => acc + c.taxable, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3.5 px-4 text-right text-slate-700">₹{rateWiseSummaryList.reduce((acc, c) => acc + c.cgst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3.5 px-4 text-right text-slate-700">₹{rateWiseSummaryList.reduce((acc, c) => acc + c.sgst, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3.5 px-4 text-right text-slate-400">₹0.00</td>
                    <td className="py-3.5 px-4 text-right text-amber-600 font-bold">₹{rateWiseSummaryList.reduce((acc, c) => acc + c.totalTax, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="py-3.5 px-4 text-right text-indigo-650 font-black">₹{rateWiseSummaryList.reduce((acc, c) => acc + c.grossValue, 0).toLocaleString('en-IN')}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
