// The panel draws core's Panel, closed by default, with four of core's colour
// wheels and the two blend-range sliders over the photo's grading, as core's
// Colour Grading panel did. Every edit writes the whole grading back; each
// gesture's end is one undoable step named after its wheel or slider. Core's
// ColourWheel turns the pointer, keys and typing into a hue and saturation
// with Colour Grading 3.1.2's maths and click rules (its own tests pin them);
// these pin that the panel stores what the wheel hands it, as 3.1.2 did.

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ColorGradingPanel, RANGE_TOOLTIPS } from "../src/ColorGradingPanel";
import { React, initRuntime } from "../src/rt";
import { RANGE_LABELS } from "../src/settings";
import { WHEEL_SIZE, cls, colorGradingCss } from "../src/styles";
import { DEFAULT_GRADING, fakeApi } from "./support/fake-api";

const GRADED = { ...DEFAULT_GRADING, shadows: { hue: 210, sat: 30, luma: -10 } };

afterEach(cleanup);

function setup(grading = GRADED) {
  const rig = fakeApi(grading);
  initRuntime(rig.api);
  const view = render(<ColorGradingPanel />);
  return { rig, view };
}

const labels = (rig: ReturnType<typeof setup>["rig"]) => rig.develop.getState().history.slice(1).map((h) => h.label);

