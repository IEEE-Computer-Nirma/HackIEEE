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

const PRIMARY_SHARED_DIAL_COUNTRIES: Record<string, string> = {
  "+1": "United States",
  "+7": "Russia",
  "+39": "Italy",
  "+44": "United Kingdom",
  "+47": "Norway",
  "+61": "Australia",
  "+212": "Morocco",
  "+262": "Reunion",
  "+358": "Finland",
  "+590": "Guadeloupe",
  "+599": "Netherlands Antilles",
};

/**
 * Resolves the country name from a dial code (e.g. "+91" -> "India", "+44" -> "United Kingdom").
 * Falls back to the first alphabetically sorted country for shared dial codes without a primary mapping.
 */
export function getCountryNameByDialCode(dialCode?: string | null): string {
  const normalized = `+${(dialCode || "+91").replace(/\D/g, "")}`;
  if (normalized === "+91" || normalized === "+") return "India";

  const grouped = countriesByDialCode.get(normalized);
  if (!grouped || grouped.length === 0) return "India";
  if (grouped.length === 1) return grouped[0].name;

  const preferred = PRIMARY_SHARED_DIAL_COUNTRIES[normalized];
  if (preferred && grouped.some((c) => c.name === preferred)) {
    return preferred;
  }

  return grouped
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))[0].name;
}
