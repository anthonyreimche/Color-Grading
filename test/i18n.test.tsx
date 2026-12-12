// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Colour Grading in the interface's language (Safelight 3.2.11, #326). Its text
// is keyed by the English: the panel reads it through api.i18n, and what it
// registers (the panel's title, Preferences ▸ Colour Grading) Safelight
// translates under the same keys. Every locale file translates every key the
// extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ColorGradingPanel } from "../src/ColorGradingPanel";
import { activate } from "../src/index";
import { React, initRuntime } from "../src/rt";
import { RANGE_LABELS } from "../src/settings";
import manifest from "../safelight.json";
import { DEFAULT_GRADING, fakeApi } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(cleanup);

/** Every key Colour Grading shows: what it registers, and what its panel asks
 *  for in every state it has. */
function shownKeys(): Set<string> {
  const keys = new Set<string>();
  const rig = fakeApi();
  activate(rig.api);
  for (const p of rig.panels) keys.add(p.title);
  for (const s of rig.settingsSections) {
    if (s.title) keys.add(s.title);
    for (const f of s.fields) {
      keys.add(f.label);
      if (f.hint) keys.add(f.hint);
      if (f.type === "select") for (const o of f.options) keys.add(o.label);
    }
  }
  keys.add(manifest.name);
  for (const labels of ["short", "full"]) {
    rig.setSetting(RANGE_LABELS, labels);
    render(<ColorGradingPanel />);
    cleanup();
  }
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Colour Grading in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels its wheels and range sliders in the language in use", () => {
    const fr = locale("fr");
    const rig = fakeApi(DEFAULT_GRADING, { language: "fr", messages: fr });
    initRuntime(rig.api);
    const { container } = render(<ColorGradingPanel />);
    expect(rig.panelProps().title).toBe(fr["Colour Grading"]);
    expect(rig.wheels(container).map((w) => w.label)).toEqual([fr.Shadows, fr.Midtones, fr.Highlights, fr.Global]);
    expect(rig.wheels(container)[0].level?.label).toBe(fr.brightness);
    expect(rig.sliders(container).map((s) => [s.label, s.title])).toEqual([
      [fr.Shadows, fr["Shadow Range: how far the Shadows wheel reaches up into the midtones"]],
      [fr.Highlights, fr["Highlight Range: how far the Highlights wheel reaches down into the midtones"]],
    ]);
    expect(container.querySelector('[role="group"]')?.getAttribute("aria-label")).toBe(fr["Shadow Range"]);
    act(() => rig.setSetting(RANGE_LABELS, "full"));
    expect(rig.sliders(container).map((s) => s.label)).toEqual([fr["Shadow Range"], fr["Highlight Range"]]);
  });

  it("keeps Undo's step names in English", () => {
    const de = locale("de");
    const rig = fakeApi(DEFAULT_GRADING, { language: "de", messages: de });
    initRuntime(rig.api);
    const { container } = render(<ColorGradingPanel />);
    const wheel = rig.wheels(container)[0];
    act(() => {
      wheel.onChange({ hue: 30, saturation: 20 });
      wheel.onCommit?.();
    });
    const range = rig.sliders(container)[1];
    act(() => {
      range.onChange(70);
      range.onCommit?.();
    });
    expect(rig.develop.getState().history.slice(1).map((h) => h.label)).toEqual([
      "Colour Grading – Shadows",
      "Colour Grading – Highlight Range",
    ]);
  });
});
