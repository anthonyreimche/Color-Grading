// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Preferences ▸ Colour Grading.

import type { SettingsContribution } from "./safelight";

export const RANGE_LABELS = "rangeLabels";

/** How the two range sliders are labelled. Core Slider's label column is a
 *  fixed 80 px: "Highlight Range" wraps to two lines in it at every UI scale,
 *  and with Larger text "Shadow Range" wraps too. Any other stored value reads
 *  as "short". */
export type RangeLabels = "short" | "full";

export const COLOR_GRADING_SETTINGS: SettingsContribution = {
  title: "Colour Grading",
  keywords: ["shadow range", "highlight range", "sliders", "labels"],
  fields: [
    {
      key: RANGE_LABELS,
      label: "Range slider labels",
      hint: "How the Shadow Range and Highlight Range sliders are labelled. Shadows and Highlights fit beside the other sliders; the full names say what they set, but Highlight Range always takes two lines, and with Larger text, Shadow Range does too.",
      type: "select",
      default: "short",
      options: [
        { value: "short", label: "Shadows, Highlights" },
        { value: "full", label: "Shadow Range, Highlight Range" },
      ],
    },
  ],
};
