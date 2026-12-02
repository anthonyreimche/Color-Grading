// A stand-in Safelight API over real React and zustand. It has only what this
// extension uses: reading any other member throws, naming it, so a test shows
// what to add here when the extension starts using more. The develop store
// holds the grading params the way core's does and records every write. Core's
// Panel draws its children; core's Slider is replaced by a stub that keeps the
// props it was last rendered with, so a test can drive a drag and its commit
// the way the real one would.

import * as React from "react";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import type {
  ColorGradingParams,
  DevelopParams,
  DevelopState,
  EditSnapshot,
  NumberInputProps,
  PanelContribution,
  PanelProps,
  ProcessingStageContribution,
  SafelightAPI,
  SettingsContribution,
  SliderProps,
  StackProps,
  StageDeriveContext,
  StylesheetContribution,
  UITokens,
} from "../../src/safelight";

type FakeDevelop = Pick<DevelopState, "params" | "setParam" | "commitEdit" | "resetParams" | "history" | "historyIndex" | "undo" | "redo">;
type FakeDevelopStore = UseBoundStore<StoreApi<FakeDevelop>>;

export type DevelopCall =
  | { setParam: keyof DevelopParams; value: DevelopParams[keyof DevelopParams] }
  | { commitEdit: string }
  | { undo: true }
  | { redo: true }
  | { resetParams: (keyof DevelopParams)[]; label: string };

export const DEFAULT_GRADING: ColorGradingParams = {
  shadows: { hue: 0, sat: 0, luma: 0 },
  midtones: { hue: 0, sat: 0, luma: 0 },
  highlights: { hue: 0, sat: 0, luma: 0 },
  global: { hue: 0, sat: 0, luma: 0 },
  shadowRange: 50,
  highlightRange: 50,
};

export const TOKENS: UITokens = {
  surface0: "var(--color-surface-0)",
  surface1: "var(--color-surface-1)",
  surface2: "var(--color-surface-2)",
  surface3: "var(--color-surface-3)",
  surface4: "var(--color-surface-4)",
  border: "var(--color-border)",
  borderSubtle: "var(--color-border-subtle)",
  textPrimary: "var(--color-text-primary)",
  textSecondary: "var(--color-text-secondary)",
  textMuted: "var(--color-text-muted)",
  accent: "var(--color-accent)",
  accentHover: "var(--color-accent-hover)",
  sliderFill: "var(--color-slider-fill)",
  rating: "var(--color-rating)",
  labelRed: "var(--color-label-red)",
  labelYellow: "var(--color-label-yellow)",
  labelGreen: "var(--color-label-green)",
  labelBlue: "var(--color-label-blue)",
  labelPurple: "var(--color-label-purple)",
  white: "var(--color-white)",
  fontMono: "var(--font-mono)",
  fontCode: "var(--font-code)",
  text2xs: "var(--sl-text-2xs)",
  textXs: "var(--sl-text-xs)",
  textSm: "var(--sl-text-sm)",
  headingCase: "var(--sl-heading-case)",
  headingTracking: "var(--sl-heading-tracking)",
  shadowMenu: "var(--shadow-menu)",
  shadowOverlay: "var(--shadow-overlay)",
  scrim: "var(--color-scrim)",
  warning: "var(--color-warning)",
  danger: "var(--color-danger)",
  rowSelected: "var(--sl-row-selected)",
};

/** What the fake cursor theme resolves the built-in crosshair token to, until
 *  a test changes the theme with `rig.setCrosshair`. */
export const THEMED_CROSSHAIR = "cell";

/** A fake of `T` from the members a test needs: reading any other member
 *  throws, naming it. `T` is assignable to `Partial<T>`, so the assertion
 *  narrows rather than converts. */
export function fake<T extends object>(members: Partial<T>, path: string): T {
  return new Proxy(members, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON" || key === "$$typeof") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.ts.`);
      return Reflect.get(obj, key, receiver);
    },
  }) as T;
}

