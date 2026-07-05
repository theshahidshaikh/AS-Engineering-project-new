import { QuoteLabourProcess, FormulaConfig } from '../types';

export interface CalculationInputs {
  rm_rate_per_kg: number;
  wastage_percent?: number;
  rejection_percent: number;
  overhead_charges: number;
  packing_charges: number;
  profit_amount: number; // let user input profit amount directly
  length_mm: number;
  outer_diameter: number;
  thickness: number;
  cost_per_meter: number; // let user input cost per meter directly
  labour_processes: QuoteLabourProcess[];
}

export interface CalculationOutputs {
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
  pipe_weight: number;
  labour_cost_per_pipe: number;
  suggested_cost_per_meter: number;
  weight_per_meter: number;
}

export function calculateQuotation(
  inputs: CalculationInputs,
  config: FormulaConfig
): CalculationOutputs {
  const {
    rm_rate_per_kg,
    rejection_percent,
    overhead_charges,
    packing_charges,
    profit_amount: input_profit_amount,
    length_mm,
    outer_diameter,
    thickness,
    cost_per_meter,
    labour_processes,
  } = inputs;

  // Step 1: Automatic calculation of weight_per_meter from OD and Thickness
  // Formula: (OD - Thickness) * Thickness * 0.02491
  const calculated_wpm = (outer_diameter - thickness) * thickness * 0.02491;
  const weight_per_meter = Math.round(calculated_wpm * 1000) / 1000;

  // Step 2: Net RM Cost
  // "dont add wastage" -> wastage is completely removed, net_rm_cost is strictly current RM rate/kg
  const net_rm_cost = rm_rate_per_kg;

  // Step 3: Labour Cost Per KG
  const labour_cost_per_kg = labour_processes.reduce((sum, p) => sum + p.cost_per_kg, 0);

  // Step 4: Rejection Cost
  const rejection_cost = config.rejectionOnRMOnly
    ? net_rm_cost * (rejection_percent / 100)
    : (net_rm_cost + labour_cost_per_kg) * (rejection_percent / 100);

  // Step 5: Base Cost
  // Base Cost = Net RM Cost + Labour Cost + Overhead + Packing + Rejection Cost
  const base_cost = net_rm_cost + labour_cost_per_kg + overhead_charges + packing_charges + rejection_cost;

  // Step 6: Profit Amount
  // "dont calculate profit let user input amount not percantage"
  const profit_amount = input_profit_amount;

  // Step 7: Total Per KG Rate
  const total_per_kg_rate = base_cost + profit_amount;

  // Step 8: Suggested Rounded Per KG Rate
  let final_rate_per_kg_suggested = total_per_kg_rate;
  if (config.roundingMethod === 'round') {
    final_rate_per_kg_suggested = Math.round(total_per_kg_rate);
  } else if (config.roundingMethod === 'ceil') {
    final_rate_per_kg_suggested = Math.ceil(total_per_kg_rate);
  } else if (config.roundingMethod === 'floor') {
    final_rate_per_kg_suggested = Math.floor(total_per_kg_rate);
  } else if (config.roundingMethod === 'none') {
    final_rate_per_kg_suggested = Math.round(total_per_kg_rate * 100) / 100;
  }

  // Step 9: Suggested Cost Per Meter
  const suggested_cost_per_meter = final_rate_per_kg_suggested * weight_per_meter;

  // Step 10: Actual active Rate per Meter (User entered Cost Per Meter)
  const rate_per_meter = cost_per_meter;

  // Step 11: Derived Final Rate per KG (based on actual user entered cost per meter)
  const derived_rate_per_kg = weight_per_meter > 0 ? rate_per_meter / weight_per_meter : final_rate_per_kg_suggested;
  const is_very_close = Math.abs(derived_rate_per_kg - final_rate_per_kg_suggested) < 1.0;
  const final_rate_per_kg = (weight_per_meter > 0 && !is_very_close)
    ? Math.round(derived_rate_per_kg * 100) / 100
    : final_rate_per_kg_suggested;

  // Step 12: Rate Per MM
  const rate_per_mm = rate_per_meter / 1000;

  // Step 13: Final Pipe Price
  const final_pipe_price = Math.round(rate_per_mm * length_mm * 100) / 100;

  // Step 14: Actual pipe weight
  const pipe_weight = Math.round(((weight_per_meter * length_mm) / 1000) * 1000) / 1000;

  // Step 15: Labour cost per pipe
  // "NOW FOR FINAL RATE PER LABOUR MAKE KG PER PIPE TO CONSTANT OF 1.14 ONLY FOR THAT"
  const labour_cost_per_pipe = Math.round(labour_cost_per_kg * 1.14 * 100) / 100;

  return {
    net_rm_cost: Math.round(net_rm_cost * 100) / 100,
    labour_cost_per_kg,
    rejection_cost: Math.round(rejection_cost * 100) / 100,
    base_cost: Math.round(base_cost * 100) / 100,
    profit_amount: Math.round(profit_amount * 100) / 100,
    total_per_kg_rate: Math.round(total_per_kg_rate * 100) / 100,
    final_rate_per_kg,
    rate_per_meter: Math.round(rate_per_meter * 100) / 100,
    rate_per_mm: Math.round(rate_per_mm * 10000) / 10000, // 4 decimal precision
    final_pipe_price,
    pipe_weight,
    labour_cost_per_pipe,
    suggested_cost_per_meter: Math.round(suggested_cost_per_meter * 100) / 100,
    weight_per_meter,
  };
}

