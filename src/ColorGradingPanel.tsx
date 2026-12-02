// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Develop "Colour Grading" panel: four colour wheels (Shadows, Midtones,
// Highlights, Global), each with hue and saturation fields and a luma slider,
// and the two blend-range sliders. Each gesture is one undoable step.

import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { React, api } from "./rt";
import type { ColorGradingParams, ColorGradingRange } from "./safelight";
import { RANGE_LABELS, type RangeLabels } from "./settings";
import { VALUE_FIELD_WIDTH, WHEEL_SIZE, cls } from "./styles";

function hue2rgb(p: number, q: number, t: number): number {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

/** The wheel's geometry is in units of its widest CSS size; the canvas maps
 *  them onto however many device pixels it is shown at. */
const WHEEL_RADIUS = WHEEL_SIZE / 2 - 3;
const WHEEL_FINE = 0.25;
/** Pointer travel, in wheel units, past which a press is a drag, not a click. */
const CLICK_SLOP = 3;
/** How long a click on a wheel waits for a second one before it becomes an
 *  Undo step: Windows' default double-click time. Any commit drops the redo
 *  steps, so the first click of a double-click must never commit. */
const DOUBLE_CLICK_MS = 500;

/** The one click, on any wheel, still waiting to become an Undo step. */
interface ClickWait {
  /** Holds back the step for a click on wheel `label`. */
  hold(label: string): void;
  /** Stops the wait's clock while a second press is down. */
  pause(): void;
  resume(): void;
  /** Commits the waiting click now. */
  end(): void;
  /** Forgets wheel `label`'s waiting click, which its double-click replaces;
   *  a click waiting on another wheel is committed instead. */
  drop(label: string): void;
}

function clickWait(commit: (label: string) => void): ClickWait {
  let waiting: { label: string; timer: ReturnType<typeof setTimeout> | null } | null = null;
  const stop = (): string | null => {
    if (!waiting) return null;
    if (waiting.timer) clearTimeout(waiting.timer);
    window.removeEventListener("keydown", end, true);
    const { label } = waiting;
    waiting = null;
    return label;
  };
  function end() {
    const label = stop();
    if (label) commit(label);
  }
  return {
    hold(label) {
      end();
      waiting = { label, timer: setTimeout(end, DOUBLE_CLICK_MS) };
      // Ahead of the app's shortcuts, so Ctrl+Z undoes the click itself
      // rather than throwing it away with the step before it.
      window.addEventListener("keydown", end, true);
    },
    pause() {
      if (waiting?.timer) clearTimeout(waiting.timer);
      if (waiting) waiting.timer = null;
    },
    resume() {
      if (waiting && !waiting.timer) waiting.timer = setTimeout(end, DOUBLE_CLICK_MS);
    },
    end,
    drop(label) {
      if (waiting?.label === label) stop();
      else end();
    },
  };
}

/** The device pixels the canvas covers on screen. Interface scale zooms the
 *  page, so this can exceed its CSS size times devicePixelRatio. */
function shownPixels(canvas: HTMLCanvasElement): number {
  const width = canvas.getBoundingClientRect().width || WHEEL_SIZE;
  return Math.max(1, Math.round(width * (window.devicePixelRatio || 1)));
}

interface ColorWheelProps {
  label: string;
  range: ColorGradingRange;
  lightness: number;
  onChange: (partial: Partial<ColorGradingRange>) => void;
  /** Ends a gesture as one undo step. */
  onCommit: (label: string) => void;
  /** Clears the hue and saturation as one step, in place of the waiting
   *  click that began the double-click. */
  onClear: (label: string) => void;
  clicks: ClickWait;
}

function ColorWheel({ label, range, lightness, onChange, onCommit, onClear, clicks }: ColorWheelProps) {
  const { NumberInput } = api.ui;
  const { Slider } = api.components;
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const bgRef = React.useRef<HTMLCanvasElement | null>(null);
  const [px, setPx] = React.useState(0);
  const [cursor, setCursor] = React.useState(() => api.cursors.resolve("crosshair"));
  const dragging = React.useRef(false);
  const anchor = React.useRef<{
    rx: number;
    ry: number;
    vx: number;
    vy: number;
    shift: boolean;
  } | null>(null);
  /** `repeat`: a press that is the second click or later of a multi-click.
   *  It sets nothing unless it turns into a drag. */
  const press = React.useRef<{ rx: number; ry: number; moved: boolean; begun: boolean; repeat: boolean } | null>(null);
  const lastPressMoved = React.useRef(false);
  const typed = React.useRef(false);

  React.useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setPx(shownPixels(canvas));
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setPx(shownPixels(canvas)));
    observer.observe(canvas, { box: "device-pixel-content-box" });
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || px === 0) return;
    const pxRadius = WHEEL_RADIUS * (px / WHEEL_SIZE);
    canvas.width = px;
    canvas.height = px;

    const offscreen = document.createElement("canvas");
    offscreen.width = px;
    offscreen.height = px;
    const offCtx = offscreen.getContext("2d")!;
    const img = offCtx.createImageData(px, px);

    const cx = px / 2;
    const cy = px / 2;
    for (let y = 0; y < px; y++) {
      for (let x = 0; x < px; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > pxRadius + 1) continue;
        const h = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
        const s = Math.min(dist / pxRadius, 1);
        const [r, g, b] = hslToRgb(h / 360, s, lightness);
        const alpha = Math.min(Math.max(pxRadius - dist + 1, 0), 1);
        const i = (y * px + x) * 4;
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = b;
        img.data[i + 3] = Math.round(alpha * 255);
      }
    }
    offCtx.putImageData(img, 0, 0);
    bgRef.current = offscreen;
  }, [lightness, px]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bgRef.current || px === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scale = px / WHEEL_SIZE;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, px, px);
    ctx.drawImage(bgRef.current, 0, 0);

    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    const cx = WHEEL_SIZE / 2;
    const cy = WHEEL_SIZE / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, WHEEL_RADIUS, 0, 2 * Math.PI);
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const hRad = (range.hue * Math.PI) / 180;
    const hx = cx + (range.sat / 100) * WHEEL_RADIUS * Math.cos(hRad);
    const hy = cy + (range.sat / 100) * WHEEL_RADIUS * Math.sin(hRad);

    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, 2 * Math.PI);
    ctx.fillStyle = "white";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 3, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fill();

    ctx.restore();
  }, [range.hue, range.sat, lightness, px]);

  const relPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      rx: (e.clientX - rect.left) * (WHEEL_SIZE / rect.width) - WHEEL_SIZE / 2,
      ry: (e.clientY - rect.top) * (WHEEL_SIZE / rect.height) - WHEEL_SIZE / 2,
    };
  };

  const valueVec = () => {
    const r = (range.sat / 100) * WHEEL_RADIUS;
    const a = (range.hue * Math.PI) / 180;
    return { vx: Math.cos(a) * r, vy: Math.sin(a) * r };
  };

  const applyVec = (vx: number, vy: number) => {
    const dist = Math.sqrt(vx * vx + vy * vy);
    const newHue = ((Math.atan2(vy, vx) * 180) / Math.PI + 360) % 360;
    const newSat = Math.min(dist / WHEEL_RADIUS, 1) * 100;
    onChange({ hue: newHue, sat: newSat });
  };

  // A press starts once its click count is known. A first click commits a
  // typed value as its own step, then sets the colour under the pointer; the
  // double-click it may begin decides its step.
  const begin = (count: number) => {
    const p = press.current;
    if (!p || p.begun) return;
    p.begun = true;
    p.repeat = count >= 2;
    if (p.repeat) {
      clicks.pause();
      return;
    }
    if (typed.current) {
      typed.current = false;
      onCommit(label);
    }
    if (!anchor.current?.shift) applyVec(p.rx, p.ry);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    const { rx, ry } = relPointer(e);
    const { vx, vy } = valueVec();
    anchor.current = { rx, ry, vx, vy, shift: e.shiftKey };
    press.current = { rx, ry, moved: false, begun: false, repeat: false };
    // Chromium's pointer events carry no click count (detail 0); the mousedown
    // right after a mouse or pen press does. Touch sends its mousedown only
    // after the tap, so a tap is always a first click.
    if (e.pointerType === "touch") begin(1);
  };

  const onMouseDown = (e: ReactMouseEvent<HTMLCanvasElement>) => begin(e.detail);

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragging.current || !anchor.current) return;
    const a = anchor.current;
    const { rx, ry } = relPointer(e);
    const p = press.current;
    if (p && !p.begun) begin(1);
    if (p && !p.moved && Math.hypot(rx - p.rx, ry - p.ry) > CLICK_SLOP) {
      p.moved = true;
      p.repeat = false;
    }
    if (p?.repeat) return;
    if (e.shiftKey !== a.shift) {
      const v = valueVec();
      a.rx = rx;
      a.ry = ry;
      a.vx = v.vx;
      a.vy = v.vy;
      a.shift = e.shiftKey;
    }
    if (e.shiftKey) {
      applyVec(a.vx + (rx - a.rx) * WHEEL_FINE, a.vy + (ry - a.ry) * WHEEL_FINE);
    } else {
      applyVec(rx, ry);
    }
  };

  const onPointerUp = () => {
    if (!dragging.current) return;
    const p = press.current;
    if (p && !p.begun) begin(1);
    dragging.current = false;
    anchor.current = null;
    press.current = null;
    lastPressMoved.current = p?.moved ?? false;
    // A drag's step is an edit of its own and stays, even when a quick click
    // after it makes a double-click.
    if (p?.repeat) clicks.resume();
    else if (!p || p.moved) onCommit(label);
    else clicks.hold(label);
  };

  const onDoubleClick = () => {
    if (!lastPressMoved.current) onClear(label);
  };

  const onPointerLeave = () => {
    if (!dragging.current) clicks.end();
  };

  const typedChange = (partial: Partial<ColorGradingRange>) => {
    typed.current = true;
    onChange(partial);
  };

  // Pressing the wheel moves focus out of a field only after the press has
  // begun and committed what was typed.
  const typedBlur = () => {
    if (!typed.current) return;
    typed.current = false;
    onCommit(label);
  };

  return (
    <div className={cls.wheel}>
      <span className={cls.wheelLabel}>{label}</span>
      <canvas
        ref={canvasRef}
        className={cls.wheelCanvas}
        style={{ cursor }}
        onPointerEnter={() => setCursor(api.cursors.resolve("crosshair"))}
        onPointerDown={onPointerDown}
        onMouseDown={onMouseDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerLeave}
        onDoubleClick={onDoubleClick}
        title={`${label} colour wheel — drag to set hue & saturation, hold Shift for precise control, double-click to reset`}
      />
      <div className={cls.values}>
        <NumberInput
          value={Math.round(range.hue) % 360}
          width={VALUE_FIELD_WIDTH}
          aria-label={`${label} hue`}
          title={`${label} hue`}
          onChange={(n) => typedChange({ hue: ((n % 360) + 360) % 360 })}
          onBlur={typedBlur}
        />
        <span>°</span>
        <span className={cls.slash}>/</span>
        <NumberInput
          value={Math.round(range.sat)}
          min={0}
          max={100}
          width={VALUE_FIELD_WIDTH}
          aria-label={`${label} saturation`}
          title={`${label} saturation`}
          onChange={(n) => typedChange({ sat: Math.max(0, Math.min(100, n)) })}
          onBlur={typedBlur}
        />
      </div>
      <div className={cls.luma}>
        <Slider
          label=""
          ariaLabel={`${label} brightness`}
          title={`${label} brightness`}
          compact
          value={Math.round(range.luma)}
          min={-100}
          max={100}
          step={1}
          defaultValue={0}
          onChange={(v) => onChange({ luma: v })}
          onCommit={() => onCommit(label)}
        />
      </div>
    </div>
  );
}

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