/** Develop params holding only the grading: reading any other field throws. */
export function gradingParams(colorGrading: ColorGradingParams): DevelopParams {
  return fake<DevelopParams>({ colorGrading }, "develop params");
}

/** What `stage` derives for a photo graded `colorGrading`. */
export function deriveFor(stage: ProcessingStageContribution, colorGrading: ColorGradingParams): Readonly<Record<string, unknown>> {
  if (!stage.derive) throw new Error(`${stage.id} derives nothing`);
  return stage.derive(gradingParams(colorGrading), fake<StageDeriveContext>({}, "derive context"));
}

/** A store as the extension sees it: the fake's state behind the strict proxy,
 *  so reading a member the fake lacks throws. */
function storeOf<Full extends object, Held extends Partial<Full>>(store: UseBoundStore<StoreApi<Held>>, path: string): UseBoundStore<StoreApi<Full>> {
  const view = (s: Held) => fake<Full>(s, path);
  return fake<UseBoundStore<StoreApi<Full>>>(
    Object.assign(<U>(selector: (s: Full) => U): U => store((s) => selector(view(s))), {
      getState: () => view(store.getState()),
      subscribe: (listener: (state: Full, prev: Full) => void) => store.subscribe((s, prev) => listener(view(s), view(prev))),
    }),
    `${path} store`,
  );
}

export interface Rig {
  api: SafelightAPI;
  develop: FakeDevelopStore;
  /** Every develop store write, in order. */
  calls: DevelopCall[];
  panels: PanelContribution[];
  stages: ProcessingStageContribution[];
  stylesheets: StylesheetContribution[];
  settingsSections: SettingsContribution[];
  /** Stores an extension setting as Preferences would, telling its listeners. */
  setSetting(key: string, value: unknown): void;
  /** A cursor theme change: what the crosshair token resolves to from now on. */
  setCrosshair(css: string): void;
  /** The props core's Panel was last rendered with. */
  panelProps(): Omit<PanelProps, "children">;
  /** The latest props of each slider drawn in `root`, in document order. */
  sliders(root: ParentNode): SliderProps[];
}

