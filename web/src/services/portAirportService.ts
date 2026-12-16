/**
 * @file src/services/portAirportService.ts
 * @description 3-Layer World Seaports, Airports & Road Hubs lookup service:
 *              1. Instant bilingual Master Locations (`masterData.ts` + curated global trade hubs EN/AR)
 *              2. Live Firestore `/locations` overrides (if available)
 *              3. Live Open-Source CDN APIs (zero API key, CORS-enabled, cached in memory):
 *                 - Seaports (UN/LOCODE): marchah/sea-ports via jsDelivr CDN
 *                 - Commercial Airports (IATA): mwgg/Airports via jsDelivr CDN
 *                 - Road / Cities: countriesnow.space API + UN/LOCODE cities fallback
 */

import { DEFAULT_LOCATIONS, MasterLocation } from "./masterData";

export type TradeLocationType = "port" | "airport" | "city";

export interface TradeLocation {
  id: string;
  countryCode: string;
  nameEn: string;
  nameAr: string;
  type: TradeLocationType;
  code: string; // UN/LOCODE (e.g. EGALY, CNSHA) or IATA (e.g. CAI, FRA)
  source: "master" | "catalog" | "api";
}

// ── Curated Bilingual Major Global Trade Hubs (instant 0ms EN + AR) ──────────
// Complements DEFAULT_LOCATIONS (EG, CN, AE, SA, DE, TR, IN, JO, US) with top global trade lanes
const GLOBAL_CURATED_HUBS: TradeLocation[] = [
  // Extra Egypt ports & airports
  { id: "EG-SKH-PORT", countryCode: "EG", nameEn: "Ain Sokhna Port", nameAr: "ميناء العين السخنة", type: "port", code: "EGSOK", source: "catalog" },
  { id: "EG-DEK-PORT", countryCode: "EG", nameEn: "El Dekheila Port", nameAr: "ميناء الدخيلة", type: "port", code: "EGEDK", source: "catalog" },
  { id: "EG-SUE-PORT", countryCode: "EG", nameEn: "Suez Port", nameAr: "ميناء السويس", type: "port", code: "EGSUZ", source: "catalog" },
  { id: "EG-HBE-AIR", countryCode: "EG", nameEn: "Borg El Arab International Airport", nameAr: "مطار برج العرب الدولي", type: "airport", code: "HBE", source: "catalog" },
  { id: "EG-SSH-AIR", countryCode: "EG", nameEn: "Sharm El Sheikh International Airport", nameAr: "مطار شرم الشيخ الدولي", type: "airport", code: "SSH", source: "catalog" },
  // Extra China hubs
  { id: "CN-SZX-PORT", countryCode: "CN", nameEn: "Shenzhen Port (Yantian / Shekou)", nameAr: "ميناء شنتشن (يانتيان)", type: "port", code: "CNSZX", source: "catalog" },
  { id: "CN-CAN-PORT", countryCode: "CN", nameEn: "Guangzhou Port (Nansha)", nameAr: "ميناء غوانغتشو (نانشا)", type: "port", code: "CNCAN", source: "catalog" },
  { id: "CN-TXG-PORT", countryCode: "CN", nameEn: "Tianjin Port (Xingang)", nameAr: "ميناء تيانجين (شينغانغ)", type: "port", code: "CNTXG", source: "catalog" },
  { id: "CN-XMN-PORT", countryCode: "CN", nameEn: "Xiamen Port", nameAr: "ميناء شيامن", type: "port", code: "CNXMN", source: "catalog" },
  { id: "CN-PVG-AIR", countryCode: "CN", nameEn: "Shanghai Pudong International Airport", nameAr: "مطار شنغهاي بودونغ الدولي", type: "airport", code: "PVG", source: "catalog" },
  { id: "CN-CAN-AIR", countryCode: "CN", nameEn: "Guangzhou Baiyun International Airport", nameAr: "مطار غوانغتشو بايون الدولي", type: "airport", code: "CAN", source: "catalog" },
  { id: "CN-PEK-AIR", countryCode: "CN", nameEn: "Beijing Capital International Airport", nameAr: "مطار بكين العاصمة الدولي", type: "airport", code: "PEK", source: "catalog" },
  // Netherlands
  { id: "NL-RTM-PORT", countryCode: "NL", nameEn: "Port of Rotterdam", nameAr: "ميناء روتردام", type: "port", code: "NLRTM", source: "catalog" },
  { id: "NL-AMS-PORT", countryCode: "NL", nameEn: "Port of Amsterdam", nameAr: "ميناء أمستردام", type: "port", code: "NLAMS", source: "catalog" },
  { id: "NL-AMS-AIR", countryCode: "NL", nameEn: "Amsterdam Airport Schiphol", nameAr: "مطار أمستردام شيفول", type: "airport", code: "AMS", source: "catalog" },
  { id: "NL-RTM-CITY", countryCode: "NL", nameEn: "Rotterdam", nameAr: "روتردام", type: "city", code: "RTM", source: "catalog" },
  // Italy
  { id: "IT-GOA-PORT", countryCode: "IT", nameEn: "Port of Genoa", nameAr: "ميناء جنوة", type: "port", code: "ITGOA", source: "catalog" },
  { id: "IT-TRS-PORT", countryCode: "IT", nameEn: "Port of Trieste", nameAr: "ميناء ترييستي", type: "port", code: "ITTRS", source: "catalog" },
  { id: "IT-SPE-PORT", countryCode: "IT", nameEn: "Port of La Spezia", nameAr: "ميناء لا سبيتسيا", type: "port", code: "ITSPE", source: "catalog" },
  { id: "IT-NAP-PORT", countryCode: "IT", nameEn: "Port of Naples", nameAr: "ميناء نابولي", type: "port", code: "ITNAP", source: "catalog" },
  { id: "IT-MXP-AIR", countryCode: "IT", nameEn: "Milan Malpensa Airport", nameAr: "مطار ميلانو مالبينسا", type: "airport", code: "MXP", source: "catalog" },
  { id: "IT-FCO-AIR", countryCode: "IT", nameEn: "Rome Fiumicino Airport", nameAr: "مطار روما فيوميتشينو", type: "airport", code: "FCO", source: "catalog" },
  { id: "IT-MIL-CITY", countryCode: "IT", nameEn: "Milan", nameAr: "ميلانو", type: "city", code: "MIL", source: "catalog" },
  // United Kingdom
  { id: "GB-FXT-PORT", countryCode: "GB", nameEn: "Port of Felixstowe", nameAr: "ميناء فيليكسستو", type: "port", code: "GBFXT", source: "catalog" },
  { id: "GB-SOU-PORT", countryCode: "GB", nameEn: "Port of Southampton", nameAr: "ميناء ساوثهامبتون", type: "port", code: "GBSOU", source: "catalog" },
  { id: "GB-LGP-PORT", countryCode: "GB", nameEn: "London Gateway Port", nameAr: "ميناء بوابة لندن", type: "port", code: "GBLGP", source: "catalog" },
  { id: "GB-LHR-AIR", countryCode: "GB", nameEn: "London Heathrow Airport", nameAr: "مطار لندن هيثرو", type: "airport", code: "LHR", source: "catalog" },
  { id: "GB-MAN-AIR", countryCode: "GB", nameEn: "Manchester Airport", nameAr: "مطار مانشستر", type: "airport", code: "MAN", source: "catalog" },
  { id: "GB-LON-CITY", countryCode: "GB", nameEn: "London", nameAr: "لندن", type: "city", code: "LON", source: "catalog" },
  // France
  { id: "FR-LEH-PORT", countryCode: "FR", nameEn: "Port of Le Havre", nameAr: "ميناء لو هافر", type: "port", code: "FRLEH", source: "catalog" },
  { id: "FR-MRS-PORT", countryCode: "FR", nameEn: "Port of Marseille-Fos", nameAr: "ميناء مرسيليا", type: "port", code: "FRMRS", source: "catalog" },
  { id: "FR-CDG-AIR", countryCode: "FR", nameEn: "Paris Charles de Gaulle Airport", nameAr: "مطار باريس شارل ديغول", type: "airport", code: "CDG", source: "catalog" },
  { id: "FR-PAR-CITY", countryCode: "FR", nameEn: "Paris", nameAr: "باريس", type: "city", code: "PAR", source: "catalog" },
  // Spain
  { id: "ES-VLC-PORT", countryCode: "ES", nameEn: "Port of Valencia", nameAr: "ميناء فالنسيا", type: "port", code: "ESVLC", source: "catalog" },
  { id: "ES-BCN-PORT", countryCode: "ES", nameEn: "Port of Barcelona", nameAr: "ميناء برشلونة", type: "port", code: "ESBCN", source: "catalog" },
  { id: "ES-ALG-PORT", countryCode: "ES", nameEn: "Port of Algeciras", nameAr: "ميناء الجزيرة الخضراء", type: "port", code: "ESALG", source: "catalog" },
  { id: "ES-MAD-AIR", countryCode: "ES", nameEn: "Madrid-Barajas Airport", nameAr: "مطار مدريد باراخاس", type: "airport", code: "MAD", source: "catalog" },
  { id: "ES-BCN-AIR", countryCode: "ES", nameEn: "Barcelona-El Prat Airport", nameAr: "مطار برشلونة الدولي", type: "airport", code: "BCN", source: "catalog" },
  // Belgium
  { id: "BE-ANR-PORT", countryCode: "BE", nameEn: "Port of Antwerp-Bruges", nameAr: "ميناء أنتويرب", type: "port", code: "BEANR", source: "catalog" },
  { id: "BE-BRU-AIR", countryCode: "BE", nameEn: "Brussels Airport", nameAr: "مطار بروكسل", type: "airport", code: "BRU", source: "catalog" },
  // Greece
  { id: "GR-PIR-PORT", countryCode: "GR", nameEn: "Port of Piraeus", nameAr: "ميناء بيرايوس", type: "port", code: "GRPIR", source: "catalog" },
  { id: "GR-SKG-PORT", countryCode: "GR", nameEn: "Port of Thessaloniki", nameAr: "ميناء ثيسالونيكي", type: "port", code: "GRSKG", source: "catalog" },
  { id: "GR-ATH-AIR", countryCode: "GR", nameEn: "Athens International Airport", nameAr: "مطار أثينا الدولي", type: "airport", code: "ATH", source: "catalog" },
  // GCC: Kuwait, Qatar, Oman, Bahrain
  { id: "KW-SWK-PORT", countryCode: "KW", nameEn: "Shuwaikh Port", nameAr: "ميناء الشويخ", type: "port", code: "KWSWK", source: "catalog" },
  { id: "KW-SAA-PORT", countryCode: "KW", nameEn: "Shuaiba Port", nameAr: "ميناء الشعيبة", type: "port", code: "KWSAA", source: "catalog" },
  { id: "KW-KWI-AIR", countryCode: "KW", nameEn: "Kuwait International Airport", nameAr: "مطار الكويت الدولي", type: "airport", code: "KWI", source: "catalog" },
  { id: "KW-KWI-CITY", countryCode: "KW", nameEn: "Kuwait City", nameAr: "مدينة الكويت", type: "city", code: "KWI", source: "catalog" },
  { id: "QA-HMD-PORT", countryCode: "QA", nameEn: "Hamad Port", nameAr: "ميناء حمد", type: "port", code: "QAHMD", source: "catalog" },
  { id: "QA-DOH-AIR", countryCode: "QA", nameEn: "Hamad International Airport", nameAr: "مطار حمد الدولي", type: "airport", code: "DOH", source: "catalog" },
  { id: "QA-DOH-CITY", countryCode: "QA", nameEn: "Doha", nameAr: "الدوحة", type: "city", code: "DOH", source: "catalog" },
  { id: "OM-SOH-PORT", countryCode: "OM", nameEn: "Port of Sohar", nameAr: "ميناء صحار", type: "port", code: "OMSOH", source: "catalog" },
  { id: "OM-SLL-PORT", countryCode: "OM", nameEn: "Port of Salalah", nameAr: "ميناء صلالة", type: "port", code: "OMSLL", source: "catalog" },
  { id: "OM-MCT-AIR", countryCode: "OM", nameEn: "Muscat International Airport", nameAr: "مطار مسقط الدولي", type: "airport", code: "MCT", source: "catalog" },
  { id: "OM-MCT-CITY", countryCode: "OM", nameEn: "Muscat", nameAr: "مسقط", type: "city", code: "MCT", source: "catalog" },
  { id: "BH-KBH-PORT", countryCode: "BH", nameEn: "Khalifa Bin Salman Port", nameAr: "ميناء خليفة بن سلمان", type: "port", code: "BHKBS", source: "catalog" },
  { id: "BH-BAH-AIR", countryCode: "BH", nameEn: "Bahrain International Airport", nameAr: "مطار البحرين الدولي", type: "airport", code: "BAH", source: "catalog" },
  { id: "BH-BAH-CITY", countryCode: "BH", nameEn: "Manama", nameAr: "المنامة", type: "city", code: "BAH", source: "catalog" },
  // North Africa & Levant
  { id: "MA-TNG-PORT", countryCode: "MA", nameEn: "Tanger Med Port", nameAr: "ميناء طنجة المتوسط", type: "port", code: "MAPTM", source: "catalog" },
  { id: "MA-CAS-PORT", countryCode: "MA", nameEn: "Port of Casablanca", nameAr: "ميناء الدار البيضاء", type: "port", code: "MACAS", source: "catalog" },
  { id: "MA-CMN-AIR", countryCode: "MA", nameEn: "Mohammed V International Airport", nameAr: "مطار محمد الخامس الدولي", type: "airport", code: "CMN", source: "catalog" },
  { id: "MA-CAS-CITY", countryCode: "MA", nameEn: "Casablanca", nameAr: "الدار البيضاء", type: "city", code: "CAS", source: "catalog" },
  { id: "LB-BEY-PORT", countryCode: "LB", nameEn: "Port of Beirut", nameAr: "ميناء بيروت", type: "port", code: "LBBEY", source: "catalog" },
  { id: "LB-BEY-AIR", countryCode: "LB", nameEn: "Beirut-Rafic Hariri Airport", nameAr: "مطار بيروت الدولي", type: "airport", code: "BEY", source: "catalog" },
  { id: "IQ-UQR-PORT", countryCode: "IQ", nameEn: "Umm Qasr Port", nameAr: "ميناء أم قصر", type: "port", code: "IQUQR", source: "catalog" },
  { id: "IQ-BGW-AIR", countryCode: "IQ", nameEn: "Baghdad International Airport", nameAr: "مطار بغداد الدولي", type: "airport", code: "BGW", source: "catalog" },
  // Asia Trade Giants
  { id: "SG-SIN-PORT", countryCode: "SG", nameEn: "Port of Singapore", nameAr: "ميناء سنغافورة", type: "port", code: "SGSIN", source: "catalog" },
  { id: "SG-SIN-AIR", countryCode: "SG", nameEn: "Singapore Changi Airport", nameAr: "مطار سنغافورة شانغي", type: "airport", code: "SIN", source: "catalog" },
  { id: "KR-PUS-PORT", countryCode: "KR", nameEn: "Port of Busan", nameAr: "ميناء بوسان", type: "port", code: "KRPUS", source: "catalog" },
  { id: "KR-INC-PORT", countryCode: "KR", nameEn: "Port of Incheon", nameAr: "ميناء إنتشون", type: "port", code: "KRINC", source: "catalog" },
  { id: "KR-ICN-AIR", countryCode: "KR", nameEn: "Incheon International Airport", nameAr: "مطار إنتشون الدولي", type: "airport", code: "ICN", source: "catalog" },
  { id: "JP-TYO-PORT", countryCode: "JP", nameEn: "Port of Tokyo", nameAr: "ميناء طوكيو", type: "port", code: "JPTYO", source: "catalog" },
  { id: "JP-YOK-PORT", countryCode: "JP", nameEn: "Port of Yokohama", nameAr: "ميناء يوكوهاما", type: "port", code: "JPYOK", source: "catalog" },
  { id: "JP-NRT-AIR", countryCode: "JP", nameEn: "Narita International Airport", nameAr: "مطار ناريتا الدولي", type: "airport", code: "NRT", source: "catalog" },
  { id: "MY-PKG-PORT", countryCode: "MY", nameEn: "Port Klang", nameAr: "ميناء كلانج", type: "port", code: "MYPKG", source: "catalog" },
  { id: "MY-KUL-AIR", countryCode: "MY", nameEn: "Kuala Lumpur International Airport", nameAr: "مطار كوالالمبور الدولي", type: "airport", code: "KUL", source: "catalog" },
  { id: "VN-SGN-PORT", countryCode: "VN", nameEn: "Ho Chi Minh City Port (Cat Lai)", nameAr: "ميناء هو تشي منه", type: "port", code: "VNSGN", source: "catalog" },
  { id: "VN-HPH-PORT", countryCode: "VN", nameEn: "Haiphong Port", nameAr: "ميناء هايفونغ", type: "port", code: "VNHPH", source: "catalog" },
  { id: "VN-SGN-AIR", countryCode: "VN", nameEn: "Tan Son Nhat International Airport", nameAr: "مطار تان سون نهات الدولي", type: "airport", code: "SGN", source: "catalog" },
  { id: "TH-LCH-PORT", countryCode: "TH", nameEn: "Laem Chabang Port", nameAr: "ميناء لايم تشابانج", type: "port", code: "THLCH", source: "catalog" },
  { id: "TH-BKK-AIR", countryCode: "TH", nameEn: "Suvarnabhumi Airport", nameAr: "مطار سوفارنابومي الدولي", type: "airport", code: "BKK", source: "catalog" },
  { id: "ID-JKT-PORT", countryCode: "ID", nameEn: "Tanjung Priok Port (Jakarta)", nameAr: "ميناء تانجونج بريوك (جاكرتا)", type: "port", code: "IDJKT", source: "catalog" },
  { id: "ID-CGK-AIR", countryCode: "ID", nameEn: "Soekarno-Hatta International Airport", nameAr: "مطار سوكارنو هاتا الدولي", type: "airport", code: "CGK", source: "catalog" },
  // Americas & Others
  { id: "BR-SSZ-PORT", countryCode: "BR", nameEn: "Port of Santos", nameAr: "ميناء سانتوس", type: "port", code: "BRSSZ", source: "catalog" },
  { id: "BR-GRU-AIR", countryCode: "BR", nameEn: "São Paulo Guarulhos Airport", nameAr: "مطار ساو باولو الدولي", type: "airport", code: "GRU", source: "catalog" },
  { id: "CA-VAN-PORT", countryCode: "CA", nameEn: "Port of Vancouver", nameAr: "ميناء فانكوفر", type: "port", code: "CAVAN", source: "catalog" },
  { id: "CA-MTR-PORT", countryCode: "CA", nameEn: "Port of Montreal", nameAr: "ميناء مونتريال", type: "port", code: "CAMTR", source: "catalog" },
  { id: "CA-YYZ-AIR", countryCode: "CA", nameEn: "Toronto Pearson International Airport", nameAr: "مطار تورونتو بيرسون الدولي", type: "airport", code: "YYZ", source: "catalog" },
  { id: "AU-SYD-PORT", countryCode: "AU", nameEn: "Port Botany (Sydney)", nameAr: "ميناء سيدني", type: "port", code: "AUSYD", source: "catalog" },
  { id: "AU-MEL-PORT", countryCode: "AU", nameEn: "Port of Melbourne", nameAr: "ميناء ملبورن", type: "port", code: "AUMEL", source: "catalog" },
  { id: "AU-SYD-AIR", countryCode: "AU", nameEn: "Sydney Airport", nameAr: "مطار سيدني الدولي", type: "airport", code: "SYD", source: "catalog" },
  { id: "ZA-DUR-PORT", countryCode: "ZA", nameEn: "Port of Durban", nameAr: "ميناء ديربان", type: "port", code: "ZADUR", source: "catalog" },
  { id: "ZA-JNB-AIR", countryCode: "ZA", nameEn: "O.R. Tambo International Airport", nameAr: "مطار جوهانسبرغ الدولي", type: "airport", code: "JNB", source: "catalog" },
];

