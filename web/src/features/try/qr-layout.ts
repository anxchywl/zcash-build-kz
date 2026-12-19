import QRCode from "qrcode";

const FINDER = 7;
/** The shield in the middle takes at most this share of the width. Level H repairs about 30 percent of the code. */
const MARK_SHARE = 0.2;

export type QrLayout = {
  /** modules per side, without the quiet zone */
  size: number;
  /** data modules drawn one by one: not the three finder squares, not the cleared middle */
  dark: (x: number, y: number) => boolean;
  finders: Array<[x: number, y: number]>;
  /** the cleared square in the middle, whole modules */
  mark: { from: number; side: number };
};

export function layoutQr(value: string): QrLayout {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: "H" });
  const { size } = modules;
  const far = size - FINDER;
  // the size is always odd, so an odd square sits on whole modules
  const whole = Math.floor(size * MARK_SHARE);
  const side = whole % 2 ? whole : whole - 1;
  const from = (size - side) / 2;

  const inFinder = (x: number, y: number) => (y < FINDER && (x < FINDER || x >= far)) || (x < FINDER && y >= far);
  const inMark = (x: number, y: number) => x >= from && x < from + side && y >= from && y < from + side;
  return {
    size,
    dark: (x, y) =>
      x >= 0 && y >= 0 && x < size && y < size && !inFinder(x, y) && !inMark(x, y) && Boolean(modules.get(y, x)),
    finders: [[0, 0], [far, 0], [0, far]],
    mark: { from, side },
  };
}

const R = 0.5;

/** One module. A corner is round only where both neighbours are light, so connected modules stay one solid shape. */
function moduleShape({ dark }: QrLayout, x: number, y: number): string {
  const up = dark(x, y - 1);
  const down = dark(x, y + 1);
  const left = dark(x - 1, y);
  const right = dark(x + 1, y);
  const arc = (round: boolean, dx: number, dy: number, corner: string) => (round ? `a${R} ${R} 0 0 1 ${dx} ${dy}` : corner);
  return [
    `M${x + R} ${y}h${1 - 2 * R}`,
    arc(!up && !right, R, R, `h${R}v${R}`),
    arc(!down && !right, -R, R, `v${R}h-${R}`),
    arc(!down && !left, -R, -R, `h-${R}v-${R}`),
    arc(!up && !left, R, -R, `v-${R}h${R}`),
    "z",
  ].join("");
}

export function modulesPath(layout: QrLayout): string {
  let d = "";
  for (let y = 0; y < layout.size; y++) {
    for (let x = 0; x < layout.size; x++) if (layout.dark(x, y)) d += moduleShape(layout, x, y);
  }
  return d;
}
