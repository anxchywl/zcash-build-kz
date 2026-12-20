import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import challenge from "../../fixtures/api/challenge.json";
import { layoutQr, modulesPath } from "@/features/try/qr-layout";

const uri = challenge.accepts[0].extra.uri;
const layout = layoutQr(uri);
const { modules } = QRCode.create(uri, { errorCorrectionLevel: "H" });

/** Every module of the standard code, with what our drawing shows in its place. */
function compare() {
  const { mark, size } = layout;
  const inMark = (at: number) => at >= mark.from && at < mark.from + mark.side;
  const inFinder = (x: number, y: number) => layout.finders.some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
  let wrong = 0;
  let cleared = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) continue;
      if (inMark(x) && inMark(y)) cleared++;
      else if (layout.dark(x, y) !== Boolean(modules.get(y, x))) wrong++;
    }
  }
  return { wrong, share: cleared / (size * size) };
}

describe("payment QR code", () => {
  it("draws every module of the standard code outside the middle", () => {
    expect(layout.size).toBe(modules.size);
    expect(compare().wrong).toBe(0);
  });

  it("clears far less in the middle than level H repairs", () => {
    expect(layout.mark.side / layout.size).toBeLessThanOrEqual(0.2);
    expect(Number.isInteger(layout.mark.from)).toBe(true);
    expect(compare().share).toBeLessThan(0.05);
  });

  it("draws one closed shape per dark module", () => {
    let dark = 0;
    for (let y = 0; y < layout.size; y++) for (let x = 0; x < layout.size; x++) if (layout.dark(x, y)) dark++;
    expect(modulesPath(layout).match(/z/g)).toHaveLength(dark);
  });
});
