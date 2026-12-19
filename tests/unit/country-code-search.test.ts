import { describe, expect, it } from "vitest";
import {
  COUNTRY_CODE_OPTIONS,
  COUNTRY_OPTIONS,
  getCountryNameByDialCode,
} from "@/app/lib/country-codes";
import { filterSelectOptions } from "@/app/lib/select-search";

describe("country calling-code options", () => {
  it("includes the full country dataset while grouping countries that share a dial code", () => {
    expect(COUNTRY_CODE_OPTIONS.length).toBeGreaterThan(200);
    expect(COUNTRY_CODE_OPTIONS.find((option) => option.value === "+91")?.label).toContain("India");
    expect(COUNTRY_CODE_OPTIONS.find((option) => option.value === "+1")?.searchText).toContain("Canada");
  });

  it("finds dial codes by country name, ISO code, or calling-code digits", () => {
    expect(filterSelectOptions(COUNTRY_CODE_OPTIONS, "India").map((option) => option.value)).toContain("+91");
    expect(filterSelectOptions(COUNTRY_CODE_OPTIONS, "gb").map((option) => option.value)).toContain("+44");
    expect(filterSelectOptions(COUNTRY_CODE_OPTIONS, "+61").map((option) => option.value)).toContain("+61");
    expect(filterSelectOptions(COUNTRY_CODE_OPTIONS, "United States").map((option) => option.value)).toContain("+1");
  });

  it("returns no results for an unmatched country or code", () => {
    expect(filterSelectOptions(COUNTRY_CODE_OPTIONS, "Atlantis 999")).toEqual([]);
  });

  it("provides a separate searchable country list with India first", () => {
    expect(COUNTRY_OPTIONS.length).toBeGreaterThan(200);
    expect(COUNTRY_OPTIONS[0]?.value).toBe("India");
    expect(filterSelectOptions(COUNTRY_OPTIONS, "United States").map((o) => o.value)).toContain(
      "United States"
    );
    expect(filterSelectOptions(COUNTRY_OPTIONS, "gb").map((o) => o.value)).toContain(
      "United Kingdom"
    );
  });

  it("maps dial codes to the corresponding country name instead of defaulting to India", () => {
    expect(getCountryNameByDialCode("+91")).toBe("India");
    expect(getCountryNameByDialCode("+1")).toBe("United States");
    expect(getCountryNameByDialCode("+44")).toBe("United Kingdom");
    expect(getCountryNameByDialCode("+65")).toBe("Singapore");
    expect(getCountryNameByDialCode("+81")).toBe("Japan");
  });
});
