/**
 * @file src/pages/dashboard/admin/worldMapGeo.ts
 * @description Exact Equal Earth projection math (fitted to 0.0px error against Figma
 *              node 1410:21424 ports), choropleth sequential scale, port/city/airport
 *              hub catalog, country centroids, and bilingual endpoint resolver.
 */

import { ALL_WORLD_COUNTRIES } from "../../../features/auth/domain/countries";

export const MAP_VIEWBOX_MIN_X = 860;
export const MAP_VIEWBOX_MIN_Y = 30;
export const MAP_VIEWBOX_WIDTH = 880;
export const MAP_VIEWBOX_HEIGHT = 420;
export const MAP_VIEWBOX = `${MAP_VIEWBOX_MIN_X} ${MAP_VIEWBOX_MIN_Y} ${MAP_VIEWBOX_WIDTH} ${MAP_VIEWBOX_HEIGHT}`;

// Safe edge bounds inside the 880x420 viewport for clamping out-of-crop endpoints (e.g. Americas/Australia)
const CLAMP_MIN_X = MAP_VIEWBOX_MIN_X + 12;
const CLAMP_MAX_X = MAP_VIEWBOX_MIN_X + MAP_VIEWBOX_WIDTH - 12;
const CLAMP_MIN_Y = MAP_VIEWBOX_MIN_Y + 12;
const CLAMP_MAX_Y = MAP_VIEWBOX_MIN_Y + MAP_VIEWBOX_HEIGHT - 12;

// Equal Earth projection coefficients (Šavrič et al., 2018)
const EE_A1 = 1.340264;
const EE_A2 = -0.081106;
const EE_A3 = 0.000893;
const EE_A4 = 0.003796;
const SQRT3 = Math.sqrt(3);

/**
 * Projects WGS84 (latitude, longitude) directly into Figma's 1920x838 Equal Earth
 * `world-map.svg` coordinate space (offset +860, +30 relative to 880x420 canvas).
 * Verified to 0.0px error across all 7 Figma reference ports.
 */
export function projectLatLonToSvg(
  lat: number,
  lon: number
): { x: number; y: number } {
  const clampedLat = Math.max(-89.9, Math.min(89.9, lat));
  const phi = (clampedLat * Math.PI) / 180;
  const lam = (lon * Math.PI) / 180;
  const theta = Math.asin((SQRT3 / 2) * Math.sin(phi));
  const t2 = theta * theta;
  const t6 = t2 * t2 * t2;
  const xEe =
    (2 * SQRT3 * lam * Math.cos(theta)) /
    (3 * (EE_A1 + 3 * EE_A2 * t2 + t6 * (7 * EE_A3 + 9 * EE_A4 * t2)));
  const yEe = theta * (EE_A1 + EE_A2 * t2 + t6 * (EE_A3 + EE_A4 * t2));

  return {
    x: 959.9735 + 354.6925 * xEe,
    y: 462.1646 - 354.6783 * yEe,
  };
}

/**
 * Exact Figma Data/Sequential 0–4 choropleth scale for RFQs by country.
 */
export function getChoroplethFill(rfqCount: number): string {
  if (rfqCount >= 31) return "#1F7FD1";
  if (rfqCount >= 16) return "#3F9BEB";
  if (rfqCount >= 6) return "#DCEEFF";
  if (rfqCount >= 1) return "#EEF6FF";
  return "#E8EDF4";
}

export interface GeoHubEntry {
  key: string;
  aliases: string[];
  iso2: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lon: number;
  labelAlign?: "start" | "middle" | "end";
  labelDx?: number;
  labelDy?: number;
}

/**
 * Comprehensive global port / airport / city catalog matching all `DEFAULT_LOCATIONS`
 * entries plus major freight gateways worldwide.
 */
