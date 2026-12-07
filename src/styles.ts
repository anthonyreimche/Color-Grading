// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The panel's layout as plain CSS (the app's Tailwind build never scans an
// extension); core's ColourWheel draws each wheel. `:where()` drops every rule
// to zero specificity, so a stylesheet that restyles the panel wins over them.
// Two columns of wheels become one when a wheel no longer fits beside another.

import type { UITokens } from "./safelight";

const P = "safelight-color-grading";

/** A wheel's widest size, in CSS px; it shrinks with a narrower column. */
export const WHEEL_SIZE = 112;

export const cls = {
  wheels: `${P}-wheels`,
  ranges: `${P}-ranges`,
} as const;

export function colorGradingCss(t: UITokens): string {
  return `
:where(.${cls.wheels}) { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, max(6.5rem, calc((100% - 0.5rem) / 2))), 1fr)); column-gap: 0.5rem; row-gap: 0.75rem; }
:where(.${cls.ranges}) { margin-top: 0.75rem; border-top: 1px solid ${t.borderSubtle}; padding-top: 0.75rem; }
`;
}
