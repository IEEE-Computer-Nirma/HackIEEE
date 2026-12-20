import { describe, expect, it } from "vitest";
import {
  COUNTRY_CODE_OPTIONS,
  COUNTRY_OPTIONS,
  isKnownCountryName,
  isKnownDialCode,
  splitStoredPhone,
} from "@/app/lib/country-codes";
import { step1PersonalSchema } from "@/app/lib/registration-schema";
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

  it("validates country names and dial codes independently of each other", () => {
    expect(isKnownCountryName("India")).toBe(true);
    expect(isKnownCountryName("United States")).toBe(true);
    expect(isKnownCountryName("Gujarat")).toBe(false);
    expect(isKnownDialCode("+1")).toBe(true);
    expect(isKnownDialCode("+91")).toBe(true);
    expect(isKnownDialCode("+999")).toBe(false);
  });

  it("accepts a +1 phone number for a participant living in India", () => {
    const parsed = step1PersonalSchema.safeParse({
      fullName: "Deep Joshi",
      city: "Pune",
      state: "Maharashtra",
      country: "India",
      countryCode: "+1",
      phoneNumber: "415 555 0100",
      personalEmail: "deep@example.com",
      collegeEmail: "deep@nirmauni.ac.in",
      password: "longenough",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.country).toBe("India");
    expect(parsed.data?.countryCode).toBe("+1");
  });

  it("splits stored phone values back into dial code and number", () => {
    expect(splitStoredPhone("+1 415 555 0100")).toEqual({
      countryCode: "+1",
      phoneNumber: "415 555 0100",
    });
    expect(splitStoredPhone("+91 98765 43210")).toEqual({
      countryCode: "+91",
      phoneNumber: "98765 43210",
    });
    expect(splitStoredPhone("9876543210")).toEqual({
      countryCode: "+91",
      phoneNumber: "9876543210",
    });
  });
});
