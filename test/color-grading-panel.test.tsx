// The panel draws core's Panel, closed by default, with four wheels and the two
// blend-range sliders over the photo's grading, as core's Colour Grading panel
// did. Every edit writes the whole grading back; each gesture's end is one
// undoable step named after its wheel or slider.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColorGradingPanel, RANGE_TOOLTIPS } from "../src/ColorGradingPanel";
import { React, initRuntime } from "../src/rt";
import { RANGE_LABELS } from "../src/settings";
import { WHEEL_SIZE, cls, colorGradingCss } from "../src/styles";
import { DEFAULT_GRADING, THEMED_CROSSHAIR, TOKENS, fakeApi, stubCanvas } from "./support/fake-api";

const GRADED = { ...DEFAULT_GRADING, shadows: { hue: 210, sat: 30, luma: -10 } };

let restoreCanvas: () => void;
beforeEach(() => {
  restoreCanvas = stubCanvas();
});
afterEach(() => {
  cleanup();
  restoreCanvas();
});

function setup(grading = GRADED) {
  const rig = fakeApi(grading);
  initRuntime(rig.api);
  const view = render(<ColorGradingPanel />);
  return { rig, view };
}

const wheel = (label: string) => screen.getByTitle(new RegExp(`^${label} colour wheel`));

describe("ColorGradingPanel", () => {
  it("is core's Colour Grading panel, closed by default", () => {
    const { rig } = setup();
    expect(rig.panelProps()).toEqual({ title: "Colour Grading", defaultOpen: false });
  });

  it("draws the four wheels, labelled, with their hue and saturation", () => {
    const { view } = setup();
    expect([...view.container.querySelectorAll(`.${cls.wheelLabel}`)].map((e) => e.textContent)).toEqual([
      "Shadows",
      "Midtones",
      "Highlights",
      "Global",
    ]);
    const shadows = wheel("Shadows").parentElement!;
    expect([...shadows.querySelectorAll("input")].map((i) => i.value)).toEqual(["210", "30"]);
  });

  it("gives each wheel a luma slider, then the two range sliders", () => {
    const { rig, view } = setup();
    const sliders = rig.sliders(view.container);
    expect(sliders.map(({ label, value, min, max, defaultValue, compact }) => ({ label, value, min, max, defaultValue, compact }))).toEqual([
      { label: "", value: -10, min: -100, max: 100, defaultValue: 0, compact: true },
      { label: "", value: 0, min: -100, max: 100, defaultValue: 0, compact: true },
      { label: "", value: 0, min: -100, max: 100, defaultValue: 0, compact: true },
      { label: "", value: 0, min: -100, max: 100, defaultValue: 0, compact: true },
      { label: "Shadows", value: 50, min: 0, max: 100, defaultValue: 50, compact: undefined },
      { label: "Highlights", value: 50, min: 0, max: 100, defaultValue: 50, compact: undefined },
    ]);
  });

  it("writes a wheel's luma into its range and commits under the wheel's name", () => {
    const { rig, view } = setup();
    const midLuma = rig.sliders(view.container)[1];
    act(() => {
      midLuma.onChange(12);
      midLuma.onCommit?.();
    });
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, midtones: { hue: 0, sat: 0, luma: 12 } } },
      { commitEdit: "Colour Grading – Midtones" },
    ]);
  });

  it("writes a blend range and commits under its own name", () => {
    const { rig, view } = setup();
    const range = rig.sliders(view.container)[5];
    act(() => {
      range.onChange(70);
      range.onCommit?.();
    });
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, highlightRange: 70 } },
      { commitEdit: "Colour Grading – Highlight Range" },
    ]);
  });

  it("builds its hue and saturation fields from the app's number input", () => {
    setup();
    const inputs = wheel("Global").parentElement!.querySelectorAll("input");
    expect([...inputs].map((i) => i.dataset.kit)).toEqual(["number-input", "number-input"]);
  });

  it("takes a typed hue, wrapped into 0-360, and commits when the field loses focus", () => {
    const { rig } = setup();
    const [hue] = wheel("Global").parentElement!.querySelectorAll("input");
    fireEvent.change(hue, { target: { value: "390" } });
    fireEvent.blur(hue);
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, global: { hue: 30, sat: 0, luma: 0 } } },
      { commitEdit: "Colour Grading – Global" },
    ]);
  });

  it("wraps a typed negative hue round the wheel", () => {
    const { rig } = setup();
    const [hue] = wheel("Global").parentElement!.querySelectorAll("input");
    fireEvent.change(hue, { target: { value: "-30" } });
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, global: { hue: 330, sat: 0, luma: 0 } } },
    ]);
  });

  it("caps a typed saturation at 100, and ignores an empty field", () => {
    const { rig } = setup();
    const [, sat] = wheel("Highlights").parentElement!.querySelectorAll("input");
    fireEvent.change(sat, { target: { value: "" } });
    fireEvent.change(sat, { target: { value: "140" } });
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, highlights: { hue: 0, sat: 100, luma: 0 } } },
    ]);
  });

  it("resets a wheel's hue and saturation on double-click, keeping its luma", () => {
    const { rig } = setup();
    fireEvent.doubleClick(wheel("Shadows"));
    expect(rig.calls).toEqual([
      { setParam: "colorGrading", value: { ...GRADED, shadows: { hue: 0, sat: 0, luma: -10 } } },
      { commitEdit: "Colour Grading – Shadows" },
    ]);
  });

  it("gives the wheels the theme's crosshair cursor", () => {
    setup();
    expect(wheel("Midtones").style.cursor).toBe(THEMED_CROSSHAIR);
  });

  it("shows whole numbers on its one-step sliders when the params hold fractions", () => {
    const { rig, view } = setup({
      ...GRADED,
      shadows: { hue: 210, sat: 30, luma: -10.4 },
      shadowRange: 12.37,
      highlightRange: 63.5,
    });
    const sliders = rig.sliders(view.container);
    expect(sliders.map((s) => s.value)).toEqual([-10, 0, 0, 0, 12, 64]);
  });

  it("stacks the two range sliders in the kit's slider group", () => {
    const { rig, view } = setup();
    const group = view.container.querySelector(`.${cls.ranges} > [data-kit="stack"]`);
    expect(group?.getAttribute("data-gap")).toBe("2");
    expect(rig.sliders(group!).map((s) => s.label)).toEqual(["Shadows", "Highlights"]);
  });
});

