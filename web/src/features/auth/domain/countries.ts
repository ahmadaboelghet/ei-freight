/**
 * @file src/features/auth/domain/countries.ts
 * @description Shared bilingual country catalog + phone calling-code prefix helper
 *              implementing Figma Spec 4047:33845 ("Phone calling code follows Country").
 */

export interface CountryOption {
  code: string;
  en: string;
  ar: string;
  dialCode: string;
}

export const REGISTRATION_COUNTRIES: CountryOption[] = [
  { code: "EG", en: "Egypt", ar: "مصر", dialCode: "+20" },
  { code: "SA", en: "Saudi Arabia", ar: "السعودية", dialCode: "+966" },
  { code: "AE", en: "United Arab Emirates", ar: "الإمارات", dialCode: "+971" },
  { code: "CN", en: "China", ar: "الصين", dialCode: "+86" },
  { code: "NL", en: "Netherlands", ar: "هولندا", dialCode: "+31" },
  { code: "TR", en: "Türkiye", ar: "تركيا", dialCode: "+90" },
  { code: "DE", en: "Germany", ar: "ألمانيا", dialCode: "+49" },
  { code: "IT", en: "Italy", ar: "إيطاليا", dialCode: "+39" },
  { code: "IN", en: "India", ar: "الهند", dialCode: "+91" },
  { code: "US", en: "United States", ar: "الولايات المتحدة", dialCode: "+1" },
  { code: "GB", en: "United Kingdom", ar: "المملكة المتحدة", dialCode: "+44" },
  { code: "FR", en: "France", ar: "فرنسا", dialCode: "+33" },
  { code: "ES", en: "Spain", ar: "إسبانيا", dialCode: "+34" },
  { code: "KR", en: "South Korea", ar: "كوريا الجنوبية", dialCode: "+82" },
  { code: "JP", en: "Japan", ar: "اليابان", dialCode: "+81" },
  { code: "KW", en: "Kuwait", ar: "الكويت", dialCode: "+965" },
  { code: "QA", en: "Qatar", ar: "قطر", dialCode: "+974" },
  { code: "JO", en: "Jordan", ar: "الأردن", dialCode: "+962" },
  { code: "OM", en: "Oman", ar: "عُمان", dialCode: "+968" },
  { code: "BH", en: "Bahrain", ar: "البحرين", dialCode: "+973" },
  { code: "MA", en: "Morocco", ar: "المغرب", dialCode: "+212" },
  { code: "VN", en: "Vietnam", ar: "فيتنام", dialCode: "+84" },
  { code: "TH", en: "Thailand", ar: "تايلاند", dialCode: "+66" },
  { code: "MY", en: "Malaysia", ar: "ماليزيا", dialCode: "+60" },
  { code: "ID", en: "Indonesia", ar: "إندونيسيا", dialCode: "+62" },
  { code: "BR", en: "Brazil", ar: "البرازيل", dialCode: "+55" },
  { code: "BE", en: "Belgium", ar: "بلجيكا", dialCode: "+32" },
  { code: "PL", en: "Poland", ar: "بولندا", dialCode: "+48" },
  { code: "GR", en: "Greece", ar: "اليونان", dialCode: "+30" },
  { code: "ZA", en: "South Africa", ar: "جنوب أفريقيا", dialCode: "+27" },
];

export function findCountryByEnName(name: string): CountryOption | undefined {
  return REGISTRATION_COUNTRIES.find((c) => c.en === name);
}

/**
 * Updates a phone/WhatsApp input value so its leading calling code matches
 * the newly selected country's dialCode (Figma Spec 4047:33845), preserving
 * any local subscriber digits the user has already typed.
 */
export function applyCallingCodePrefix(
  currentValue: string,
  nextDialCode: string,
  appendSpaceWhenEmpty = true
): string {
  const trimmed = currentValue.trim();
  if (!trimmed) {
    return appendSpaceWhenEmpty ? `${nextDialCode} ` : nextDialCode;
  }

  // Strip any known leading +NNN calling code
  const knownCodes = [...REGISTRATION_COUNTRIES]
    .map((c) => c.dialCode)
    .sort((a, b) => b.length - a.length);

  for (const code of knownCodes) {
    if (trimmed === code) {
      return appendSpaceWhenEmpty ? `${nextDialCode} ` : nextDialCode;
    }
    if (trimmed.startsWith(`${code} `)) {
      const rest = trimmed.slice(code.length).trim();
      return rest ? `${nextDialCode} ${rest}` : `${nextDialCode} `;
    }
    if (trimmed.startsWith(code)) {
      const rest = trimmed.slice(code.length).trim();
      return rest ? `${nextDialCode} ${rest}` : `${nextDialCode} `;
    }
  }

  // If user typed a generic +XXX prefix, replace it
  const genericPrefix = trimmed.match(/^\+\d{1,4}\s*(.*)$/);
  if (genericPrefix) {
    const rest = genericPrefix[1].trim();
    return rest
      ? `${nextDialCode} ${rest}`
      : appendSpaceWhenEmpty
      ? `${nextDialCode} `
      : nextDialCode;
  }

  return `${nextDialCode} ${trimmed}`;
}