export function fakeApi(colorGrading: ColorGradingParams = DEFAULT_GRADING): Rig {
  const calls: DevelopCall[] = [];
  const panels: PanelContribution[] = [];
  const stages: ProcessingStageContribution[] = [];
  const stylesheets: StylesheetContribution[] = [];
  const settingsSections: SettingsContribution[] = [];
  const settings = new Map<string, unknown>();
  const settingsListeners = new Set<(key: string, value: unknown) => void>();
  const setSetting = (key: string, value: unknown) => {
    settings.set(key, value);
    for (const cb of settingsListeners) cb(key, value);
  };
  let crosshair = THEMED_CROSSHAIR;
  let lastPanel: Omit<PanelProps, "children"> | null = null;
  const sliderProps = new Map<number, SliderProps>();
  let nextSlider = 0;

  const snapshot = (label: string, grading: ColorGradingParams): EditSnapshot => ({
    timestamp: 0,
    label,
    params: gradingParams(grading),
  });

  // As core's: a commit that changes nothing adds no step and keeps the redo
  // tail; one that does drops the redo tail. Both move history at once.
  const develop: FakeDevelopStore = create<FakeDevelop>()((set, get) => ({
    params: gradingParams(colorGrading),
    history: [snapshot("Original", colorGrading)],
    historyIndex: 0,
    setParam: (key, value) => {
      calls.push({ setParam: key, value });
      if (key !== "colorGrading") throw new Error(`The fake develop store holds only colorGrading, not ${key}`);
      set({ params: gradingParams(value as ColorGradingParams) });
    },
    commitEdit: async (label) => {
      calls.push({ commitEdit: label });
      const { params, history, historyIndex } = get();
      if (JSON.stringify(params.colorGrading) === JSON.stringify(history[historyIndex].params.colorGrading)) return;
      const next = [...history.slice(0, historyIndex + 1), snapshot(label, params.colorGrading)];
      set({ history: next, historyIndex: next.length - 1 });
    },
    undo: () => {
      calls.push({ undo: true });
      const { history, historyIndex } = get();
      if (historyIndex === 0) return;
      set({ historyIndex: historyIndex - 1, params: gradingParams(history[historyIndex - 1].params.colorGrading) });
    },
    redo: () => {
      calls.push({ redo: true });
      const { history, historyIndex } = get();
      if (historyIndex === history.length - 1) return;
      set({ historyIndex: historyIndex + 1, params: gradingParams(history[historyIndex + 1].params.colorGrading) });
    },
    resetParams: async (keys, label) => {
      calls.push({ resetParams: keys, label });
      set({ params: gradingParams(DEFAULT_GRADING) });
    },
  }));

  function Panel({ children, ...props }: PanelProps) {
    lastPanel = props;
    return React.createElement("section", { "aria-label": props.title }, children);
  }

  function Slider(props: SliderProps) {
    const id = React.useRef(nextSlider++).current;
    sliderProps.set(id, props);
    return React.createElement("div", { "data-slider": id }, `${props.label} ${props.value}`);
  }

  function Stack({ children, gap }: StackProps) {
    return React.createElement("div", { "data-kit": "stack", "data-gap": gap }, children);
  }

  function NumberInput({ value, onChange, width, ...rest }: NumberInputProps) {
    return React.createElement("input", {
      type: "number",
      "data-kit": "number-input",
      "data-width": width,
      value,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        const n = Number(e.target.value);
        if (e.target.value.trim() !== "" && Number.isFinite(n)) onChange(n);
      },
      ...rest,
    });
  }

  const api = fake<SafelightAPI>(
    {
      version: 1,
      extensionId: "safelight.color-grading",
      react: React,
      registerPanel: (c) => void panels.push(c),
      registerProcessingStage: (c) => void stages.push(c),
      registerStylesheet: (c) => void stylesheets.push(c),
      registerSettings: (c) => void settingsSections.push(c),
      settings: fake<SafelightAPI["settings"]>(
        {
          get: <T,>(key: string, fallback: T): T => (settings.has(key) ? (settings.get(key) as T) : fallback),
          set: setSetting,
          onChange: (cb: (key: string, value: unknown) => void) => {
            settingsListeners.add(cb);
            return () => void settingsListeners.delete(cb);
          },
        },
        "api.settings",
      ),
      components: fake<SafelightAPI["components"]>({ Panel, Slider }, "api.components"),
      stores: fake<SafelightAPI["stores"]>({ useDevelopStore: storeOf<DevelopState, FakeDevelop>(develop, "develop state") }, "api.stores"),
      ui: fake<SafelightAPI["ui"]>({ tokens: TOKENS, NumberInput, Stack }, "api.ui"),
      cursors: fake<SafelightAPI["cursors"]>({ resolve: (token: string) => (token === "crosshair" ? crosshair : token) }, "api.cursors"),
    },
    "api",
  );

  return {
    api,
    develop,
    calls,
    panels,
    stages,
    stylesheets,
    settingsSections,
    setSetting,
    setCrosshair: (css) => {
      crosshair = css;
    },
    panelProps: () => {
      if (!lastPanel) throw new Error("Panel has not rendered");
      return lastPanel;
    },
    sliders: (root) =>
      [...root.querySelectorAll("[data-slider]")].map((el) => {
        const props = sliderProps.get(Number(el.getAttribute("data-slider")));
        if (!props) throw new Error("a slider without props");
        return props;
      }),
  };
}

/** A 2D context that draws nothing: jsdom has no canvas, and the wheels paint
 *  theirs as they mount. */
export function stubCanvas(): () => void {
  const original = HTMLCanvasElement.prototype.getContext;
  const noop = () => {};
  const ctx = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData: noop,
    clearRect: noop,
    drawImage: noop,
    save: noop,
    restore: noop,
    setTransform: noop,
    beginPath: noop,
    arc: noop,
    stroke: noop,
    fill: noop,
  };
  HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as typeof original;
  return () => {
    HTMLCanvasElement.prototype.getContext = original;
  };
}