// ── Remote Open-Source CDN Endpoints (Zero API Key, CORS-Enabled) ────────────
const SEAPORTS_CDN_URLS = [
  "https://cdn.jsdelivr.net/gh/marchah/sea-ports@master/lib/ports.json",
  "https://raw.githubusercontent.com/marchah/sea-ports/master/lib/ports.json",
];

const AIRPORTS_CDN_URLS = [
  "https://cdn.jsdelivr.net/gh/mwgg/Airports@master/airports.json",
  "https://raw.githubusercontent.com/mwgg/Airports/master/airports.json",
];

const CITIES_API_URL = "https://countriesnow.space/api/v0.1/countries/cities";

// ── In-Memory Indexes & Singleton Promises ───────────────────────────────────
let seaportsByCountry: Map<string, TradeLocation[]> | null = null;
let seaportsPromise: Promise<Map<string, TradeLocation[]>> | null = null;

let airportsByCountry: Map<string, TradeLocation[]> | null = null;
let airportsPromise: Promise<Map<string, TradeLocation[]>> | null = null;

const citiesCache = new Map<string, TradeLocation[]>();
const citiesInFlight = new Map<string, Promise<TradeLocation[]>>();

let customMasterLocations: MasterLocation[] = [];

/** Allows live Firestore `/locations` updates to enrich Layer 1 seamlessly. */
export function registerMasterLocations(locs: MasterLocation[]): void {
  customMasterLocations = locs.filter((l) => l.active !== false);
}

