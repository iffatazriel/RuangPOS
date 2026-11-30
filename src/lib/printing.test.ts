import { afterEach, expect, it, vi } from "vitest";
import { thermalPageHeight, withPrintStyles } from "./printing";

afterEach(() => vi.unstubAllGlobals());
it("sizes thermal pages to the content plus a small margin", () => {
  expect(thermalPageHeight(96)).toBe(28);
  expect(thermalPageHeight(1920)).toBe(510);
  for (const value of [0, -1, NaN, Infinity]) expect(thermalPageHeight(value)).toBe(2);
});
it("measures using print styles and restores screen media even on failure", () => {
  const sheet = { mediaText: "print" };
  const printRule = { mediaText: "print" };
  const screenRule = { mediaText: "screen" };
  vi.stubGlobal("document", { styleSheets: [
    { media: sheet, cssRules: [{ cssRules: [{ media: printRule, cssRules: [] }, { media: screenRule }] }] },
    { media: { mediaText: "all" }, get cssRules() { throw new Error("Cross-origin"); } },
  ] });
  expect(withPrintStyles(() => {
    expect(sheet.mediaText).toBe("all");
    expect(printRule.mediaText).toBe("all");
    expect(screenRule.mediaText).toBe("screen");
    return 100;
  })).toBe(100);
  expect(sheet.mediaText).toBe("print");
  expect(printRule.mediaText).toBe("print");
  expect(() => withPrintStyles(() => { throw new Error("Measurement failed"); })).toThrow("Measurement failed");
  expect(sheet.mediaText).toBe("print");
  expect(printRule.mediaText).toBe("print");
});