export function formatDateToDDMMYYYY(dateStr: string): string {
  if (!dateStr) return '';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) {
    return dateStr;
  }
  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    }
  } catch (e) {}
  return dateStr;
}

export const GST_STATE_CODES: { [key: string]: string } = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman & Diu',
  '26': 'Dadra & Nagar Haveli',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh (New)',
  '38': 'Ladakh',
  '97': 'Other Territory',
};

export interface GSTValidationResult {
  isValid: boolean;
  message: string;
  stateName?: string;
  pan?: string;
}

export function validateGSTIN(gst: string | undefined): GSTValidationResult {
  const cleanGst = (gst || '').trim().toUpperCase();
  if (!cleanGst) {
    return { isValid: false, message: 'GSTIN Registration ID is empty' };
  }
  if (cleanGst.length !== 15) {
    return { isValid: false, message: `GSTIN must be exactly 15 characters (currently ${cleanGst.length}/15)` };
  }

  // General GSTIN structural expression check
  const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  if (!gstRegex.test(cleanGst)) {
    return { isValid: false, message: 'Structure mismatch. Format: 2-digit State + 10-char PAN + 1 Entity + "Z" + 1 Check Digit' };
  }

  // Decode State
  const stateCode = cleanGst.substring(0, 2);
  const stateName = GST_STATE_CODES[stateCode];
  if (!stateName) {
    return { isValid: false, message: `Unknown State code "${stateCode}". Must be inside valid India code registries (01-38, 97)` };
  }

  const pan = cleanGst.substring(2, 12);

  // Luhn checksum Modulo 36 algorithm
  const charSet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const char = cleanGst[i];
    const val = charSet.indexOf(char);
    if (val === -1) {
      return { isValid: false, message: `Invalid character "${char}" recognized inside ID`, stateName, pan };
    }
    const weight = (i % 2 === 0) ? 1 : 2;
    const factor = val * weight;
    const digitSum = Math.floor(factor / 36) + (factor % 36);
    sum += digitSum;
  }

  const remainder = sum % 36;
  const checkValueIdx = (36 - remainder) % 36;
  const expectedCheckDigit = charSet[checkValueIdx];
  const enteredCheckDigit = cleanGst[14];

  if (enteredCheckDigit !== expectedCheckDigit) {
    return { 
      isValid: false, 
      message: `Invalid checksum! Standard check digit expects "${expectedCheckDigit}" (entered "${enteredCheckDigit}")`, 
      stateName, 
      pan 
    };
  }

  return { isValid: true, message: `Perfect matches! ${stateName} registration`, stateName, pan };
}