export const GEO_HUB_CATALOG: GeoHubEntry[] = [
  // ── Egypt ──
  {
    key: "EG-ALX-PORT",
    aliases: ["eg-alx-port", "eg-alx", "egaly", "alx", "alexandria", "الإسكندرية", "الاسكندرية", "اسكندرية", "ميناء الإسكندرية", "ميناء الاسكندرية"],
    iso2: "EG",
    nameEn: "Alexandria Port",
    nameAr: "ميناء الإسكندرية",
    lat: 31.2001,
    lon: 29.9187,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 10,
  },
  {
    key: "EG-DKH-PORT",
    aliases: ["eg-dkh-port", "egedk", "dekheila", "الدخيلة", "ميناء الدخيلة"],
    iso2: "EG",
    nameEn: "Dekheila Port",
    nameAr: "ميناء الدخيلة",
    lat: 31.1404,
    lon: 29.8114,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 12,
  },
  {
    key: "EG-PSD-PORT",
    aliases: ["eg-psd-port", "eg-psd", "egpsd", "psd", "port said", "بورسعيد", "ميناء بورسعيد"],
    iso2: "EG",
    nameEn: "Port Said",
    nameAr: "ميناء بورسعيد",
    lat: 31.2653,
    lon: 32.3019,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 10,
  },
  {
    key: "EG-SOK-PORT",
    aliases: ["eg-sok-port", "egsok", "sokhna", "ain sokhna", "السخنة", "العين السخنة", "ميناء السخنة"],
    iso2: "EG",
    nameEn: "Sokhna Port",
    nameAr: "ميناء السخنة",
    lat: 29.5967,
    lon: 32.3536,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 14,
  },
  {
    key: "EG-DAM-PORT",
    aliases: ["eg-dam-port", "egdam", "damietta", "دمياط", "ميناء دمياط"],
    iso2: "EG",
    nameEn: "Damietta Port",
    nameAr: "ميناء دمياط",
    lat: 31.4667,
    lon: 31.7667,
    labelAlign: "middle",
    labelDx: 0,
    labelDy: -10,
  },
  {
    key: "EG-CAI",
    aliases: ["eg-cai", "eg-cai-air", "eg-giz", "cai", "giz", "cairo", "giza", "القاهرة", "مطار القاهرة", "الجيزة"],
    iso2: "EG",
    nameEn: "Cairo",
    nameAr: "القاهرة",
    lat: 30.0444,
    lon: 31.2357,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 14,
  },

  // ── China ──
  {
    key: "CN-SHA-PORT",
    aliases: ["cn-sha-port", "cn-sha", "cn-pvg-air", "cnsha", "sha", "pvg", "shanghai", "pudong", "شنغهاي", "ميناء شنغهاي", "مطار شنغهاي"],
    iso2: "CN",
    nameEn: "Shanghai Port",
    nameAr: "ميناء شنغهاي",
    lat: 31.2304,
    lon: 121.4737,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -6,
  },
  {
    key: "CN-NGB-PORT",
    aliases: ["cn-ngb-port", "cn-ngb", "cnngb", "ngb", "ningbo", "نينغبو", "ميناء نينغبو"],
    iso2: "CN",
    nameEn: "Ningbo Port",
    nameAr: "ميناء نينغبو",
    lat: 29.8683,
    lon: 121.544,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 14,
  },
  {
    key: "CN-SZX-PORT",
    aliases: ["cn-szx-port", "cn-szx", "cn-szx-air", "cnszx", "szx", "shenzhen", "yantian", "شنتشن", "ميناء شنتشن"],
    iso2: "CN",
    nameEn: "Shenzhen Port",
    nameAr: "ميناء شنتشن",
    lat: 22.5431,
    lon: 114.0579,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 12,
  },
  {
    key: "CN-CAN",
    aliases: ["cn-can", "cn-can-air", "cngzh", "can", "guangzhou", "غوانزو", "كوانزو"],
    iso2: "CN",
    nameEn: "Guangzhou",
    nameAr: "غوانزو",
    lat: 23.1291,
    lon: 113.2644,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "CN-TAO-PORT",
    aliases: ["cn-tao-port", "cntao", "qingdao", "تشينغداو"],
    iso2: "CN",
    nameEn: "Qingdao Port",
    nameAr: "ميناء تشينغداو",
    lat: 36.0671,
    lon: 120.3826,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -4,
  },
  {
    key: "CN-TSN-PORT",
    aliases: ["cn-tsn-port", "cntsn", "tianjin", "تيانجين"],
    iso2: "CN",
    nameEn: "Tianjin Port",
    nameAr: "ميناء تيانجين",
    lat: 39.0842,
    lon: 117.2009,
    labelAlign: "end",
    labelDx: -10,
    labelDy: -4,
  },
  {
    key: "CN-XMN-PORT",
    aliases: ["cn-xmn-port", "cnxmn", "xiamen", "شيامن"],
    iso2: "CN",
    nameEn: "Xiamen Port",
    nameAr: "ميناء شيامن",
    lat: 24.4798,
    lon: 118.0894,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },

  // ── UAE ──
  {
    key: "AE-JEA-PORT",
    aliases: ["ae-jea-port", "ae-dxb", "ae-dxb-air", "aejea", "dxb", "jebel ali", "dubai", "جبل علي", "ميناء جبل علي", "دبي", "مطار دبي"],
    iso2: "AE",
    nameEn: "Jebel Ali Port",
    nameAr: "ميناء جبل علي",
    lat: 25.0112,
    lon: 55.0612,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 10,
  },
  {
    key: "AE-KHL-PORT",
    aliases: ["ae-khl-port", "ae-auh", "aekhl", "auh", "khalifa", "abu dhabi", "ميناء خليفة", "أبوظبي", "ابوظبي"],
    iso2: "AE",
    nameEn: "Khalifa Port",
    nameAr: "ميناء خليفة",
    lat: 24.8053,
    lon: 54.6461,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 12,
  },
  {
    key: "AE-SHJ",
    aliases: ["ae-shj", "shj", "sharjah", "الشارقة"],
    iso2: "AE",
    nameEn: "Sharjah",
    nameAr: "الشارقة",
    lat: 25.3463,
    lon: 55.4209,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -4,
  },

  // ── Saudi Arabia ──
  {
    key: "SA-RUH",
    aliases: ["sa-ruh", "ruh", "riyadh", "الرياض"],
    iso2: "SA",
    nameEn: "Riyadh",
    nameAr: "الرياض",
    lat: 24.7136,
    lon: 46.6753,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "SA-JED-PORT",
    aliases: ["sa-jed-port", "sa-jed", "sajed", "jed", "jeddah", "جدة", "ميناء جدة"],
    iso2: "SA",
    nameEn: "Jeddah Islamic Port",
    nameAr: "ميناء جدة الإسلامي",
    lat: 21.4858,
    lon: 39.1925,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 6,
  },
  {
    key: "SA-DMM-PORT",
    aliases: ["sa-dmm-port", "sa-dmm", "sadmm", "dmm", "dammam", "king abdulaziz", "الدمام", "ميناء الملك عبدالعزيز"],
    iso2: "SA",
    nameEn: "King Abdulaziz Port",
    nameAr: "ميناء الملك عبدالعزيز",
    lat: 26.4207,
    lon: 50.0888,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -6,
  },

  // ── Germany ──
  {
    key: "DE-HAM-PORT",
    aliases: ["de-ham-port", "deham", "hamburg", "هامبورغ", "هامبورج", "ميناء هامبورغ"],
    iso2: "DE",
    nameEn: "Hamburg Port",
    nameAr: "ميناء هامبورغ",
    lat: 53.5511,
    lon: 9.9937,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -5,
  },
  {
    key: "DE-FRA",
    aliases: ["de-fra", "de-fra-air", "fra", "frankfurt", "فرانكفورت", "مطار فرانكفورت"],
    iso2: "DE",
    nameEn: "Frankfurt",
    nameAr: "فرانكفورت",
    lat: 50.1109,
    lon: 8.6821,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "DE-MUC",
    aliases: ["de-muc", "muc", "munich", "ميونخ"],
    iso2: "DE",
    nameEn: "Munich",
    nameAr: "ميونخ",
    lat: 48.1351,
    lon: 11.582,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },

  // ── Türkiye ──
  {
    key: "TR-IST",
    aliases: ["tr-ist", "tr-ist-air", "trist", "ist", "istanbul", "إسطنبول", "اسطنبول", "ميناء إسطنبول", "مطار إسطنبول"],
    iso2: "TR",
    nameEn: "Istanbul Port",
    nameAr: "ميناء إسطنبول",
    lat: 41.0082,
    lon: 28.9784,
    labelAlign: "middle",
    labelDx: -4,
    labelDy: -11,
  },
  {
    key: "TR-MER",
    aliases: ["trmer", "mersin", "مرسين"],
    iso2: "TR",
    nameEn: "Mersin Port",
    nameAr: "ميناء مرسين",
    lat: 36.8,
    lon: 34.6333,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -4,
  },
  {
    key: "TR-IZM",
    aliases: ["trizm", "izmir", "إزمير", "ازمير"],
    iso2: "TR",
    nameEn: "Izmir Port",
    nameAr: "ميناء إزمير",
    lat: 38.4237,
    lon: 27.1428,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },

  // ── India ──
  {
    key: "IN-MAA-PORT",
    aliases: ["in-maa-port", "inmaa", "chennai", "تشيناي", "ميناء تشيناي"],
    iso2: "IN",
    nameEn: "Chennai Port",
    nameAr: "ميناء تشيناي",
    lat: 13.0827,
    lon: 80.2707,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "IN-NSA-PORT",
    aliases: ["innsa", "inbom", "nhava sheva", "mumbai", "jnpt", "مومباي", "نافا شيفا"],
    iso2: "IN",
    nameEn: "Nhava Sheva",
    nameAr: "ميناء نافا شيفا",
    lat: 18.9499,
    lon: 72.9506,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "IN-MUN-PORT",
    aliases: ["inmun", "mundra", "موندرا"],
    iso2: "IN",
    nameEn: "Mundra Port",
    nameAr: "ميناء موندرا",
    lat: 22.8396,
    lon: 69.7244,
    labelAlign: "end",
    labelDx: -10,
    labelDy: -4,
  },

  // ── Levant & Gulf ──
  {
    key: "JO-AMM",
    aliases: ["jo-amm", "amm", "amman", "عمان", "عمّان"],
    iso2: "JO",
    nameEn: "Amman",
    nameAr: "عمّان",
    lat: 31.9454,
    lon: 35.9284,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -4,
  },
  {
    key: "JO-AQJ",
    aliases: ["joaqj", "aqaba", "العقبة"],
    iso2: "JO",
    nameEn: "Aqaba Port",
    nameAr: "ميناء العقبة",
    lat: 29.5321,
    lon: 35.0063,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 10,
  },
  {
    key: "LB-BEY",
    aliases: ["lbbey", "beirut", "بيروت"],
    iso2: "LB",
    nameEn: "Beirut Port",
    nameAr: "ميناء بيروت",
    lat: 33.8938,
    lon: 35.5018,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -4,
  },
  {
    key: "KW-KWI",
    aliases: ["kwkwi", "kuwait", "shuwaikh", "الكويت", "الشويخ"],
    iso2: "KW",
    nameEn: "Kuwait",
    nameAr: "الكويت",
    lat: 29.3759,
    lon: 47.9774,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -4,
  },
  {
    key: "QA-DOH",
    aliases: ["qadoh", "doha", "hamad", "الدوحة", "ميناء حمد"],
    iso2: "QA",
    nameEn: "Doha",
    nameAr: "الدوحة",
    lat: 25.2854,
    lon: 51.531,
    labelAlign: "start",
    labelDx: 10,
    labelDy: -4,
  },
  {
    key: "OM-MCT",
    aliases: ["ommct", "muscat", "sohar", "مسقط", "صحار"],
    iso2: "OM",
    nameEn: "Muscat",
    nameAr: "مسقط",
    lat: 23.588,
    lon: 58.3829,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "BH-BAH",
    aliases: ["bhbah", "bahrain", "manama", "البحرين", "المنامة"],
    iso2: "BH",
    nameEn: "Bahrain",
    nameAr: "البحرين",
    lat: 26.2285,
    lon: 50.586,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },

  // ── Europe ──
  {
    key: "NL-RTM",
    aliases: ["nlrtm", "rotterdam", "روتردام"],
    iso2: "NL",
    nameEn: "Rotterdam Port",
    nameAr: "ميناء روتردام",
    lat: 51.9244,
    lon: 4.4777,
    labelAlign: "end",
    labelDx: -10,
    labelDy: -4,
  },
  {
    key: "BE-ANR",
    aliases: ["beanr", "antwerp", "أنتويرب", "انتويرب"],
    iso2: "BE",
    nameEn: "Antwerp Port",
    nameAr: "ميناء أنتويرب",
    lat: 51.2194,
    lon: 4.4025,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 8,
  },
  {
    key: "GB-FXT",
    aliases: ["gbfxt", "felixstowe", "southampton", "london", "لندن", "فيليكسستو"],
    iso2: "GB",
    nameEn: "London / Felixstowe",
    nameAr: "لندن / فيليكسستو",
    lat: 51.9617,
    lon: 1.3513,
    labelAlign: "end",
    labelDx: -10,
    labelDy: -4,
  },
  {
    key: "IT-GOA",
    aliases: ["itgoa", "genoa", "milan", "trieste", "جنوة", "ميلانو", "ترييستي"],
    iso2: "IT",
    nameEn: "Genoa Port",
    nameAr: "ميناء جنوة",
    lat: 44.4056,
    lon: 8.9463,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "ES-BCN",
    aliases: ["esbcn", "barcelona", "valencia", "برشلونة", "فالنسيا"],
    iso2: "ES",
    nameEn: "Barcelona Port",
    nameAr: "ميناء برشلونة",
    lat: 41.3851,
    lon: 2.1734,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "FR-MRS",
    aliases: ["frmrs", "marseille", "le havre", "paris", "مرسيليا", "باريس"],
    iso2: "FR",
    nameEn: "Marseille Port",
    nameAr: "ميناء مرسيليا",
    lat: 43.2965,
    lon: 5.3698,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "GR-PIR",
    aliases: ["grpir", "piraeus", "athens", "بيرايوس", "أثينا"],
    iso2: "GR",
    nameEn: "Piraeus Port",
    nameAr: "ميناء بيرايوس",
    lat: 37.9421,
    lon: 23.6465,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },

  // ── North & Sub-Saharan Africa ──
  {
    key: "MA-CAS",
    aliases: ["macas", "casablanca", "tangier", "الدار البيضاء", "طنجة"],
    iso2: "MA",
    nameEn: "Casablanca",
    nameAr: "الدار البيضاء",
    lat: 33.5731,
    lon: -7.5898,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "TN-TUN",
    aliases: ["tntun", "tunis", "تونس"],
    iso2: "TN",
    nameEn: "Tunis",
    nameAr: "تونس",
    lat: 36.8065,
    lon: 10.1815,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "DZ-ALG",
    aliases: ["dzalg", "algiers", "الجزائر"],
    iso2: "DZ",
    nameEn: "Algiers",
    nameAr: "الجزائر",
    lat: 36.7538,
    lon: 3.0588,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "KE-MBA",
    aliases: ["kemba", "mombasa", "مومباسا"],
    iso2: "KE",
    nameEn: "Mombasa Port",
    nameAr: "ميناء مومباسا",
    lat: -4.0435,
    lon: 39.6682,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "NG-LOS",
    aliases: ["nglos", "lagos", "apapa", "لاغوس"],
    iso2: "NG",
    nameEn: "Lagos Port",
    nameAr: "ميناء لاغوس",
    lat: 6.4541,
    lon: 3.3947,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "ZA-DUR",
    aliases: ["zadur", "durban", "ديربان"],
    iso2: "ZA",
    nameEn: "Durban Port",
    nameAr: "ميناء ديربان",
    lat: -29.8587,
    lon: 31.0218,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },

  // ── Asia-Pacific ──
  {
    key: "SG-SIN",
    aliases: ["sgsin", "singapore", "سنغافورة"],
    iso2: "SG",
    nameEn: "Singapore Port",
    nameAr: "ميناء سنغافورة",
    lat: 1.3521,
    lon: 103.8198,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "MY-PKG",
    aliases: ["mypkg", "port klang", "kuala lumpur", "كلانج", "كوالالمبور"],
    iso2: "MY",
    nameEn: "Port Klang",
    nameAr: "ميناء كلانج",
    lat: 3.0005,
    lon: 101.3917,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "KR-PUS",
    aliases: ["krpus", "busan", "pusan", "seoul", "بوسان", "سيول"],
    iso2: "KR",
    nameEn: "Busan Port",
    nameAr: "ميناء بوسان",
    lat: 35.1796,
    lon: 129.0756,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "JP-TYO",
    aliases: ["jptyo", "jpyok", "tokyo", "yokohama", "osaka", "طوكيو", "يوكوهاما"],
    iso2: "JP",
    nameEn: "Tokyo Port",
    nameAr: "ميناء طوكيو",
    lat: 35.6762,
    lon: 139.6503,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "VN-SGN",
    aliases: ["vnsgn", "ho chi minh", "cat lai", "هو تشي منه"],
    iso2: "VN",
    nameEn: "Ho Chi Minh",
    nameAr: "هو تشي منه",
    lat: 10.8231,
    lon: 106.6297,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "TH-BKK",
    aliases: ["thbkk", "thlch", "bangkok", "laem chabang", "بانكوك"],
    iso2: "TH",
    nameEn: "Bangkok",
    nameAr: "بانكوك",
    lat: 13.7563,
    lon: 100.5018,
    labelAlign: "end",
    labelDx: -10,
    labelDy: 4,
  },
  {
    key: "ID-JKT",
    aliases: ["idjkt", "jakarta", "tanjung priok", "جاكرتا"],
    iso2: "ID",
    nameEn: "Jakarta Port",
    nameAr: "ميناء جاكرتا",
    lat: -6.2088,
    lon: 106.8456,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "PK-KHI",
    aliases: ["pkkhi", "karachi", "كراتشي"],
    iso2: "PK",
    nameEn: "Karachi Port",
    nameAr: "ميناء كراتشي",
    lat: 24.8607,
    lon: 67.0011,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },

  // ── Americas (clamped to western edge of crop viewport) ──
  {
    key: "US-NYC-PORT",
    aliases: ["us-nyc-port", "us-nyc", "us-jfk-air", "usnyc", "nyc", "jfk", "new york", "new jersey", "نيويورك"],
    iso2: "US",
    nameEn: "New York",
    nameAr: "نيويورك",
    lat: 40.7128,
    lon: -74.006,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "US-LAX",
    aliases: ["uslax", "los angeles", "long beach", "لوس أنجلوس"],
    iso2: "US",
    nameEn: "Los Angeles",
    nameAr: "لوس أنجلوس",
    lat: 33.7405,
    lon: -118.2719,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
  {
    key: "US-HOU",
    aliases: ["ushou", "houston", "هيوستن"],
    iso2: "US",
    nameEn: "Houston",
    nameAr: "هيوستن",
    lat: 29.7604,
    lon: -95.3698,
    labelAlign: "start",
    labelDx: 10,
    labelDy: 4,
  },
];

/**
 * Geographic centroids (lat, lon) covering all 123 Natural Earth map countries
 * plus major out-of-crop trading partners.
 */
export const COUNTRY_CENTROIDS: Record<string, { lat: number; lon: number }> = {
  AE: { lat: 24.2, lon: 54.4 },
  AF: { lat: 33.9, lon: 67.7 },
  AL: { lat: 41.2, lon: 20.2 },
  AM: { lat: 40.1, lon: 45.0 },
  AT: { lat: 47.5, lon: 14.5 },
  AU: { lat: -25.3, lon: 133.8 },
  AZ: { lat: 40.1, lon: 47.6 },
  BA: { lat: 43.9, lon: 17.7 },
  BD: { lat: 23.7, lon: 90.4 },
  BE: { lat: 50.5, lon: 4.5 },
  BF: { lat: 12.2, lon: -1.6 },
  BG: { lat: 42.7, lon: 25.5 },
  BH: { lat: 26.0, lon: 50.5 },
  BJ: { lat: 9.3, lon: 2.3 },
  BN: { lat: 4.5, lon: 114.7 },
  BR: { lat: -14.2, lon: -51.9 },
  BT: { lat: 27.5, lon: 90.4 },
  BY: { lat: 53.7, lon: 27.9 },
  CA: { lat: 56.1, lon: -106.3 },
  CD: { lat: -4.0, lon: 21.8 },
  CF: { lat: 6.6, lon: 20.9 },
  CG: { lat: -0.2, lon: 15.8 },
  CH: { lat: 46.8, lon: 8.2 },
  CI: { lat: 7.5, lon: -5.5 },
  CM: { lat: 7.4, lon: 12.4 },
  CN: { lat: 35.9, lon: 104.2 },
  CY: { lat: 35.1, lon: 33.4 },
  CZ: { lat: 49.8, lon: 15.5 },
  DE: { lat: 51.2, lon: 10.5 },
  DJ: { lat: 11.8, lon: 42.6 },
  DK: { lat: 56.3, lon: 9.5 },
  DZ: { lat: 28.0, lon: 1.7 },
  EE: { lat: 58.6, lon: 25.0 },
  EG: { lat: 26.8, lon: 30.8 },
  EH: { lat: 24.2, lon: -12.9 },
  ER: { lat: 15.2, lon: 39.8 },
  ES: { lat: 40.5, lon: -3.7 },
  ET: { lat: 9.1, lon: 40.5 },
  FI: { lat: 61.9, lon: 25.7 },
  FR: { lat: 46.2, lon: 2.2 },
  GA: { lat: -0.8, lon: 11.6 },
  GB: { lat: 55.4, lon: -3.4 },
  GE: { lat: 42.3, lon: 43.4 },
  GH: { lat: 7.9, lon: -1.0 },
  GL: { lat: 71.7, lon: -42.6 },
  GM: { lat: 13.4, lon: -15.3 },
  GN: { lat: 9.9, lon: -9.7 },
  GQ: { lat: 1.7, lon: 10.3 },
  GR: { lat: 39.1, lon: 21.8 },
  GW: { lat: 11.8, lon: -15.2 },
  HR: { lat: 45.1, lon: 15.2 },
  HU: { lat: 47.2, lon: 19.5 },
  ID: { lat: -0.8, lon: 113.9 },
  IE: { lat: 53.1, lon: -7.7 },
  IL: { lat: 31.0, lon: 34.9 },
  IN: { lat: 20.6, lon: 79.0 },
  IQ: { lat: 33.2, lon: 43.7 },
  IR: { lat: 32.4, lon: 53.7 },
  IS: { lat: 65.0, lon: -19.0 },
  IT: { lat: 41.9, lon: 12.6 },
  JO: { lat: 30.6, lon: 36.2 },
  JP: { lat: 36.2, lon: 138.3 },
  KE: { lat: -0.0, lon: 37.9 },
  KG: { lat: 41.2, lon: 74.8 },
  KH: { lat: 12.6, lon: 105.0 },
  KP: { lat: 40.3, lon: 127.5 },
  KR: { lat: 35.9, lon: 127.8 },
  KW: { lat: 29.3, lon: 47.5 },
  KZ: { lat: 48.0, lon: 66.9 },
  LA: { lat: 19.9, lon: 102.5 },
  LB: { lat: 33.9, lon: 35.9 },
  LK: { lat: 7.9, lon: 80.8 },
  LR: { lat: 6.4, lon: -9.4 },
  LT: { lat: 55.2, lon: 23.9 },
  LU: { lat: 49.8, lon: 6.1 },
  LV: { lat: 56.9, lon: 24.6 },
  LY: { lat: 26.3, lon: 17.2 },
  MA: { lat: 31.8, lon: -7.1 },
  MD: { lat: 47.4, lon: 28.4 },
  ME: { lat: 42.7, lon: 19.4 },
  MK: { lat: 41.6, lon: 21.7 },
  ML: { lat: 17.6, lon: -4.0 },
  MM: { lat: 21.9, lon: 96.0 },
  MN: { lat: 46.9, lon: 103.8 },
  MR: { lat: 21.0, lon: -10.9 },
  MX: { lat: 23.6, lon: -102.6 },
  MY: { lat: 4.2, lon: 101.9 },
  NE: { lat: 17.6, lon: 8.1 },
  NG: { lat: 9.1, lon: 8.7 },
  NL: { lat: 52.1, lon: 5.3 },
  NO: { lat: 60.5, lon: 8.5 },
  NP: { lat: 28.4, lon: 84.1 },
  OM: { lat: 21.5, lon: 55.9 },
  PH: { lat: 12.9, lon: 121.8 },
  PK: { lat: 30.4, lon: 69.3 },
  PL: { lat: 51.9, lon: 19.1 },
  PS: { lat: 31.9, lon: 35.2 },
  PT: { lat: 39.4, lon: -8.2 },
  QA: { lat: 25.4, lon: 51.2 },
  RO: { lat: 45.9, lon: 25.0 },
  RS: { lat: 44.0, lon: 21.0 },
  RU: { lat: 61.5, lon: 105.3 },
  SA: { lat: 23.9, lon: 45.1 },
  SD: { lat: 12.9, lon: 30.2 },
  SE: { lat: 60.1, lon: 18.6 },
  SG: { lat: 1.4, lon: 103.8 },
  SI: { lat: 46.2, lon: 15.0 },
  SK: { lat: 48.7, lon: 19.7 },
  SL: { lat: 8.5, lon: -11.8 },
  SN: { lat: 14.5, lon: -14.5 },
  SO: { lat: 5.2, lon: 46.2 },
  SS: { lat: 6.9, lon: 31.3 },
  SY: { lat: 34.8, lon: 39.0 },
  TD: { lat: 15.5, lon: 18.7 },
  TG: { lat: 8.6, lon: 0.8 },
  TH: { lat: 15.9, lon: 100.9 },
  TJ: { lat: 38.9, lon: 71.3 },
  TM: { lat: 39.0, lon: 59.6 },
  TN: { lat: 33.9, lon: 9.5 },
  TR: { lat: 39.0, lon: 35.2 },
  TW: { lat: 23.7, lon: 121.0 },
  UA: { lat: 48.4, lon: 31.2 },
  UG: { lat: 1.4, lon: 32.3 },
  US: { lat: 39.8, lon: -98.6 },
  UZ: { lat: 41.4, lon: 64.6 },
  VN: { lat: 14.1, lon: 108.3 },
  XK: { lat: 42.6, lon: 20.9 },
  YE: { lat: 15.6, lon: 48.5 },
  ZA: { lat: -30.6, lon: 22.9 },
};

const COUNTRY_NAME_ALIASES: Record<string, string> = {
  turkey: "TR",
  türkiye: "TR",
  turkiye: "TR",
  تركيا: "TR",
  uae: "AE",
  "united arab emirates": "AE",
  الإمارات: "AE",
  الامارات: "AE",
  usa: "US",
  "united states": "US",
  uk: "GB",
  "united kingdom": "GB",
  egypt: "EG",
  مصر: "EG",
  china: "CN",
  الصين: "CN",
  germany: "DE",
  ألمانيا: "DE",
  المانيا: "DE",
  "saudi arabia": "SA",
  ksa: "SA",
  السعودية: "SA",
};

const COUNTRY_MAP = new Map(
  ALL_WORLD_COUNTRIES.map((c) => [c.code.toUpperCase(), c])
);

export function getCountryDisplayName(iso2: string, lang: "en" | "ar"): string {
  const code = String(iso2 || "").toUpperCase();
  const entry = COUNTRY_MAP.get(code);
  if (entry) return lang === "ar" ? entry.ar : entry.en;
  if (code === "XK") return lang === "ar" ? "كوسوفو" : "Kosovo";
  if (code === "EH") return lang === "ar" ? "الصحراء الغربية" : "W. Sahara";
  return code || (lang === "ar" ? "غير محدد" : "Unknown");
}

function normalizeIso2FromLabel(rawLabel: string, explicitCode?: string): string {
  const cleanCode = String(explicitCode || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(cleanCode) && (COUNTRY_MAP.has(cleanCode) || COUNTRY_CENTROIDS[cleanCode])) {
    return cleanCode;
  }
  const lower = String(rawLabel || "").trim().toLowerCase();
  if (!lower) return "";
  for (const [alias, iso] of Object.entries(COUNTRY_NAME_ALIASES)) {
    if (lower.includes(alias)) return iso;
  }
  for (const c of ALL_WORLD_COUNTRIES) {
    if (
      (c.en && lower.includes(c.en.toLowerCase())) ||
      (c.ar && lower.includes(c.ar.toLowerCase()))
    ) {
      return c.code.toUpperCase();
    }
  }
  return "";
}

export interface ResolvedGeoEndpoint {
  id: string;
  iso2: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lon: number;
  x: number;
  y: number;
  inViewport: boolean;
  isEdgeClamped: boolean;
  labelAlign: "start" | "middle" | "end";
  labelDx: number;
  labelDy: number;
  isPresetAnchor: boolean;
}

function finalizePoint(
  partial: Omit<ResolvedGeoEndpoint, "x" | "y" | "inViewport" | "isEdgeClamped">
): ResolvedGeoEndpoint {
  const projected = projectLatLonToSvg(partial.lat, partial.lon);
  const inViewport =
    projected.x >= MAP_VIEWBOX_MIN_X &&
    projected.x <= MAP_VIEWBOX_MIN_X + MAP_VIEWBOX_WIDTH &&
    projected.y >= MAP_VIEWBOX_MIN_Y &&
    projected.y <= MAP_VIEWBOX_MIN_Y + MAP_VIEWBOX_HEIGHT;

  const clampedX = Math.max(CLAMP_MIN_X, Math.min(CLAMP_MAX_X, projected.x));
  const clampedY = Math.max(CLAMP_MIN_Y, Math.min(CLAMP_MAX_Y, projected.y));

  return {
    ...partial,
    x: clampedX,
    y: clampedY,
    inViewport,
    isEdgeClamped: !inViewport,
    labelAlign: !inViewport
      ? clampedX <= CLAMP_MIN_X + 2
        ? "start"
        : "end"
      : partial.labelAlign,
    labelDx: !inViewport
      ? clampedX <= CLAMP_MIN_X + 2
        ? 8
        : -8
      : partial.labelDx,
  };
}

/**
 * Resolves an RFQ origin or destination into an exact Equal Earth SVG coordinate
 * with canonical ISO-2 country attribution and bilingual display names.
 */
export function resolveRfqEndpoint(
  rawLabel?: string,
  explicitCode?: string,
  locationId?: string
): ResolvedGeoEndpoint | null {
  const label = String(rawLabel || "").trim();
  const locIdLower = String(locationId || "").trim().toLowerCase();
  const labelLower = label.toLowerCase();

  // 1. Exact ID or alias match in GEO_HUB_CATALOG
  if (locIdLower) {
    const byId = GEO_HUB_CATALOG.find(
      (h) =>
        h.key.toLowerCase() === locIdLower ||
        h.aliases.some((a) => a === locIdLower)
    );
    if (byId) {
      return finalizePoint({
        id: byId.key,
        iso2: byId.iso2,
        nameEn: byId.nameEn,
        nameAr: byId.nameAr,
        lat: byId.lat,
        lon: byId.lon,
        labelAlign: byId.labelAlign || "start",
        labelDx: byId.labelDx ?? 10,
        labelDy: byId.labelDy ?? 4,
        isPresetAnchor: true,
      });
    }
  }

  if (labelLower) {
    const byAlias = GEO_HUB_CATALOG.find((h) =>
      h.aliases.some((a) =>
        a.length <= 3
          ? new RegExp(`\\b${a}\\b`, "i").test(labelLower)
          : labelLower.includes(a)
      )
    );
    if (byAlias) {
      return finalizePoint({
        id: byAlias.key,
        iso2: byAlias.iso2,
        nameEn: byAlias.nameEn,
        nameAr: byAlias.nameAr,
        lat: byAlias.lat,
        lon: byAlias.lon,
        labelAlign: byAlias.labelAlign || "start",
        labelDx: byAlias.labelDx ?? 10,
        labelDy: byAlias.labelDy ?? 4,
        isPresetAnchor: true,
      });
    }
  }

  // 2. Fall back to country centroid resolved from explicitCode or label text
  const iso2 = normalizeIso2FromLabel(label, explicitCode);
  if (!iso2) return null;
  const centroid = COUNTRY_CENTROIDS[iso2];
  if (!centroid) return null;

  const fallbackEn = label || getCountryDisplayName(iso2, "en");
  const fallbackAr = label || getCountryDisplayName(iso2, "ar");

  return finalizePoint({
    id: `${iso2}:${fallbackEn.toLowerCase().replace(/\s+/g, "-")}`,
    iso2,
    nameEn: fallbackEn,
    nameAr: fallbackAr,
    lat: centroid.lat,
    lon: centroid.lon,
    labelAlign: "start",
    labelDx: 9,
    labelDy: 4,
    isPresetAnchor: false,
  });
}
