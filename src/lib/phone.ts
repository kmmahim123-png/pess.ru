/**
 * Bangladesh Mobile Number Normalization Utilities
 * Supports Bengali digits (০-৯), +8801XXXXXXXXX, 8801XXXXXXXXX, 01XXXXXXXXX, 1XXXXXXXXX
 */

const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";

export function bengaliToEnglishDigits(input: string = ""): string {
  return String(input).replace(/[০-৯]/g, (d) =>
    String(BENGALI_DIGITS.indexOf(d))
  );
}

/**
 * Normalizes any BD phone format to canonical 11-digit local format: 01XXXXXXXXX
 * Used as unique key in PostgreSQL User & OtpVerification tables.
 */
export function normalizeBdPhoneLocal(phone: string = ""): string {
  const digits = bengaliToEnglishDigits(phone).replace(/\D/g, "");
  if (digits.startsWith("8801") && digits.length === 13) {
    return digits.slice(2); // 01XXXXXXXXX
  }
  if (digits.startsWith("01") && digits.length === 11) {
    return digits;
  }
  if (digits.startsWith("1") && digits.length === 10) {
    return `0${digits}`;
  }
  return digits;
}

/**
 * Normalizes any BD phone format to 13-digit international gateway format: 8801XXXXXXXXX
 * Required by BulkSMSBD & standard Bangladeshi SMS gateways.
 */
export function normalizeBdPhoneGateway(phone: string = ""): string {
  const digits = bengaliToEnglishDigits(phone).replace(/\D/g, "");
  if (digits.startsWith("8801") && digits.length === 13) return digits;
  if (digits.startsWith("01") && digits.length === 11) return `88${digits}`;
  if (digits.startsWith("1") && digits.length === 10) return `880${digits}`;
  return digits;
}

/**
 * Validates whether a phone number is a valid Bangladesh mobile number (013..019 + 8 digits)
 */
export function isValidBdPhone(phone: string = ""): boolean {
  const local = normalizeBdPhoneLocal(phone);
  return /^01[3-9]\d{8}$/.test(local);
}

export function formatBdPhoneDisplay(phone: string = ""): string {
  const local = normalizeBdPhoneLocal(phone);
  if (local.length === 11) {
    return `+880 ${local.slice(1, 5)}-${local.slice(5)}`;
  }
  return phone;
}
