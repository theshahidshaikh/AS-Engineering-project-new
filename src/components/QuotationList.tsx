import React, { useState, useMemo } from 'react';
import { Quotation, Material } from '../types';
import { Search, Calendar, Filter, FileText, Printer, Trash2, Edit, RefreshCw } from 'lucide-react';
import { formatDateToDDMMYYYY } from '../utils/calculations';


interface QuotationListProps {
  quotations: Quotation[];
  materials: Material[];
  onEdit: (quote: Quotation) => void;
  onPrint: (quote: Quotation) => void;
  onDelete: (id: string) => void;
  onCreate: () => void;
}

export default function QuotationList({
  quotations,
  materials,
  onEdit,
  onPrint,
  onDelete,
  onCreate,
}: QuotationListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMaterial, setFilterMaterial] = useState('');
  const [filterDate, setFilterDate] = useState('');

  // Filtering calculations
  const filteredQuotations = useMemo(() => {
    return quotations
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) // newer first
      .filter((q) => {
        const matchesSearch =
          q.quote_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
          q.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          q.outer_diameter.toString().includes(searchTerm) ||
          q.thickness.toString().includes(searchTerm);

        const matchesMaterial = filterMaterial ? q.material_grade_id === filterMaterial : true;
        const matchesDate = filterDate ? q.date === filterDate : true;

        return matchesSearch && matchesMaterial && matchesDate;
      });
  }, [quotations, searchTerm, filterMaterial, filterDate]);

  const clearFilters = () => {
    setSearchTerm('');
    setFilterMaterial('');
    setFilterDate('');
  };

  return (
    <div id="quotations-list-view" className="space-y-4">
      {/* Sticky Consolidated Header & Filter Controls Bar */}
      <div className="md:sticky md:top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-3 px-3 sm:-mx-5 sm:px-5 -mt-3 sm:-mt-5 pt-3 sm:pt-5 pb-3 sm:pb-4 border-b border-slate-200/85 space-y-3">
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5">
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">Quotation Ledger Registry</h1>
            <p className="text-xs text-slate-500 font-sans">Query previous materials costing, load printed cost sheets, or edit details.</p>
          </div>

          <button
            id="list-create-quote-btn"
            onClick={onCreate}
            className="w-full sm:w-auto justify-center px-3.5 py-2 sm:py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 border border-blue-600 rounded shadow-sm transition-all cursor-pointer flex items-center space-x-1.5 shrink-0"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Create Cost Sheet</span>
          </button>
        </div>

        {/* FILTER CONTROLS BAR */}
        <div id="quotations-filter-bar" className="p-2.5 bg-white border border-slate-200 rounded shadow-2xs space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
            {/* SEARCH FIELD */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 sm:top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                id="quote-search-term"
                type="text"
                placeholder="Search Quote No / Customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 sm:py-1 text-xs border border-slate-200 rounded bg-white placeholder-slate-400 text-slate-800 focus:outline-none focus:border-blue-500 font-medium"
              />
            </div>

            {/* MATERIAL DROPDOWN */}
            <div className="relative flex items-center">
              <Filter className="absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <select
                id="quote-filter-material-select"
                value={filterMaterial}
                onChange={(e) => setFilterMaterial(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 sm:py-1 text-xs border border-slate-200 rounded bg-white text-slate-700 focus:outline-none focus:border-blue-500 font-medium cursor-pointer"
              >
                <option value="">All Materials</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.grade_name}
                  </option>
                ))}
              </select>
            </div>

            {/* DATE PICKER */}
            <div className="relative flex items-center">
              <Calendar className="absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                id="quote-filter-date"
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 sm:py-1 text-xs border border-slate-200 rounded bg-white text-slate-700 focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>

            {/* CLEAR FLOW */}
            {(searchTerm || filterMaterial || filterDate) ? (
              <button
                id="quote-clear-filters-btn"
                onClick={clearFilters}
                className="px-3 py-1.5 sm:py-1 text-xs font-bold text-slate-700 hover:text-slate-950 bg-white hover:bg-slate-50 border border-slate-200 rounded transition-all flex items-center justify-center space-x-1 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3 text-blue-600 animate-spin-once" />
                <span>Reset Queries</span>
              </button>
            ) : (
              <div className="hidden md:block py-1 text-right pr-2 text-xs font-mono font-bold text-slate-400 select-none">
                Matched size: {filteredQuotations.length} records
              </div>
            )}
          </div>
        </div>
      </div>

      {/* TABLE DATA LISTING */}
      <div id="quotation-table-panel" className="bg-white border border-slate-200 rounded shadow-2xs overflow-hidden">
        <div className="overflow-x-auto min-w-full">
          <table className="w-full text-left font-sans min-w-[700px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-2 px-4 font-bold">Quote Date</th>
                <th className="py-2 px-4 font-bold">Ref Number</th>
                <th className="py-2 px-4 font-bold">Client Profile</th>
                <th className="py-2 px-4 font-bold">Physical Dimensions (ID×Thk×L)</th>
                <th className="py-1.5 px-4 font-bold">Grade</th>
                <th className="py-1.5 px-4 font-bold text-right text-ellipsis block overflow-hidden sm:inline">Rate / KG</th>
                <th className="py-2 px-4 font-bold text-right">Unit estimate</th>
                <th className="py-2 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 text-xs text-slate-755">
              {filteredQuotations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 italic">
                    {quotations.length === 0
                      ? 'No quotation history recorded. Create your first quote!'
                      : 'No matches found checking active logs. Refine your research parameters.'}
                  </td>
                </tr>
              ) : (
                filteredQuotations.map((q) => (
                  <tr
                    key={q.id}
                    className="hover:bg-slate-50/50 cursor-pointer transition-colors"
                    onClick={() => onPrint(q)}
                  >
                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap font-mono">
                      {formatDateToDDMMYYYY(q.date)}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">{q.quote_no}</td>
                    <td className="py-2.5 px-4 font-bold text-slate-700 truncate max-w-[140px]" title={q.customer_name}>
                      {q.customer_name}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 font-medium whitespace-nowrap font-mono">
                      {q.outer_diameter}mm × {q.thickness}mm × {q.length_mm}mm
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="bg-slate-100 text-slate-600 px-1 py-0.5 rounded font-bold font-mono text-[10px] border border-slate-200">
                        {q.material_grade_name}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-600 font-semibold whitespace-nowrap">
                      ₹{q.final_rate_per_kg.toFixed(2)} <span className="text-[9px] text-slate-400 font-normal">/KG</span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-black text-slate-900 font-mono whitespace-nowrap">
                      ₹{q.final_pipe_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          id={`print-view-btn-${q.id}`}
                          onClick={() => onPrint(q)}
                          className="p-1 text-teal-600 hover:bg-teal-50 rounded transition-colors cursor-pointer"
                          title="Print / Download Layout"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        
                        <button
                          id={`edit-quote-btn-${q.id}`}
                          onClick={() => onEdit(q)}
                          className="p-1 text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                          title="Edit Specs"
                        >
                          <Edit className="h-4 w-4" />
                        </button>

                        <button
                          id={`delete-quote-btn-${q.id}`}
                          onClick={() => onDelete(q.id)}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                          title="Delete Spec Record"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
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
