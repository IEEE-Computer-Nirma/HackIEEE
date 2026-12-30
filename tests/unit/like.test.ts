import { expect, it } from "vitest";
import { likeLiteral } from "@/app/lib/like";

it.each([
  ["plain@college.in", "plain@college.in"],
  ["a_b@college.in", "a\\_b@college.in"],
  ["%@college.in", "\\%@college.in"],
  ["a*b\\c@college.in", "a\\*b\\\\c@college.in"],
])("escapes %s", (input, expected) => {
  expect(likeLiteral(input)).toBe(expected);
});