const css = colorGradingCss(TOKENS);

describe("real-app check, 2026-12-01", () => {
  let restoreRect: () => void;
  beforeEach(() => {
    const rect = HTMLCanvasElement.prototype.getBoundingClientRect;
    const capture = HTMLCanvasElement.prototype.setPointerCapture;
    HTMLCanvasElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);
    HTMLCanvasElement.prototype.setPointerCapture = () => {};
    restoreRect = () => {
      HTMLCanvasElement.prototype.getBoundingClientRect = rect;
      HTMLCanvasElement.prototype.setPointerCapture = capture;
    };
  });
  afterEach(() => restoreRect());

  // One click as Chromium sends it: the pointer events carry no click count
  // (detail 0); only mousedown, mouseup and click do.
  const click = (el: HTMLElement, count: number, clientX: number, clientY: number) => {
    fireEvent.pointerDown(el, { detail: 0, clientX, clientY, pointerId: 1 });
    fireEvent.mouseDown(el, { detail: count, clientX, clientY });
    fireEvent.pointerUp(el, { detail: 0, clientX, clientY, pointerId: 1 });
    fireEvent.mouseUp(el, { detail: count, clientX, clientY });
    fireEvent.click(el, { detail: count, clientX, clientY });
  };

  // A click, then the second click of a double-click, as Chromium sends them.
  const doubleClick = (el: HTMLElement, clientX: number, clientY: number, secondX = clientX, secondY = clientY) => {
    click(el, 1, clientX, clientY);
    click(el, 2, secondX, secondY);
    fireEvent.doubleClick(el, { detail: 2, clientX: secondX, clientY: secondY });
  };

  it("sizes the hue and saturation fields for three digits", () => {
    setup();
    const inputs = [...wheel("Shadows").parentElement!.querySelectorAll("input")];
    expect(inputs.map((i) => i.dataset.width)).toEqual(["calc(3ch + 1rem + 2px)", "calc(3ch + 1rem + 2px)"]);
  });

  it("hides the browser's spin buttons on the hue and saturation fields", () => {
    expect(css).toContain(`:where(.${cls.values} input)::-webkit-inner-spin-button`);
    expect(css).toContain(`:where(.${cls.values} input)::-webkit-outer-spin-button`);
    expect(css).toContain(`:where(.${cls.values} input) { appearance: textfield; }`);
  });

  it("shows a hue just under 360 as 0, the value the field would take", () => {
    setup({ ...GRADED, shadows: { hue: 359.6, sat: 38, luma: 0 }, global: { hue: 359.4, sat: 10, luma: 0 } });
    const [shadowsHue] = wheel("Shadows").parentElement!.querySelectorAll("input");
    const [globalHue] = wheel("Global").parentElement!.querySelectorAll("input");
    expect([shadowsHue.value, globalHue.value]).toEqual(["0", "359"]);
  });

  it("names the hue and saturation fields in their tooltips", () => {
    setup();
    const [hue, sat] = wheel("Highlights").parentElement!.querySelectorAll("input");
    expect(hue.title).toBe("Highlights hue");
    expect(sat.title).toBe("Highlights saturation");
  });

  it("names each wheel's brightness slider for the tooltip and assistive tech", () => {
    const { rig, view } = setup();
    const luma = rig.sliders(view.container).slice(0, 4);
    expect(luma.map((s) => [s.ariaLabel, s.title])).toEqual([
      ["Shadows brightness", "Shadows brightness"],
      ["Midtones brightness", "Midtones brightness"],
      ["Highlights brightness", "Highlights brightness"],
      ["Global brightness", "Global brightness"],
    ]);
  });

  it("makes a double-click that clears a wheel one Undo step", () => {
    const { rig } = setup();
    doubleClick(wheel("Shadows"), WHEEL_SIZE / 2 + 30, WHEEL_SIZE / 2);
    const { history, historyIndex, params } = rig.develop.getState();
    expect(params.colorGrading.shadows).toEqual({ hue: 0, sat: 0, luma: -10 });
    expect(history.slice(1, historyIndex + 1).map((h) => h.label)).toEqual(["Colour Grading – Shadows"]);
    act(() => rig.develop.getState().undo());
    expect(rig.develop.getState().params.colorGrading).toEqual(GRADED);
  });

  it("adds no step for a double-click on a wheel that is already neutral", () => {
    const { rig } = setup();
    doubleClick(wheel("Midtones"), WHEEL_SIZE / 2 + 30, WHEEL_SIZE / 2);
    const { historyIndex, params } = rig.develop.getState();
    expect(historyIndex).toBe(0);
    expect(params.colorGrading).toEqual(GRADED);
  });

  it("keeps a drag's step when a quick click after it makes a double-click", () => {
    const { rig } = setup();
    const el = wheel("Shadows");
    const c = WHEEL_SIZE / 2;
    fireEvent.pointerDown(el, { detail: 0, clientX: c + 30, clientY: c, pointerId: 1 });
    fireEvent.mouseDown(el, { detail: 1, clientX: c + 30, clientY: c });
    fireEvent.pointerMove(el, { clientX: c, clientY: c + 30, pointerId: 1 });
    fireEvent.pointerUp(el, { detail: 0, clientX: c, clientY: c + 30, pointerId: 1 });
    fireEvent.mouseUp(el, { detail: 1, clientX: c, clientY: c + 30 });
    fireEvent.click(el, { detail: 1, clientX: c, clientY: c + 30 });
    click(el, 2, c, c + 30);
    fireEvent.doubleClick(el, { detail: 2 });
    const { history, historyIndex } = rig.develop.getState();
    expect(history.slice(1, historyIndex + 1).map((h) => h.label)).toEqual(["Colour Grading – Shadows", "Colour Grading – Shadows"]);
    act(() => rig.develop.getState().undo());
    expect(rig.develop.getState().params.colorGrading.shadows.hue).toBeCloseTo(90);
  });

  it("keeps a plain click on a wheel as its own step once no second click follows", () => {
    vi.useFakeTimers();
    const { rig } = setup();
    click(wheel("Global"), 1, WHEEL_SIZE / 2, WHEEL_SIZE / 2 + 20);
    expect(rig.develop.getState().params.colorGrading.global.hue).toBeCloseTo(90);
    expect(rig.develop.getState().history).toHaveLength(1);
    act(() => vi.advanceTimersByTime(500));
    vi.useRealTimers();
    const { history, historyIndex } = rig.develop.getState();
    expect(history.slice(1, historyIndex + 1).map((h) => h.label)).toEqual(["Colour Grading – Global"]);
  });

  it("makes a double-click whose second click drifted one Undo step", () => {
    const { rig } = setup();
    const c = WHEEL_SIZE / 2;
    doubleClick(wheel("Shadows"), c + 30, c, c + 28, c + 6);
    const { history, historyIndex, params } = rig.develop.getState();
    expect(params.colorGrading.shadows).toEqual({ hue: 0, sat: 0, luma: -10 });
    expect(history.slice(1, historyIndex + 1).map((h) => h.label)).toEqual(["Colour Grading – Shadows"]);
    act(() => rig.develop.getState().undo());
    expect(rig.develop.getState().params.colorGrading).toEqual(GRADED);
  });

  it("starts a new double-click after one has cleared a wheel", () => {
    const { rig } = setup();
    const c = WHEEL_SIZE / 2;
    doubleClick(wheel("Shadows"), c + 30, c);
    doubleClick(wheel("Shadows"), c, c + 30);
    const { history, historyIndex, params } = rig.develop.getState();
    expect(params.colorGrading.shadows).toEqual({ hue: 0, sat: 0, luma: -10 });
    expect(history.slice(1, historyIndex + 1).map((h) => h.label)).toEqual(["Colour Grading – Shadows"]);
  });

  describe("real-app check 2, 2026-12-01", () => {
    afterEach(() => vi.useRealTimers());

    const c = WHEEL_SIZE / 2;
    const labels = (rig: ReturnType<typeof setup>["rig"]) => rig.develop.getState().history.slice(1).map((h) => h.label);

    // Global brightness -30, then Undo: Redo would bring the -30 back.
    const withRedo = () => {
      const s = setup(DEFAULT_GRADING);
      const globalLuma = s.rig.sliders(s.view.container)[3];
      act(() => {
        globalLuma.onChange(-30);
        globalLuma.onCommit?.();
      });
      act(() => s.rig.develop.getState().undo());
      return s;
    };

    it("keeps the Redo a double-click on a neutral wheel never touched", () => {
      const { rig } = withRedo();
      doubleClick(wheel("Midtones"), c + 30, c);
      expect(rig.develop.getState().historyIndex).toBe(0);
      expect(labels(rig)).toEqual(["Colour Grading – Global"]);
      act(() => rig.develop.getState().redo());
      const { colorGrading } = rig.develop.getState().params;
      expect(colorGrading.global.luma).toBe(-30);
      expect(colorGrading.midtones).toEqual({ hue: 0, sat: 0, luma: 0 });
    });

    it("keeps the Redo through a drifting double-click on a neutral wheel", () => {
      const { rig } = withRedo();
      doubleClick(wheel("Highlights"), c + 30, c, c + 27, c + 6);
      expect(rig.develop.getState().historyIndex).toBe(0);
      expect(labels(rig)).toEqual(["Colour Grading – Global"]);
    });

    it("leaves no undone click steps behind a double-click that clears a graded wheel", () => {
      const { rig } = setup();
      doubleClick(wheel("Shadows"), c + 30, c);
      const { history, historyIndex } = rig.develop.getState();
      expect(historyIndex).toBe(history.length - 1);
      expect(labels(rig)).toEqual(["Colour Grading – Shadows"]);
    });

    it("keeps a neutral wheel clear through a triple-click, with no step", () => {
      vi.useFakeTimers();
      const { rig } = setup();
      const el = wheel("Midtones");
      doubleClick(el, c + 30, c);
      click(el, 3, c + 30, c);
      act(() => vi.advanceTimersByTime(1000));
      expect(rig.develop.getState().params.colorGrading).toEqual(GRADED);
      expect(rig.develop.getState().history).toHaveLength(1);
    });

    it("keeps a graded wheel cleared through a triple-click, as one step", () => {
      vi.useFakeTimers();
      const { rig } = setup();
      const el = wheel("Shadows");
      doubleClick(el, c + 30, c);
      click(el, 3, c + 28, c + 4);
      click(el, 4, c + 28, c + 4);
      act(() => vi.advanceTimersByTime(1000));
      expect(rig.develop.getState().params.colorGrading.shadows).toEqual({ hue: 0, sat: 0, luma: -10 });
      expect(labels(rig)).toEqual(["Colour Grading – Shadows"]);
    });

    it("waits for the double-click while its second press is held down", () => {
      vi.useFakeTimers();
      const { rig } = withRedo();
      const el = wheel("Midtones");
      click(el, 1, c + 30, c);
      act(() => vi.advanceTimersByTime(300));
      fireEvent.pointerDown(el, { detail: 0, clientX: c + 30, clientY: c, pointerId: 1 });
      fireEvent.mouseDown(el, { detail: 2, clientX: c + 30, clientY: c });
      act(() => vi.advanceTimersByTime(400));
      fireEvent.pointerUp(el, { detail: 0, clientX: c + 30, clientY: c, pointerId: 1 });
      fireEvent.mouseUp(el, { detail: 2, clientX: c + 30, clientY: c });
      fireEvent.click(el, { detail: 2, clientX: c + 30, clientY: c });
      fireEvent.doubleClick(el, { detail: 2, clientX: c + 30, clientY: c });
      expect(labels(rig)).toEqual(["Colour Grading – Global"]);
      expect(rig.develop.getState().historyIndex).toBe(0);
    });

    it("keeps a drag on the second press of a double-click", () => {
      const { rig } = setup();
      const el = wheel("Shadows");
      click(el, 1, c + 30, c);
      fireEvent.pointerDown(el, { detail: 0, clientX: c + 30, clientY: c, pointerId: 1 });
      fireEvent.mouseDown(el, { detail: 2, clientX: c + 30, clientY: c });
      fireEvent.pointerMove(el, { clientX: c, clientY: c + 30, pointerId: 1 });
      fireEvent.pointerUp(el, { detail: 0, clientX: c, clientY: c + 30, pointerId: 1 });
      fireEvent.mouseUp(el, { detail: 2, clientX: c, clientY: c + 30 });
      fireEvent.click(el, { detail: 2, clientX: c, clientY: c + 30 });
      fireEvent.doubleClick(el, { detail: 2, clientX: c, clientY: c + 30 });
      expect(rig.develop.getState().params.colorGrading.shadows.hue).toBeCloseTo(90);
      expect(labels(rig).at(-1)).toBe("Colour Grading – Shadows");
    });

    it("makes a waiting click its step before a key press, so Undo takes the click", () => {
      const { rig } = setup();
      click(wheel("Global"), 1, c, c + 20);
      fireEvent.keyDown(window, { key: "z", ctrlKey: true });
      expect(labels(rig)).toEqual(["Colour Grading – Global"]);
    });

    it("makes a waiting click its step when the pointer leaves the wheel", () => {
      const { rig } = setup();
      const el = wheel("Global");
      click(el, 1, c, c + 20);
      fireEvent.pointerLeave(el, { pointerId: 1 });
      expect(labels(rig)).toEqual(["Colour Grading – Global"]);
    });

    it("makes a waiting click its own step before the next edit in the panel", () => {
      const { rig, view } = setup();
      click(wheel("Global"), 1, c, c + 20);
      const range = rig.sliders(view.container)[4];
      act(() => {
        range.onChange(70);
        range.onCommit?.();
      });
      expect(labels(rig)).toEqual(["Colour Grading – Global", "Colour Grading – Shadow Range"]);
      expect(rig.develop.getState().history[1].params.colorGrading.shadowRange).toBe(50);
    });

    it("makes a waiting click its step when the panel goes away", () => {
      const { rig, view } = setup();
      click(wheel("Global"), 1, c, c + 20);
      view.unmount();
      expect(labels(rig)).toEqual(["Colour Grading – Global"]);
    });

    it("keeps a typed hue as its step when a double-click then clears the wheel", () => {
      const { rig } = setup();
      const el = wheel("Shadows");
      const [hue] = el.parentElement!.querySelectorAll("input");
      fireEvent.change(hue, { target: { value: "120" } });
      fireEvent.pointerDown(el, { detail: 0, clientX: c + 30, clientY: c, pointerId: 1 });
      fireEvent.mouseDown(el, { detail: 1, clientX: c + 30, clientY: c });
      fireEvent.blur(hue);
      fireEvent.pointerUp(el, { detail: 0, clientX: c + 30, clientY: c, pointerId: 1 });
      fireEvent.mouseUp(el, { detail: 1, clientX: c + 30, clientY: c });
      fireEvent.click(el, { detail: 1, clientX: c + 30, clientY: c });
      click(el, 2, c + 30, c);
      fireEvent.doubleClick(el, { detail: 2, clientX: c + 30, clientY: c });
      const { history, historyIndex } = rig.develop.getState();
      expect(history.slice(1).map((h) => h.params.colorGrading.shadows)).toEqual([
        { hue: 120, sat: 30, luma: -10 },
        { hue: 0, sat: 0, luma: -10 },
      ]);
      expect(historyIndex).toBe(2);
    });
  });

  it("lets a wheel shrink with a narrow dock instead of drawing a fixed size", () => {
    setup();
    const canvas = wheel("Shadows");
    expect(canvas.classList.contains(cls.wheelCanvas)).toBe(true);
    expect(canvas.style.width).toBe("");
    expect(canvas.style.height).toBe("");
    expect(css).toContain(`:where(.${cls.wheelCanvas}) { width: min(100%, ${WHEEL_SIZE}px); height: auto; aspect-ratio: 1;`);
    expect(css).toContain(`:where(.${cls.wheel}) { min-width: 0;`);
  });

  it("drops to one column of wheels when two no longer fit", () => {
    expect(css).toContain("grid-template-columns: repeat(auto-fit, minmax(min(100%, max(6.5rem, calc((100% - 0.5rem) / 2))), 1fr));");
  });

  it("draws the wheel at the size it is shown, interface scale included", () => {
    const dpr = window.devicePixelRatio;
    HTMLCanvasElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 134.5, 134.5);
    Object.defineProperty(window, "devicePixelRatio", { value: 1.75, configurable: true });
    try {
      setup();
      const canvas = wheel("Shadows") as HTMLCanvasElement;
      expect([canvas.width, canvas.height]).toEqual([235, 235]);
    } finally {
      Object.defineProperty(window, "devicePixelRatio", { value: dpr, configurable: true });
    }
  });

  it("takes up a cursor theme change the next time the pointer enters a wheel", () => {
    const { rig } = setup();
    rig.setCrosshair("copy");
    fireEvent.pointerEnter(wheel("Midtones"));
    expect(wheel("Midtones").style.cursor).toBe("copy");
  });

  it("labels the range sliders short by default, with the full name as tooltip and group name", () => {
    const { rig, view } = setup();
    const ranges = rig.sliders(view.container).slice(4);
    expect(ranges.map((s) => [s.label, s.title])).toEqual([
      ["Shadows", RANGE_TOOLTIPS.shadowRange],
      ["Highlights", RANGE_TOOLTIPS.highlightRange],
    ]);
    const groups = [...view.container.querySelectorAll(`.${cls.ranges} [role="group"]`)];
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual(["Shadow Range", "Highlight Range"]);
  });

  it("uses the full range names when Preferences asks for them", () => {
    const { rig, view } = setup();
    act(() => rig.setSetting(RANGE_LABELS, "full"));
    expect(rig.sliders(view.container).slice(4).map((s) => s.label)).toEqual(["Shadow Range", "Highlight Range"]);
    expect(view.container.querySelectorAll(`.${cls.ranges} [role="group"]`)).toHaveLength(0);
  });

  it("still commits the range sliders under their full names", () => {
    const { rig, view } = setup();
    const range = rig.sliders(view.container)[4];
    act(() => {
      range.onChange(30);
      range.onCommit?.();
    });
    expect(rig.calls.at(-1)).toEqual({ commitEdit: "Colour Grading – Shadow Range" });
  });
});
