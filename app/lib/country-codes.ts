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
