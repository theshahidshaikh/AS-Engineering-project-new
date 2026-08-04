import React, { useState, useEffect, useRef, useMemo } from 'react';
import { FormulaConfig, Customer, InvoiceRecord, InvoiceProductRow, Material, Quotation, Pipe } from '../types';
import {
  FileText,
  Plus,
  Trash2,
  Printer,
  Download,
  ArrowLeft,
  ChevronLeft,
  Save,
  Coins,
  Receipt,
  Car,
  FileCheck,
  UserPlus,
  Compass,
  Loader2,
  User,
  CheckCircle,
  XCircle,
  Flame,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Calendar,
  Search,
  Filter,
  X,
  RotateCcw
} from 'lucide-react';
// @ts-ignore
import html2pdf from 'html2pdf.js';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateToDDMMYYYY, validateGSTIN } from '../utils/calculations';
import { prepareOklchPdfStyles } from '../utils/pdfStyleCleaner';
import logoImg from '../logo.png';


interface InvoiceModuleProps {
  config: FormulaConfig;
  customers: Customer[];
  invoices: InvoiceRecord[];
  setInvoices: React.Dispatch<React.SetStateAction<InvoiceRecord[]>>;
  activeInvoice: InvoiceRecord | null;
  setActiveInvoice: React.Dispatch<React.SetStateAction<InvoiceRecord | null>>;
  viewState: 'list' | 'form' | 'print';
  setViewState: React.Dispatch<React.SetStateAction<'list' | 'form' | 'print'>>;
  onUpdateCustomers: (custs: Customer[]) => void;
  materials?: Material[];
  onUpdateMaterials?: (mats: Material[]) => void;
  quotations?: Quotation[];
  pipes?: Pipe[];
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
  triggerToast?: (msg: string) => void;
}

