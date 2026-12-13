/**
 * @file src/features/auth/domain/countries.ts
 * @description Complete ISO-3166-1 bilingual world country catalog (195+ countries, EN + AR)
 *              with accurate ITU-T E.164 calling codes, implementing Figma Spec 4047:33845
 *              ("Phone calling code follows Country") and powering all country pickers across
 *              Registration, Client Account Preferences, Provider Network, and New Freight Request.
 */

export interface CountryOption {
  code: string;
  en: string;
  ar: string;
  dialCode: string;
}

/**
 * Compact [ISO-2, E.164 dialCode, fallbackEn] table for all 195+ countries.
 * Official localized EN & AR names are resolved at runtime via `Intl.DisplayNames`
 * (supported by all modern browsers, zero extra bundle weight) with clean fallback.
 */
const WORLD_COUNTRY_TUPLES: readonly [string, string, string][] = [
  // Frequently used MENA & Major Global Freight Hubs first for instant access
  ["EG", "+20", "Egypt"],
  ["SA", "+966", "Saudi Arabia"],
  ["AE", "+971", "United Arab Emirates"],
  ["CN", "+86", "China"],
  ["TR", "+90", "Turkey"],
  ["DE", "+49", "Germany"],
  ["NL", "+31", "Netherlands"],
  ["IT", "+39", "Italy"],
  ["IN", "+91", "India"],
  ["US", "+1", "United States"],
  ["GB", "+44", "United Kingdom"],
  ["FR", "+33", "France"],
  ["ES", "+34", "Spain"],
  ["KW", "+965", "Kuwait"],
  ["QA", "+974", "Qatar"],
  ["JO", "+962", "Jordan"],
  ["OM", "+968", "Oman"],
  ["BH", "+973", "Bahrain"],
  ["MA", "+212", "Morocco"],
  // Complete A–Z World ISO-3166-1 catalog
  ["AF", "+93", "Afghanistan"],
  ["AL", "+355", "Albania"],
  ["DZ", "+213", "Algeria"],
  ["AD", "+376", "Andorra"],
  ["AO", "+244", "Angola"],
  ["AG", "+1", "Antigua and Barbuda"],
  ["AR", "+54", "Argentina"],
  ["AM", "+374", "Armenia"],
  ["AU", "+61", "Australia"],
  ["AT", "+43", "Austria"],
  ["AZ", "+994", "Azerbaijan"],
  ["BS", "+1", "Bahamas"],
  ["BD", "+880", "Bangladesh"],
  ["BB", "+1", "Barbados"],
  ["BY", "+375", "Belarus"],
  ["BE", "+32", "Belgium"],
  ["BZ", "+501", "Belize"],
  ["BJ", "+229", "Benin"],
  ["BT", "+975", "Bhutan"],
  ["BO", "+591", "Bolivia"],
  ["BA", "+387", "Bosnia and Herzegovina"],
  ["BW", "+267", "Botswana"],
  ["BR", "+55", "Brazil"],
  ["BN", "+673", "Brunei"],
  ["BG", "+359", "Bulgaria"],
  ["BF", "+226", "Burkina Faso"],
  ["BI", "+257", "Burundi"],
  ["CV", "+238", "Cabo Verde"],
  ["KH", "+855", "Cambodia"],
  ["CM", "+237", "Cameroon"],
  ["CA", "+1", "Canada"],
  ["CF", "+236", "Central African Republic"],
  ["TD", "+235", "Chad"],
  ["CL", "+56", "Chile"],
  ["CO", "+57", "Colombia"],
  ["KM", "+269", "Comoros"],
  ["CG", "+242", "Congo"],
  ["CD", "+243", "DR Congo"],
  ["CR", "+506", "Costa Rica"],
  ["CI", "+225", "Côte d'Ivoire"],
  ["HR", "+385", "Croatia"],
  ["CU", "+53", "Cuba"],
  ["CY", "+357", "Cyprus"],
  ["CZ", "+420", "Czechia"],
  ["DK", "+45", "Denmark"],
  ["DJ", "+253", "Djibouti"],
  ["DM", "+1", "Dominica"],
  ["DO", "+1", "Dominican Republic"],
  ["EC", "+593", "Ecuador"],
  ["SV", "+503", "El Salvador"],
  ["GQ", "+240", "Equatorial Guinea"],
  ["ER", "+291", "Eritrea"],
  ["EE", "+372", "Estonia"],
  ["SZ", "+268", "Eswatini"],
  ["ET", "+251", "Ethiopia"],
  ["FJ", "+679", "Fiji"],
  ["FI", "+358", "Finland"],
  ["GA", "+241", "Gabon"],
  ["GM", "+220", "Gambia"],
  ["GE", "+995", "Georgia"],
  ["GH", "+233", "Ghana"],
  ["GR", "+30", "Greece"],
  ["GD", "+1", "Grenada"],
  ["GT", "+502", "Guatemala"],
  ["GN", "+224", "Guinea"],
  ["GW", "+245", "Guinea-Bissau"],
  ["GY", "+592", "Guyana"],
  ["HT", "+509", "Haiti"],
  ["HN", "+504", "Honduras"],
  ["HK", "+852", "Hong Kong"],
  ["HU", "+36", "Hungary"],
  ["IS", "+354", "Iceland"],
  ["ID", "+62", "Indonesia"],
  ["IR", "+98", "Iran"],
  ["IQ", "+964", "Iraq"],
  ["IE", "+353", "Ireland"],
  ["JM", "+1", "Jamaica"],
  ["JP", "+81", "Japan"],
  ["KZ", "+7", "Kazakhstan"],
  ["KE", "+254", "Kenya"],
  ["KI", "+686", "Kiribati"],
  ["KP", "+850", "North Korea"],
  ["KR", "+82", "South Korea"],
  ["KG", "+996", "Kyrgyzstan"],
  ["LA", "+856", "Laos"],
  ["LV", "+371", "Latvia"],
  ["LB", "+961", "Lebanon"],
  ["LS", "+266", "Lesotho"],
  ["LR", "+231", "Liberia"],
  ["LY", "+218", "Libya"],
  ["LI", "+423", "Liechtenstein"],
  ["LT", "+370", "Lithuania"],
  ["LU", "+352", "Luxembourg"],
  ["MO", "+853", "Macao"],
  ["MG", "+261", "Madagascar"],
  ["MW", "+265", "Malawi"],
  ["MY", "+60", "Malaysia"],
  ["MV", "+960", "Maldives"],
  ["ML", "+223", "Mali"],
  ["MT", "+356", "Malta"],
  ["MH", "+692", "Marshall Islands"],
  ["MR", "+222", "Mauritania"],
  ["MU", "+230", "Mauritius"],
  ["MX", "+52", "Mexico"],
  ["FM", "+691", "Micronesia"],
  ["MD", "+373", "Moldova"],
  ["MC", "+377", "Monaco"],
  ["MN", "+976", "Mongolia"],
  ["ME", "+382", "Montenegro"],
  ["MZ", "+258", "Mozambique"],
  ["MM", "+95", "Myanmar"],
  ["NA", "+264", "Namibia"],
  ["NR", "+674", "Nauru"],
  ["NP", "+977", "Nepal"],
  ["NZ", "+64", "New Zealand"],
  ["NI", "+505", "Nicaragua"],
  ["NE", "+227", "Niger"],
  ["NG", "+234", "Nigeria"],
  ["MK", "+389", "North Macedonia"],
  ["NO", "+47", "Norway"],
  ["PK", "+92", "Pakistan"],
  ["PW", "+680", "Palau"],
  ["PS", "+970", "Palestine"],
  ["PA", "+507", "Panama"],
  ["PG", "+675", "Papua New Guinea"],
  ["PY", "+595", "Paraguay"],
  ["PE", "+51", "Peru"],
  ["PH", "+63", "Philippines"],
  ["PL", "+48", "Poland"],
  ["PT", "+351", "Portugal"],
  ["RO", "+40", "Romania"],
  ["RU", "+7", "Russia"],
  ["RW", "+250", "Rwanda"],
  ["KN", "+1", "Saint Kitts and Nevis"],
  ["LC", "+1", "Saint Lucia"],
  ["VC", "+1", "Saint Vincent and the Grenadines"],
  ["WS", "+685", "Samoa"],
  ["SM", "+378", "San Marino"],
  ["ST", "+239", "Sao Tome and Principe"],
  ["SN", "+221", "Senegal"],
  ["RS", "+381", "Serbia"],
  ["SC", "+248", "Seychelles"],
  ["SL", "+232", "Sierra Leone"],
  ["SG", "+65", "Singapore"],
  ["SK", "+421", "Slovakia"],
  ["SI", "+386", "Slovenia"],
  ["SB", "+677", "Solomon Islands"],
  ["SO", "+252", "Somalia"],
  ["ZA", "+27", "South Africa"],
  ["SS", "+211", "South Sudan"],
  ["LK", "+94", "Sri Lanka"],
  ["SD", "+249", "Sudan"],
  ["SR", "+597", "Suriname"],
  ["SE", "+46", "Sweden"],
  ["CH", "+41", "Switzerland"],
  ["SY", "+963", "Syria"],
  ["TW", "+886", "Taiwan"],
  ["TJ", "+992", "Tajikistan"],
  ["TZ", "+255", "Tanzania"],
  ["TH", "+66", "Thailand"],
  ["TL", "+670", "Timor-Leste"],
  ["TG", "+228", "Togo"],
  ["TO", "+676", "Tonga"],
  ["TT", "+1", "Trinidad and Tobago"],
  ["TN", "+216", "Tunisia"],
  ["TM", "+993", "Turkmenistan"],
  ["TV", "+688", "Tuvalu"],
  ["UG", "+256", "Uganda"],
  ["UA", "+380", "Ukraine"],
  ["UY", "+598", "Uruguay"],
  ["UZ", "+998", "Uzbekistan"],
  ["VU", "+678", "Vanuatu"],
  ["VA", "+379", "Vatican City"],
  ["VE", "+58", "Venezuela"],
  ["VN", "+84", "Vietnam"],
  ["YE", "+967", "Yemen"],
  ["ZM", "+260", "Zambia"],
  ["ZW", "+263", "Zimbabwe"],
];

