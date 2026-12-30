import { describe, expect, it } from "vitest";
import { STATUS_COLORS, statusBadgeClass } from "./utils";
import { t } from "./i18n";

describe("UI helpers & i18n", () => {
  it("maps statuses to consistent badge classes and colors", () => {
    expect(statusBadgeClass("CRITICAL")).toContain("red");
    expect(statusBadgeClass("COMPLETED")).toContain("emerald");
    expect(statusBadgeClass("SIMULATED")).toContain("amber");
    expect(STATUS_COLORS.ONLINE).toBe("#10B981");
  });

  it("provides bilingual Vietnamese and English labels", () => {
    expect(t("vi", "exploreDemo")).toContain("3D");
    expect(t("en", "exploreDemo")).toBe("Explore Live 3D Demo");
  });
});
