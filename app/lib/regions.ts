import sourceCountries from "./country-codes.json";

export type Continent =
  | "Africa"
  | "Antarctica"
  | "Asia"
  | "Europe"
  | "North America"
  | "Oceania"
  | "South America";

const CONTINENT_CODES: Record<Continent, string> = {
  Africa:
    "DZ AO BJ BW BF BI CM CV CF TD KM CG CD CI DJ EG GQ ER ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU YT MA MZ NA NE NG RE RW SH ST SN SC SL SO ZA SS SD SZ TZ TG TN UG ZM ZW",
  Antarctica: "AQ GS",
  Asia: "AF AM AZ BH BD BT BN KH CN CX CC GE HK IN ID IR IQ IL IO JP JO KZ KP KR KW KG LA LB MO MY MV MN MM NP OM PK PS PH QA SA SG LK SY TW TJ TH TL TR TM AE UZ VN YE",
  Europe:
    "AX AL AD AT BY BE BA BG HR CY CZ DK EE FO FI FR DE GI GR GG VA HU IS IE IM IT JE LV LI LT LU MK MT MD MC ME NL NO PL PT RO RU SM RS SK SI ES SJ SE CH UA GB",
  "North America":
    "AI AG AW BS BB BZ BM CA KY CR CU DM DO SV GL GD GP GT HT HN JM MQ MX MS AN NI PA PR BL KN LC MF PM VC TT TC US VG VI",
  Oceania: "AS AU CK FJ PF GU KI MH FM NR NC NZ NU NF MP PW PG PN WS SB TK TO TV VU WF",
  "South America": "AR BO BR CL CO EC FK GF GY PY PE SR UY VE",
};

const continentByCode = new Map<string, Continent>();
for (const [continent, codes] of Object.entries(CONTINENT_CODES) as [Continent, string][]) {
  for (const code of codes.split(" ")) continentByCode.set(code, continent);
}

const codeByName = new Map(
  (sourceCountries as { name: string; code: string }[]).map((c) => [c.name.toLowerCase(), c.code])
);

const regionNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });

export interface Country {
  code: string;
  name: string;
  continent: Continent | null;
}

/** Resolves the country name stored on a registration to a code, a short name and a continent. */
export function resolveCountry(value: string | null | undefined): Country | null {
  const raw = value?.trim();
  if (!raw) return null;
  const code = codeByName.get(raw.toLowerCase());
  if (!code) return null;
  return {
    code,
    name: regionNames.of(code) ?? raw,
    continent: continentByCode.get(code) ?? null,
  };
}

/** Lowercase letters only, so "Tamil Nadu", "tamilnadu" and "TAMIL  NADU" share one key. */
function placeKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}]/gu, "");
}

/** Maps every spelling, and the correct name itself, to the correct name. */
function spellings(places: Record<string, string>): Map<string, string> {
  return new Map(
    Object.entries(places).flatMap(([name, variants]) =>
      [name, ...variants.split(",")].filter(Boolean).map((v) => [placeKey(v), name] as const)
    )
  );
}

const INDIAN_STATES = spellings({
  "Andaman and Nicobar Islands": "andaman and nicobar,andaman",
  "Andhra Pradesh": "andhra,ap",
  "Arunachal Pradesh": "arunachal",
  Assam: "",
  Bihar: "",
  Chandigarh: "",
  Chhattisgarh: "chattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu": "dadra and nagar haveli,daman and diu",
  Delhi: "new delhi,nct of delhi,delhi ncr",
  Goa: "",
  Gujarat: "gujrat,gujarath,gujurat,gj",
  Haryana: "hariyana",
  "Himachal Pradesh": "himachal,hp",
  "Jammu and Kashmir": "jammu kashmir,j&k",
  Jharkhand: "",
  Karnataka: "karnatka",
  Kerala: "",
  Ladakh: "",
  Lakshadweep: "",
  "Madhya Pradesh": "mp",
  Maharashtra: "maharastra,mh",
  Manipur: "",
  Meghalaya: "",
  Mizoram: "",
  Nagaland: "",
  Odisha: "orissa",
  Puducherry: "pondicherry",
  Punjab: "",
  Rajasthan: "rajsthan",
  Sikkim: "",
  "Tamil Nadu": "tamilnad,tn",
  Telangana: "telengana,ts",
  Tripura: "",
  "Uttar Pradesh": "up",
  Uttarakhand: "uttaranchal,uttrakhand",
  "West Bengal": "wb",
});

/** The part before "/", "," or "(": people type "Tamilnadu/India" and "Dhaka , Narayanganj". */
const firstPart = (value: string) => value.split(/[,/(]/)[0].trim();

/** States are typed by hand. Anything that is not an Indian state or union territory is dropped. */
export function resolveIndianState(value: string | null | undefined): string | null {
  return INDIAN_STATES.get(placeKey(firstPart(value ?? ""))) ?? null;
}

/** Renamed cities and the misspellings seen in registrations. Other cities keep the name as typed. */
const CITY_SPELLINGS = spellings({
  Ahmedabad: "ahemdabad,ahemedabad,ahmadabad,ahmdabad,ahmedabad city,amdavad",
  Bengaluru: "bangalore,bangaluru,banglaore,banglore,bengalore",
  Chattogram: "chittagong",
  Chennai: "chenai,madras",
  Delhi: "new delhi",
  Dhrangadhra: "dhranghdhra",
  Gurugram: "gurgaon",
  Jeddah: "jedda,jiddah",
  Kochi: "cochin",
  Kolkata: "calcutta",
  Kozhikode: "calicut",
  Mangaluru: "mangalore",
  Mehsana: "mahesana",
  Mumbai: "bombay",
  Mysuru: "mysore",
  Prayagraj: "allahabad",
  Puducherry: "pondicherry",
  Rajamahendravaram: "rajamahendradravaram,rajahmundry",
  Thiruvananthapuram: "trivandrum",
  Tiruchirappalli: "tiruchirapalli,trichy,tiruchy",
  Vadodara: "baroda",
  Varanasi: "banaras,benares",
  Visakhapatnam: "vizag,vishakhapatnam",
});

/** Places that are both a country or territory and a city. */
const CITY_COUNTRIES = new Set("DJ GT HK KW LU MC MO PA SG SM VA".split(" "));

/** Cities are typed by hand, so one city must not turn into several filter options. */
export function normalizeCity(value: string | null | undefined): string | null {
  const city = firstPart(value ?? "").replace(/\s+/g, " ");
  const key = placeKey(city);
  if (!key) return null;
  const known = CITY_SPELLINGS.get(key);
  if (known) return known;
  const country = resolveCountry(city);
  if (country && !CITY_COUNTRIES.has(country.code)) return null;
  return city.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase());
}