function toTradeLocation(loc: MasterLocation): TradeLocation {
  return {
    id: loc.id,
    countryCode: loc.countryId.toUpperCase(),
    nameEn: loc.nameEn,
    nameAr: loc.nameAr || loc.nameEn,
    type: loc.type,
    code: loc.code || loc.id,
    source: "master",
  };
}

function dedupeLocations(items: TradeLocation[]): TradeLocation[] {
  const seenCodes = new Set<string>();
  const seenNames = new Set<string>();
  const result: TradeLocation[] = [];

  for (const item of items) {
    const normCode = item.code ? item.code.trim().toUpperCase() : "";
    const normName = item.nameEn
      .toLowerCase()
      .replace(/\b(port of|port|airport|international|intl)\b/g, "")
      .replace(/[^a-z0-9]/g, "");

    if (normCode && normCode.length >= 3 && seenCodes.has(normCode)) continue;
    if (normName && seenNames.has(normName)) continue;

    if (normCode && normCode.length >= 3) seenCodes.add(normCode);
    if (normName) seenNames.add(normName);
    result.push(item);
  }
  return result;
}

const LOCAL_CACHE_PREFIX = "spider_loc_v1_";
const LOCAL_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function readCountryLocalCache(
  iso: string,
  type: TradeLocationType
): TradeLocation[] | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_CACHE_PREFIX}${type}_${iso}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { exp: number; items: TradeLocation[] };
    if (!parsed || Date.now() > parsed.exp || !Array.isArray(parsed.items)) {
      return null;
    }
    return parsed.items;
  } catch {
    return null;
  }
}

