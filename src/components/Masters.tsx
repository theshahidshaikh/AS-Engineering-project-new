import React, { useState, useMemo, useEffect } from 'react';
import { Material, Pipe, LabourProcess, Customer, UserRole } from '../types';
import { 
  Shield, 
  Plus, 
  Edit2, 
  Trash2, 
  Search, 
  Flame, 
  Phone, 
  Mail, 
  Users, 
  Settings, 
  Coins, 
  PlusCircle, 
  SlidersHorizontal,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { validateGSTIN } from '../utils/calculations';

interface MastersProps {
  role: UserRole;
  materials: Material[];
  pipes: Pipe[];
  labourProcesses: LabourProcess[];
  customers: Customer[];
  onUpdateMaterials: (mats: Material[]) => void;
  onUpdatePipes: (pipes: Pipe[]) => void;
  onUpdateLabourProcesses: (procs: LabourProcess[]) => void;
  onUpdateCustomers: (custs: Customer[]) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  initialTab?: 'customer' | 'material';
}

export default function Masters({
  role,
  materials,
  pipes,
  labourProcesses,
  customers,
  onUpdateMaterials,
  onUpdatePipes,
  onUpdateLabourProcesses,
  onUpdateCustomers,
  showConfirm,
  initialTab = 'customer',
}: MastersProps) {
  const [activeTab, setActiveTab] = useState<'customer' | 'material'>(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Track initial tab updates
  useEffect(() => {
    setActiveTab(initialTab);
    setSearchTerm('');
    resetForms();
  }, [initialTab]);

  // Forms & Modal states
  const [editId, setEditId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  // Form states
  const [custForm, setCustForm] = useState({ customer_name: '', address: '', gst_number: '', phone: '', email: '' });
  const [matForm, setMatForm] = useState({
    grade_name: '',
    rate_per_kg: '' as string | number,
    description: '',
    status: 'active' as 'active' | 'inactive',
    lengthMm: '' as string | number,
    idMm: '' as string | number,
    odMm: '' as string | number,
    thicknessMm: '' as string | number,
    rate: '' as string | number,
  });

  const isAdmin = role === 'admin';

  // RESET All forms
  const resetForms = () => {
    setCustForm({ customer_name: '', address: '', gst_number: '', phone: '', email: '' });
    setMatForm({
      grade_name: '',
      rate_per_kg: '',
      description: '',
      status: 'active',
      lengthMm: '',
      idMm: '',
      odMm: '',
      thicknessMm: '',
      rate: '',
    });
    setEditId(null);
    setIsAdding(false);
  };

  // Customer handlers
  const triggerCustEdit = (c: Customer) => {
    if (!isAdmin) return;
    setEditId(c.id);
    setCustForm({ customer_name: c.customer_name, address: c.address, gst_number: c.gst_number, phone: c.phone, email: c.email });
  };

  const saveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    if (editId) {
      onUpdateCustomers(customers.map(c => c.id === editId ? { ...c, ...custForm } : c));
    } else {
      const newCust: Customer = {
        id: 'cust_' + Date.now(),
        ...custForm,
        created_at: new Date().toISOString(),
      };
      onUpdateCustomers([newCust, ...customers]);
    }
    resetForms();
  };

  const deleteCustomer = (id: string) => {
    if (!isAdmin) return;
    showConfirm(
      'Delete Customer',
      'Are you sure you want to delete this customer profile?',
      () => {
        onUpdateCustomers(customers.filter(c => c.id !== id));
      }
    );
  };

  // Material handlers
  const handleOdChange = (odValStr: string) => {
    const odVal = parseFloat(odValStr) || 0;
    const thick = parseFloat(matForm.thicknessMm as string) || 0;
    const computedId = Math.max(0, Math.round((odVal - 2 * thick) * 100) / 100);
    setMatForm(prev => ({ ...prev, odMm: odValStr, idMm: computedId.toString() }));
  };

  const handleThicknessChange = (thickValStr: string) => {
    const thickVal = parseFloat(thickValStr) || 0;
    const od = parseFloat(matForm.odMm as string) || 0;
    const computedId = Math.max(0, Math.round((od - 2 * thickVal) * 100) / 100);
    setMatForm(prev => ({ ...prev, thicknessMm: thickValStr, idMm: computedId.toString() }));
  };

  const triggerMatEdit = (m: Material) => {
    if (!isAdmin) return;
    setEditId(m.id);
    setMatForm({
      grade_name: m.grade_name || '',
      rate_per_kg: m.rate_per_kg !== undefined ? m.rate_per_kg.toString() : '',
      description: m.description || '',
      status: m.status || 'active',
      lengthMm: m.lengthMm !== undefined ? m.lengthMm.toString() : '',
      idMm: m.idMm !== undefined ? m.idMm.toString() : '',
      odMm: m.odMm !== undefined ? m.odMm.toString() : '',
      thicknessMm: m.thicknessMm !== undefined ? m.thicknessMm.toString() : '',
      rate: m.rate !== undefined ? m.rate.toString() : '',
    });
  };

  const saveMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const parsedMaterial = {
      grade_name: matForm.grade_name,
      rate_per_kg: 0,
      description: matForm.description,
      status: matForm.status,
      lengthMm: parseInt(matForm.lengthMm as string) || 0,
      idMm: parseFloat(matForm.idMm as string) || 0,
      odMm: parseFloat(matForm.odMm as string) || 0,
      thicknessMm: parseFloat(matForm.thicknessMm as string) || 0,
      rate: parseFloat(matForm.rate as string) || 0,
    };

    if (editId) {
      onUpdateMaterials(materials.map(m => m.id === editId ? { ...m, ...parsedMaterial } : m));
    } else {
      const newMat: Material = {
        id: 'mat_' + Date.now(),
        ...parsedMaterial,
        created_at: new Date().toISOString(),
      };
      onUpdateMaterials([newMat, ...materials]);
    }
    resetForms();
  };

  const deleteMaterial = (id: string) => {
    if (!isAdmin) return;
    showConfirm(
      'Delete Alloy Grade',
      'Are you sure you want to delete this raw material alloy grade definition?',
      () => {
        onUpdateMaterials(materials.filter(m => m.id !== id));
      }
    );
  };

  // Search filter
  const filteredCustomers = useMemo(() => {
    return customers.filter(c => 
      c.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.gst_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.address.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [customers, searchTerm]);

  const filteredMaterials = useMemo(() => {
    return materials.filter(m => 
      m.grade_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.description.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [materials, searchTerm]);

  return (
    <div id="masters-config-view" className="space-y-4">
      {/* Sticky Consolidated Header & Operations Toolbar */}
      <div className="md:sticky md:top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-3 px-3 sm:-mx-5 sm:px-5 -mt-3 sm:-mt-5 pt-3 sm:pt-5 pb-3 sm:pb-4 border-b border-slate-200/85 space-y-3.5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              {activeTab === 'customer' && 'Customer Accounts Directory'}
              {activeTab === 'material' && 'Product Details Directory'}
            </h1>
            <p className="text-xs text-slate-500 font-sans font-medium">Configure core masters catalogs used automatically across estimation sheet calculators.</p>
          </div>
          
          {/* Administrator Indicator */}
          <div className={`px-2 py-1 rounded inline-flex items-center space-x-1.5 border leading-none ${isAdmin ? 'bg-blue-50 border-blue-200 text-blue-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
            <Shield className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider font-mono">
              {role === 'admin' ? 'Administrator Action' : 'Operator Mode (Read-Only)'}
            </span>
          </div>
        </div>

        {/* Operations Toolbar */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2 pt-0.5">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder={`Filter ${activeTab} directory...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white placeholder-slate-400 text-slate-805 focus:outline-none focus:border-blue-500 font-semibold"
            />
          </div>

          {isAdmin && !isAdding && !editId && (
            <button
              onClick={() => { resetForms(); setIsAdding(true); }}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 border border-blue-600 rounded-lg shadow-2xs flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create new entry</span>
            </button>
          )}
        </div>
      </div>

      {/* Operator Restrictions Banner */}
      {!isAdmin && (
        <div id="operator-read-only-banner" className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 flex items-start space-x-2.5 text-amber-800">
          <Shield className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <h4 className="text-xs font-bold font-sans">Masters Restrictions Enforced</h4>
            <p className="text-[11px] text-amber-700/90 mt-0.5 font-sans leading-relaxed">
              You are signed in as an Operator. You can view registered profiles, alloy pricing weights, and process costs but directory modifications are locked.
            </p>
          </div>
        </div>
      )}

      {/* FORM: Customer Account */}
      {activeTab === 'customer' && (isAdding || editId) && isAdmin && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
          <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest font-mono">
              {editId ? 'Edit Customer Settings' : 'Add New Customer profile'}
            </h3>
            <button onClick={resetForms} className="text-[10px] font-bold text-slate-400 hover:text-slate-600 uppercase font-mono cursor-pointer">Cancel</button>
          </div>
          <form onSubmit={saveCustomer} className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Company Name</label>
              <input
                type="text"
                required
                placeholder="e.g. A.K.ENTERPRISERS"
                value={custForm.customer_name}
                onChange={e => setCustForm({ ...custForm, customer_name: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-semibold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">GSTIN ID (Optional)</label>
              <input
                type="text"
                placeholder="e.g. 24AUCP52622Q1ZB"
                value={custForm.gst_number}
                onChange={e => setCustForm({ ...custForm, gst_number: e.target.value.toUpperCase() })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-mono font-bold"
              />
              {custForm.gst_number ? (() => {
                const res = validateGSTIN(custForm.gst_number);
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
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Phone No</label>
              <input
                type="text"
                required
                placeholder="+91..."
                value={custForm.phone}
                onChange={e => setCustForm({ ...custForm, phone: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-semibold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Email Address</label>
              <input
                type="email"
                placeholder="info@..."
                value={custForm.email}
                onChange={e => setCustForm({ ...custForm, email: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-medium"
              />
            </div>
            <div className="md:col-span-2 space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Office Address</label>
              <input
                type="text"
                required
                placeholder="ODHAV, AHMEDABAD"
                value={custForm.address}
                onChange={e => setCustForm({ ...custForm, address: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
              />
            </div>
            <div className="md:col-span-2 text-right">
              <button type="submit" className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-all cursor-pointer">Save Profile</button>
            </div>
          </form>
        </div>
      )}

      {/* FORM: Material Grade */}
      {activeTab === 'material' && (isAdding || editId) && isAdmin && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
          <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest font-mono">
              {editId ? 'Modify Product Detail Spec' : 'Add New Product Detail'}
            </h3>
            <button onClick={resetForms} className="text-[10px] font-bold text-slate-400 hover:text-slate-600 uppercase font-mono cursor-pointer">Cancel</button>
          </div>
          <form onSubmit={saveMaterial} className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="md:col-span-2 space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Product Name / Grade</label>
              <input
                type="text"
                required
                placeholder="e.g. S.S. 304"
                value={matForm.grade_name}
                onChange={e => setMatForm({ ...matForm, grade_name: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-extrabold pb-1.5"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Status</label>
              <select
                value={matForm.status}
                onChange={e => setMatForm({ ...matForm, status: e.target.value as 'active' | 'inactive' })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-bold"
              >
                <option value="active">Active (Available)</option>
                <option value="inactive">Inactive (Disabled)</option>
              </select>
            </div>

            {/* Row 2: Standard Dimensions */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Default Length (mm)</label>
              <input
                type="number"
                required
                min="1"
                placeholder="e.g. 304"
                value={matForm.lengthMm}
                onChange={e => setMatForm({ ...matForm, lengthMm: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Outer Diameter (OD mm)</label>
              <input
                type="number"
                required
                step="any"
                placeholder="e.g. 98"
                value={matForm.odMm}
                onChange={e => handleOdChange(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Thickness (mm)</label>
              <input
                type="number"
                required
                step="any"
                placeholder="e.g. 3"
                value={matForm.thicknessMm}
                onChange={e => handleThicknessChange(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-mono"
              />
            </div>

            {/* Row 3: Inner Diameter & Rate */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Inner Diameter (ID mm)</label>
              <input
                type="number"
                required
                step="any"
                placeholder="Calculated: (OD - 2 * Thick)"
                value={matForm.idMm}
                onChange={e => setMatForm({ ...matForm, idMm: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Default Rate / MM (₹)</label>
              <input
                type="number"
                required
                step="any"
                placeholder="e.g. 2.15"
                value={matForm.rate}
                onChange={e => setMatForm({ ...matForm, rate: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-mono font-bold text-blue-600"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Alloy Composition / description</label>
              <input
                type="text"
                placeholder="Optional specifications..."
                value={matForm.description}
                onChange={e => setMatForm({ ...matForm, description: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-805"
              />
            </div>

            <div className="md:col-span-3 text-right">
              <button type="submit" className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-all cursor-pointer">Save Product Details</button>
            </div>
          </form>
        </div>
      )}

      {/* RENDER TABLE: Customer accounts DIRECTORY */}
      {activeTab === 'customer' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto text-slate-755">
            <table className="w-full text-left font-sans text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-550 uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Company Customer Name</th>
                  <th className="py-2.5 px-4 font-bold">GSTIN ID</th>
                  <th className="py-2.5 px-4 font-bold">Contacts</th>
                  <th className="py-2.5 px-4 font-bold">Office Address</th>
                  {isAdmin && <th className="py-2.5 px-4 font-bold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-semibold text-[11px] text-slate-800">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 italic">No registered client records.</td>
                  </tr>
                ) : (
                  filteredCustomers.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2 px-4 text-slate-900 font-extrabold">{c.customer_name}</td>
                      <td className="py-2 px-4 select-all space-y-0.5">
                        <div className="font-mono font-bold text-slate-700">{c.gst_number}</div>
                        {(() => {
                          const res = validateGSTIN(c.gst_number);
                          return (
                            <div className="flex items-center gap-1 text-[9px] font-sans font-semibold">
                              {res.isValid ? (
                                <>
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                                  <span className="text-emerald-600 truncate max-w-[120px]" title={res.stateName}>{res.stateName || 'Verified'}</span>
                                </>
                              ) : (
                                <>
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"></span>
                                  <span className="text-rose-600 truncate max-w-[120px]" title={res.message}>Invalid ID</span>
                                </>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2 px-4 space-y-0.5 font-normal">
                        <div className="flex items-center text-slate-600 font-mono">
                          <Phone className="h-3 w-3 mr-1 text-slate-450 shrink-0" />
                          <span>{c.phone}</span>
                        </div>
                        {c.email && (
                          <div className="flex items-center text-slate-500 max-w-[150px] truncate" title={c.email}>
                            <Mail className="h-3 w-3 mr-1 text-slate-450 shrink-0" />
                            <span>{c.email}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-4 font-normal text-slate-650 max-w-[200px] truncate" title={c.address}>{c.address}</td>
                      {isAdmin && (
                        <td className="py-2 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => triggerCustEdit(c)}
                              className="p-1 px-2 border border-slate-200 rounded-md bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer text-[10px] inline-flex items-center gap-0.5"
                            >
                              <Edit2 className="h-2.5 w-2.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => deleteCustomer(c.id)}
                              className="p-1 px-2 border border-rose-100 rounded-md bg-rose-50/50 hover:bg-rose-100 text-rose-500 hover:text-rose-700 cursor-pointer text-[10px] inline-flex items-center gap-0.5"
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RENDER TABLE: Materials directory */}
      {activeTab === 'material' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto text-slate-755 text-xs">
            <table className="w-full text-left font-sans">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-550 uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Product/Grade Specification</th>
                  <th className="py-2.5 px-4 font-bold text-center">Dimensions (L x OD x ID x Thk)</th>
                  <th className="py-2.5 px-4 font-bold text-right">Default Rate / MM (₹)</th>
                  <th className="py-2.5 px-4 font-bold text-center">Status</th>
                  <th className="py-2.5 px-4 font-bold">Description</th>
                  {isAdmin && <th className="py-2.5 px-4 font-bold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-semibold text-[11px] text-slate-800">
                {filteredMaterials.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 italic">No product details registered.</td>
                  </tr>
                ) : (
                  filteredMaterials.map(m => (
                    <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2 px-4 font-extrabold text-blue-600">
                        <div>{m.grade_name}</div>
                        {m.lengthMm ? (
                          <div className="text-[9px] font-mono text-slate-450 mt-0.5">Preset Active</div>
                        ) : null}
                      </td>
                      <td className="py-2 px-4 text-center font-mono text-slate-600">
                        {m.lengthMm || m.odMm || m.idMm || m.thicknessMm ? (
                          <span>
                            {m.lengthMm || 0} x {m.odMm || 0} x {m.idMm || 0} x {m.thicknessMm || 0} mm
                          </span>
                        ) : (
                          <span className="text-slate-350 italic">Not set</span>
                        )}
                      </td>
                      <td className="py-2 px-4 text-right font-mono font-bold text-blue-600">
                        {m.rate ? `₹${m.rate}` : '—'}
                      </td>
                      <td className="py-2 px-4 text-center font-bold text-[10px]">
                        <span className={`px-2 py-0.5 rounded-full inline-block leading-none ${m.status === 'active' ? 'bg-emerald-50 text-emerald-600 border border-emerald-150' : 'bg-slate-50 text-slate-400 border border-slate-200'}`}>
                          {m.status === 'active' ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      <td className="py-2 px-4 font-normal text-slate-500 max-w-[150px] truncate" title={m.description}>{m.description || 'N/A'}</td>
                      {isAdmin && (
                        <td className="py-2 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => triggerMatEdit(m)}
                              className="p-1 px-2 border border-slate-200 rounded-md bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer text-[10px] inline-flex items-center gap-0.5"
                            >
                              <Edit2 className="h-2.5 w-2.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => deleteMaterial(m.id)}
                              className="p-1 px-2 border border-rose-100 rounded-md bg-rose-50/50 hover:bg-rose-100 text-rose-500 hover:text-rose-700 cursor-pointer text-[10px] inline-flex items-center gap-0.5"
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