function useSetting<T>(key: string, fallback: T): T {
  const read = () => api.settings.get(key, fallback);
  const [value, setValue] = React.useState(read);
  React.useEffect(() => api.settings.onChange(() => setValue(read())), []);
  return value;
}

export function ColorGradingPanel() {
  const { Panel, Slider } = api.components;
  const { Stack } = api.ui;
  const useDevelopStore = api.stores.useDevelopStore;
  const params = useDevelopStore((s) => s.params);
  const setParam = useDevelopStore((s) => s.setParam);
  const commitEdit = useDevelopStore((s) => s.commitEdit);
  const fullLabels = useSetting<RangeLabels>(RANGE_LABELS, "short") === "full";

  const cg = params.colorGrading;

  const [clicks] = React.useState(() =>
    clickWait((label) => void useDevelopStore.getState().commitEdit(`Colour Grading – ${label}`)),
  );
  React.useEffect(() => () => clicks.end(), [clicks]);

  // Every edit first makes a waiting click its own step, so the click never
  // lands in a later step's name. Reads the grading at call time: one event
  // can write it more than once.
  const write = (grading: ColorGradingParams) => {
    clicks.end();
    setParam("colorGrading", grading);
  };

  const updateRange = (key: WheelKey, partial: Partial<ColorGradingRange>) => {
    const now = useDevelopStore.getState().params.colorGrading;
    write({ ...now, [key]: { ...now[key], ...partial } });
  };

  const commit = (label: string) => {
    clicks.end();
    void commitEdit(`Colour Grading – ${label}`);
  };

  const clear = (key: WheelKey, label: string) => {
    clicks.drop(label);
    updateRange(key, { hue: 0, sat: 0 });
    commit(label);
  };

  const wheel = (key: WheelKey, label: string, lightness: number) => (
    <ColorWheel
      label={label}
      lightness={lightness}
      range={cg[key]}
      onChange={(p) => updateRange(key, p)}
      onCommit={commit}
      onClear={(l) => clear(key, l)}
      clicks={clicks}
    />
  );

  return (
    <Panel title="Colour Grading" defaultOpen={false}>
      <div className={cls.wheels}>
        {wheel("shadows", "Shadows", 0.35)}
        {wheel("midtones", "Midtones", 0.5)}
        {wheel("highlights", "Highlights", 0.65)}
        {wheel("global", "Global", 0.5)}
      </div>

      <div className={cls.ranges}>
        <Stack gap={2}>
          {RANGES.map((r) => {
            const slider = (
              <Slider
                key={r.key}
                label={fullLabels ? r.label : r.short}
                title={RANGE_TOOLTIPS[r.key]}
                value={Math.round(cg[r.key])}
                min={0}
                max={100}
                step={1}
                defaultValue={50}
                onChange={(v) => write({ ...useDevelopStore.getState().params.colorGrading, [r.key]: v })}
                onCommit={() => commit(r.label)}
              />
            );
            // Core's Slider names its range and value fields after the label
            // (its ariaLabel applies only to an empty label), so a short label
            // would name them as the wheel; the group carries the full name.
            return fullLabels ? (
              slider
            ) : (
              <div key={r.key} role="group" aria-label={r.label}>
                {slider}
              </div>
            );
          })}
        </Stack>
      </div>
    </Panel>
  );
}