function writeCountryLocalCache(
  iso: string,
  type: TradeLocationType,
  items: TradeLocation[]
): void {
  if (items.length === 0) return;
  try {
    localStorage.setItem(
      `${LOCAL_CACHE_PREFIX}${type}_${iso}`,
      JSON.stringify({
        exp: Date.now() + LOCAL_CACHE_TTL_MS,
        items: items.slice(0, 180),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Synchronous Layer-1 lookup: returns instant bilingual Master + Curated hubs
 * + cached country API entries so the dropdown opens with 0ms latency.
 */
export function getInstantLocationsForCountry(
  countryCode: string,
  type: TradeLocationType
): TradeLocation[] {
  const iso = countryCode.trim().toUpperCase();
  if (!iso) return [];

  const liveMaster = customMasterLocations
    .filter((l) => l.countryId.toUpperCase() === iso && l.type === type)
    .map(toTradeLocation);

  const defaultMaster = DEFAULT_LOCATIONS.filter(
    (l) => l.active !== false && l.countryId.toUpperCase() === iso && l.type === type
  ).map(toTradeLocation);

  const curated = GLOBAL_CURATED_HUBS.filter(
    (l) => l.countryCode === iso && l.type === type
  );

  // Also include cached API items (in-memory or 7-day localStorage per-country cache)
  let apiCached: TradeLocation[] = [];
  if (type === "port" && seaportsByCountry) {
    apiCached = seaportsByCountry.get(iso) || [];
  } else if (type === "airport" && airportsByCountry) {
    apiCached = airportsByCountry.get(iso) || [];
  } else if (type === "city" && citiesCache.has(iso)) {
    apiCached = citiesCache.get(iso) || [];
  } else {
    apiCached = readCountryLocalCache(iso, type) || [];
  }

  return dedupeLocations([...liveMaster, ...defaultMaster, ...curated, ...apiCached]);
}

async function fetchJsonWithFallback<T>(urls: string[], timeoutMs = 8000): Promise<T | null> {
  for (const url of urls) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      window.clearTimeout(timer);
      if (res.ok) {
        return (await res.json()) as T;
      }
    } catch {
      window.clearTimeout(timer);
    }
  }
  return null;
}

/** Lazily loads and indexes the complete UN/LOCODE world seaports catalog (~4,000+ seaports). */
async function loadWorldSeaportsIndex(): Promise<Map<string, TradeLocation[]>> {
  if (seaportsByCountry) return seaportsByCountry;
  if (seaportsPromise) return seaportsPromise;

  seaportsPromise = (async () => {
    const map = new Map<string, TradeLocation[]>();
    const raw = await fetchJsonWithFallback<
      Record<
        string,
        {
          name?: string;
          city?: string;
          country?: string;
          code?: string;
          unlocs?: string[];
        }
      >
    >(SEAPORTS_CDN_URLS);

    if (raw && typeof raw === "object") {
      for (const [unlocKey, entry] of Object.entries(raw)) {
        if (!entry || !entry.name) continue;
        const unloc = (entry.unlocs?.[0] || unlocKey || "").trim().toUpperCase();
        const iso = unloc.slice(0, 2);
        if (!/^[A-Z]{2}$/.test(iso)) continue;

        const baseName = entry.name.trim();
        const displayName = /port/i.test(baseName) ? baseName : `${baseName} Port`;
        const item: TradeLocation = {
          id: `UNLOC-${unloc}`,
          countryCode: iso,
          nameEn: displayName,
          nameAr: displayName,
          type: "port",
          code: unloc,
          source: "api",
        };
        const arr = map.get(iso);
        if (arr) arr.push(item);
        else map.set(iso, [item]);
      }

      // Sort each country's ports alphabetically
      map.forEach((list) => list.sort((a, b) => a.nameEn.localeCompare(b.nameEn)));
    }

    seaportsByCountry = map;
    return map;
  })();

  return seaportsPromise;
}

/** Lazily loads and indexes commercial IATA airports worldwide (~7,000+ IATA airports). */
async function loadWorldAirportsIndex(): Promise<Map<string, TradeLocation[]>> {
  if (airportsByCountry) return airportsByCountry;
  if (airportsPromise) return airportsPromise;

  airportsPromise = (async () => {
    const map = new Map<string, TradeLocation[]>();
    const raw = await fetchJsonWithFallback<
      Record<
        string,
        {
          icao?: string;
          iata?: string;
          name?: string;
          city?: string;
          country?: string;
        }
      >
    >(AIRPORTS_CDN_URLS, 10000);

    if (raw && typeof raw === "object") {
      for (const entry of Object.values(raw)) {
        if (!entry || !entry.name || !entry.country) continue;
        const iata = (entry.iata || "").trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(iata)) continue; // Commercial IATA airports only
        const iso = entry.country.trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(iso)) continue;

        const item: TradeLocation = {
          id: `IATA-${iata}`,
          countryCode: iso,
          nameEn: entry.name.trim(),
          nameAr: entry.name.trim(),
          type: "airport",
          code: iata,
          source: "api",
        };
        const arr = map.get(iso);
        if (arr) arr.push(item);
        else map.set(iso, [item]);
      }

      map.forEach((list) =>
        list.sort((a, b) => {
          // Prioritize International airports at the top
          const aIntl = /international/i.test(a.nameEn) ? 0 : 1;
          const bIntl = /international/i.test(b.nameEn) ? 0 : 1;
          if (aIntl !== bIntl) return aIntl - bIntl;
          return a.nameEn.localeCompare(b.nameEn);
        })
      );
    }

    airportsByCountry = map;
    return map;
  })();

  return airportsPromise;
}

/** Lazily fetches major cities for road freight / inland destinations for any country. */
async function loadCitiesForCountry(
  countryCode: string,
  countryEnName?: string
): Promise<TradeLocation[]> {
  const iso = countryCode.trim().toUpperCase();
  if (citiesCache.has(iso)) return citiesCache.get(iso)!;
  if (citiesInFlight.has(iso)) return citiesInFlight.get(iso)!;

  const task = (async () => {
    const items: TradeLocation[] = [];
    if (countryEnName) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 6000);
      try {
        const res = await fetch(CITIES_API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ country: countryEnName }),
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (res.ok) {
          const json = (await res.json()) as { error?: boolean; data?: string[] };
          if (!json.error && Array.isArray(json.data)) {
            for (const city of json.data.slice(0, 180)) {
              const name = String(city).trim();
              if (!name) continue;
              items.push({
                id: `CITY-${iso}-${name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)}`,
                countryCode: iso,
                nameEn: name,
                nameAr: name,
                type: "city",
                code: iso,
                source: "api",
              });
            }
          }
        }
      } catch {
        window.clearTimeout(timer);
      }
    }

    // Fallback: extract distinct cities from ports index if already loaded
    if (items.length === 0 && seaportsByCountry?.has(iso)) {
      const ports = seaportsByCountry.get(iso) || [];
      for (const p of ports.slice(0, 40)) {
        const cityName = p.nameEn.replace(/\s+Port$/i, "").trim();
        items.push({
          id: `CITY-${p.code}`,
          countryCode: iso,
          nameEn: cityName,
          nameAr: cityName,
          type: "city",
          code: p.code,
          source: "api",
        });
      }
    }

    citiesCache.set(iso, items);
    citiesInFlight.delete(iso);
    return items;
  })();

  citiesInFlight.set(iso, task);
  return task;
}

