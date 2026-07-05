import { Material, Pipe, LabourProcess, Customer, FormulaConfig, Quotation, InvoiceRecord } from '../types';

export const DEFAULT_MATERIALS: Material[] = [
  {
    id: 'mat_1',
    grade_name: 'JINDAL 304',
    rate_per_kg: 230,
    description: 'High quality SS304 grade steel from Jindal',
    status: 'active',
    created_at: '2026-04-30T10:00:00Z',
  },
  {
    id: 'mat_2',
    grade_name: 'JINDAL 202 J4',
    rate_per_kg: 160,
    description: 'Chromium-Manganese stainless steel grade J4',
    status: 'active',
    created_at: '2026-04-30T10:00:00Z',
  },
  {
    id: 'mat_3',
    grade_name: 'SS316',
    rate_per_kg: 320,
    description: 'Marine grade stainless steel with high corrosion resistance',
    status: 'active',
    created_at: '2026-04-30T10:00:00Z',
  }
];

export const DEFAULT_PIPES: Pipe[] = [
  {
    id: 'pipe_1',
    outer_diameter_mm: 92,
    thickness_mm: 1.8,
    weight_per_meter: 4.36,
    status: 'active',
    created_at: '2026-04-30T10:00:00Z',
  },
  {
    id: 'pipe_2',
    outer_diameter_mm: 92,
    thickness_mm: 1.5,
    weight_per_meter: 3.40,
    status: 'active',
    created_at: '2026-04-30T10:00:00Z',
  },
  {
    id: 'pipe_3',
    outer_diameter_mm: 50,
    thickness_mm: 1.5,
    weight_per_meter: 1.82,
    status: 'active',
    created_at: '2026-04-30T10:00:00Z',
  }
];

export const DEFAULT_LABOUR_PROCESSES: LabourProcess[] = [
  { id: 'lp_1', process_name: 'Shearing', cost_per_kg: 10, display_order: 1 },
  { id: 'lp_2', process_name: 'Bending', cost_per_kg: 4, display_order: 2 },
  { id: 'lp_3', process_name: 'Steaching', cost_per_kg: 5, display_order: 3 },
  { id: 'lp_4', process_name: 'Welding', cost_per_kg: 7, display_order: 4 },
  { id: 'lp_5', process_name: 'Weld Press', cost_per_kg: 4, display_order: 5 },
  { id: 'lp_6', process_name: 'Lap Wheel Rub', cost_per_kg: 3, display_order: 6 },
  { id: 'lp_7', process_name: 'Rough Machining', cost_per_kg: 5, display_order: 7 },
  { id: 'lp_8', process_name: 'Rolling', cost_per_kg: 5, display_order: 8 },
  { id: 'lp_9', process_name: 'Final Machining', cost_per_kg: 7, display_order: 9 },
  { id: 'lp_10', process_name: 'Ovality', cost_per_kg: 12, display_order: 10 },
  { id: 'lp_11', process_name: 'Buffing', cost_per_kg: 15, display_order: 11 },
  { id: 'lp_12', process_name: 'Inspection And Packing', cost_per_kg: 3, display_order: 12 },
];

export const DEFAULT_CUSTOMERS: Customer[] = [];

const btoaSafe = (str: string) => {
  try {
    if (typeof window !== 'undefined' && window.btoa) {
      return window.btoa(unescape(encodeURIComponent(str)));
    }
  } catch (e) {
    console.warn("btoaSafe encoding warning:", e);
  }
  return typeof Buffer !== 'undefined' ? Buffer.from(str, 'utf-8').toString('base64') : '';
};

const STAMP_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <circle cx="100" cy="100" r="95" fill="none" stroke="#4a0e8f" stroke-width="4"/>
  <circle cx="100" cy="100" r="88" fill="none" stroke="#4a0e8f" stroke-width="1.8"/>
  <circle cx="100" cy="100" r="62" fill="none" stroke="#4a0e8f" stroke-width="1.8"/>
  <path id="textPathTop" d="M 22 100 A 78 78 0 1 1 178 100" fill="none"/>
  <path id="textPathBottom" d="M 22 100 A 78 78 0 0 0 178 100" fill="none"/>
  <text fill="#4a0e8f" font-family="'Inter', sans-serif" font-weight="950" font-size="12" letter-spacing="1">
    <textPath href="#textPathTop" startOffset="50%" textAnchor="middle">A. S. ENGINEERING WORK</textPath>
  </text>
  <text fill="#4a0e8f" font-family="'Inter', sans-serif" font-weight="950" font-size="11.5" letter-spacing="1.2">
    <textPath href="#textPathBottom" startOffset="50%" textAnchor="middle">* MALKAPUR-KARAD *</textPath>
  </text>
</svg>`;

const SIGNATURE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180">
  <path d="M 45 120 C 30 135 15 115 35 95 C 60 65 120 15 95 55 C 75 87 55 135 65 140 C 85 150 100 90 120 65 C 132 50 142 62 133 85 C 125 107 137 107 153 77 C 165 47 175 57 167 85 C 159 107 171 107 180 85 C 188 65 193 67 189 80 C 185 95 193 95 201 77 C 209 57 217 61 211 80 C 205 95 213 95 221 77 C 229 57 237 61 229 85 Q 210 110 245 80" fill="none" stroke="#000000" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 80 160 C 115 148 195 133 300 128" fill="none" stroke="#000000" stroke-width="3.5" stroke-linecap="round"/>
</svg>`;

export const DEFAULT_FORMULA_CONFIG: FormulaConfig = {
  rejectionOnRMOnly: false,
  roundingMethod: 'round',
  overheadOnRMSum: false,
  companyName: 'A S ENGINEERING WORK',
  companyAddress: 'JAKHINWADI 415539 TAL KARAD, DIS. SATARA, MH, INDIA',
  companyPhone: '9850444542',
  companyEmail: 'asengineeringwork1@gmail.com',
  companyGst: '27KOSPS1009P1ZY',
  companyBankDetails: 'COSMOS BANK A/C NO. - 086100106538\nBRANCH - KARAD\nIFSC - COSB0000086',
  companySignature: 'data:image/svg+xml;base64,' + btoaSafe(SIGNATURE_SVG),
  companyStamp: 'data:image/svg+xml;base64,' + btoaSafe(STAMP_SVG),
};

export const DEFAULT_QUOTATIONS: Quotation[] = [];

export const DEFAULT_INVOICES: InvoiceRecord[] = [];