// Indian Number to words converter
export function numberToWordsInINR(num: number): string {
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertLessThanOneThousand = (n: number): string => {
    if (n === 0) return '';
    let result = '';
    if (n >= 100) {
      result += a[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n >= 20) {
      result += b[Math.floor(n / 10)] + ' ';
      n %= 10;
    }
    if (n > 0) {
      result += a[n] + ' ';
    }
    return result;
  };

  const rounded = Math.round(num);
  if (rounded === 0) return 'ZERO ONLY';

  let result = '';
  let temp = rounded;

  // Crores (1,00,00,000)
  if (temp >= 10000000) {
    const crores = Math.floor(temp / 10000000);
    result += convertLessThanOneThousand(crores) + ' Crore ';
    temp %= 10000000;
  }

  // Lakhs (1,00,000)
  if (temp >= 100005) {
    const lakhs = Math.floor(temp / 100000);
    result += convertLessThanOneThousand(lakhs) + ' Lakh ';
    temp %= 100000;
  }

  // Thousands (1,000)
  if (temp >= 1000) {
    const thousands = Math.floor(temp / 1000);
    result += convertLessThanOneThousand(thousands) + ' Thousand ';
    temp %= 1000;
  }

  // Hundreds & Remainders
  if (temp > 0) {
    result += convertLessThanOneThousand(temp);
  }

  return (result.replace(/\s+/g, ' ').trim() + ' ONLY').toUpperCase();
}

export default function InvoiceModule({
  config,
  customers,
  invoices,
  setInvoices,
  activeInvoice,
  setActiveInvoice,
  viewState,
  setViewState,
  onUpdateCustomers,
  materials = [],
  onUpdateMaterials,
  quotations = [],
  pipes = [],
  showConfirm,
  triggerToast,
}: InvoiceModuleProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDownloadingMonth, setIsDownloadingMonth] = useState<string | null>(null);
  const [showDownloadDropdown, setShowDownloadDropdown] = useState(false);
  const [activeListTab, setActiveListTab] = useState<'active' | 'trash'>('active');

  // Filter states
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterSearch, setFilterSearch] = useState('');

  // Helper date parser for "DD/MM/YYYY" format
  const parseDateString = (dateStr: string): Date | null => {
    if (!dateStr) return null;
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const year = parseInt(parts[2], 10);
        if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
          return new Date(year, month, day);
        }
      }
    }
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  };

  const filteredInvoices = useMemo(() => {
    const filtered = invoices.filter(inv => {
      // Filter based on active vs trash list tab
      const isDeleted = !!inv.isDeleted;
      if (activeListTab === 'active' && isDeleted) return false;
      if (activeListTab === 'trash' && !isDeleted) return false;

      // 1. Search Query filter (matches customer name, invoice no, or customer gst)
      if (filterSearch.trim()) {
        const query = filterSearch.toLowerCase().trim();
        const customerMatch = inv.customerName?.toLowerCase().includes(query);
        const invoiceNoMatch = inv.invoiceNo?.toLowerCase().includes(query) || (`#${inv.invoiceNo}`).toLowerCase().includes(query);
        const gstMatch = inv.customerGst?.toLowerCase().includes(query);
        if (!customerMatch && !invoiceNoMatch && !gstMatch) {
          return false;
        }
      }

      // 2. Date filtration
      const invDate = parseDateString(inv.invoiceDate);
      if (invDate) {
        if (filterStartDate) {
          const start = new Date(filterStartDate);
          start.setHours(0, 0, 0, 0);
          if (invDate < start) return false;
        }
        if (filterEndDate) {
          const end = new Date(filterEndDate);
          end.setHours(23, 59, 59, 999);
          if (invDate > end) return false;
        }
      } else if (filterStartDate || filterEndDate) {
        return false;
      }

      return true;
    });

    // Sort by Date descending (latest first) or deletedAt descending if in trash
    return [...filtered].sort((a, b) => {
      if (activeListTab === 'trash') {
        const delA = a.deletedAt ? new Date(a.deletedAt).getTime() : 0;
        const delB = b.deletedAt ? new Date(b.deletedAt).getTime() : 0;
        if (delB !== delA) return delB - delA;
      }
      const dateA = parseDateString(a.invoiceDate)?.getTime() || 0;
      const dateB = parseDateString(b.invoiceDate)?.getTime() || 0;
      if (dateB !== dateA) {
        return dateB - dateA;
      }
      // Fallback 1: creation date/time if available
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (timeB !== timeA) {
        return timeB - timeA;
      }
      // Fallback 2: numeric invoice number descending
      return b.invoiceNo.localeCompare(a.invoiceNo, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [invoices, filterStartDate, filterEndDate, filterSearch, activeListTab]);

  // Derive unique months available for bulk download (only active ones)
  const availableMonths = useMemo(() => {
    const monthsMap = new Map<string, { year: number; month: number; label: string }>();
    invoices.filter(inv => !inv.isDeleted).forEach(inv => {
      const date = parseDateString(inv.invoiceDate);
      if (date) {
        const year = date.getFullYear();
        const month = date.getMonth(); // 0-11
        const key = `${year}-${String(month + 1).padStart(2, '0')}`;
        const label = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); // e.g. "July 2026"
        monthsMap.set(key, { year, month, label });
      }
    });
    // Sort chronological descending (latest first)
    return Array.from(monthsMap.values()).sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });
  }, [invoices]);

  // Calculations helper for multi-invoice compilation
  const getInvoiceCalculations = (inv: InvoiceRecord) => {
    let subTotal = 0;
    let totalCgst = 0;
    let totalSgst = 0;

    inv.products.forEach(p => {
      const rowAmount = (p.lengthMm || 0) * p.rate * p.quantity;
      subTotal += rowAmount;
      totalCgst += rowAmount * ((p.gstPercent / 2) / 100);
      totalSgst += rowAmount * ((p.gstPercent / 2) / 100);
    });

    const tempGrand = subTotal + totalCgst + totalSgst;
    const finalGrandRounded = Math.round(tempGrand);
    const roundOff = finalGrandRounded - tempGrand;
    const totalGstVal = totalCgst + totalSgst;

    return {
      subTotal,
      taxableAmount: subTotal,
      cgst: totalCgst,
      sgst: totalSgst,
      totalGstVal,
      roundOff,
      grandTotal: finalGrandRounded,
      gstInWords: numberToWordsInINR(totalGstVal),
      grandTotalInWords: numberToWordsInINR(finalGrandRounded)
    };
  };

  // Product chunks helper for multi-invoice compilation
  const getInvoiceProductChunks = (inv: InvoiceRecord) => {
    const chunks = [];
    const size = 12;
    for (let i = 0; i < inv.products.length; i += size) {
      chunks.push(inv.products.slice(i, i + size));
    }
    return chunks;
  };

  // Bulk downloader of all bills of 1 month
  const handleDownloadMonthPDF = async (year: number, month: number, label: string) => {
    const monthInvoices = invoices.filter(inv => {
      const date = parseDateString(inv.invoiceDate);
      return date && date.getFullYear() === year && date.getMonth() === month;
    }).sort((a, b) => {
      const numA = parseInt(a.invoiceNo) || 0;
      const numB = parseInt(b.invoiceNo) || 0;
      return numA - numB;
    });

    if (monthInvoices.length === 0) {
      alert("No invoices found for this month!");
      return;
    }

    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    setIsDownloadingMonth(monthKey);

    // Give React finite time to apply state and mount the hidden container
    await new Promise((resolve) => setTimeout(resolve, 300));

    const element = document.getElementById(`compiled-month-${monthKey}`);
    if (!element) {
      setIsDownloadingMonth(null);
      alert("Compiled element not found!");
      return;
    }

    const styleCleaner = prepareOklchPdfStyles();
    const docFilename = `AS_Engineering_Invoices_${label.replace(/\s+/g, '_')}.pdf`;

    const style = document.createElement('style');
    document.head.appendChild(style);
    style.sheet?.insertRule('body > div:last-child img { display: inline-block; }');

    const opt: any = {
      margin:       0,
      filename:     docFilename,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { 
        scale: 2.2, 
        useCORS: true, 
        logging: false,
        letterRendering: true,
        scrollX: 0,
        scrollY: 0
      },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak:    { mode: ['css', 'legacy'] }
    };

    try {
      await html2pdf().from(element).set(opt).save();
    } catch (err: any) {
      console.error("Monthly compilation PDF generation error:", err);
      alert("Failed to export monthly PDF: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      style.remove();
      styleCleaner.restore();
      setIsDownloadingMonth(null);
    }
  };

  // Form states
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    return `${dd}/${mm}/${yyyy}`; // Standard Indian date structure
  });
  const [vehicleNo, setVehicleNo] = useState('');
  const [ewayBillNo, setEwayBillNo] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerGst, setCustomerGst] = useState('');

  // State for inline Customer creation modal in Invoice
  const [showNewCustModal, setShowNewCustModal] = useState(false);
  const [newCustForm, setNewCustForm] = useState({
    customer_name: '',
    address: '',
    gst_number: '',
    phone: '',
    email: '',
  });

  // Track which product rows are in custom entry text-field mode
  const [customRowIds, setCustomRowIds] = useState<string[]>([]);
  // Track open custom select dropdown id
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Unique product presets derived dynamically from Estimations, Pipes, and Materials
  interface PresetProductOption {
    label: string;
    productName: string;
    lengthMm: number;
    idMm: number;
    odMm: number;
    thicknessMm: number;
    rate?: number;
    category: string;
  }

  const presetProducts = useMemo<PresetProductOption[]>(() => {
    const list: PresetProductOption[] = [];

    // 1. Simple material grades defaults configured with standard dimensions
    if (materials && materials.length > 0) {
      materials.filter(m => m.status === 'active').forEach(m => {
        const len = m.lengthMm && m.lengthMm > 0 ? m.lengthMm : 304;
        const od = m.odMm && m.odMm > 0 ? m.odMm : 98;
        const th = m.thicknessMm && m.thicknessMm > 0 ? m.thicknessMm : 3;
        const idVal = m.idMm !== undefined && m.idMm > 0 ? m.idMm : Math.round((od - 2 * th) * 100) / 100;
        const rt = m.rate && m.rate > 0 ? m.rate : 2.15;

        // Clean label showing only grade name and optional description
        const pName = m.grade_name.toUpperCase();
        const hasPresetInDesc = m.description && (
          m.description.toLowerCase().startsWith('preset:') || 
          m.description.toLowerCase().includes('preset') ||
          /\b\d+x\d+x\d+\b/i.test(m.description)
        );
        const cleanDesc = m.description && !hasPresetInDesc ? m.description.toUpperCase().trim() : '';
        const labelText = cleanDesc ? `${pName} - ${cleanDesc}` : pName;

        if (!list.some(existing => 
          existing.productName === pName &&
          existing.lengthMm === len &&
          existing.odMm === od &&
          existing.thicknessMm === th
        )) {
          list.push({
            label: labelText,
            productName: pName,
            lengthMm: len,
            idMm: idVal,
            odMm: od,
            thicknessMm: th,
            rate: rt,
            category: 'Material Grade Defaults'
          });
        }
      });
    }

    return list;
  }, [materials]);

  // States for inline new product registration (Option 3 and 4)
  const [showNewProductModal, setShowNewProductModal] = useState(false);
  const [activeRowIdForNewProduct, setActiveRowIdForNewProduct] = useState<string | null>(null);
  const [newProductForm, setNewProductForm] = useState({
    grade_name: '',
    rate_per_kg: 0,
    description: '',
    lengthMm: 0,
    odMm: 0,
    thicknessMm: 0,
    idMm: 0,
    rate: 0,
  });

  const handleNewProdOdChange = (odVal: number) => {
    const thick = newProductForm.thicknessMm || 0;
    const computedId = Math.max(0, Math.round((odVal - 2 * thick) * 100) / 100);
    setNewProductForm(prev => ({ ...prev, odMm: odVal, idMm: computedId }));
  };

  const handleNewProdThicknessChange = (thickVal: number) => {
    const od = newProductForm.odMm || 0;
    const computedId = Math.max(0, Math.round((od - 2 * thickVal) * 100) / 100);
    setNewProductForm(prev => ({ ...prev, thicknessMm: thickVal, idMm: computedId }));
  };

  const handleAddNewProductDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductForm.grade_name.trim()) return;
    const gradeUpper = newProductForm.grade_name.trim().toUpperCase();
    
    // Create new saved Material preset in the global list
    const newMaterial: Material = {
      id: 'mat_' + Date.now(),
      grade_name: gradeUpper,
      rate_per_kg: Number(newProductForm.rate_per_kg) || 0,
      description: newProductForm.description.trim() || `Preset: ${newProductForm.odMm}x${newProductForm.thicknessMm}x${newProductForm.lengthMm}mm`,
      status: 'active',
      created_at: new Date().toISOString(),
      lengthMm: Number(newProductForm.lengthMm) || 0,
      idMm: Number(newProductForm.idMm) || 0,
      odMm: Number(newProductForm.odMm) || 0,
      thicknessMm: Number(newProductForm.thicknessMm) || 0,
      rate: Number(newProductForm.rate) || 0,
    };
    
    if (onUpdateMaterials) {
      onUpdateMaterials([newMaterial, ...materials]);
    }
    
    // Auto-populate this newly registered product preset in the selected item row
    if (activeRowIdForNewProduct) {
      setProducts(prevProducts => prevProducts.map(p => 
        p.id === activeRowIdForNewProduct 
          ? {
              ...p,
              productName: gradeUpper,
              lengthMm: Number(newProductForm.lengthMm) || 0,
              idMm: Number(newProductForm.idMm) || 0,
              odMm: Number(newProductForm.odMm) || 0,
              thicknessMm: Number(newProductForm.thicknessMm) || 0,
              rate: Number(newProductForm.rate) || 0,
            } 
          : p
      ));
    }
    
    // Reset and close
    setNewProductForm({
      grade_name: '',
      rate_per_kg: 0,
      description: '',
      lengthMm: 0,
      odMm: 0,
      thicknessMm: 0,
      idMm: 0,
      rate: 0,
    });
    setActiveRowIdForNewProduct(null);
    setShowNewProductModal(false);
  };

  const handleAddNewCustomerDetails = (e: React.FormEvent) => {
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
    // Auto select this newly added customer in Invoice Form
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

  // Products array
  const [products, setProducts] = useState<InvoiceProductRow[]>([
    {
      id: '1',
      productName: '',
      lengthMm: 0,
      idMm: 0,
      odMm: 0,
      thicknessMm: 0,
      quantity: 1,
      rate: 0,
      gstPercent: 18,
      hsnCode: '73064000',
    }
  ]);

  // Synchronize form states from activeInvoice if selected externally
  useEffect(() => {
    if (activeInvoice) {
      setInvoiceNo(activeInvoice.invoiceNo);
      setInvoiceDate(activeInvoice.invoiceDate);
      setVehicleNo(activeInvoice.vehicleNo || '');
      setEwayBillNo(activeInvoice.ewayBillNo || '');
      setCustomerName(activeInvoice.customerName);
      setCustomerAddress(activeInvoice.customerAddress);
      setCustomerGst(activeInvoice.customerGst);
      setProducts(activeInvoice.products);
    }
  }, [activeInvoice]);

  // Quick helper to fill customer fields from masters drop-down
  const handleSelectCustomer = (cId: string) => {
    const selected = customers.find(c => c.id === cId);
    if (selected) {
      setCustomerName(selected.customer_name);
      setCustomerAddress(selected.address);
      setCustomerGst(selected.gst_number);
    }
  };

  // Row additions/modifiers
  const handleAddProductRow = () => {
    const newId = Math.random().toString(36).substring(2, 9);
    setProducts([
      ...products,
      {
        id: newId,
        productName: '',
        lengthMm: 0,
        idMm: 0,
        odMm: 0,
        thicknessMm: 0,
        quantity: 1,
        rate: 0,
        gstPercent: 18,
        hsnCode: '73064000',
      }
    ]);
  };

  const handleUpdateProductRow = (id: string, updatedFields: Partial<InvoiceProductRow>) => {
    setProducts(products.map(p => p.id === id ? { ...p, ...updatedFields } : p));
  };

  const handleDeleteProductRow = (id: string) => {
    if (products.length <= 1) {
      alert("At least one product row is required.");
      return;
    }
    setProducts(products.filter(p => p.id !== id));
  };

  // Math Formulations
  const calculations = useMemo(() => {
    let subTotal = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalGstPercentSum = 0;

    products.forEach(p => {
      const rowAmount = (p.lengthMm || 0) * p.rate * p.quantity;
      subTotal += rowAmount;
      
      // Calculate split CGST (9%) and SGST (9%)
      const cgstVal = rowAmount * ((p.gstPercent / 2) / 100);
      const sgstVal = rowAmount * ((p.gstPercent / 2) / 100);
      totalCgst += cgstVal;
      totalSgst += sgstVal;
      totalGstPercentSum += p.gstPercent;
    });

    const tempGrand = subTotal + totalCgst + totalSgst;
    const finalGrandRounded = Math.round(tempGrand);
    const roundOff = finalGrandRounded - tempGrand;
    const totalGstVal = totalCgst + totalSgst;

    return {
      subTotal,
      taxableAmount: subTotal,
      cgst: totalCgst,
      sgst: totalSgst,
      totalGstVal,
      roundOff,
      grandTotal: finalGrandRounded,
      gstInWords: numberToWordsInINR(totalGstVal),
      grandTotalInWords: numberToWordsInINR(finalGrandRounded)
    };
  }, [products]);

  // Invoice persistence triggers
  const handleSaveInvoice = () => {
    if (!invoiceNo.trim()) {
      alert("Please provide an invoice number.");
      return;
    }
    if (!customerName.trim()) {
      alert("Please provide a customer name.");
      return;
    }

    const updatedRecord: InvoiceRecord = {
      id: activeInvoice?.id || Math.random().toString(36).substring(2, 9),
      invoiceNo,
      invoiceDate,
      vehicleNo,
      ewayBillNo,
      customerName,
      customerAddress,
      customerGst,
      products,
      created_at: activeInvoice?.created_at || new Date().toISOString()
    };

    let list: InvoiceRecord[] = [];
    if (activeInvoice?.id) {
      list = invoices.map(i => i.id === activeInvoice.id ? updatedRecord : i);
    } else {
      list = [updatedRecord, ...invoices];
    }

    setInvoices(list);
    setActiveInvoice(updatedRecord);
    setViewState('list');
    alert("Invoice saved successfully!");
  };

  const handleEditClick = (inv: InvoiceRecord) => {
    setActiveInvoice(inv);
    setInvoiceNo(inv.invoiceNo);
    setInvoiceDate(inv.invoiceDate);
    setVehicleNo(inv.vehicleNo);
    setEwayBillNo(inv.ewayBillNo);
    setCustomerName(inv.customerName);
    setCustomerAddress(inv.customerAddress);
    setCustomerGst(inv.customerGst);
    setProducts(inv.products);
    setViewState('form');
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    showConfirm(
      "Move to Trash",
      "Are you sure you want to move this tax invoice to the Trash Bin?",
      () => {
        const updated = invoices.map(i => i.id === id ? { ...i, isDeleted: true, deletedAt: new Date().toISOString() } : i);
        setInvoices(updated);
        if (activeInvoice?.id === id) {
          setActiveInvoice(null);
        }
        if (triggerToast) {
          triggerToast("Invoice moved to Trash Bin.");
        } else {
          alert("Invoice moved to Trash Bin!");
        }
      }
    );
  };

  const handleRestoreClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = invoices.map(i => i.id === id ? { ...i, isDeleted: false } : i);
    setInvoices(updated);
    if (triggerToast) {
      triggerToast("Invoice restored successfully.");
    } else {
      alert("Invoice restored successfully!");
    }
  };

  const handlePermanentDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    showConfirm(
      "Delete Permanently",
      "Are you sure you want to PERMANENTLY delete this invoice? This action cannot be undone.",
      () => {
        const remaining = invoices.filter(i => i.id !== id);
        setInvoices(remaining);
        if (activeInvoice?.id === id) {
          setActiveInvoice(null);
        }
        if (triggerToast) {
          triggerToast("Invoice permanently deleted.");
        } else {
          alert("Invoice permanently deleted!");
        }
      }
    );
  };

  const handleEmptyTrash = () => {
    showConfirm(
      "Empty Trash Bin",
      "Are you sure you want to PERMANENTLY delete all invoices in the trash? This operation is irreversible.",
      () => {
        const remaining = invoices.filter(i => !i.isDeleted);
        setInvoices(remaining);
        if (triggerToast) {
          triggerToast("Trash Bin cleared permanently.");
        } else {
          alert("Trash cleared!");
        }
      }
    );
  };

  const handleCreateNewClick = () => {
    setActiveInvoice(null);
    
    // Find the maximum invoice number among all invoices (including deleted/trash invoices)
    let maxNum = 0;
    invoices.forEach(r => {
      const parsed = parseInt(r.invoiceNo, 10);
      if (!isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    });
    setInvoiceNo(String(maxNum + 1).padStart(2, '0'));
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    setInvoiceDate(`${dd}/${mm}/${yyyy}`);
    setVehicleNo('');
    setEwayBillNo('');

    // Pre-fill fields or set defaults
    setCustomerName('');
    setCustomerAddress('');
    setCustomerGst('');
    setProducts([
      {
        id: '1',
        productName: '',
        lengthMm: 0,
        idMm: 0,
        odMm: 0,
        thicknessMm: 0,
        quantity: 0,
        rate: 0,
        gstPercent: 18,
        hsnCode: '73064000',
      }
    ]);
    setViewState('form');
  };

  const handlePrintClick = (inv: InvoiceRecord) => {
    setActiveInvoice(inv);
    setViewState('print');
  };

  // Direct A4 Print and Download utilizing html2pdf on client-side
  const handleDownloadPDF = async () => {
    if (!activeInvoice || !printCalculations) return;

    setIsDownloading(true);

    // Give React finite time to apply the isDownloading state (removing borders, setting pixel perfect A4 height etc.)
    await new Promise((resolve) => setTimeout(resolve, 150));

    const element = document.getElementById('gst-invoice-print-layout');
    if (!element) {
      setIsDownloading(false);
      alert("Invoice element not found!");
      return;
    }

    const styleCleaner = prepareOklchPdfStyles();

    const style = document.createElement('style');
    document.head.appendChild(style);
    style.sheet?.insertRule('body > div:last-child img { display: inline-block; }');

    const targetStr = (activeInvoice.customerName || 'CUSTOMER').replace(/[^a-zA-Z0-9]/g, '_');
    const docFilename = `Tax_Invoice_No_${activeInvoice.invoiceNo || 'Draft'}_${targetStr}.pdf`;

    const opt: any = {
      margin:       0,
      filename:     docFilename,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { 
        scale: 2.5, 
        useCORS: true, 
        logging: false,
        letterRendering: true,
        scrollX: 0,
        scrollY: 0
      },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak:    { mode: ['css', 'legacy'] }
    };

    try {
      await html2pdf().from(element).set(opt).save();
    } catch (err: any) {
      console.error("Client-side PDF generation error:", err);
      alert("Failed to export PDF: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      style.remove();
      styleCleaner.restore();
      setIsDownloading(false);
    }
  };

  // Helper to determine active print calculations
  const printCalculations = useMemo(() => {
    if (!activeInvoice) return null;
    let subTotal = 0;
    let totalCgst = 0;
    let totalSgst = 0;

    activeInvoice.products.forEach(p => {
      const rowAmount = (p.lengthMm || 0) * p.rate * p.quantity;
      subTotal += rowAmount;
      totalCgst += rowAmount * ((p.gstPercent / 2) / 100);
      totalSgst += rowAmount * ((p.gstPercent / 2) / 100);
    });

    const tempGrand = subTotal + totalCgst + totalSgst;
    const finalGrandRounded = Math.round(tempGrand);
    const roundOff = finalGrandRounded - tempGrand;
    const totalGstVal = totalCgst + totalSgst;

    return {
      subTotal,
      taxableAmount: subTotal,
      cgst: totalCgst,
      sgst: totalSgst,
      totalGstVal,
      roundOff,
      grandTotal: finalGrandRounded,
      gstInWords: numberToWordsInINR(totalGstVal),
      grandTotalInWords: numberToWordsInINR(finalGrandRounded)
    };
  }, [activeInvoice]);

  // Helper to chunk products into logical A4-sized segments
  const productChunks = useMemo(() => {
    if (!activeInvoice || !activeInvoice.products) return [];
    const chunks = [];
    const size = 12; // Set exactly 12 products per page to allow sufficient space for summaries and footers without overlap
    for (let i = 0; i < activeInvoice.products.length; i += size) {
      chunks.push(activeInvoice.products.slice(i, i + size));
    }
    return chunks;
  }, [activeInvoice]);

  // Responsive scaling for print preview on small screens
  const [containerWidth, setContainerWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 800
  );
  const [fitToScreen, setFitToScreen] = useState<boolean>(true);

  useEffect(() => {
    const handleResize = () => setContainerWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const scaleFactor = useMemo(() => {
    if (!fitToScreen || containerWidth >= 850) return 1;
    const availableWidth = Math.max(containerWidth - 24, 280);
    const rawScale = availableWidth / 794;
    return Math.min(Math.max(rawScale, 0.35), 1);
  }, [containerWidth, fitToScreen]);

  return (
    <div className="space-y-6">
      
      {/* View State Ledger List */}
      {viewState === 'list' && (
        <div className="space-y-6">
          {/* Sticky Consolidating Header & Filters Bar */}
          <div className="sticky top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-3 px-3 sm:-mx-5 sm:px-5 -mt-3 sm:-mt-5 pt-3 sm:pt-5 pb-3 sm:pb-4 border-b border-slate-200/85 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 uppercase">
                  <Receipt className="h-5 w-5 text-blue-600" />
                  <span>GST Tax Invoices Ledger</span>
                </h2>
                <p className="text-xs text-slate-500">Generate, organize, and print GST tax invoices complying with company templates without saving to any databases.</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Tab Switcher Pills */}
                <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 shadow-2xs mr-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveListTab('active')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                      activeListTab === 'active'
                        ? 'bg-white text-blue-600 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    <span>Active</span>
                    <span className={`py-0.5 px-1.5 text-[10px] font-black rounded-full font-mono ${
                      activeListTab === 'active' ? 'bg-blue-50 text-blue-700' : 'bg-slate-200/70 text-slate-500'
                    }`}>
                      {invoices.filter(i => !i.isDeleted).length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveListTab('trash')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                      activeListTab === 'trash'
                        ? 'bg-white text-rose-650 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Trash</span>
                    <span className={`py-0.5 px-1.5 text-[10px] font-black rounded-full font-mono ${
                      activeListTab === 'trash' ? 'bg-rose-50 text-rose-700' : 'bg-slate-200/70 text-slate-500'
                    }`}>
                      {invoices.filter(i => !!i.isDeleted).length}
                    </span>
                  </button>
                </div>

                {activeListTab === 'active' ? (
                  <>
                    {isDownloadingMonth ? (
                      <div className="h-9 px-3.5 bg-slate-50 border border-slate-200 text-slate-400 text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs select-none uppercase tracking-wider animate-pulse">
                        <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                        <span>Compiling PDF...</span>
                      </div>
                    ) : (
                      availableMonths.length > 0 && (
                        <div className="relative inline-block text-left z-40">
                          <button
                            type="button"
                            onClick={() => setShowDownloadDropdown(!showDownloadDropdown)}
                            className="h-9 px-3.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold rounded-lg cursor-pointer shadow-xs transition-all tracking-wider flex items-center gap-2 uppercase font-sans hover:bg-slate-50 focus:outline-hidden"
                          >
                            <Download className="h-3.5 w-3.5 text-blue-600" />
                            <span>Download Monthly Bills</span>
                            <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${showDownloadDropdown ? 'rotate-180' : ''}`} />
                          </button>

                          {showDownloadDropdown && (
                            <>
                              <div 
                                className="fixed inset-0 z-30 cursor-default" 
                                onClick={() => setShowDownloadDropdown(false)} 
                              />
                              <div className="absolute right-0 mt-1.5 w-72 bg-white border border-slate-200/80 rounded-xl shadow-xl z-40 py-1.5 text-xs divide-y divide-slate-100 overflow-hidden">
                                <div className="px-3.5 py-2 bg-slate-50/50 text-slate-400 font-bold uppercase text-[9.5px] tracking-wider flex items-center gap-1.5 border-b border-slate-100">
                                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                  <span>Select Month to Export</span>
                                </div>
                                <div className="py-1 max-h-60 overflow-y-auto">
                                  {availableMonths.map(m => {
                                    const count = invoices.filter(inv => {
                                      const date = parseDateString(inv.invoiceDate);
                                      return date && date.getFullYear() === m.year && date.getMonth() === m.month;
                                    }).length;
                                    return (
                                      <button
                                        key={`${m.year}-${m.month}`}
                                        type="button"
                                        onClick={() => {
                                          handleDownloadMonthPDF(m.year, m.month, m.label);
                                          setShowDownloadDropdown(false);
                                        }}
                                        className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 text-slate-700 hover:text-blue-700 transition-all font-bold flex items-center justify-between group cursor-pointer"
                                      >
                                        <div className="flex flex-col gap-0.5">
                                          <span className="uppercase text-[11px] tracking-wide text-slate-900 group-hover:text-blue-900 font-black">{m.label}</span>
                                          <span className="text-[10px] text-slate-400 group-hover:text-blue-500 font-medium font-sans">Export {count} invoice{count !== 1 ? 's' : ''} in 1 PDF</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <span className="py-0.5 px-2 bg-slate-100 group-hover:bg-blue-100 text-slate-600 group-hover:text-blue-700 text-[10px] font-black rounded-full font-mono">
                                            {count}
                                          </span>
                                          <Download className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600 shrink-0 transform group-hover:translate-y-0.5 transition-transform" />
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      )
                    )}

                    <button
                      id="invoice-create-new-btn"
                      onClick={handleCreateNewClick}
                      className="h-9 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all uppercase tracking-wider"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Generate New Invoice</span>
                    </button>
                  </>
                ) : (
                  invoices.some(i => i.isDeleted) && (
                    <button
                      onClick={handleEmptyTrash}
                      className="h-9 px-4 bg-rose-650 hover:bg-rose-550 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all uppercase tracking-wider"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Empty Trash Bin</span>
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Filters Bar */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs flex flex-col md:flex-row gap-4 items-center">
              {/* Search Input */}
              <div className="relative w-full md:w-80">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                  <Search className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  placeholder="Search invoice number, customer name, GSTIN..."
                  className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all font-medium"
                />
                {filterSearch && (
                  <button
                    type="button"
                    onClick={() => setFilterSearch('')}
                    className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Date Filters Container */}
              <div className="w-full md:w-auto flex flex-wrap items-center gap-3">
                {/* Start Date */}
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-450 uppercase tracking-widest font-mono">From</span>
                  <div className="relative">
                    <input
                      type="date"
                      value={filterStartDate}
                      onChange={(e) => setFilterStartDate(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>

                {/* End Date */}
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-455 uppercase tracking-widest font-mono">To</span>
                  <div className="relative">
                    <input
                      type="date"
                      value={filterEndDate}
                      onChange={(e) => setFilterEndDate(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Clear filters trigger */}
              {(filterStartDate || filterEndDate || filterSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterStartDate('');
                    setFilterEndDate('');
                    setFilterSearch('');
                  }}
                  className="w-full md:w-auto md:ml-auto px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer font-sans uppercase tracking-wider"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>

          {/* Table index */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4 font-bold">Invoice No.</th>
                    <th className="py-3 px-4 font-bold">Date</th>
                    <th className="py-3 px-4 font-bold">Customer Name</th>
                    <th className="py-3 px-4 font-bold">GST Number</th>
                    <th className="py-3 px-4 font-bold">Total Items</th>
                    <th className="py-3 px-4 text-right font-bold">Total Bill Amount (₹)</th>
                    <th className="py-3 px-4 text-center font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {invoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-400 font-sans italic">
                        No manual Tax Invoices created yet. Start by generating one!
                      </td>
                    </tr>
                  ) : activeListTab === 'trash' && filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-slate-400 font-sans italic space-y-2">
                        <div className="text-sm font-semibold text-slate-500">Trash Bin is empty</div>
                        <div className="text-[11px] text-slate-400">Deleted invoices will appear here. You can restore or permanently delete them.</div>
                      </td>
                    </tr>
                  ) : filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-slate-400 font-sans italic space-y-2">
                        <div className="text-sm font-semibold text-slate-500">No invoices match selected filters</div>
                        <div className="text-[11px] text-slate-400">Try adjusting your date range or search keyword.</div>
                        <button
                          type="button"
                          onClick={() => {
                            setFilterStartDate('');
                            setFilterEndDate('');
                            setFilterSearch('');
                          }}
                          className="mt-2 px-3 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 font-bold text-[10px] uppercase rounded-md tracking-wider transition-colors inline-block cursor-pointer"
                        >
                          Clear Filters
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => {
                      // Inline fast sum
                      const rowAmountSum = inv.products.reduce((acc, current) => acc + ((current.lengthMm || 0) * current.rate * current.quantity), 0);
                      const taxSum = inv.products.reduce((acc, current) => acc + (((current.lengthMm || 0) * current.rate * current.quantity) * (current.gstPercent / 100)), 0);
                      const grandValue = Math.round(rowAmountSum + taxSum);

                      return (
                        <tr
                          key={inv.id}
                          className="hover:bg-slate-50/50 cursor-pointer transition-colors"
                          onClick={() => activeListTab === 'active' && handlePrintClick(inv)}
                        >
                          <td className="py-3 px-4 text-blue-600 font-bold tracking-tight">#{inv.invoiceNo}</td>
                          <td className="py-3 px-4">{formatDateToDDMMYYYY(inv.invoiceDate)}</td>
                          <td className="py-3 px-4 font-black text-slate-900 uppercase">{inv.customerName}</td>
                          <td className="py-3 px-4 font-mono tracking-wide">{inv.customerGst || 'N/A'}</td>
                          <td className="py-3 px-4 text-slate-500 font-mono">{inv.products.length} Products</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-950">₹{grandValue.toFixed(2)}</td>
                          <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-center gap-1.5">
                              {activeListTab === 'active' ? (
                                <>
                                  <button
                                    title="Print / Download Layout"
                                    onClick={() => handlePrintClick(inv)}
                                    className="p-1.5 text-teal-600 hover:text-teal-800 hover:bg-teal-50 rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center"
                                  >
                                    <Printer className="h-4 w-4" />
                                  </button>
                                  <button
                                    title="Edit Form State"
                                    onClick={() => handleEditClick(inv)}
                                    className="p-1.5 text-indigo-650 hover:text-indigo-850 hover:bg-indigo-50 rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center"
                                  >
                                    <FileText className="h-4 w-4" />
                                  </button>
                                  <button
                                    title="Move to Trash"
                                    onClick={(e) => handleDeleteClick(inv.id, e)}
                                    className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    title="Restore Invoice"
                                    onClick={(e) => handleRestoreClick(inv.id, e)}
                                    className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center"
                                  >
                                    <RotateCcw className="h-4 w-4" />
                                  </button>
                                  <button
                                    title="Delete Permanently"
                                    onClick={(e) => handlePermanentDeleteClick(inv.id, e)}
                                    className="p-1.5 text-rose-605 hover:text-rose-805 hover:bg-rose-50 rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* View State Form Creator */}
      {viewState === 'form' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between sticky top-0 bg-[#F8FAFC]/95 backdrop-blur-xs z-10 -mx-5 px-5 -mt-5 pt-5 pb-4 border-b border-slate-200/85">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewState('list')}
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 uppercase">
                  {activeInvoice ? `Modify Invoice Memo #${activeInvoice.invoiceNo}` : 'Generate Tax Invoice Memo'}
                </h2>
                <p className="text-xs text-slate-500">Configure manually entered values to compute totals in instant preview.</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewState('list')}
                className="px-3.5 py-1.5 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveInvoice}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer transition-all uppercase tracking-wider"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Invoice</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Enter fields Left side */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Box 1: Details */}
              <div className="bg-white p-5 border border-slate-200 rounded-xl space-y-4 shadow-xs">
                <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                  <Coins className="h-4 w-4 text-blue-600" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">Invoice Specs & Logistics</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Invoice Number</label>
                    <input
                      type="text"
                      value={invoiceNo}
                      readOnly
                      disabled
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-slate-100 text-slate-500 font-bold cursor-not-allowed select-none"
                      placeholder="01"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Invoice Date*</label>
                    <input
                      type="text"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-white text-slate-800 font-mono"
                      placeholder="DD/MM/YYYY"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Vehicle Number</label>
                    <input
                      type="text"
                      value={vehicleNo}
                      onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-white text-slate-800 font-mono"
                      placeholder="MH-12-XX-XXXX"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">E-Way Bill Number</label>
                    <input
                      type="text"
                      value={ewayBillNo}
                      onChange={(e) => setEwayBillNo(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-white text-slate-800 font-mono"
                      placeholder="E.g. 1712..."
                    />
                  </div>
                </div>
              </div>

              {/* Box 2: Customer Selection & Details */}
              <div className="bg-white p-5 border border-slate-200 rounded-xl space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-1.5">
                    <User className="h-4 w-4 text-blue-600" />
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">Billed To (Customer Details)</h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-600">Customer Name*</label>
                    <select
                      value={customerName}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'ADD_NEW_CUSTOMER') {
                          setShowNewCustModal(true);
                          return;
                        }
                        setCustomerName(val);
                        const matched = customers.find(c => c.customer_name === val);
                        if (matched) {
                          setCustomerAddress(matched.address);
                          setCustomerGst(matched.gst_number);
                        }
                      }}
                      required
                      className="w-full h-8 px-3 py-1 text-xs border border-slate-200 rounded bg-white text-slate-800 font-medium"
                    >
                      <option value="" disabled>-- Select Customer Account --</option>
                      {customers.map(c => (
                        <option key={c.id} value={c.customer_name}>{c.customer_name}</option>
                      ))}
                      {customerName && !customers.some(c => c.customer_name === customerName) && (
                        <option value={customerName}>{customerName} (Custom)</option>
                      )}
                      <option value="ADD_NEW_CUSTOMER" className="text-blue-600 font-bold bg-slate-50">+ ADD NEW CUSTOMER</option>
                    </select>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-600">Customer Complete Address</label>
                    <textarea
                      rows={2}
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-white text-slate-800 leading-snug"
                      placeholder="Full Street Address, State details..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Customer GST Registration No.</label>
                    <input
                      type="text"
                      value={customerGst}
                      onChange={(e) => setCustomerGst(e.target.value.toUpperCase())}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded bg-white text-slate-800 font-mono uppercase"
                      placeholder="GSTIN - 15 positions"
                    />
                  </div>
                </div>
              </div>

              {/* Box 3: Product List Dynamics */}
              <div className="bg-white p-5 border border-slate-200 rounded-xl space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-1.5">
                    <FileCheck className="h-4 w-4 text-blue-600" />
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">Invoice Product Items</h3>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddProductRow}
                    className="py-1 px-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[10px] rounded flex items-center gap-1 uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Item Row</span>
                  </button>
                </div>

                <div className="space-y-4 divide-y divide-slate-150">
                  {products.map((p, index) => {
                    const totalRowAmount = (p.lengthMm || 0) * p.rate * p.quantity;
                    const isCustomRow = customRowIds.includes(p.id) || (p.productName && !presetProducts.some(opt => opt.productName === p.productName));
                    return (
                      <div key={p.id} className={`pt-4 first:pt-0 pb-1 space-y-4`}>
                        <div className="flex items-center justify-between bg-slate-50/80 px-2 py-1 rounded">
                          <span className="text-[10px] font-bold py-0.5 px-2 bg-slate-250 text-slate-600 rounded">
                            Item Row #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteProductRow(p.id)}
                            className="p-1 hover:bg-rose-50 text-rose-500 rounded transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-1">
                          <div className="space-y-1 sm:col-span-2">
                            <div className="grid grid-cols-12 gap-2">
                              <div className="col-span-9 space-y-1">
                                <label className="text-[10px] font-semibold text-slate-550 block">Product Name Description</label>
                                {isCustomRow ? (
                                  <div className="flex gap-1 items-center">
                                    <input
                                      type="text"
                                      value={p.productName}
                                      onChange={(e) => handleUpdateProductRow(p.id, { productName: e.target.value })}
                                      className="w-full h-8 px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-bold uppercase"
                                      placeholder="S.S. PIPE (304 GRADE)"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCustomRowIds(prev => prev.filter(id => id !== p.id));
                                        handleUpdateProductRow(p.id, { productName: '', lengthMm: 0, odMm: 0, thicknessMm: 0, idMm: 0, rate: 0 });
                                      }}
                                      title="Switch to presets selection"
                                      className="h-8 px-2 bg-slate-50 hover:bg-slate-100 text-slate-500 border border-slate-200 rounded text-[10px] font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1"
                                    >
                                      <RefreshCw className="h-3 w-3" />
                                      <span>Use Dropdown</span>
                                    </button>
                                  </div>
                                ) : (
                                  <div className="relative w-full">
                                    <button
                                      type="button"
                                      onClick={() => setOpenDropdownId(openDropdownId === p.id ? null : p.id)}
                                      className="w-full text-left min-h-8 px-2 py-1.5 text-xs border border-slate-200 rounded bg-white text-slate-800 font-bold flex justify-between items-center gap-1 whitespace-normal break-words leading-tight"
                                      style={{ whiteSpace: 'normal', wordBreak: 'break-word', overflowWrap: 'break-word' }}
                                    >
                                      <span className="break-words max-w-[90%] text-left block">
                                        {presetProducts.find(opt => opt.productName === p.productName && opt.lengthMm === p.lengthMm && opt.odMm === p.odMm && opt.thicknessMm === p.thicknessMm)?.label || p.productName || '-- Choose Product Details --'}
                                      </span>
                                      {openDropdownId === p.id ? (
                                        <ChevronUp className="h-3 w-3 shrink-0 text-slate-400" />
                                      ) : (
                                        <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
                                      )}
                                    </button>

                                    {openDropdownId === p.id && (
                                      <>
                                        <div 
                                          className="fixed inset-0 z-40 cursor-default" 
                                          onClick={() => setOpenDropdownId(null)}
                                        />
                                        <div className="absolute left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-slate-200 rounded shadow-lg z-50 py-1 text-xs divide-y divide-slate-100">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              handleUpdateProductRow(p.id, { productName: '', lengthMm: 0, odMm: 0, thicknessMm: 0, idMm: 0, rate: 0 });
                                              setOpenDropdownId(null);
                                            }}
                                            className="w-full text-left px-3 py-2 text-slate-400 hover:bg-slate-50 font-bold transition-all text-[10px]"
                                          >
                                            -- Choose Product Details --
                                          </button>

                                          {presetProducts.filter(opt => opt.category === 'Material Grade Defaults').map(opt => {
                                            const isSelected = p.productName === opt.productName && p.lengthMm === opt.lengthMm && p.odMm === opt.odMm && p.thicknessMm === opt.thicknessMm;
                                            return (
                                              <button
                                                key={opt.label}
                                                type="button"
                                                onClick={() => {
                                                  handleUpdateProductRow(p.id, {
                                                    productName: opt.productName,
                                                    lengthMm: opt.lengthMm,
                                                    idMm: opt.idMm,
                                                    odMm: opt.odMm,
                                                    thicknessMm: opt.thicknessMm,
                                                    rate: opt.rate || p.rate || 0,
                                                  });
                                                  setOpenDropdownId(null);
                                                }}
                                                className={`w-full text-left px-3 py-2 hover:bg-slate-50 transition-all font-bold whitespace-normal break-words leading-tight block ${
                                                  isSelected ? 'bg-blue-50/70 text-blue-700 font-extrabold' : 'text-slate-700'
                                                }`}
                                              >
                                                {opt.label}
                                              </button>
                                            );
                                          })}

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveRowIdForNewProduct(p.id);
                                              setShowNewProductModal(true);
                                              setOpenDropdownId(null);
                                            }}
                                            className="w-full text-left px-3 py-2 text-blue-600 hover:bg-blue-50 font-bold transition-all block text-xs font-extrabold bg-blue-50/30"
                                          >
                                            + Add New Product (Save to Database)
                                          </button>
                                        </div>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                              <div className="col-span-3 space-y-1">
                                <label className="text-[10px] font-semibold text-slate-550 block">HSN/SAC Code</label>
                                <input
                                  type="text"
                                  value={p.hsnCode || ''}
                                  onChange={(e) => handleUpdateProductRow(p.id, { hsnCode: e.target.value })}
                                  className="w-full px-1.5 py-1 text-xs border border-slate-200 rounded bg-white font-mono text-center font-bold"
                                  placeholder="73064000"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-semibold text-slate-550 block">Length (MM)</label>
                            <input
                              type="number"
                              placeholder="0"
                              value={p.lengthMm || ''}
                              onChange={(e) => handleUpdateProductRow(p.id, { lengthMm: parseFloat(e.target.value) || 0 })}
                              className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded bg-white text-right font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-semibold text-slate-550 block font-mono">ID (MM)</label>
                            <input
                              type="number"
                              placeholder="0.0"
                              value={p.idMm || ''}
                              onChange={(e) => handleUpdateProductRow(p.id, { idMm: parseFloat(e.target.value) || 0 })}
                              className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded bg-white text-right font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-semibold text-slate-550 block font-mono">OD (MM)</label>
                            <input
                              type="number"
                              placeholder="0.0"
                              value={p.odMm || ''}
                              onChange={(e) => handleUpdateProductRow(p.id, { odMm: parseFloat(e.target.value) || 0 })}
                              className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded bg-white text-right font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-semibold text-slate-550 block">Thickness (MM)</label>
                            <input
                              type="number"
                              placeholder="0.0"
                              value={p.thicknessMm || ''}
                              onChange={(e) => handleUpdateProductRow(p.id, { thicknessMm: parseFloat(e.target.value) || 0 })}
                              className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded bg-white text-right font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-semibold text-slate-550 block">Quantity*</label>
                            <input
                              type="number"
                              placeholder="0"
                              value={p.quantity || ''}
                              onChange={(e) => handleUpdateProductRow(p.id, { quantity: parseFloat(e.target.value) || 0 })}
                              className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded bg-white text-right font-bold font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-semibold text-slate-550 block">Rate / MM (₹)*</label>
                            <input
                              type="number"
                              placeholder="0.00"
                              value={p.rate || ''}
                              onChange={(e) => handleUpdateProductRow(p.id, { rate: parseFloat(e.target.value) || 0 })}
                              className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded bg-white text-right font-bold text-emerald-600 font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-semibold text-slate-550 block">GST %</label>
                            <input
                              type="number"
                              placeholder="18"
                              value={p.gstPercent || ''}
                              onChange={(e) => handleUpdateProductRow(p.id, { gstPercent: parseFloat(e.target.value) || 0 })}
                              className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded bg-white text-right font-mono"
                            />
                          </div>

                          <div className="space-y-1 sm:col-span-4 bg-slate-50/50 p-2 rounded flex justify-between items-center text-xs">
                            <span className="text-slate-500 font-medium font-mono text-[9px] uppercase tracking-wider">Formula: Amount = Length × Rate/MM × Qty</span>
                            <span className="font-bold text-slate-900 font-mono">
                              Sub Total: ₹{((p.lengthMm || 0) * p.rate * p.quantity).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Calculations summaries panel */}
            <div className="space-y-6">
              
              <div className="bg-slate-50 border border-slate-200 text-slate-800 rounded-xl p-5 shadow-sm space-y-4">
                <h3 className="text-xs font-bold text-slate-600 font-mono uppercase tracking-wider border-b border-slate-200 pb-2">Live Bill Calculations</h3>
                
                <div className="space-y-2 text-xs font-medium">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-semibold">Taxable Subtotal:</span>
                    <span className="font-mono text-slate-900">₹{calculations.subTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-semibold">CGST (9% split):</span>
                    <span className="font-mono text-slate-900">₹{calculations.cgst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-semibold">SGST (9% split):</span>
                    <span className="font-mono text-slate-900">₹{calculations.sgst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-[10px]">
                    <span className="text-slate-500 font-semibold">Auto Round Off:</span>
                    <span className="font-mono text-slate-700">₹{calculations.roundOff.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-bold">
                    <span className="text-blue-700 uppercase tracking-wide">Grand Total:</span>
                    <span className="font-mono text-blue-900 text-base">₹{calculations.grandTotal.toFixed(2)}</span>
                  </div>
                </div>

                <div className="bg-white p-3 rounded-lg space-y-2 text-[10px] border border-slate-200/80">
                  <div>
                    <span className="text-slate-500 uppercase font-bold tracking-wider font-mono block">Tax Amount in Words:</span>
                    <span className="text-slate-800 font-bold leading-relaxed block">{calculations.gstInWords}</span>
                  </div>
                  <div className="border-t border-slate-200 pt-2 mt-2">
                    <span className="text-slate-500 uppercase font-bold tracking-wider font-mono block">Bill Amount in Words:</span>
                    <span className="text-blue-800 font-bold leading-relaxed block">{calculations.grandTotalInWords}</span>
                  </div>
                </div>
              </div>

              {/* Quick instructions container */}
              <div className="bg-white border border-slate-200/80 rounded-xl p-5 text-xs text-slate-600 leading-normal space-y-2">
                <h4 className="font-bold text-slate-800 font-sans uppercase tracking-wider border-b pb-1">GST Bill Notes</h4>
                <p>This module follows standard Indian CGST/SGST tax divisions for Intrastate business distributions. Pre-filled company headers map automatically to administrative formula modules.</p>
                <p className="font-medium text-blue-700">✓ No database connection required. Calculations take place instantly in form memory before exporting to standard A4 format layout.</p>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* View State Print Render */}
      {viewState === 'print' && activeInvoice && printCalculations && (
        <div className="space-y-6">
          
          {/* Header Actions bar */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-slate-50 p-4 border border-slate-200/60 rounded-xl max-w-5xl mx-auto print:hidden">
            <button
              onClick={() => setViewState('list')}
              className="px-3 py-1.5 border border-slate-200 text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-50 rounded-lg flex items-center space-x-1 text-xs font-semibold cursor-pointer shadow-xs shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Invoice List</span>
            </button>

            <div className="text-[11px] font-medium text-blue-800 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg text-center font-semibold">
              📄 Ready for high-quality, high-contrast, professional A4 GST Tax Invoice layout.
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => setFitToScreen(!fitToScreen)}
                className={`px-3 py-2 border rounded-lg text-xs font-bold flex items-center space-x-1 shadow-sm cursor-pointer transition-colors ${
                  fitToScreen 
                    ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100' 
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
                title="Toggle between fitting document to mobile screen width or 100% full scale"
              >
                <span>{fitToScreen ? '📱 Fit Screen' : '🔍 100% Zoom'}</span>
              </button>

              <button
                onClick={handleDownloadPDF}
                disabled={isDownloading}
                className={`px-4 py-2 border rounded-lg text-xs font-bold flex items-center space-x-1.5 shadow-sm cursor-pointer transition-colors ${
                  isDownloading 
                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
                }`}
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating PDF...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>Download PDF Invoice</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Fallback CSS Variables representing exact black line-weights / headers */}
          <style>{`
            #gst-invoice-print-layout, #gst-invoice-print-layout * {
              --color-slate-50: #f8fafc !important;
              --color-slate-100: #f1f5f9 !important;
              --color-slate-200: #e2e8f0 !important;
              --color-slate-300: #cbd5e1 !important;
              --color-slate-400: #94a3b8 !important;
              --color-slate-500: #64748b !important;
              --color-slate-600: #475569 !important;
              --color-slate-700: #334155 !important;
              --color-slate-800: #1e293b !important;
              --color-slate-900: #0f172a !important;
              
              --color-neutral-100: #f5f5f5 !important;
              --color-neutral-200: #e5e5e5 !important;
              --color-neutral-300: #d4d4d4 !important;
              --color-neutral-400: #a3a3a3 !important;
              --color-neutral-500: #737373 !important;
              --color-neutral-600: #525252 !important;
              --color-neutral-700: #404040 !important;
              --color-neutral-800: #262626 !important;
              --color-neutral-900: #171717 !important;
              --color-neutral-950: #0a0a0a !important;
            }
            .invoice-tight-table-row {
              min-height: 18px;
            }
            @media print {
              body {
                background: white !important;
                color: black !important;
                margin: 0 !important;
                padding: 0 !important;
              }
              aside, nav, header, footer, .print\:hidden, #nav-rail, #global-header, .no-print {
                display: none !important;
              }
              #gst-invoice-print-layout {
                border: none !important;
                box-shadow: none !important;
                margin: 0 !important;
                padding: 0 !important;
                width: 100% !important;
                height: auto !important;
                min-height: auto !important;
                max-height: auto !important;
              }
              .print-page {
                width: 210mm !important;
                height: 295.5mm !important;
                min-height: 295.5mm !important;
                max-height: 295.5mm !important;
                margin: 0 !important;
                padding: 4mm 4mm 7mm 4mm !important;
                box-sizing: border-box !important;
                background: white !important;
                page-break-after: always !important;
                break-after: page !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                position: relative !important;
              }
              .print-page:last-child {
                page-break-after: avoid !important;
                break-after: avoid !important;
              }
              @page {
                size: A4 portrait;
                margin: 0 !important;
              }
            }
          `}</style>

          {/* Actual Print Paper Component starts here */}
          <div className="bg-slate-100 py-3 sm:py-6 px-1 sm:px-4 print:bg-white print:py-0 print:px-0 flex flex-col items-center overflow-x-auto max-w-full">
            <div
              id="gst-invoice-print-layout"
              className="w-full max-w-[210mm] flex flex-col items-center"
              style={{ gap: isDownloading ? '0px' : (scaleFactor < 1 ? `${Math.ceil(24 * scaleFactor)}px` : '24px') }}
            >
              {productChunks.map((pageProducts, pageIndex) => {
                const isLastPage = pageIndex === productChunks.length - 1;
                const pageSubTotal = pageProducts.reduce((sum, p) => sum + ((p.lengthMm || 0) * p.rate * p.quantity), 0);
                const tableSubTotal = isLastPage ? printCalculations.subTotal : pageSubTotal;
                const subTotalLabel = isLastPage ? "Sub Total" : "Sub Total (Carried Over)";

                return (
                  <div
                    key={pageIndex}
                    style={
                      scaleFactor < 1
                        ? {
                            width: '210mm',
                            height: `${Math.ceil(1117 * scaleFactor)}px`,
                            position: 'relative',
                            overflow: 'visible',
                            marginBottom: isLastPage ? '0px' : '12px',
                          }
                        : undefined
                    }
                    className="print:w-auto print:h-auto print:m-0 print:mb-0"
                  >
                    <div
                      className={`print-page w-[210mm] h-[295.5mm] min-h-[295.5mm] max-h-[295.5mm] bg-white text-black pt-3 px-3 pb-6 font-sans relative flex flex-col justify-between overflow-hidden ${
                        isDownloading 
                          ? 'border-none shadow-none mx-0' 
                          : 'border border-slate-300/80 shadow-lg mx-auto print:shadow-none print:border-none'
                      }`}
                      style={{ 
                        boxSizing: 'border-box', 
                        pageBreakAfter: isLastPage ? 'avoid' : 'always', 
                        breakAfter: isLastPage ? 'avoid' : 'page', 
                        breakInside: 'avoid', 
                        pageBreakInside: 'avoid',
                        ...(scaleFactor < 1 ? {
                          transform: `scale(${scaleFactor})`,
                          transformOrigin: 'top center',
                        } : {})
                      }}
                    >
                    {/* Centered Watermark Logo with ultra-low opacity */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 select-none overflow-hidden">
                      <img 
                        src={logoImg} 
                        alt="Watermark Logo" 
                        className="w-[145mm] h-auto opacity-[0.09] select-none pointer-events-none"
                        style={{ mixBlendMode: 'multiply' }}
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Top main bill wrapper */}
                    <div className="space-y-2 flex-1 flex flex-col min-h-0 relative z-10">
                      
                      {/* 1. Header Information styled EXACTLY like the sample with logo */}
                      <div className="border border-neutral-950 py-2 px-4 relative bg-transparent flex-shrink-0 z-10 min-h-[105px] flex items-center justify-center">
                        
                        {/* Company Logo placed precisely in the left area (red box position) */}
                        <div className="absolute left-[45px] top-[5px] w-[135px] h-[80px] flex items-center justify-center select-none pointer-events-none z-20">
                          <img 
                            src={logoImg} 
                            alt="AS Engineering Work Logo" 
                            className="w-full h-full object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </div>

                        {/* Company Details */}
                        <div className="text-center space-y-0.5 w-full">
                          {/* Company Display Name */}
                          <div className="flex items-center justify-center">
                            <h1 className="text-2xl font-black tracking-widest text-[#111827] uppercase font-sans">
                              {config.companyName || 'A S ENGINEERING WORK'}
                            </h1>
                          </div>
                          
                          {/* Address and details */}
                          <p className="text-[10.5px] font-bold text-slate-700 uppercase leading-snug tracking-wide whitespace-pre-line">
                            {config.companyAddress || "31' MANGALWAR PETH, KARAD 415110. DIS- SATARA. MH.\n(WORK SHOPE AT JAKHINWADI.)"}
                          </p>
                          
                          {/* Phone */}
                          <p className="text-[10px] font-extrabold text-slate-600 uppercase tracking-widest">
                            Mob- {config.companyPhone || '9850444542'} {config.companyEmail ? `/ ${config.companyEmail}` : ''}
                          </p>

                          {/* GST Value display */}
                          <div className="mt-1 pt-0.5 border-t border-dashed border-neutral-200">
                            <p className="text-[12px] font-extrabold text-slate-900 leading-normal tracking-wider">
                              GSTIN &nbsp; <span className="text-slate-900 tracking-widest select-all font-mono uppercase">{config.companyGst || '27KOSPS1009PIZY'}</span>
                            </p>
                          </div>
                        </div>
                      </div>
 
                      {/* 2. Document Title Divider Bar styled EXACTLY like the sample */}
                      <div className="grid grid-cols-3 border border-neutral-950 py-1 px-4 font-sans font-extrabold uppercase text-[11px] tracking-wider text-slate-900 bg-neutral-100 text-center flex-shrink-0 z-10">
                        <div className="text-left font-bold text-[#171717]">Debit Memo</div>
                        <div className="text-center text-[12.5px] font-black tracking-wider">
                          <span className="border-b border-neutral-950 pb-[3px] px-2 inline-block">
                            Tax Invoice {productChunks.length > 1 ? `(Page ${pageIndex + 1} of ${productChunks.length})` : ''}
                          </span>
                        </div>
                        <div className="text-right font-bold text-[#171717]">Original</div>
                      </div>
 
                      {/* 3. Customer Block and Invoice Block grid styled EXACTLY like the sample */}
                      <div className="grid grid-cols-12 border border-neutral-950 bg-transparent flex-shrink-0 z-10">
                        
                        {/* Customer Information (col-7) */}
                        <div className="col-span-7 py-1.5 px-3 border-r border-neutral-950 flex flex-col justify-center bg-transparent space-y-0.5">
                          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide leading-normal">
                             M/s. :
                          </div>
                          <div className="text-[13px] font-black text-slate-950 uppercase font-sans leading-normal">
                            {activeInvoice.customerName}
                          </div>
                          <p className="text-[11px] font-bold text-slate-700 whitespace-pre-line leading-tight uppercase">
                            {activeInvoice.customerAddress || 'N/A'}
                          </p>
                          <div className="flex items-center space-x-1.5 text-[10px] font-bold uppercase leading-normal">
                            <span className="text-slate-500">GSTIN No. :</span>
                            <span className="font-extrabold text-slate-950 tracking-wider font-mono select-all text-[11px]">
                              {activeInvoice.customerGst || 'N/A'}
                            </span>
                          </div>
                        </div>
 
                        {/* Invoice Specs Block (col-5) */}
                        <div className="col-span-5 py-1.5 px-3 flex flex-col justify-center text-[10.5px] uppercase font-bold bg-transparent font-sans space-y-1">
                          <div className="flex justify-between items-center bg-transparent leading-normal">
                            <span>Invoice No.</span>
                            <span className="text-[11.5px] font-black text-slate-950 font-mono">
                              : &nbsp; {activeInvoice.invoiceNo}
                            </span>
                          </div>
                          <div className="flex justify-between items-center bg-transparent leading-normal">
                            <span>Date</span>
                            <span className="font-black text-[11.5px] text-slate-950 font-mono">
                              : &nbsp; {formatDateToDDMMYYYY(activeInvoice.invoiceDate)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center bg-transparent leading-normal">
                            <span>Vehicle No.</span>
                            <span className="font-bold text-slate-950 font-mono tracking-wide text-right text-[11px]">
                              : &nbsp; {activeInvoice.vehicleNo || 'N/A'}
                            </span>
                          </div>
                          <div className="flex justify-between items-center bg-transparent leading-normal">
                            <span>E-Way Bill No.</span>
                            <span className="font-bold text-slate-950 font-mono tracking-wide text-right text-[11px]">
                              : &nbsp; {activeInvoice.ewayBillNo || 'N/A'}
                            </span>
                          </div>
                        </div>
                      </div>
 
                      {/* 4. Products Table + 5. Calculations layout unified box */}
                      <div className="flex-1 flex flex-col min-h-0 relative z-10">
                        {/* Products Table */}
                        <div className="border border-neutral-950 bg-transparent flex-1 min-h-[140px] flex flex-col">
                          <table className="w-full text-center border-collapse text-[11.5px] uppercase font-sans tbl-print h-full flex-1">
                            <thead>
                              <tr className="border-b border-neutral-950 text-slate-900 font-black tracking-wider text-[11px] bg-neutral-100">
                                <th className="px-1 border-r border-neutral-950 w-[6%] text-center align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>SrNo</th>
                                <th className="px-3 border-r border-neutral-950 w-[46%] text-left align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>Product Name</th>
                                <th className="px-2 border-r border-neutral-950 w-[12%] text-center font-mono align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>HSN/SAC</th>
                                <th className="px-2 border-r border-neutral-950 w-[10%] text-right font-mono align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>Qty</th>
                                <th className="px-2 border-r border-neutral-950 w-[10%] text-right font-mono whitespace-nowrap align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>Rate</th>
                                <th className="px-2 border-r border-neutral-950 w-[8%] text-center font-mono whitespace-nowrap align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>GST %</th>
                                <th className="px-3 w-[12%] text-right font-black text-slate-950 align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>Amount</th>
                              </tr>
                            </thead>
                            <tbody className="font-extrabold text-slate-900 h-full">
                              {pageProducts.map((row, idx) => (
                                <tr key={row.id} className="invoice-tight-table-row hover:bg-slate-50/10 text-[11.5px]" style={{ height: '35px' }}>
                                  <td className="py-0.5 px-1 border-r border-neutral-950 text-center font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>
                                    {(pageIndex * 12) + idx + 1}
                                  </td>
                                  <td className="py-0.5 px-3 border-r border-neutral-950 text-left font-black uppercase align-middle" style={{ height: '35px' }}>
                                    <div className="inline-block leading-normal text-slate-950 text-[11.5px] tracking-wide">
                                      <span className="font-extrabold">{row.productName}</span>
                                    </div>
                                  </td>
                                  <td className="py-0.5 px-2 border-r border-neutral-950 text-center font-mono font-semibold leading-normal text-slate-800 align-middle" style={{ height: '35px' }}>
                                    {row.hsnCode || '73064000'}
                                  </td>
                                  <td className="py-0.5 px-2 border-r border-neutral-950 text-right font-mono font-semibold leading-normal align-middle" style={{ height: '35px' }}>
                                    {row.quantity.toFixed(2)}
                                  </td>
                                  <td className="py-0.5 px-2 border-r border-neutral-950 text-right font-mono font-semibold leading-normal align-middle" style={{ height: '35px' }}>
                                    {parseFloat(((row.lengthMm || 0) * row.rate).toFixed(4))}
                                  </td>
                                  <td className="py-0.5 px-2 border-r border-neutral-950 text-center font-mono font-semibold leading-normal align-middle" style={{ height: '35px' }}>
                                    {row.gstPercent.toFixed(2)}
                                  </td>
                                  <td className="py-0.5 px-3 text-right font-mono font-black leading-normal text-slate-950 align-middle" style={{ height: '35px' }}>
                                    {((row.lengthMm || 0) * row.rate * row.quantity).toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                              
                              {/* Filler rows to ensure exactly 12 total rows per page for a constant, elegant row height */}
                              {Array.from({ length: 12 - pageProducts.length }).map((_, idx) => (
                                <tr key={`filler-${idx}`} className="invoice-tight-table-row text-[11.5px]" style={{ height: '35px' }}>
                                  <td className="py-0.5 px-1 border-r border-neutral-950 text-center font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                  <td className="py-0.5 px-3 border-r border-neutral-950 text-left font-bold uppercase align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                  <td className="py-0.5 px-2 border-r border-neutral-950 text-center font-mono font-bold leading-normal text-slate-700 align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                  <td className="py-0.5 px-2 border-r border-neutral-950 text-right font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                  <td className="py-0.5 px-2 border-r border-neutral-950 text-right font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                  <td className="py-0.5 px-2 border-r border-neutral-950 text-center font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                  <td className="py-0.5 px-3 text-right font-mono font-black leading-normal text-slate-950 align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                </tr>
                              ))}
                              
                              {/* Subtotal row spanning clean GSTIN and Sub Total exactly like the screenshot */}
                              <tr className="border-t border-neutral-950 font-black text-slate-950 bg-neutral-50/10">
                                <td colSpan={3} className="py-1 px-3 border-r border-neutral-950 text-left uppercase text-[11.5px] font-black" style={{ height: '24px' }}>
                                  GSTIN No. : &nbsp; <span className="font-extrabold select-all tracking-wider font-mono text-slate-950">{config.companyGst || '27KOSPS1009PIZY'}</span>
                                </td>
                                <td colSpan={3} className="py-1 px-3 border-r border-neutral-950 text-right uppercase text-[11.5px] font-black">
                                  {subTotalLabel}
                                </td>
                                <td className="py-1 px-3 text-right font-mono font-black text-[12.5px] text-slate-950 bg-transparent">
                                  ₹{tableSubTotal.toFixed(2)}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        {/* 5. Calculations layout styled EXACTLY like the sample on every page */}
                        {isLastPage && (
                          <div 
                            className="grid grid-cols-12 border-x border-b border-neutral-950 bg-transparent flex-shrink-0 z-10"
                            style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
                          >
                            
                            {/* Left Column words breakdown (col-7) divided into 2 parts */}
                            <div className="col-span-7 py-1.5 px-3 border-r border-neutral-950 text-[10px] uppercase font-bold grid grid-cols-12 gap-3 bg-transparent z-10">
                              
                              {/* Part 1: Amount in Words */}
                              <div className="col-span-7 flex flex-col justify-center space-y-2 pr-2 border-r border-dashed border-neutral-200">
                                <div className="space-y-0.5">
                                  <span className="text-slate-500 block text-[10px] tracking-wide leading-normal font-sans">Total GST (In Words) :</span>
                                  <span className="text-slate-950 font-black text-[12.5px] leading-tight font-mono whitespace-normal">
                                    {printCalculations.gstInWords}
                                  </span>
                                </div>

                                <div className="space-y-0.5 pt-1.5 border-t border-dashed border-neutral-200 font-sans">
                                  <span className="text-slate-500 block text-[10px] tracking-wide leading-normal">Bill Amount (In Words) :</span>
                                  <span className="text-slate-950 font-black text-[13px] leading-tight font-mono whitespace-normal">
                                    {printCalculations.grandTotalInWords}
                                  </span>
                                </div>
                              </div>

                              {/* Part 2: Bank Details */}
                              <div className="col-span-5 flex flex-col justify-center space-y-1 pl-1 font-sans">
                                <div className="text-slate-950 font-black text-[12px] tracking-wide uppercase mb-0.5">
                                  Bank Details :
                                </div>
                                <div className="whitespace-pre-line text-[10.5px] font-black text-slate-950 tracking-wide leading-tight">
                                  {config.companyBankDetails || "COSMOS BANK A/C NO. - 086100106538\nBRANCH - KARAD\nIFSC - COSB0000086"}
                                </div>
                              </div>

                            </div>

                            {/* Right Column numeric totals layout exact match (col-5) */}
                            <div className="col-span-5 text-[10px] uppercase font-bold text-slate-900 bg-transparent flex flex-col justify-between py-1 z-10">
                              <div className="px-3 py-0.5 flex justify-between items-center bg-transparent leading-normal">
                                <span className="text-slate-500 font-bold text-[9.5px]">Taxable Amount</span>
                                <span className="font-black text-slate-950 font-mono text-[10px]">
                                  ₹{printCalculations.taxableAmount.toFixed(2)}
                                </span>
                              </div>
                              <div className="px-3 py-0.5 flex justify-between items-center bg-transparent leading-normal">
                                <span className="text-slate-500 font-semibold text-[9.5px]">Central Tax</span>
                                <span className="font-extrabold text-[#171717] font-mono text-[9.5px]">
                                  ₹{printCalculations.cgst.toFixed(2)}
                                </span>
                              </div>
                              <div className="px-3 py-0.5 flex justify-between items-center bg-transparent leading-normal">
                                <span className="text-slate-500 font-semibold text-[9.5px]">State/UT Tax</span>
                                <span className="font-extrabold text-[#171717] font-mono text-[9.5px]">
                                  ₹{printCalculations.sgst.toFixed(2)}
                                </span>
                              </div>
                              <div className="px-3 pt-0.5 pb-2 flex justify-between items-center bg-transparent text-[10px] leading-normal">
                                <span className="text-slate-500 font-semibold text-[9.5px]">Round Off</span>
                                <span className="font-semibold text-slate-500 font-mono text-[9.5px]">
                                  ₹{printCalculations.roundOff.toFixed(2)}
                                </span>
                              </div>
                              <div className="py-1 px-3 flex justify-between items-center bg-neutral-100 text-[11px] font-black tracking-wide text-slate-950 border-t border-neutral-950 mt-auto">
                                <span>Grand Total</span>
                                <span className="font-mono text-[13px]">
                                  ₹{printCalculations.grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bottom footer and Terms section EXACTLY like the sample */}
                    <div className="space-y-1 pt-1 mt-auto flex-shrink-0 relative z-10">
                      
                      {/* Notice text row with integrated page number status */}
                      <div className="text-[10.5px] text-slate-600 font-bold font-mono pb-0 flex justify-end items-center h-4">
                        {productChunks.length > 1 && (
                          <span className="text-slate-500 font-bold text-[9.5px]">
                            Page {pageIndex + 1} of {productChunks.length}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-12 gap-3 pt-1 border-t border-dashed border-neutral-200">
                        
                        {/* Terms & Conditions left section (col-span-6) */}
                        <div className="col-span-6 bg-transparent text-[9px] font-medium text-slate-700 leading-tight font-sans z-10">
                          <div className="text-slate-950 font-extrabold text-[10px] tracking-wide uppercase mb-0.5">
                            Terms & Conditions :
                          </div>
                          <ol className="list-decimal pl-3.5 space-y-0.5 text-[8.5px]">
                            <li>Goods once sold will not be taken back.</li>
                            <li>Interest @18% p.a. will be levied if not paid within designated duration.</li>
                            <li>Our risk and responsibility ceases as soon as the goods leave our premises.</li>
                            <li>Subject to 'Karad' Jurisdiction only.</li>
                          </ol>
                        </div>

                        {/* Authorized Signature area right aligned (col-span-6) - shifted left and expanded */}
                        <div className="col-span-6 flex flex-col justify-between text-right p-1 h-36 bg-transparent border-l border-dashed border-neutral-200 relative overflow-hidden z-10">
                          <div className="text-[10px] font-extrabold text-slate-800 tracking-wide font-sans uppercase relative z-10">
                            For, &nbsp; <span className="text-[11.5px] font-black text-slate-950 underline decoration-dashed">{config.companyName || 'A S ENGINEERING WORK'}</span>
                          </div>
                          
                          {/* Brand/Company Stamp overlay */}
                          {config.companyStamp && (
                            <img 
                              src={config.companyStamp} 
                              alt="Stamp"
                              referrerPolicy="no-referrer"
                              className="absolute right-6 bottom-2 h-32 w-auto object-contain opacity-75 mix-blend-multiply pointer-events-none select-none z-0"
                            />
                          )}

                          {/* Signature container */}
                          <div className="flex flex-col items-end pr-5 select-none relative z-10">
                            {config.companySignature ? (
                              <img 
                                src={config.companySignature} 
                                alt="Signature"
                                referrerPolicy="no-referrer"
                                className="h-22 max-w-[210px] object-contain mix-blend-multiply"
                              />
                            ) : (
                              <div className="h-22"></div>
                            )}
                          </div>
                          
                          <div className="text-[10px] font-bold text-[#171717] pr-1 relative z-10">
                             (Authorised Signatory)
                          </div>
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </div>
      )}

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
            onSubmit={handleAddNewCustomerDetails}
            className="relative bg-white rounded-xl shadow-xl max-w-md w-full border border-slate-250/90 overflow-hidden transform transition-all p-5 space-y-4 animate-scale-in"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <User className="h-4 w-4 text-blue-600" />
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

      {/* Inline Quick Add New Product Preset Modal Dialog (Option 3 & 4) */}
      {showNewProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop overlay */}
          <div 
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => {
              setShowNewProductModal(false);
              setActiveRowIdForNewProduct(null);
            }}
          ></div>
          
          {/* Form Container */}
          <form 
            onSubmit={handleAddNewProductDetails}
            className="relative bg-white rounded-xl shadow-xl max-w-lg w-full border border-slate-250/90 overflow-hidden transform transition-all p-5 space-y-4 animate-scale-in"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-orange-500 shrink-0" />
                Add New Product Preset (Save to DB)
              </h3>
              <button 
                type="button" 
                onClick={() => {
                  setShowNewProductModal(false);
                  setActiveRowIdForNewProduct(null);
                }} 
                className="text-[10px] font-bold text-slate-400 hover:text-slate-600 uppercase font-mono cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Product Name / Description*</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. S.S. PIPE (304 GRADE)"
                    value={newProductForm.grade_name}
                    onChange={e => setNewProductForm(prev => ({ ...prev, grade_name: e.target.value }))}
                    className="w-full h-8 px-2.5 py-1 text-xs border border-slate-200 rounded bg-white text-slate-800 font-bold uppercase animate-fade-in"
                  />
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block truncate" title="Length (mm)">Length*</label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="300"
                    value={newProductForm.lengthMm || ''}
                    onChange={e => setNewProductForm(prev => ({ ...prev, lengthMm: parseInt(e.target.value) || 0 }))}
                    className="w-full h-8 px-1.5 py-1 text-xs border border-slate-200 rounded bg-white text-slate-800 font-mono text-center"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block truncate" title="Outer Diameter (mm)">OD (mm)*</label>
                  <input
                    type="number"
                    required
                    step={0.01}
                    min={0.1}
                    placeholder="98.0"
                    value={newProductForm.odMm || ''}
                    onChange={e => handleNewProdOdChange(parseFloat(e.target.value) || 0)}
                    className="w-full h-8 px-1.5 py-1 text-xs border border-slate-200 rounded bg-white text-slate-800 font-mono text-center"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block truncate" title="Thickness (mm)">Thick*</label>
                  <input
                    type="number"
                    required
                    step={0.1}
                    min={0.1}
                    placeholder="3.0"
                    value={newProductForm.thicknessMm || ''}
                    onChange={e => handleNewProdThicknessChange(parseFloat(e.target.value) || 0)}
                    className="w-full h-8 px-1.5 py-1 text-xs border border-slate-200 rounded bg-white text-slate-800 font-mono text-center"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block truncate" title="Inner Diameter (mm)">ID (mm)</label>
                  <input
                    type="number"
                    required
                    step={0.01}
                    placeholder="Auto"
                    value={newProductForm.idMm || ''}
                    onChange={e => setNewProductForm(prev => ({ ...prev, idMm: parseFloat(e.target.value) || 0 }))}
                    className="w-full h-8 px-1.5 py-1 text-xs border border-slate-200 rounded bg-slate-50 text-slate-700 font-mono text-center"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-sky-700 uppercase tracking-wider block truncate" title="Rate / mm (₹)">Rate / MM*</label>
                  <input
                    type="number"
                    required
                    step={0.0001}
                    min={0.0001}
                    placeholder="2.15"
                    value={newProductForm.rate || ''}
                    onChange={e => setNewProductForm(prev => ({ ...prev, rate: parseFloat(e.target.value) || 0 }))}
                    className="w-full h-8 px-1.5 py-1 text-xs border border-slate-200 rounded bg-white text-sky-700 font-mono font-bold text-center"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => {
                  setShowNewProductModal(false);
                  setActiveRowIdForNewProduct(null);
                }}
                className="px-3 py-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-[11px] font-bold text-white bg-blue-600 hover:bg-blue-500 rounded transition-all cursor-pointer shadow-xs"
              >
                Save Product Preset
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Hidden compilation wrapper for exporting 1 month of bills */}
      {isDownloadingMonth && (
        <div style={{ position: 'absolute', left: '-9999px', top: '-9999px', width: '210mm' }}>
          <div id={`compiled-month-${isDownloadingMonth}`} className="flex flex-col" style={{ gap: '0px' }}>
            {(() => {
              const [year, month1Indexed] = isDownloadingMonth.split('-').map(Number);
              const month = month1Indexed - 1; // Convert 1-indexed formatted month key back to 0-indexed JS Month
              const monthInvoices = invoices.filter(inv => {
                const date = parseDateString(inv.invoiceDate);
                return date && date.getFullYear() === year && date.getMonth() === month;
              }).sort((a, b) => {
                const numA = parseInt(a.invoiceNo) || 0;
                const numB = parseInt(b.invoiceNo) || 0;
                return numA - numB;
              });

              return monthInvoices.map((inv, invIdx) => {
                const invCalcs = getInvoiceCalculations(inv);
                const invChunks = getInvoiceProductChunks(inv);

                return invChunks.map((pageProducts, pageIndex) => {
                  const isLastPage = pageIndex === invChunks.length - 1;
                  const isAbsoluteLastPage = (invIdx === monthInvoices.length - 1) && (pageIndex === invChunks.length - 1);
                  const pageSubTotal = pageProducts.reduce((sum, p) => sum + ((p.lengthMm || 0) * p.rate * p.quantity), 0);
                  const tableSubTotal = isLastPage ? invCalcs.subTotal : pageSubTotal;
                  const subTotalLabel = isLastPage ? "Sub Total" : "Sub Total (Carried Over)";

                  return (
                    <div
                      key={`${inv.id}-${pageIndex}`}
                      className="print-page w-[210mm] h-[295.5mm] min-h-[295.5mm] max-h-[295.5mm] bg-white text-black pt-3 px-3 pb-6 font-sans relative flex flex-col justify-between overflow-hidden border-none shadow-none mx-0"
                      style={{ 
                        boxSizing: 'border-box', 
                        pageBreakAfter: isAbsoluteLastPage ? 'avoid' : 'always', 
                        breakAfter: isAbsoluteLastPage ? 'avoid' : 'page', 
                        breakInside: 'avoid', 
                        pageBreakInside: 'avoid' 
                      }}
                    >
                      {/* Centered Watermark Logo with ultra-low opacity */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 select-none overflow-hidden">
                        <img 
                          src={logoImg} 
                          alt="Watermark Logo" 
                          className="w-[145mm] h-auto opacity-[0.09] select-none pointer-events-none"
                          style={{ mixBlendMode: 'multiply' }}
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      {/* Top main bill wrapper */}
                      <div className="space-y-2 flex-1 flex flex-col min-h-0 relative z-10">
                        
                        {/* 1. Header Information styled EXACTLY like the sample with logo */}
                        <div className="border border-neutral-950 py-2 px-4 relative bg-transparent flex-shrink-0 z-10 min-h-[105px] flex items-center justify-center">
                          
                          {/* Company Logo placed precisely in the left area (red box position) */}
                          <div className="absolute left-[90px] top-[5px] w-[135px] h-[80px] flex items-center justify-center select-none pointer-events-none z-20">
                            <img 
                              src={logoImg} 
                              alt="AS Engineering Work Logo" 
                              className="w-full h-full object-contain"
                              referrerPolicy="no-referrer"
                            />
                          </div>

                          {/* Company Details */}
                          <div className="text-center space-y-0.5 w-full">
                            {/* Company Display Name */}
                            <div className="flex items-center justify-center">
                              <h1 className="text-2xl font-black tracking-widest text-[#111827] uppercase font-sans">
                                {config.companyName || 'A S ENGINEERING WORK'}
                              </h1>
                            </div>
                            
                            {/* Address and details */}
                            <p className="text-[10.5px] font-bold text-slate-700 uppercase leading-snug tracking-wide whitespace-pre-line">
                              {config.companyAddress || "31' MANGALWAR PETH, KARAD 415110. DIS- SATARA. MH.\n(WORK SHOPE AT JAKHINWADI.)"}
                            </p>
                            
                            {/* Phone */}
                            <p className="text-[10px] font-extrabold text-slate-600 uppercase tracking-widest">
                              Mob- {config.companyPhone || '9850444542'} {config.companyEmail ? `/ ${config.companyEmail}` : ''}
                            </p>

                            {/* GST Value display */}
                            <div className="mt-1 pt-0.5 border-t border-dashed border-neutral-200">
                              <p className="text-[12px] font-extrabold text-slate-900 leading-normal tracking-wider">
                                GSTIN &nbsp; <span className="text-slate-900 tracking-widest select-all font-mono uppercase">{config.companyGst || '27KOSPS1009PIZY'}</span>
                              </p>
                            </div>
                          </div>
                        </div>
   
                        {/* 2. Document Title Divider Bar styled EXACTLY like the sample */}
                        <div className="grid grid-cols-3 border border-neutral-950 py-1 px-4 font-sans font-extrabold uppercase text-[11px] tracking-wider text-slate-900 bg-neutral-100 text-center flex-shrink-0 z-10">
                          <div className="text-left font-bold text-[#171717]">Debit Memo</div>
                          <div className="text-center text-[12.5px] font-black tracking-wider">
                            <span className="border-b border-neutral-950 pb-[3px] px-2 inline-block">
                              Tax Invoice {invChunks.length > 1 ? `(Page ${pageIndex + 1} of ${invChunks.length})` : ''}
                            </span>
                          </div>
                          <div className="text-right font-bold text-[#171717]">Original</div>
                        </div>
   
                        {/* 3. Customer Block and Invoice Block grid styled EXACTLY like the sample */}
                        <div className="grid grid-cols-12 border border-neutral-950 bg-transparent flex-shrink-0 z-10">
                          
                          {/* Customer Information (col-7) */}
                          <div className="col-span-7 py-1.5 px-3 border-r border-neutral-950 flex flex-col justify-center bg-transparent space-y-0.5">
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide leading-normal">
                               M/s. :
                            </div>
                            <div className="text-[13px] font-black text-slate-950 uppercase font-sans leading-normal">
                              {inv.customerName}
                            </div>
                            <p className="text-[11px] font-bold text-slate-700 whitespace-pre-line leading-tight uppercase">
                              {inv.customerAddress || 'N/A'}
                            </p>
                            <div className="flex items-center space-x-1.5 text-[10px] font-bold uppercase leading-normal">
                              <span className="text-slate-500">GSTIN No. :</span>
                              <span className="font-extrabold text-slate-950 tracking-wider font-mono select-all text-[11px]">
                                {inv.customerGst || 'N/A'}
                              </span>
                            </div>
                          </div>
   
                          {/* Invoice Specs Block (col-5) */}
                          <div className="col-span-5 py-1.5 px-3 flex flex-col justify-center text-[10.5px] uppercase font-bold bg-transparent font-sans space-y-1">
                            <div className="flex justify-between items-center bg-transparent leading-normal">
                              <span>Invoice No.</span>
                              <span className="text-[11.5px] font-black text-slate-950 font-mono">
                                : &nbsp; {inv.invoiceNo}
                              </span>
                            </div>
                            <div className="flex justify-between items-center bg-transparent leading-normal">
                              <span>Date</span>
                              <span className="font-black text-[11.5px] text-slate-950 font-mono">
                                : &nbsp; {formatDateToDDMMYYYY(inv.invoiceDate)}
                              </span>
                            </div>
                            <div className="flex justify-between items-center bg-transparent leading-normal">
                              <span>Vehicle No.</span>
                              <span className="font-bold text-slate-950 font-mono tracking-wide text-right text-[11px]">
                                : &nbsp; {inv.vehicleNo || 'N/A'}
                              </span>
                            </div>
                            <div className="flex justify-between items-center bg-transparent leading-normal">
                              <span>E-Way Bill No.</span>
                              <span className="font-bold text-slate-950 font-mono tracking-wide text-right text-[11px]">
                                : &nbsp; {inv.ewayBillNo || 'N/A'}
                              </span>
                            </div>
                          </div>
                        </div>
   
                        {/* 4. Products Table + 5. Calculations layout unified box */}
                        <div className="flex-1 flex flex-col min-h-0 relative z-10">
                          {/* Products Table */}
                          <div className="border border-neutral-950 bg-transparent flex-1 min-h-[140px] flex flex-col">
                            <table className="w-full text-center border-collapse text-[11.5px] uppercase font-sans tbl-print h-full flex-1">
                              <thead>
                                <tr className="border-b border-neutral-950 text-slate-900 font-black tracking-wider text-[11px] bg-neutral-100">
                                  <th className="px-1 border-r border-neutral-950 w-[6%] text-center align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>SrNo</th>
                                  <th className="px-3 border-r border-neutral-950 w-[46%] text-left align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>Product Name</th>
                                  <th className="px-2 border-r border-neutral-950 w-[12%] text-center font-mono align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>HSN/SAC</th>
                                  <th className="px-2 border-r border-neutral-950 w-[10%] text-right font-mono align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>Qty</th>
                                  <th className="px-2 border-r border-neutral-950 w-[10%] text-right font-mono whitespace-nowrap align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>Rate</th>
                                  <th className="px-2 border-r border-neutral-950 w-[8%] text-center font-mono whitespace-nowrap align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>GST %</th>
                                  <th className="px-3 w-[12%] text-right font-black text-slate-950 align-middle" style={{ paddingTop: '8px', paddingBottom: '8px', lineHeight: '1.2' }}>Amount</th>
                                </tr>
                              </thead>
                              <tbody className="font-extrabold text-slate-900 h-full">
                                {pageProducts.map((row, idx) => (
                                  <tr key={row.id} className="invoice-tight-table-row hover:bg-slate-50/10 text-[11.5px]" style={{ height: '35px' }}>
                                    <td className="py-0.5 px-1 border-r border-neutral-950 text-center font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>
                                      {(pageIndex * 12) + idx + 1}
                                    </td>
                                    <td className="py-0.5 px-3 border-r border-neutral-950 text-left font-black uppercase align-middle" style={{ height: '35px' }}>
                                      <div className="inline-block leading-normal text-slate-950 text-[11.5px] tracking-wide">
                                        <span className="font-extrabold">{row.productName}</span>
                                      </div>
                                    </td>
                                    <td className="py-0.5 px-2 border-r border-neutral-950 text-center font-mono font-semibold leading-normal text-slate-800 align-middle" style={{ height: '35px' }}>
                                      {row.hsnCode || '73064000'}
                                    </td>
                                    <td className="py-0.5 px-2 border-r border-neutral-950 text-right font-mono font-semibold leading-normal align-middle" style={{ height: '35px' }}>
                                      {row.quantity.toFixed(2)}
                                    </td>
                                    <td className="py-0.5 px-2 border-r border-neutral-950 text-right font-mono font-semibold leading-normal align-middle" style={{ height: '35px' }}>
                                      {parseFloat(((row.lengthMm || 0) * row.rate).toFixed(4))}
                                    </td>
                                    <td className="py-0.5 px-2 border-r border-neutral-950 text-center font-mono font-semibold leading-normal text-slate-800 align-middle" style={{ height: '35px' }}>
                                      {row.gstPercent.toFixed(2)}
                                    </td>
                                    <td className="py-0.5 px-3 text-right font-mono font-black leading-normal text-slate-950 align-middle" style={{ height: '35px' }}>
                                      {((row.lengthMm || 0) * row.rate * row.quantity).toFixed(2)}
                                    </td>
                                  </tr>
                                ))}
                                
                                {/* Filler rows to ensure exactly 12 total rows per page for a constant, elegant row height */}
                                {Array.from({ length: 12 - pageProducts.length }).map((_, idx) => (
                                  <tr key={`filler-${idx}`} className="invoice-tight-table-row text-[11.5px]" style={{ height: '35px' }}>
                                    <td className="py-0.5 px-1 border-r border-neutral-950 text-center font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                    <td className="py-0.5 px-3 border-r border-neutral-950 text-left font-bold uppercase align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                    <td className="py-0.5 px-2 border-r border-neutral-950 text-center font-mono font-bold leading-normal text-slate-700 align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                    <td className="py-0.5 px-2 border-r border-neutral-950 text-right font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                    <td className="py-0.5 px-2 border-r border-neutral-950 text-right font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                    <td className="py-0.5 px-2 border-r border-neutral-950 text-center font-mono font-bold leading-normal align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                    <td className="py-0.5 px-3 text-right font-mono font-black leading-normal text-slate-950 align-middle" style={{ height: '35px' }}>&nbsp;</td>
                                  </tr>
                                ))}
                                
                                {/* Subtotal row spanning clean GSTIN and Sub Total exactly like the screenshot */}
                                <tr className="border-t border-neutral-950 font-black text-slate-950 bg-neutral-50/10">
                                  <td colSpan={3} className="py-1 px-3 border-r border-neutral-950 text-left uppercase text-[11.5px] font-black" style={{ height: '24px' }}>
                                    GSTIN No. : &nbsp; <span className="font-extrabold select-all tracking-wider font-mono text-slate-950">{config.companyGst || '27KOSPS1009PIZY'}</span>
                                  </td>
                                  <td colSpan={3} className="py-1 px-3 border-r border-neutral-950 text-right uppercase text-[11.5px] font-black">
                                    {subTotalLabel}
                                  </td>
                                  <td className="py-1 px-3 text-right font-mono font-black text-[12.5px] text-slate-950 bg-transparent">
                                    ₹{tableSubTotal.toFixed(2)}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
 
                          {/* 5. Calculations layout styled EXACTLY like the sample on every page */}
                          {isLastPage && (
                            <div 
                              className="grid grid-cols-12 border-x border-b border-neutral-950 bg-transparent flex-shrink-0 z-10"
                              style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
                            >
                              
                              {/* Left Column words breakdown (col-7) divided into 2 parts */}
                              <div className="col-span-7 py-1.5 px-3 border-r border-neutral-950 text-[10px] uppercase font-bold grid grid-cols-12 gap-3 bg-transparent z-10">
                                
                                {/* Part 1: Amount in Words */}
                                <div className="col-span-7 flex flex-col justify-center space-y-2 pr-2 border-r border-dashed border-neutral-200">
                                  <div className="space-y-0.5">
                                    <span className="text-slate-500 block text-[10px] tracking-wide leading-normal font-sans">Total GST (In Words) :</span>
                                    <span className="text-slate-950 font-black text-[12.5px] leading-tight font-mono whitespace-normal">
                                      {invCalcs.gstInWords}
                                    </span>
                                  </div>

                                  <div className="space-y-0.5 pt-1.5 border-t border-dashed border-neutral-200 font-sans">
                                    <span className="text-slate-500 block text-[10px] tracking-wide leading-normal">Bill Amount (In Words) :</span>
                                    <span className="text-slate-950 font-black text-[13px] leading-tight font-mono whitespace-normal">
                                      {invCalcs.grandTotalInWords}
                                    </span>
                                  </div>
                                </div>

                                {/* Part 2: Bank Details */}
                                <div className="col-span-5 flex flex-col justify-center space-y-1 pl-1 font-sans">
                                  <div className="text-slate-950 font-black text-[12px] tracking-wide uppercase mb-0.5">
                                    Bank Details :
                                  </div>
                                  <div className="whitespace-pre-line text-[10.5px] font-black text-slate-950 tracking-wide leading-tight">
                                    {config.companyBankDetails || "COSMOS BANK A/C NO. - 086100106538\nBRANCH - KARAD\nIFSC - COSB0000086"}
                                  </div>
                                </div>

                              </div>

                              {/* Right Column numeric totals layout exact match (col-5) */}
                              <div className="col-span-5 text-[10px] uppercase font-bold text-slate-900 bg-transparent flex flex-col justify-between py-1 z-10">
                                <div className="px-3 py-0.5 flex justify-between items-center bg-transparent leading-normal">
                                  <span className="text-slate-500 font-bold text-[9.5px]">Taxable Amount</span>
                                  <span className="font-black text-slate-950 font-mono text-[10px]">
                                    ₹{invCalcs.taxableAmount.toFixed(2)}
                                  </span>
                                </div>
                                <div className="px-3 py-0.5 flex justify-between items-center bg-transparent leading-normal">
                                  <span className="text-slate-500 font-semibold text-[9.5px]">Central Tax</span>
                                  <span className="font-extrabold text-[#171717] font-mono text-[9.5px]">
                                    ₹{invCalcs.cgst.toFixed(2)}
                                  </span>
                                </div>
                                <div className="px-3 py-0.5 flex justify-between items-center bg-transparent leading-normal">
                                  <span className="text-slate-500 font-semibold text-[9.5px]">State/UT Tax</span>
                                  <span className="font-extrabold text-[#171717] font-mono text-[9.5px]">
                                    ₹{invCalcs.sgst.toFixed(2)}
                                  </span>
                                </div>
                                <div className="px-3 pt-0.5 pb-2 flex justify-between items-center bg-transparent text-[10px] leading-normal">
                                  <span className="text-slate-500 font-semibold text-[9.5px]">Round Off</span>
                                  <span className="font-semibold text-slate-500 font-mono text-[9.5px]">
                                    ₹{invCalcs.roundOff.toFixed(2)}
                                  </span>
                                </div>
                                <div className="py-1 px-3 flex justify-between items-center bg-neutral-100 text-[11px] font-black tracking-wide text-slate-950 border-t border-neutral-950 mt-auto">
                                  <span>Grand Total</span>
                                  <span className="font-mono text-[13px]">
                                    ₹{invCalcs.grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bottom footer and Terms section EXACTLY like the sample */}
                      <div className="space-y-1 pt-1 mt-auto flex-shrink-0 relative z-10">
                        
                        {/* Notice text row with integrated page number status */}
                        <div className="text-[10.5px] text-slate-600 font-bold font-mono pb-0 flex justify-end items-center h-4">
                          {invChunks.length > 1 && (
                            <span className="text-slate-500 font-bold text-[9.5px]">
                              Page {pageIndex + 1} of {invChunks.length}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-12 gap-3 pt-1 border-t border-dashed border-neutral-200">
                          
                          {/* Terms & Conditions left section (col-span-6) */}
                          <div className="col-span-6 bg-transparent text-[9px] font-medium text-slate-700 leading-tight font-sans z-10">
                            <div className="text-slate-950 font-extrabold text-[10px] tracking-wide uppercase mb-0.5">
                              Terms & Conditions :
                            </div>
                            <ol className="list-decimal pl-3.5 space-y-0.5 text-[8.5px]">
                              <li>Goods once sold will not be taken back.</li>
                              <li>Interest @18% p.a. will be levied if not paid within designated duration.</li>
                              <li>Our risk and responsibility ceases as soon as the goods leave our premises.</li>
                              <li>Subject to 'Karad' Jurisdiction only.</li>
                            </ol>
                          </div>

                          {/* Authorized Signature area right aligned (col-span-6) - shifted left and expanded */}
                          <div className="col-span-6 flex flex-col justify-between text-right p-1 h-36 bg-transparent border-l border-dashed border-neutral-200 relative overflow-hidden z-10">
                            <div className="text-[10px] font-extrabold text-slate-800 tracking-wide font-sans uppercase relative z-10">
                              For, &nbsp; <span className="text-[11.5px] font-black text-slate-950 underline decoration-dashed">{config.companyName || 'A S ENGINEERING WORK'}</span>
                            </div>
                            
                            {/* Brand/Company Stamp overlay */}
                            {config.companyStamp && (
                              <img 
                                src={config.companyStamp} 
                                alt="Stamp"
                                referrerPolicy="no-referrer"
                                className="absolute right-6 bottom-2 h-32 w-auto object-contain opacity-75 mix-blend-multiply pointer-events-none select-none z-0"
                              />
                            )}

                            {/* Signature container */}
                            <div className="flex flex-col items-end pr-5 select-none relative z-10">
                              {config.companySignature ? (
                                <img 
                                  src={config.companySignature} 
                                  alt="Signature"
                                  referrerPolicy="no-referrer"
                                  className="h-22 max-w-[210px] object-contain mix-blend-multiply"
                                />
                              ) : (
                                <div className="h-22"></div>
                              )}
                            </div>
                            
                            <div className="text-[10px] font-bold text-[#171717] pr-1 relative z-10">
                               (Authorised Signatory)
                            </div>
                          </div>
                        </div>
                      </div>

                    </div>
                  );
                });
              });
            })()}
          </div>
        </div>
      )}

    </div>
  );
}