describe("ColorGradingPanel", () => {
  it("is core's Colour Grading panel, closed by default", () => {
    const { rig } = setup();
    expect(rig.panelProps()).toEqual({ id: "Colour Grading", title: "Colour Grading", defaultOpen: false });
  });

  it("draws the four wheels with core's colour wheel, at their lightness and at most 112 px", () => {
    const { rig, view } = setup();
    const wheels = rig.wheels(view.container);
    expect(wheels.map(({ label, hue, saturation, lightness, maxSize }) => ({ label, hue, saturation, lightness, maxSize }))).toEqual([
      { label: "Shadows", hue: 210, saturation: 30, lightness: 35, maxSize: WHEEL_SIZE },
      { label: "Midtones", hue: 0, saturation: 0, lightness: 50, maxSize: WHEEL_SIZE },
      { label: "Highlights", hue: 0, saturation: 0, lightness: 65, maxSize: WHEEL_SIZE },
      { label: "Global", hue: 0, saturation: 0, lightness: 50, maxSize: WHEEL_SIZE },
    ]);
    expect(WHEEL_SIZE).toBe(112);
  });

  it("draws no wheel, field or canvas of its own", () => {
    const { view } = setup();
    expect(view.container.querySelector("canvas")).toBeNull();
    expect(view.container.querySelector("input")).toBeNull();
  });

  it("puts a double-click's puck back at the centre, the wheel's own reset", () => {
    const { rig, view } = setup();
    expect(rig.wheels(view.container).map((w) => w.defaultValue)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("gives each wheel its brightness slider under it", () => {
    const { rig, view } = setup();
    const levels = rig.wheels(view.container).map((w) => {
      const { onChange: _c, onCommit: _m, ...rest } = w.level!;
      return rest;
    });
    expect(levels).toEqual([
      { label: "brightness", value: -10, min: -100, max: 100, step: 1, defaultValue: 0 },
      { label: "brightness", value: 0, min: -100, max: 100, step: 1, defaultValue: 0 },
      { label: "brightness", value: 0, min: -100, max: 100, step: 1, defaultValue: 0 },
      { label: "brightness", value: 0, min: -100, max: 100, step: 1, defaultValue: 0 },
    ]);
  });

  it("then the two range sliders", () => {
    const { rig, view } = setup();
    const sliders = rig.sliders(view.container);
    expect(sliders.map(({ label, value, min, max, defaultValue, compact }) => ({ label, value, min, max, defaultValue, compact }))).toEqual([
      { label: "Shadows", value: 50, min: 0, max: 100, defaultValue: 50, compact: undefined },
      { label: "Highlights", value: 50, min: 0, max: 100, defaultValue: 50, compact: undefined },
    ]);
  });

  it("stores a wheel's hue and saturation as its range's hue and sat, keeping its luma, and commits under the wheel's name", () => {
    const { rig, view } = setup();
    const shadows = rig.wheels(view.container)[0];
    act(() => {
      shadows.onChange({ hue: 89.99999999999999, saturation: 56.60377358490566 });
      shadows.onCommit?.();
    });
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, shadows: { hue: 89.99999999999999, sat: 56.60377358490566, luma: -10 } } },
      { commitEdit: "Colour Grading – Shadows", detail: "Hue 90° · Saturation 57%" },
    ]);
  });

  it("writes a wheel's brightness into its range and commits under the wheel's name", () => {
    const { rig, view } = setup();
    const mid = rig.wheels(view.container)[1].level!;
    act(() => {
      mid.onChange(12);
      mid.onCommit?.();
    });
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, midtones: { hue: 0, sat: 0, luma: 12 } } },
      { commitEdit: "Colour Grading – Midtones" },
    ]);
  });

  it("makes a wheel's reset one Undo step that keeps its luma", () => {
    const { rig, view } = setup();
    const shadows = rig.wheels(view.container)[0];
    act(() => {
      shadows.onChange({ hue: 0, saturation: 0 });
      shadows.onCommit?.();
    });
    expect(rig.develop.getState().params.colorGrading.shadows).toEqual({ hue: 0, sat: 0, luma: -10 });
    expect(labels(rig)).toEqual(["Colour Grading – Shadows"]);
    act(() => rig.develop.getState().undo());
    expect(rig.develop.getState().params.colorGrading).toEqual(GRADED);
  });

  it("adds no step for a reset of a wheel that is already neutral", () => {
    const { rig, view } = setup();
    const midtones = rig.wheels(view.container)[1];
    act(() => {
      midtones.onChange({ hue: 0, saturation: 0 });
      midtones.onCommit?.();
    });
    expect(rig.develop.getState().historyIndex).toBe(0);
    expect(rig.develop.getState().params.colorGrading).toEqual(GRADED);
  });

  it("reads the grading at call time, so two writes in one event both land", () => {
    const { rig, view } = setup();
    const [shadows, , highlights] = rig.wheels(view.container);
    act(() => {
      shadows.onChange({ hue: 10, saturation: 20 });
      highlights.onChange({ hue: 30, saturation: 40 });
    });
    expect(rig.develop.getState().params.colorGrading).toEqual({
      ...GRADED,
      shadows: { hue: 10, sat: 20, luma: -10 },
      highlights: { hue: 30, sat: 40, luma: 0 },
    });
  });

  it("writes a blend range and commits under its own name", () => {
    const { rig, view } = setup();
    const range = rig.sliders(view.container)[1];
    act(() => {
      range.onChange(70);
      range.onCommit?.();
    });
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, highlightRange: 70 } },
      { commitEdit: "Colour Grading – Highlight Range" },
    ]);
  });

  it("shows whole numbers on its one-step sliders when the params hold fractions", () => {
    const { rig, view } = setup({
      ...GRADED,
      shadows: { hue: 210, sat: 30, luma: -10.4 },
      shadowRange: 12.37,
      highlightRange: 63.5,
    });
    expect(rig.wheels(view.container).map((w) => w.level!.value)).toEqual([-10, 0, 0, 0]);
    expect(rig.sliders(view.container).map((s) => s.value)).toEqual([12, 64]);
  });

  it("stacks the two range sliders in the kit's slider group", () => {
    const { rig, view } = setup();
    const group = view.container.querySelector(`.${cls.ranges} > [data-kit="stack"]`);
    expect(group?.getAttribute("data-gap")).toBe("2");
    expect(rig.sliders(group!).map((s) => s.label)).toEqual(["Shadows", "Highlights"]);
  });

  it("labels the range sliders short by default, with the full name as tooltip and group name", () => {
    const { rig, view } = setup();
    expect(rig.sliders(view.container).map((s) => [s.label, s.title])).toEqual([
      ["Shadows", RANGE_TOOLTIPS.shadowRange],
      ["Highlights", RANGE_TOOLTIPS.highlightRange],
    ]);
    const groups = [...view.container.querySelectorAll(`.${cls.ranges} [role="group"]`)];
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual(["Shadow Range", "Highlight Range"]);
  });

  it("uses the full range names when Preferences asks for them", () => {
    const { rig, view } = setup();
    act(() => rig.setSetting(RANGE_LABELS, "full"));
    expect(rig.sliders(view.container).map((s) => s.label)).toEqual(["Shadow Range", "Highlight Range"]);
    expect(view.container.querySelectorAll(`.${cls.ranges} [role="group"]`)).toHaveLength(0);
  });

  it("still commits the range sliders under their full names", () => {
    const { rig, view } = setup();
    const range = rig.sliders(view.container)[0];
    act(() => {
      range.onChange(30);
      range.onCommit?.();
    });
    expect(rig.calls.at(-1)).toEqual({ commitEdit: "Colour Grading – Shadow Range" });
  });
});

describe("its stylesheet", () => {
  const css = colorGradingCss(fakeApi().api.ui.tokens);

  it("drops to one column of wheels when two no longer fit", () => {
    expect(css).toContain("grid-template-columns: repeat(auto-fit, minmax(min(100%, max(6.5rem, calc((100% - 0.5rem) / 2))), 1fr));");
  });

  it("styles none of the wheel's own parts: core draws them", () => {
    expect(css).not.toMatch(/canvas|spin-button|wheel-label|values/);
  });
});
