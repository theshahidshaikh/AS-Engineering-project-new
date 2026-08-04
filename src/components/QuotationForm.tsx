import React, { useState, useEffect, useMemo } from 'react';
import { Customer, Pipe, Material, LabourProcess, QuoteLabourProcess, Quotation, FormulaConfig } from '../types';
import { calculateQuotation, validateGSTIN } from '../utils/calculations';
import { Sparkles, Save, ArrowLeft, RefreshCw, AlertTriangle, Calculator, Layers, FileSpreadsheet, Plus, Users, CheckCircle, XCircle } from 'lucide-react';

interface QuotationFormProps {
  customers: Customer[];
  pipes: Pipe[];
  materials: Material[];
  labourProcesses: LabourProcess[];
  config: FormulaConfig;
  onSave: (quote: Quotation) => void;
  onCancel: () => void;
  editQuotation?: Quotation; // optional if edit mode
  onUpdateCustomers: (custs: Customer[]) => void;
}

export default function QuotationForm({
  customers,
  pipes,
  materials,
  labourProcesses,
  config,
  onSave,
  onCancel,
  editQuotation,
  onUpdateCustomers,
}: QuotationFormProps) {
  // Primary Spec Form States
  const [quoteNo, setQuoteNo] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerGst, setCustomerGst] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [drgNo, setDrgNo] = useState('');
  const [revNo, setRevNo] = useState('0');
  const [description, setDescription] = useState('S.S. Pipe Pieces for Customer');

  const [od, setOd] = useState<number>(92);
  const [thickness, setThickness] = useState<number>(1.8);
  const [lengthMm, setLengthMm] = useState<number>(261);
  const [materialGradeName, setMaterialGradeName] = useState('SS304');
  const [rmRatePerKg, setRmRatePerKg] = useState<number>(230);
  const [costPerMeter, setCostPerMeter] = useState<number>(0);
  const [isCostPerMeterDirty, setIsCostPerMeterDirty] = useState(false);

  // Percentages & Extras
  const [wastagePercent, setWastagePercent] = useState<number>(0.10);
  const [rejectionPercent, setRejectionPercent] = useState<number>(0.0);
  const [overheadCharges, setOverheadCharges] = useState<number>(0);
  const [packingCharges, setPackingCharges] = useState<number>(0);
  const [profitAmount, setProfitAmount] = useState<number>(20); // direct amount in rs/kg

  // Active editable processes
  const [activeLabourProcesses, setActiveLabourProcesses] = useState<QuoteLabourProcess[]>([]);

  // State for inline Customer creation modal
  const [showNewCustModal, setShowNewCustModal] = useState(false);
  const [newCustForm, setNewCustForm] = useState({
    customer_name: '',
    address: '',
    gst_number: '',
    phone: '',
    email: '',
  });

  const handleAddNewCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustForm.customer_name.trim()) return;
    const newCust: Customer = {
      id: 'cust_' + Date.now(),
      customer_name: newCustForm.customer_name.trim().toUpperCase(),
      address: newCustForm.address.trim(),
      gst_number: newCustForm.gst_number.trim().toUpperCase(),
      phone: newCustForm.phone.trim(),
      email: newCustForm.email.trim(),
      created_at: new Date().toISOString(),
    };
    onUpdateCustomers([newCust, ...customers]);
    // Auto populate newly added customer details in form
    setCustomerName(newCust.customer_name);
    setCustomerAddress(newCust.address);
    setCustomerGst(newCust.gst_number);
    // Reset and close
    setNewCustForm({
      customer_name: '',
      address: '',
      gst_number: '',
      phone: '',
      email: '',
    });
    setShowNewCustModal(false);
  };

  // Initialize
  useEffect(() => {
    if (editQuotation) {
      setQuoteNo(editQuotation.quote_no);
      setCustomerName(editQuotation.customer_name || '');
      setCustomerAddress(editQuotation.customer_address || '');
      setCustomerGst(editQuotation.customer_gst || '');
      setDate(editQuotation.date);
      setDrgNo(editQuotation.drg_no);
      setRevNo(editQuotation.rev_no);
      setDescription(editQuotation.description);
      setOd(editQuotation.outer_diameter);
      setThickness(editQuotation.thickness);
      setLengthMm(editQuotation.length_mm);
      setMaterialGradeName(editQuotation.material_grade_name || 'SS304');
      setRmRatePerKg(editQuotation.rm_rate_per_kg);
      setWastagePercent(editQuotation.wastage_percent !== undefined ? editQuotation.wastage_percent : 0.10);
      setRejectionPercent(editQuotation.rejection_percent);
      setOverheadCharges(editQuotation.overhead_charges);
      setPackingCharges(editQuotation.packing_charges);
      setProfitAmount(editQuotation.profit_amount || 0);
      // Calculate suggested baseline to see if the stored rate_per_meter was a manual override
      const baseline = calculateQuotation({
        rm_rate_per_kg: editQuotation.rm_rate_per_kg,
        wastage_percent: editQuotation.wastage_percent !== undefined ? editQuotation.wastage_percent : 0.10,
        rejection_percent: editQuotation.rejection_percent,
        overhead_charges: editQuotation.overhead_charges,
        packing_charges: editQuotation.packing_charges,
        profit_amount: editQuotation.profit_amount || 0,
        length_mm: editQuotation.length_mm,
        outer_diameter: editQuotation.outer_diameter,
        thickness: editQuotation.thickness,
        cost_per_meter: 0,
        labour_processes: editQuotation.labour_processes,
      }, config);

      const savedRpm = editQuotation.rate_per_meter || 0;
      const isManual = Math.abs(savedRpm - baseline.suggested_cost_per_meter) > 2.0;

      setCostPerMeter(isManual ? savedRpm : baseline.suggested_cost_per_meter);
      setIsCostPerMeterDirty(isManual);
      
      // Load processes saved in the quote
      setActiveLabourProcesses(
        editQuotation.labour_processes.map(p => ({ ...p }))
      );
    } else {
      // New quote - generate placeholder quote number
      const code = 'AS/Q/' + new Date().getFullYear() + '/' + String(Math.floor(Math.random() * 900) + 100);
      setQuoteNo(code);
      
      // Pre-select first customer
      if (customers.length > 0) {
        setCustomerName(customers[0].customer_name);
        setCustomerAddress(customers[0].address);
        setCustomerGst(customers[0].gst_number);
      } else {
        setCustomerName('');
        setCustomerAddress('');
        setCustomerGst('');
      }
      
      setMaterialGradeName('SS304');
      setRmRatePerKg(230);
      setWastagePercent(0.10);
      setOd(92);
      setThickness(1.8);
      setProfitAmount(20);
      setCostPerMeter(0);
      setIsCostPerMeterDirty(false);

      // Load general labour list as editable template
      setActiveLabourProcesses(
        labourProcesses
          .sort((a, b) => a.display_order - b.display_order)
          .map(lp => ({
            id: lp.id,
            process_name: lp.process_name,
            cost_per_kg: lp.cost_per_kg,
          }))
      );
    }
  }, [editQuotation, customers, labourProcesses, config]);

  // Live calculation output via util
  const outputs = useMemo(() => {
    return calculateQuotation(
      {
        rm_rate_per_kg: Number(rmRatePerKg || 0),
        wastage_percent: Number(wastagePercent || 0),
        rejection_percent: Number(rejectionPercent || 0),
        overhead_charges: Number(overheadCharges || 0),
        packing_charges: Number(packingCharges || 0),
        profit_amount: Number(profitAmount || 0),
        length_mm: Number(lengthMm || 0),
        outer_diameter: Number(od || 0),
        thickness: Number(thickness || 0),
        cost_per_meter: Number(costPerMeter || 0),
        labour_processes: activeLabourProcesses,
      },
      config
    );
  }, [
    rmRatePerKg,
    wastagePercent,
    rejectionPercent,
    overheadCharges,
    packingCharges,
    profitAmount,
    lengthMm,
    od,
    thickness,
    costPerMeter,
    activeLabourProcesses,
    config,
  ]);

  // Auto-sync suggested cost per meter if not dirty
  useEffect(() => {
    if (!isCostPerMeterDirty && outputs.suggested_cost_per_meter > 0) {
      setCostPerMeter(outputs.suggested_cost_per_meter);
    }
  }, [outputs.suggested_cost_per_meter, isCostPerMeterDirty]);

  const handleLabourRateChange = (pId: string, value: number) => {
    setActiveLabourProcesses(prev =>
      prev.map(p => (p.id === pId ? { ...p, cost_per_kg: value } : p))
    );
  };

  const handleCustomerNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setCustomerName(value);
    
    const matched = customers.find(c => c.customer_name.trim().toLowerCase() === value.trim().toLowerCase());
    if (matched) {
      setCustomerAddress(matched.address);
      setCustomerGst(matched.gst_number);
    }
  };

  // Save Trigger
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!customerName.trim()) {
      alert('Please enter a valid customer name.');
      return;
    }
    if (!materialGradeName.trim()) {
      alert('Please enter a valid stainless steel grade.');
      return;
    }

    const matchedCust = customers.find(c => c.customer_name.trim().toLowerCase() === customerName.trim().toLowerCase());
    const derivedCustId = matchedCust ? matchedCust.id : ('custom_' + customerName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_'));

    const savedQuote: Quotation = {
      id: editQuotation?.id || 'q_' + Date.now(),
      quote_no: quoteNo,
      customer_id: derivedCustId,
      customer_name: customerName.trim(),
      customer_address: customerAddress.trim(),
      customer_gst: customerGst.trim(),
      date,
      drg_no: drgNo || 'N/A',
      rev_no: revNo || '0',
      description,
      
      outer_diameter: Number(od),
      thickness: Number(thickness),
      length_mm: Number(lengthMm),
      material_grade_id: 'custom_' + materialGradeName.toLowerCase().replace(/\s+/g, '_'),
      material_grade_name: materialGradeName,
      rm_rate_per_kg: Number(rmRatePerKg),
      wastage_percent: Number(wastagePercent),
      rejection_percent: Number(rejectionPercent),
      overhead_charges: Number(overheadCharges),
      packing_charges: Number(packingCharges),
      profit_percent: 0,

      // calculations
      weight_per_meter: outputs.weight_per_meter,
      net_rm_cost: outputs.net_rm_cost,
      labour_cost_per_kg: outputs.labour_cost_per_kg,
      rejection_cost: outputs.rejection_cost,
      base_cost: outputs.base_cost,
      profit_amount: outputs.profit_amount,
      total_per_kg_rate: outputs.total_per_kg_rate,
      final_rate_per_kg: outputs.final_rate_per_kg,
      rate_per_meter: outputs.rate_per_meter,
      rate_per_mm: outputs.rate_per_mm,
      final_pipe_price: outputs.final_pipe_price,
      labour_cost_per_pipe: outputs.labour_cost_per_pipe,

      labour_processes: activeLabourProcesses.map(p => ({ ...p })),
      created_at: editQuotation?.created_at || new Date().toISOString(),
    };

    onSave(savedQuote);
  };

  // Selected customer display helper
  const activeCustomer = useMemo(() => {
    return customers.find(c => c.customer_name.trim().toLowerCase() === customerName.trim().toLowerCase());
  }, [customerName, customers]);

  return (
    <div id="quotation-form-view" className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 md:sticky md:top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-3 px-3 sm:-mx-5 sm:px-5 -mt-3 sm:-mt-5 pt-3 sm:pt-5 pb-3 sm:pb-4 border-b border-slate-200/85">
        <div className="flex items-center space-x-2.5">
          <button
            id="back-to-list-btn"
            onClick={onCancel}
            className="p-1 px-2 border border-slate-200 text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-50 rounded flex items-center space-x-1 text-[10px] font-bold cursor-pointer shadow-xs"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>Go Back</span>
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              {editQuotation ? `Edit Quotation ${editQuotation.quote_no}` : 'Quotation Cost Sheet Creator'}
            </h1>
            <p className="text-xs text-slate-500">Produce exact dimension weights, variables breakdowns and specific pipe valuations.</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* SPEC FORM: LEFT 2 COLS */}
        <div id="specs-and-labour-col" className="lg:col-span-2 space-y-4">
          
          {/* Customer & Document Information */}
          <div className="p-4 bg-white border border-slate-200 rounded shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-700 font-sans uppercase tracking-wider flex items-center border-b border-slate-100 pb-1.5">
              <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5 text-blue-600" />
              Customer Specification Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Customer Account</label>
                <select
                  id="quote-company-select"
                  value={customerName}
                  onChange={(e) => {
                    const selectedName = e.target.value;
                    if (selectedName === 'ADD_NEW_CUSTOMER') {
                      setShowNewCustModal(true);
                      return;
                    }
                    setCustomerName(selectedName);
                    const matched = customers.find(c => c.customer_name === selectedName);
                    if (matched) {
                      setCustomerAddress(matched.address);
                      setCustomerGst(matched.gst_number);
                    }
                  }}
                  required
                  className="w-full h-7 px-2 py-0 text-xs border border-slate-200 rounded bg-white text-slate-850 font-medium focus:outline-none focus:border-blue-500 font-sans"
                >
                  <option value="" disabled>-- Select Customer --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.customer_name}>{c.customer_name}</option>
                  ))}
                  {customerName && !customers.some(c => c.customer_name === customerName) && (
                    <option value={customerName}>{customerName} (Custom)</option>
                  )}
                  <option value="ADD_NEW_CUSTOMER" className="text-blue-600 font-bold bg-slate-50 font-sans">+ ADD NEW CUSTOMER</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Quote Issuance Date</label>
                <input
                  id="quote-date-input"
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Quote Reference No</label>
                <input
                  id="quote-no-input"
                  type="text"
                  required
                  value={quoteNo}
                  onChange={e => setQuoteNo(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white font-mono text-slate-850 font-bold"
                />
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-250/55 rounded grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-slate-600 font-sans">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Shipping Destination Address</label>
                <textarea
                  id="quote-address-input"
                  rows={2}
                  value={customerAddress}
                  onChange={e => setCustomerAddress(e.target.value)}
                  placeholder="Enter custom shipping address"
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-medium resize-none focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Customer GSTIN ID</label>
                <input
                  id="quote-gst-input"
                  type="text"
                  value={customerGst}
                  onChange={e => setCustomerGst(e.target.value)}
                  placeholder="e.g. 27AAAAA0000A1Z5"
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-mono font-bold focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Drawing No (DRG NO.)</label>
                <input
                  id="quote-drg-no"
                  type="text"
                  placeholder="e.g. DRG-SS-92-1.8"
                  value={drgNo}
                  onChange={e => setDrgNo(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Revision Level (REV.)</label>
                <input
                  id="quote-rev-no"
                  type="text"
                  placeholder="e.g. 0"
                  value={revNo}
                  onChange={e => setRevNo(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Component Description</label>
                <input
                  id="quote-description"
                  type="text"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-medium"
                />
              </div>
            </div>
          </div>

          {/* Pipe Specifications Component */}
          <div className="p-4 bg-white border border-slate-200 rounded shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-700 font-sans uppercase tracking-wider flex items-center border-b border-slate-100 pb-1.5">
              <Layers className="h-3.5 w-3.5 mr-1.5 text-blue-600" />
              Physical Pipe Dimension Parameters
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Inner Diameter (ID) mm</label>
                <input
                  id="product-od-input"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={od}
                  onChange={e => setOd(Number(e.target.value))}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-medium font-mono"
                  placeholder="e.g. 92"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Thickness mm</label>
                <input
                  id="product-thickness-input"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={thickness}
                  onChange={e => setThickness(Number(e.target.value))}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-medium font-mono"
                  placeholder="e.g. 1.8"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Length in MM</label>
                <input
                  id="product-length-input"
                  type="number"
                  min="1"
                  required
                  value={lengthMm}
                  onChange={e => setLengthMm(Number(e.target.value))}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-bold font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Weight Per Meter (KG/m)</label>
                <div
                  id="product-wpm-display"
                  className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 font-bold font-mono text-slate-600"
                >
                  {outputs.weight_per_meter.toFixed(3)} KG
                </div>
              </div>
            </div>

            {/* Material select indicators */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Grade</label>
                <input
                  id="product-grade-input"
                  type="text"
                  required
                  value={materialGradeName}
                  onChange={e => setMaterialGradeName(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-850 font-semibold"
                  placeholder="e.g. SS304"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Material Base Rate (₹/KG)</label>
                <input
                  id="product-rm-rate"
                  type="number"
                  required
                  min="0"
                  value={rmRatePerKg}
                  onChange={e => setRmRatePerKg(Number(e.target.value))}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white font-mono text-slate-855 font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Wastage Factor %</label>
                <input
                  id="product-wastage-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={wastagePercent}
                  onChange={e => setWastagePercent(Number(e.target.value))}
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white font-mono text-slate-850"
                  placeholder="e.g. 0.10"
                />
              </div>
            </div>

            {/* Price Adjusters and Manual Cost Per Meter */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-slate-50 p-2 rounded border border-slate-200/60 mt-1">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider font-mono">Rejection Rate %</label>
                <input
                  id="product-rejection"
                  type="number"
                  step="0.01"
                  min="0"
                  value={rejectionPercent}
                  onChange={e => setRejectionPercent(Number(e.target.value))}
                  className="w-full px-2 py-0.5 text-xs border border-slate-200 rounded bg-white font-mono text-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider font-mono">Overhead Cost (₹/KG)</label>
                <input
                  id="product-overhead"
                  type="number"
                  min="0"
                  value={overheadCharges}
                  onChange={e => setOverheadCharges(Number(e.target.value))}
                  className="w-full px-2 py-0.5 text-xs border border-slate-200 rounded bg-white font-mono text-slate-850"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider font-mono">P&F Surcharge (₹/KG)</label>
                <input
                  id="product-pf-charges"
                  type="number"
                  step="0.01"
                  min="0"
                  value={packingCharges}
                  onChange={e => setPackingCharges(Number(e.target.value))}
                  className="w-full px-2 py-0.5 text-xs border border-slate-200 rounded bg-white font-mono text-slate-850"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold text-blue-600 uppercase tracking-wider font-mono">Profit Amount (₹/KG)</label>
                <input
                  id="product-profit-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={profitAmount}
                  onChange={e => setProfitAmount(Number(e.target.value))}
                  className="w-full px-2 py-0.5 text-xs border border-blue-200 rounded bg-blue-50 font-bold font-mono text-blue-700"
                  placeholder="e.g. 20"
                />
              </div>

              <div className="space-y-1 bg-rose-50/50 p-1 rounded border border-rose-100">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-bold text-rose-700 uppercase tracking-wider font-mono">Cost Per Meter (₹)</label>
                  {isCostPerMeterDirty && (
                    <button
                      type="button"
                      onClick={() => {
                        setCostPerMeter(outputs.suggested_cost_per_meter);
                        setIsCostPerMeterDirty(false);
                      }}
                      className="text-[8px] text-blue-600 hover:underline font-bold focus:outline-none cursor-pointer"
                      title="Reset to calculated baseline costing"
                    >
                      Use Calc
                    </button>
                  )}
                </div>
                <input
                  id="product-cpm-input"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={costPerMeter}
                  onChange={e => {
                    setCostPerMeter(Number(e.target.value));
                    setIsCostPerMeterDirty(true);
                  }}
                  className="w-full px-2 py-0.5 text-xs border border-rose-200 rounded bg-white font-bold font-mono text-rose-700"
                />
              </div>
            </div>
          </div>

          {/* EDITABLE LABOUR BREAKDOWN CARD */}
          <div className="p-4 bg-white border border-slate-200 rounded shadow-xs space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 pb-1.5">
              <h3 className="text-xs font-bold text-slate-700 font-sans uppercase tracking-wider">
                Production Labour Breakdown Override (₹/KG)
              </h3>
              <div className="text-[10px] font-mono text-blue-600 font-black bg-blue-50 px-2 py-0.5 rounded border border-blue-200/50">
                Labour Sum: ₹{outputs.labour_cost_per_kg.toFixed(2)} / KG
              </div>
            </div>

            <p className="text-[10px] text-slate-400">All prices loaded dynamically from template masters below but are overridable for this dynamic quote ledger.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
              {activeLabourProcesses.map((lp) => (
                <div key={lp.id} className="flex justify-between items-center space-x-2 bg-slate-50 p-1.5 rounded border border-slate-200/60">
                  <span className="text-[11px] font-semibold text-slate-600 truncate flex-1" title={lp.process_name}>{lp.process_name}</span>
                  <div className="relative w-20 shrink-0">
                    <span className="absolute left-1.5 top-0.5 text-[10px] text-slate-400">₹</span>
                    <input
                      id={`quote-lp-${lp.id}`}
                      type="number"
                      step="0.01"
                      min="0"
                      value={lp.cost_per_kg}
                      onChange={(e) => handleLabourRateChange(lp.id, Number(e.target.value))}
                      className="w-full pl-4 pr-1 py-0.5 text-[11px] font-mono font-semibold text-right border border-slate-200 rounded bg-white text-slate-800"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* CALCULATION OVERVIEW CONTAINER: RIGHT 1 COL */}
        <div id="calculation-output-col" className="space-y-4">
          <div className="p-4 bg-slate-50 border border-slate-200 text-slate-800 rounded shadow-xs space-y-4 sticky top-16">
            <h3 className="text-xs font-bold text-slate-700 font-mono uppercase tracking-wider flex items-center border-b border-slate-200 pb-2.5">
              <Calculator className="h-3.5 w-3.5 mr-1.5 text-blue-600" />
              Dynamic Cost Sheet metrics
            </h3>

            {/* Calculations lines */}
            <div className="space-y-2 text-[11px] font-mono divide-y divide-slate-200 pb-2">
              <div className="flex justify-between pt-0.5">
                <span className="text-slate-500 font-semibold">1. Net RM Weight Cost</span>
                <span className="font-bold text-slate-800 font-mono">₹{outputs.net_rm_cost.toFixed(2)} <span className="text-[9px] text-slate-450">/KG</span></span>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-slate-500 font-semibold">2. Aggregate Labour Cost</span>
                <span className="font-bold text-slate-800 font-mono">₹{outputs.labour_cost_per_kg.toFixed(2)} <span className="text-[9px] text-slate-450">/KG</span></span>
              </div>
              {rejectionPercent > 0 && (
                <div className="flex justify-between pt-1.5">
                  <span className="text-slate-500 font-semibold">Rejection Allowance</span>
                  <span className="font-bold text-slate-800 font-mono">₹{outputs.rejection_cost.toFixed(2)} <span className="text-[9px] text-slate-450">/KG</span></span>
                </div>
              )}
              {(overheadCharges > 0 || packingCharges > 0) && (
                <div className="flex justify-between pt-1.5">
                  <span className="text-slate-500 font-semibold">Additives (P&F / OH)</span>
                  <span className="font-bold text-slate-800 font-mono font-mono">₹{(overheadCharges + packingCharges).toFixed(2)} <span className="text-[9px] text-slate-450">/KG</span></span>
                </div>
              )}
              <div className="flex justify-between pt-1.5">
                <span className="text-slate-600 font-bold">3-4. Summed Base Cost</span>
                <span className="font-bold text-slate-900 font-mono">₹{outputs.base_cost.toFixed(2)} <span className="text-[9px] text-slate-500 font-normal">/KG</span></span>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-slate-500 font-semibold">Margin Profit Block</span>
                <span className="font-bold text-emerald-600 font-mono">₹{outputs.profit_amount.toFixed(2)} <span className="text-[9px] text-emerald-600 font-normal">/KG</span></span>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-slate-505 font-semibold text-slate-500">Total Rate Net / KG</span>
                <span className="font-bold text-slate-800 font-mono">₹{outputs.total_per_kg_rate.toFixed(2)} /KG</span>
              </div>
              <div className="flex justify-between pt-1.5 bg-blue-50/50 p-1.5 rounded -mx-1.5 border border-blue-100 shadow-xs">
                <span className="text-blue-700 font-bold uppercase text-[9px] tracking-wide self-center">Final Rounded Rate / KG</span>
                <span className="font-bold text-blue-900 text-xs font-mono">₹{outputs.final_rate_per_kg.toFixed(2)}</span>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-slate-505 font-semibold text-slate-500">Rate Equivalent / Meter</span>
                <span className="font-bold text-slate-800 font-mono">₹{outputs.rate_per_meter.toFixed(2)} /m</span>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-slate-505 font-semibold text-slate-500">Rate Equivalent / MM</span>
                <span className="font-bold text-slate-800 font-mono">₹{outputs.rate_per_mm.toFixed(4)} /mm</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-200">
                <span className="text-slate-505 font-semibold text-slate-500">Actual Pipe piece weight</span>
                <span className="font-bold text-slate-800 font-mono">{outputs.pipe_weight} KG</span>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-slate-505 font-semibold text-slate-500">Total Labour / Pipe (1.14 kg const)</span>
                <span className="font-bold text-slate-800 font-mono">₹{outputs.labour_cost_per_pipe.toFixed(2)} /pc</span>
              </div>
            </div>

            {/* Total Highlight */}
            <div className="bg-blue-50/40 border border-blue-100 p-3 rounded text-center space-y-1">
              <p className="text-[9px] font-bold text-blue-800 uppercase tracking-widest font-mono">Final Estimate Price Per Pipe</p>
              <h2 className="text-2xl font-black text-blue-900 tracking-tight font-mono text-center">
                ₹{outputs.final_pipe_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </h2>
              <p className="text-[9px] text-slate-500 italic">formula: {outputs.rate_per_mm.toFixed(4)} rs/mm × {lengthMm} mm</p>
            </div>

            <div className="space-y-1.5 pt-1.5 border-t border-slate-200">
              <button
                id="save-quotation-submit-btn"
                type="submit"
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded shadow-sm flex items-center justify-center space-x-1 transition-colors cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Quotation Log</span>
              </button>
              <button
                id="cancel-quotation-action"
                type="button"
                onClick={onCancel}
                className="w-full py-1.5 text-slate-600 hover:text-slate-850 hover:bg-slate-100 border border-slate-200 rounded text-xs font-semibold bg-transparent transition-colors cursor-pointer"
              >
                Quit Creator
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Inline Add New Customer Modal Modal Dialog */}
      {showNewCustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop overlay */}
          <div 
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setShowNewCustModal(false)}
          ></div>
          
          {/* Form Container */}
          <form 
            onSubmit={handleAddNewCustomer}
            className="relative bg-white rounded-xl shadow-xl max-w-md w-full border border-slate-250/90 overflow-hidden transform transition-all p-5 space-y-4 animate-scale-in"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Users className="h-4 w-4 text-blue-600" />
                Add New Customer Profile
              </h3>
              <button 
                type="button" 
                onClick={() => setShowNewCustModal(false)} 
                className="text-[10px] font-bold text-slate-400 hover:text-slate-600 uppercase font-mono cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Company / Customer Name*</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. M/S A.K. ENTERPRISERS"
                  value={newCustForm.customer_name}
                  onChange={e => setNewCustForm(prev => ({ ...prev, customer_name: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">GSTIN Registration No. (Optional)</label>
                <input
                  type="text"
                  maxLength={15}
                  placeholder="e.g. 24AUCP52622Q1ZB"
                  value={newCustForm.gst_number}
                  onChange={e => setNewCustForm(prev => ({ ...prev, gst_number: e.target.value.toUpperCase() }))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-mono font-bold"
                />
                {newCustForm.gst_number ? (() => {
                  const res = validateGSTIN(newCustForm.gst_number);
                  return (
                    <div className={`mt-1 text-[10px] p-1.5 rounded flex items-start gap-1.5 font-sans leading-tight ${res.isValid ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-rose-50/80 text-rose-700 border border-rose-100'}`}>
                      {res.isValid ? (
                        <CheckCircle className="h-3.5 w-3.5 shrink-0 text-emerald-650 mt-0.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-650 mt-0.5" />
                      )}
                      <div>
                        <span className="font-extrabold">{res.isValid ? 'Valid GSTIN Structure' : 'GSTIN Validation Issue'}</span>
                        <p className="opacity-90">{res.message}</p>
                      </div>
                    </div>
                  );
                })() : (
                  <div className="text-[9px] text-slate-400 font-medium">Standard 15-character Indian unique GST registration code.</div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Contact Phone Number</label>
                  <input
                    type="text"
                    placeholder="e.g. +91 9876543210"
                    value={newCustForm.phone}
                    onChange={e => setNewCustForm(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Contact Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. contact@company.com"
                    value={newCustForm.email}
                    onChange={e => setNewCustForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Office Complete Address*</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Street details, billing hub, zip-code..."
                  value={newCustForm.address}
                  onChange={e => setNewCustForm(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 leading-snug"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewCustModal(false)}
                className="px-3 py-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-[11px] font-bold text-white bg-blue-600 hover:bg-blue-500 rounded transition-all cursor-pointer"
              >
                Register Customer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
