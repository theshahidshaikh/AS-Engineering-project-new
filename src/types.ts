export type UserRole = 'admin' | 'operator';

export interface Material {
  id: string;
  grade_name: string;
  rate_per_kg: number;
  description: string;
  status: 'active' | 'inactive';
  created_at: string;
  lengthMm?: number;
  idMm?: number;
  odMm?: number;
  thicknessMm?: number;
  rate?: number;
}

export interface Pipe {
  id: string;
  outer_diameter_mm: number;
  thickness_mm: number;
  weight_per_meter: number;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface LabourProcess {
  id: string;
  process_name: string;
  cost_per_kg: number;
  display_order: number;
}

export interface Customer {
  id: string;
  customer_name: string;
  address: string;
  gst_number: string;
  phone: string;
  email: string;
  created_at: string;
}

// Active processes list within a quotation to support overrides or snapshots
export interface QuoteLabourProcess {
  id: string;
  process_name: string;
  cost_per_kg: number;
}

export interface Quotation {
  id: string;
  quote_no: string;
  customer_id: string;
  customer_name: string;
  customer_address: string;
  customer_gst: string;
  date: string;
  drg_no: string;
  rev_no: string;
  description: string;
  
  // Product specs entered
  outer_diameter: number;
  thickness: number;
  length_mm: number;
  material_grade_id: string;
  material_grade_name: string;
  rm_rate_per_kg: number;
  wastage_percent: number;
  rejection_percent: number;
  overhead_charges: number;
  packing_charges: number;
  profit_percent: number;

  // Dynamically calculated outputs
  weight_per_meter: number;
  net_rm_cost: number;
  labour_cost_per_kg: number;
  rejection_cost: number;
  base_cost: number;
  profit_amount: number;
  total_per_kg_rate: number;
  final_rate_per_kg: number;
  rate_per_meter: number;
  rate_per_mm: number;
  final_pipe_price: number;
  labour_cost_per_pipe: number;

  // Snapshot of active steps
  labour_processes: QuoteLabourProcess[];
  created_at: string;
}

export interface InvoiceProductRow {
  id: string;
  productName: string;
  lengthMm: number;
  idMm: number;
  odMm: number;
  thicknessMm: number;
  quantity: number;
  rate: number;
  gstPercent: number;
  hsnCode?: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  vehicleNo: string;
  ewayBillNo: string;
  customerName: string;
  customerAddress: string;
  customerGst: string;
  products: InvoiceProductRow[];
  created_at: string;
  isDeleted?: boolean;
  deletedAt?: string;
}

export interface FormulaConfig {
  rejectionOnRMOnly: boolean; // if true, rejection_cost = net_rm_cost * rejection_percent / 100. If false, rejection_cost = (net_rm_cost + labour_cost_per_kg) * rejection_percent / 100
  roundingMethod: 'round' | 'ceil' | 'floor' | 'none'; // how to round final_rate_per_kg
  overheadOnRMSum: boolean; // if true, add overhead after RM sum
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyGst: string;
  companyBankDetails: string;
  companySignature?: string; // base64 representation of digital signature
  companyStamp?: string;     // base64 representation of company stamp/seal
}