/**
 * Full async lookup: merges instant bilingual Master/Curated hubs with live API
 * seaports (UN/LOCODE), commercial airports (IATA), or road cities for ANY country.
 */
export async function fetchLocationsForCountry(
  countryCode: string,
  type: TradeLocationType,
  countryEnName?: string
): Promise<TradeLocation[]> {
  const iso = countryCode.trim().toUpperCase();
  if (!iso) return [];

  const instant = getInstantLocationsForCountry(iso, type);

  // Fast-path: if already cached in localStorage for this country/type, return immediately (0ms network!)
  const persisted = readCountryLocalCache(iso, type);
  if (persisted && persisted.length > 0) {
    return dedupeLocations([...instant, ...persisted]);
  }

  let remote: TradeLocation[] = [];
  if (type === "port") {
    const idx = await loadWorldSeaportsIndex();
    remote = idx.get(iso) || [];
  } else if (type === "airport") {
    const idx = await loadWorldAirportsIndex();
    remote = idx.get(iso) || [];
  } else {
    remote = await loadCitiesForCountry(iso, countryEnName);
  }

  if (remote.length > 0) {
    writeCountryLocalCache(iso, type, remote);
  }

  return dedupeLocations([...instant, ...remote]);
}

/** Formats a TradeLocation cleanly for display & storage (e.g. "Alexandria Port (EGALY)"). */
export function formatTradeLocationLabel(
  loc: TradeLocation,
  isArabic: boolean
): string {
  const name = isArabic ? loc.nameAr : loc.nameEn;
  if (loc.code && loc.code !== loc.countryCode && loc.type !== "city") {
    return `${name} (${loc.code})`;
  }
  return name;
}
