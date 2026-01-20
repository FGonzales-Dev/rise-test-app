/**
 * CLABE (Clave Bancaria Estandarizada) Validator
 * Mexican 18-digit standardized bank account number
 * 
 * Format: BBB-PPP-CCCCCCCCCCC-D
 * - BBB: 3-digit bank code
 * - PPP: 3-digit branch code (plaza)
 * - CCCCCCCCCCC: 11-digit account number
 * - D: 1-digit check digit
 */

// Major Mexican bank codes
export const MEXICAN_BANK_CODES: Record<string, string> = {
  "002": "Banamex",
  "012": "BBVA México",
  "014": "Santander",
  "021": "HSBC",
  "030": "Bajío",
  "032": "IXE",
  "036": "Inbursa",
  "037": "Interacciones",
  "042": "Mifel",
  "044": "Scotiabank",
  "058": "Banregio",
  "059": "Invex",
  "060": "Bansi",
  "062": "Afirme",
  "072": "Banorte",
  "102": "Accendo",
  "106": "Bank of America",
  "108": "Mufg",
  "110": "JP Morgan",
  "112": "Bmonex",
  "113": "Ve por Más",
  "124": "Autofin",
  "126": "Azteca",
  "127": "Bankaool",
  "128": "Consubanco",
  "129": "Banco Famsa",
  "130": "Multiva",
  "131": "Actinver",
  "132": "Bancoppel",
  "133": "ABC Capital",
  "134": "Cibanco",
  "135": "Finterra",
  "136": "BanCrea",
  "137": "Intercam",
  "138": "Banco Base",
  "139": "Bansefi",
  "140": "STP",
  "141": "Forjadores",
  "143": "Inmobiliario Mexicano",
  "145": "Dondé",
  "147": "PAGATODO",
  "156": "Sabadell",
  "166": "Banco S3",
  "168": "HIPOTECARIA FEDERAL",
  "600": "Monexcb",
  "601": "GBM",
  "602": "Masari",
  "605": "Value",
  "606": "CB Base",
  "608": "Vector",
  "616": "Finamex",
  "617": "Valmex",
  "620": "Profuturo",
  "630": "CB Intercam",
  "638": "CB Actinver",
  "646": "STP (Sistema de Transferencias y Pagos)",
  "652": "INDEVAL",
  "659": "ASP INTEGRA OPC",
  "670": "LIBERTAD",
  "677": "CAJA POP MEXICA",
  "680": "CRISTOBAL COLON",
  "683": "CAJA TELEFONIST",
  "684": "TRANSFER",
  "685": "FONDO (FIRA)",
  "686": "UNAGRA",
  "689": "FONACOT",
  "722": "Mercado Pago",
  "901": "CoDi Valida",
  "902": "Indeval",
  "999": "N/A",
};

// Weighting factors for CLABE check digit calculation
const CLABE_WEIGHTS = [3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7];

/**
 * Validate a Mexican CLABE number
 */
export function validateCLABE(clabe: string): {
  valid: boolean;
  errors: string[];
  bankCode?: string;
  bankName?: string;
  branchCode?: string;
  accountNumber?: string;
} {
  const errors: string[] = [];
  
  // Remove any spaces or dashes
  const cleanClabe = clabe.replace(/[\s-]/g, "");
  
  // Check length
  if (cleanClabe.length !== 18) {
    errors.push(`CLABE must be exactly 18 digits (got ${cleanClabe.length})`);
    return { valid: false, errors };
  }
  
  // Check if all characters are digits
  if (!/^\d+$/.test(cleanClabe)) {
    errors.push("CLABE must contain only digits");
    return { valid: false, errors };
  }
  
  // Extract components
  const bankCode = cleanClabe.substring(0, 3);
  const branchCode = cleanClabe.substring(3, 6);
  const accountNumber = cleanClabe.substring(6, 17);
  const checkDigit = parseInt(cleanClabe.charAt(17), 10);
  
  // Validate bank code
  const bankName = MEXICAN_BANK_CODES[bankCode];
  if (!bankName) {
    errors.push(`Unknown bank code: ${bankCode}`);
    // Don't return early - still validate check digit
  }
  
  // Calculate check digit
  const calculatedCheckDigit = calculateCLABECheckDigit(cleanClabe.substring(0, 17));
  
  if (checkDigit !== calculatedCheckDigit) {
    errors.push(`Invalid check digit: expected ${calculatedCheckDigit}, got ${checkDigit}`);
  }
  
  return {
    valid: errors.length === 0,
    errors,
    bankCode,
    bankName,
    branchCode,
    accountNumber,
  };
}

/**
 * Calculate CLABE check digit using modulo 10 algorithm
 */
function calculateCLABECheckDigit(clabeWithoutCheck: string): number {
  let sum = 0;
  
  for (let i = 0; i < 17; i++) {
    const digit = parseInt(clabeWithoutCheck.charAt(i), 10);
    const weighted = (digit * CLABE_WEIGHTS[i]) % 10;
    sum += weighted;
  }
  
  const checkDigit = (10 - (sum % 10)) % 10;
  return checkDigit;
}

/**
 * Format CLABE for display (XXX-XXX-XXXXXXXXXXX-X)
 */
export function formatCLABE(clabe: string): string {
  const clean = clabe.replace(/[\s-]/g, "");
  if (clean.length !== 18) return clabe;
  
  return `${clean.substring(0, 3)}-${clean.substring(3, 6)}-${clean.substring(6, 17)}-${clean.charAt(17)}`;
}

/**
 * Get bank name from CLABE
 */
export function getBankFromCLABE(clabe: string): string | null {
  const clean = clabe.replace(/[\s-]/g, "");
  if (clean.length < 3) return null;
  
  const bankCode = clean.substring(0, 3);
  return MEXICAN_BANK_CODES[bankCode] || null;
}

/**
 * Mask CLABE for display (show first 3 and last 4 digits)
 */
export function maskCLABE(clabe: string): string {
  const clean = clabe.replace(/[\s-]/g, "");
  if (clean.length !== 18) return clabe;
  
  return `${clean.substring(0, 3)}${"*".repeat(11)}${clean.substring(14)}`;
}
