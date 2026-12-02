// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The look core gave the Colour Grading panel with Tailwind utilities, as plain
// CSS (the app's Tailwind build never scans an extension). `:where()` drops
// every rule to zero specificity, so a stylesheet that restyles the panel or
// its inputs wins over them. The type-size tokens follow Accessibility's Larger
// text. The hue and saturation fields drop the browser's spin buttons, which
// ignore the theme and sit over the digits in a field this narrow; the arrow
// keys still step them. Two columns of wheels become one when a wheel and its
// fields no longer fit side by side.

import type { UITokens } from "./safelight";

const P = "safelight-color-grading";

/** A wheel's widest size, in CSS px; it shrinks with a narrower column. */
export const WHEEL_SIZE = 112;

/** Three digits (hue 359, saturation 100) in the field's own font, so the
 *  width follows Larger text, plus core's NumberInput padding and the caret. */
export const VALUE_FIELD_WIDTH = "calc(3ch + 1rem + 2px)";

export const cls = {
  wheels: `${P}-wheels`,
  wheel: `${P}-wheel`,
  wheelCanvas: `${P}-wheel-canvas`,
  wheelLabel: `${P}-wheel-label`,
  values: `${P}-values`,
  slash: `${P}-slash`,
  luma: `${P}-luma`,
  ranges: `${P}-ranges`,
} as const;

export function colorGradingCss(t: UITokens): string {
  return `
:where(.${cls.wheels}) { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, max(6.5rem, calc((100% - 0.5rem) / 2))), 1fr)); column-gap: 0.5rem; row-gap: 0.75rem; }
:where(.${cls.wheel}) { min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 0.25rem; }
:where(.${cls.wheelCanvas}) { width: min(100%, ${WHEEL_SIZE}px); height: auto; aspect-ratio: 1; border-radius: 50%; }
:where(.${cls.wheelLabel}) { font-size: ${t.textXs}; color: ${t.textMuted}; }
:where(.${cls.values}) { display: flex; align-items: center; justify-content: center; font-size: ${t.text2xs}; font-variant-numeric: tabular-nums; color: ${t.textMuted}; }
:where(.${cls.values} input) { appearance: textfield; }
:where(.${cls.values} input)::-webkit-inner-spin-button,
:where(.${cls.values} input)::-webkit-outer-spin-button { -webkit-appearance: none; appearance: none; margin: 0; }
:where(.${cls.slash}) { margin-inline: 0.125rem; }
:where(.${cls.luma}) { width: 100%; }
:where(.${cls.ranges}) { margin-top: 0.75rem; border-top: 1px solid ${t.borderSubtle}; padding-top: 0.75rem; }
`;
}
