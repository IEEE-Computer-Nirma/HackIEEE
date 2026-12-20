import sourceCountries from "./country-codes.json";

interface SourceCountry {
  name: string;
  dial_code: string;
  code: string;
}

export interface CountryCodeOption {
  value: string;
  label: string;
  searchText: string;
}

// Country and dial-code source supplied by the user:
// https://gist.github.com/anubhavshrimal/75f6183458db8c453306f93521e93d37
const countries = sourceCountries as SourceCountry[];
const countriesByDialCode = new Map<string, SourceCountry[]>();

for (const country of countries) {
  const dialCode = `+${country.dial_code.replace(/\D/g, "")}`;
  const existing = countriesByDialCode.get(dialCode) ?? [];
  existing.push(country);
  countriesByDialCode.set(dialCode, existing);
}

export const COUNTRY_CODE_OPTIONS: CountryCodeOption[] = Array.from(
  countriesByDialCode,
  ([dialCode, groupedCountries]) => {
    const sortedCountries = groupedCountries
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
    const countryNames = sortedCountries.map((country) => country.name);
    const isoCodes = sortedCountries.map((country) => country.code);

    return {
      value: dialCode,
      label: `${dialCode} (${countryNames.join(" / ")})`,
      searchText: `${countryNames.join(" ")} ${isoCodes.join(" ")}`,
    };
  }
).sort((a, b) => {
  if (a.value === "+91") return -1;
  if (b.value === "+91") return 1;
  return a.label.localeCompare(b.label);
});

export interface CountryOption {
  value: string;
  label: string;
  searchText: string;
}

const uniqueCountriesByName = new Map<string, SourceCountry>();
for (const country of countries) {
  const name = country.name.trim();
  if (!name || uniqueCountriesByName.has(name)) continue;
  uniqueCountriesByName.set(name, { ...country, name });
}

export const COUNTRY_OPTIONS: CountryOption[] = Array.from(
  uniqueCountriesByName.values(),
  (country) => ({
    value: country.name,
    label: country.name,
    searchText: `${country.name} ${country.code}`,
  })
).sort((a, b) => {
  if (a.value === "India") return -1;
  if (b.value === "India") return 1;
  return a.label.localeCompare(b.label);
});

const KNOWN_DIAL_CODES = new Set(countriesByDialCode.keys());

function normalizeDialCode(dialCode: string): string {
  return `+${dialCode.replace(/\D/g, "")}`;
}

/** True when the dial code (e.g. "+1", "+91") exists in the country dataset. */
export function isKnownDialCode(dialCode?: string | null): boolean {
  if (!dialCode) return false;
  return KNOWN_DIAL_CODES.has(normalizeDialCode(dialCode));
}

/**
 * True when the value is a country name from the dataset. Country of residence is chosen
 * independently of the phone's dial code (e.g. a +1 number while living in India).
 */
export function isKnownCountryName(name?: string | null): boolean {
  if (!name) return false;
  return uniqueCountriesByName.has(name.trim());
}

/**
 * Splits a stored `registrations.phone` value ("+91 98765 43210") back into its
 * dial code and local number so it can be edited. Unparseable values keep the whole
 * string as the number with the fallback dial code.
 */
export function splitStoredPhone(
  phone?: string | null,
  fallbackDialCode = "+91"
): { countryCode: string; phoneNumber: string } {
  const trimmed = (phone || "").trim();
  const match = /^(\+\d{1,4})\s+(.+)$/.exec(trimmed);
  if (match && isKnownDialCode(match[1])) {
    return { countryCode: normalizeDialCode(match[1]), phoneNumber: match[2].trim() };
  }
  return { countryCode: fallbackDialCode, phoneNumber: trimmed };
}