function buildWorldCountries(): CountryOption[] {
  let enDisplay: Intl.DisplayNames | null = null;
  let arDisplay: Intl.DisplayNames | null = null;
  try {
    enDisplay = new Intl.DisplayNames(["en"], { type: "region" });
    arDisplay = new Intl.DisplayNames(["ar"], { type: "region" });
  } catch {
    // Fallback to static English names if Intl.DisplayNames is unavailable
  }

  return WORLD_COUNTRY_TUPLES.map(([code, dialCode, fallbackEn]) => {
    const en = enDisplay?.of(code) || fallbackEn;
    const ar = arDisplay?.of(code) || fallbackEn;
    return { code, en, ar, dialCode };
  });
}

export const ALL_WORLD_COUNTRIES: CountryOption[] = buildWorldCountries();

/** Alias kept for backwards compatibility across auth & registration modules. */
export const REGISTRATION_COUNTRIES: CountryOption[] = ALL_WORLD_COUNTRIES;

export function findCountryByEnName(name: string): CountryOption | undefined {
  const lower = name.trim().toLowerCase();
  return ALL_WORLD_COUNTRIES.find(
    (c) =>
      c.en.toLowerCase() === lower ||
      c.code.toLowerCase() === lower ||
      c.ar === name.trim()
  );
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

  // Strip any existing +XXX prefix (1–4 digits) + optional whitespace
  const withoutExistingCode = trimmed.replace(/^\+\d{1,4}\s*/, "");
  if (!withoutExistingCode) {
    return appendSpaceWhenEmpty ? `${nextDialCode} ` : nextDialCode;
  }

  return `${nextDialCode} ${withoutExistingCode}`;
}

export function getDialCodeForCountry(countryEnName: string): string {
  return findCountryByEnName(countryEnName)?.dialCode ?? "+20";
}
