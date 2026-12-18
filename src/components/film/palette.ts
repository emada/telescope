// A deterministic palette and layout for a film's designed title card,
// derived from its id: the same film always looks the same, everywhere.

/** "split": year on top, title below; "low": title at the foot; "framed": centred inside a frame. */
export type TitleCardLayout = "split" | "low" | "framed";

export type TitleCardPalette = {
  /** Base hue in degrees (0–359). */
  hue: number;
  /** Second hue for the deep end of the gradient. */
  hue2: number;
  /** CSS background: a coloured glow over a dark two-hue gradient. */
  background: string;
  /** Text colour. */
  ink: string;
  /** Border and frame colour. */
  line: string;
  layout: TitleCardLayout;
};

/** FNV-1a, 32 bit: small, stable and well spread for short ids. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const LAYOUTS: TitleCardLayout[] = ["split", "low", "framed"];

export function titleCardPalette(filmId: string): TitleCardPalette {
  const hash = hashString(filmId);
  const hue = hash % 360;
  const hue2 = (hue + 25 + ((hash >>> 9) % 70)) % 360;
  return {
    hue,
    hue2,
    background: `radial-gradient(130% 70% at 15% 0%, hsl(${hue} 55% 34% / 0.9) 0%, transparent 62%), linear-gradient(165deg, hsl(${hue} 38% 17%), hsl(${hue2} 45% 7%))`,
    ink: `hsl(${hue} 55% 90%)`,
    line: `hsl(${hue} 45% 55% / 0.35)`,
    layout: LAYOUTS[(hash >>> 4) % LAYOUTS.length],
  };
}
