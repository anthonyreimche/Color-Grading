// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Develop "Colour Grading" panel: four of core's colour wheels (Shadows,
// Midtones, Highlights, Global), each with its hue and saturation fields and a
// brightness slider, and the two blend-range sliders. Each gesture is one
// undoable step.

import { React, api } from "./rt";
import type { ColorGradingRange } from "./safelight";
import { RANGE_LABELS, type RangeLabels } from "./settings";
import { WHEEL_SIZE, cls } from "./styles";

type WheelKey = "shadows" | "midtones" | "highlights" | "global";
type RangeKey = "shadowRange" | "highlightRange";

export const RANGE_TOOLTIPS: Readonly<Record<RangeKey, string>> = {
  shadowRange: "Shadow Range: how far the Shadows wheel reaches up into the midtones",
  highlightRange: "Highlight Range: how far the Highlights wheel reaches down into the midtones",
};

const RANGES: readonly { key: RangeKey; label: string; short: string }[] = [
  { key: "shadowRange", label: "Shadow Range", short: "Shadows" },
  { key: "highlightRange", label: "Highlight Range", short: "Highlights" },
];

/** Each wheel's disc is drawn at the lightness of the tones it grades. */
const WHEELS: readonly { key: WheelKey; label: string; lightness: number }[] = [
  { key: "shadows", label: "Shadows", lightness: 35 },
  { key: "midtones", label: "Midtones", lightness: 50 },
  { key: "highlights", label: "Highlights", lightness: 65 },
  { key: "global", label: "Global", lightness: 50 },
];

function useSetting<T>(key: string, fallback: T): T {
  const read = () => api.settings.get(key, fallback);
  const [value, setValue] = React.useState(read);
  React.useEffect(() => api.settings.onChange(() => setValue(read())), []);
  return value;
}

export function ColorGradingPanel() {
  const { Panel, Slider, ColourWheel } = api.components;
  const { Stack } = api.ui;
  const useDevelopStore = api.stores.useDevelopStore;
  const params = useDevelopStore((s) => s.params);
  const setParam = useDevelopStore((s) => s.setParam);
  const commitEdit = useDevelopStore((s) => s.commitEdit);
  const fullLabels = useSetting<RangeLabels>(RANGE_LABELS, "short") === "full";
  const t = api.i18n.useT();

  const cg = params.colorGrading;

  // Reads the grading at call time: one event can write it more than once.
  const updateRange = (key: WheelKey, partial: Partial<ColorGradingRange>) => {
    const now = useDevelopStore.getState().params.colorGrading;
    setParam("colorGrading", { ...now, [key]: { ...now[key], ...partial } });
  };

  // Undo's step names are stored with the edit, so they stay English.
  const commit = (label: string, detail?: string) => void commitEdit(`Colour Grading – ${label}`, detail === undefined ? undefined : { detail });
  const commitWheel = (key: WheelKey, label: string) => {
    const { hue, sat } = useDevelopStore.getState().params.colorGrading[key];
    commit(label, `Hue ${Math.round(hue)}° · Saturation ${Math.round(sat)}%`);
  };

  return (
    <Panel id="Colour Grading" title={t("Colour Grading")} defaultOpen={false}>
      <div className={cls.wheels}>
        {WHEELS.map(({ key, label, lightness }) => (
          <ColourWheel
            key={key}
            label={t(label)}
            hue={cg[key].hue}
            saturation={cg[key].sat}
            lightness={lightness}
            maxSize={WHEEL_SIZE}
            onChange={({ hue, saturation }) => updateRange(key, { hue, sat: saturation })}
            onCommit={() => commitWheel(key, label)}
            level={{
              label: t("brightness"),
              value: Math.round(cg[key].luma),
              min: -100,
              max: 100,
              step: 1,
              defaultValue: 0,
              onChange: (v) => updateRange(key, { luma: v }),
              onCommit: () => commit(label),
            }}
          />
        ))}
      </div>

      <div className={cls.ranges}>
        <Stack gap={2}>
          {RANGES.map((r) => {
            const slider = (
              <Slider
                key={r.key}
                label={t(fullLabels ? r.label : r.short)}
                title={t(RANGE_TOOLTIPS[r.key])}
                value={Math.round(cg[r.key])}
                min={0}
                max={100}
                step={1}
                defaultValue={50}
                onChange={(v) => setParam("colorGrading", { ...useDevelopStore.getState().params.colorGrading, [r.key]: v })}
                onCommit={() => commit(r.label)}
              />
            );
            // Core's Slider names its range and value fields after the label
            // (its ariaLabel applies only to an empty label), so a short label
            // would name them as the wheel; the group carries the full name.
            return fullLabels ? (
              slider
            ) : (
              <div key={r.key} role="group" aria-label={t(r.label)}>
                {slider}
              </div>
            );
          })}
        </Stack>
      </div>
    </Panel>
  );
}
