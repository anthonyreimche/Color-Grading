//#region src/rt.ts
var e, t;
function n(n) {
	t = n, e = n.react;
}
//#endregion
//#region src/settings.ts
var r = "rangeLabels", i = {
	title: "Colour Grading",
	keywords: [
		"shadow range",
		"highlight range",
		"sliders",
		"labels"
	],
	fields: [{
		key: r,
		label: "Range slider labels",
		hint: "How the Shadow Range and Highlight Range sliders are labelled. Shadows and Highlights fit beside the other sliders; the full names say what they set, but Highlight Range always takes two lines, and with Larger text, Shadow Range does too.",
		type: "select",
		default: "short",
		options: [{
			value: "short",
			label: "Shadows, Highlights"
		}, {
			value: "full",
			label: "Shadow Range, Highlight Range"
		}]
	}]
}, a = "safelight-color-grading", o = "calc(3ch + 1rem + 2px)", s = {
	wheels: `${a}-wheels`,
	wheel: `${a}-wheel`,
	wheelCanvas: `${a}-wheel-canvas`,
	wheelLabel: `${a}-wheel-label`,
	values: `${a}-values`,
	slash: `${a}-slash`,
	luma: `${a}-luma`,
	ranges: `${a}-ranges`
};
function c(e) {
	return `
:where(.${s.wheels}) { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, max(6.5rem, calc((100% - 0.5rem) / 2))), 1fr)); column-gap: 0.5rem; row-gap: 0.75rem; }
:where(.${s.wheel}) { min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 0.25rem; }
:where(.${s.wheelCanvas}) { width: min(100%, 112px); height: auto; aspect-ratio: 1; border-radius: 50%; }
:where(.${s.wheelLabel}) { font-size: ${e.textXs}; color: ${e.textMuted}; }
:where(.${s.values}) { display: flex; align-items: center; justify-content: center; font-size: ${e.text2xs}; font-variant-numeric: tabular-nums; color: ${e.textMuted}; }
:where(.${s.values} input) { appearance: textfield; }
:where(.${s.values} input)::-webkit-inner-spin-button,
:where(.${s.values} input)::-webkit-outer-spin-button { -webkit-appearance: none; appearance: none; margin: 0; }
:where(.${s.slash}) { margin-inline: 0.125rem; }
:where(.${s.luma}) { width: 100%; }
:where(.${s.ranges}) { margin-top: 0.75rem; border-top: 1px solid ${e.borderSubtle}; padding-top: 0.75rem; }
`;
}
//#endregion
//#region src/ColorGradingPanel.tsx
function l(e, t, n) {
	return n < 0 && (n += 1), n > 1 && --n, n < 1 / 6 ? e + (t - e) * 6 * n : n < 1 / 2 ? t : n < 2 / 3 ? e + (t - e) * (2 / 3 - n) * 6 : e;
}
function u(e, t, n) {
	if (t === 0) {
		let e = Math.round(n * 255);
		return [
			e,
			e,
			e
		];
	}
	let r = n < .5 ? n * (1 + t) : n + t - n * t, i = 2 * n - r;
	return [
		Math.round(l(i, r, e + 1 / 3) * 255),
		Math.round(l(i, r, e) * 255),
		Math.round(l(i, r, e - 1 / 3) * 255)
	];
}
var d = 53, f = .25, p = 3, m = 500;
function h(e) {
	let t = null, n = () => {
		if (!t) return null;
		t.timer && clearTimeout(t.timer), window.removeEventListener("keydown", r, !0);
		let { label: e } = t;
		return t = null, e;
	};
	function r() {
		let t = n();
		t && e(t);
	}
	return {
		hold(e) {
			r(), t = {
				label: e,
				timer: setTimeout(r, m)
			}, window.addEventListener("keydown", r, !0);
		},
		pause() {
			t?.timer && clearTimeout(t.timer), t && (t.timer = null);
		},
		resume() {
			t && !t.timer && (t.timer = setTimeout(r, m));
		},
		end: r,
		drop(e) {
			t?.label === e ? n() : r();
		}
	};
}
function g(e) {
	let t = e.getBoundingClientRect().width || 112;
	return Math.max(1, Math.round(t * (window.devicePixelRatio || 1)));
}
function _({ label: n, range: r, lightness: i, onChange: a, onCommit: c, onClear: l, clicks: m }) {
	let { NumberInput: h } = t.ui, { Slider: _ } = t.components, v = e.useRef(null), y = e.useRef(null), [b, x] = e.useState(0), [S, C] = e.useState(() => t.cursors.resolve("crosshair")), w = e.useRef(!1), T = e.useRef(null), E = e.useRef(null), D = e.useRef(!1), O = e.useRef(!1);
	e.useLayoutEffect(() => {
		let e = v.current;
		if (!e || (x(g(e)), typeof ResizeObserver > "u")) return;
		let t = new ResizeObserver(() => x(g(e)));
		return t.observe(e, { box: "device-pixel-content-box" }), () => t.disconnect();
	}, []), e.useEffect(() => {
		let e = v.current;
		if (!e || b === 0) return;
		let t = b / 112 * d;
		e.width = b, e.height = b;
		let n = document.createElement("canvas");
		n.width = b, n.height = b;
		let r = n.getContext("2d"), a = r.createImageData(b, b), o = b / 2, s = b / 2;
		for (let e = 0; e < b; e++) for (let n = 0; n < b; n++) {
			let r = n - o, c = e - s, l = Math.sqrt(r * r + c * c);
			if (l > t + 1) continue;
			let d = (Math.atan2(c, r) * 180 / Math.PI + 360) % 360, f = Math.min(l / t, 1), [p, m, h] = u(d / 360, f, i), g = Math.min(Math.max(t - l + 1, 0), 1), _ = (e * b + n) * 4;
			a.data[_] = p, a.data[_ + 1] = m, a.data[_ + 2] = h, a.data[_ + 3] = Math.round(g * 255);
		}
		r.putImageData(a, 0, 0), y.current = n;
	}, [i, b]), e.useEffect(() => {
		let e = v.current;
		if (!e || !y.current || b === 0) return;
		let t = e.getContext("2d");
		if (!t) return;
		let n = b / 112;
		t.setTransform(1, 0, 0, 1, 0, 0), t.clearRect(0, 0, b, b), t.drawImage(y.current, 0, 0), t.save(), t.setTransform(n, 0, 0, n, 0, 0), t.beginPath(), t.arc(56, 56, d, 0, 2 * Math.PI), t.strokeStyle = "rgba(0,0,0,0.4)", t.lineWidth = 1, t.stroke();
		let i = r.hue * Math.PI / 180, a = 56 + r.sat / 100 * d * Math.cos(i), o = 56 + r.sat / 100 * d * Math.sin(i);
		t.beginPath(), t.arc(a, o, 5, 0, 2 * Math.PI), t.fillStyle = "white", t.fill(), t.beginPath(), t.arc(a, o, 3, 0, 2 * Math.PI), t.fillStyle = "rgba(0,0,0,0.6)", t.fill(), t.restore();
	}, [
		r.hue,
		r.sat,
		i,
		b
	]);
	let k = (e) => {
		let t = e.currentTarget.getBoundingClientRect();
		return {
			rx: (e.clientX - t.left) * (112 / t.width) - 56,
			ry: (e.clientY - t.top) * (112 / t.height) - 56
		};
	}, A = () => {
		let e = r.sat / 100 * d, t = r.hue * Math.PI / 180;
		return {
			vx: Math.cos(t) * e,
			vy: Math.sin(t) * e
		};
	}, j = (e, t) => {
		let n = Math.sqrt(e * e + t * t);
		a({
			hue: (Math.atan2(t, e) * 180 / Math.PI + 360) % 360,
			sat: Math.min(n / d, 1) * 100
		});
	}, M = (e) => {
		let t = E.current;
		t && !t.begun && (t.begun = !0, t.repeat = e >= 2, t.repeat ? m.pause() : (O.current && (O.current = !1, c(n)), T.current?.shift || j(t.rx, t.ry)));
	}, N = (e) => {
		e.currentTarget.setPointerCapture(e.pointerId), w.current = !0;
		let { rx: t, ry: n } = k(e), { vx: r, vy: i } = A();
		T.current = {
			rx: t,
			ry: n,
			vx: r,
			vy: i,
			shift: e.shiftKey
		}, E.current = {
			rx: t,
			ry: n,
			moved: !1,
			begun: !1,
			repeat: !1
		}, e.pointerType === "touch" && M(1);
	}, P = (e) => M(e.detail), F = (e) => {
		if (!w.current || !T.current) return;
		let t = T.current, { rx: n, ry: r } = k(e), i = E.current;
		if (i && !i.begun && M(1), i && !i.moved && Math.hypot(n - i.rx, r - i.ry) > p && (i.moved = !0, i.repeat = !1), !i?.repeat) {
			if (e.shiftKey !== t.shift) {
				let i = A();
				t.rx = n, t.ry = r, t.vx = i.vx, t.vy = i.vy, t.shift = e.shiftKey;
			}
			e.shiftKey ? j(t.vx + (n - t.rx) * f, t.vy + (r - t.ry) * f) : j(n, r);
		}
	}, I = () => {
		if (!w.current) return;
		let e = E.current;
		e && !e.begun && M(1), w.current = !1, T.current = null, E.current = null, D.current = e?.moved ?? !1, e?.repeat ? m.resume() : !e || e.moved ? c(n) : m.hold(n);
	}, L = () => {
		D.current || l(n);
	}, R = () => {
		w.current || m.end();
	}, z = (e) => {
		O.current = !0, a(e);
	}, B = () => {
		O.current && (O.current = !1, c(n));
	};
	return /* @__PURE__ */ e.createElement("div", { className: s.wheel }, /* @__PURE__ */ e.createElement("span", { className: s.wheelLabel }, n), /* @__PURE__ */ e.createElement("canvas", {
		ref: v,
		className: s.wheelCanvas,
		style: { cursor: S },
		onPointerEnter: () => C(t.cursors.resolve("crosshair")),
		onPointerDown: N,
		onMouseDown: P,
		onPointerMove: F,
		onPointerUp: I,
		onPointerCancel: I,
		onPointerLeave: R,
		onDoubleClick: L,
		title: `${n} colour wheel — drag to set hue & saturation, hold Shift for precise control, double-click to reset`
	}), /* @__PURE__ */ e.createElement("div", { className: s.values }, /* @__PURE__ */ e.createElement(h, {
		value: Math.round(r.hue) % 360,
		width: o,
		"aria-label": `${n} hue`,
		title: `${n} hue`,
		onChange: (e) => z({ hue: (e % 360 + 360) % 360 }),
		onBlur: B
	}), /* @__PURE__ */ e.createElement("span", null, "°"), /* @__PURE__ */ e.createElement("span", { className: s.slash }, "/"), /* @__PURE__ */ e.createElement(h, {
		value: Math.round(r.sat),
		min: 0,
		max: 100,
		width: o,
		"aria-label": `${n} saturation`,
		title: `${n} saturation`,
		onChange: (e) => z({ sat: Math.max(0, Math.min(100, e)) }),
		onBlur: B
	})), /* @__PURE__ */ e.createElement("div", { className: s.luma }, /* @__PURE__ */ e.createElement(_, {
		label: "",
		ariaLabel: `${n} brightness`,
		title: `${n} brightness`,
		compact: !0,
		value: Math.round(r.luma),
		min: -100,
		max: 100,
		step: 1,
		defaultValue: 0,
		onChange: (e) => a({ luma: e }),
		onCommit: () => c(n)
	})));
}
var v = {
	shadowRange: "Shadow Range: how far the Shadows wheel reaches up into the midtones",
	highlightRange: "Highlight Range: how far the Highlights wheel reaches down into the midtones"
}, y = [{
	key: "shadowRange",
	label: "Shadow Range",
	short: "Shadows"
}, {
	key: "highlightRange",
	label: "Highlight Range",
	short: "Highlights"
}];
function b(n, r) {
	let i = () => t.settings.get(n, r), [a, o] = e.useState(i);
	return e.useEffect(() => t.settings.onChange(() => o(i())), []), a;
}
function x() {
	let { Panel: n, Slider: i } = t.components, { Stack: a } = t.ui, o = t.stores.useDevelopStore, c = o((e) => e.params), l = o((e) => e.setParam), u = o((e) => e.commitEdit), d = b(r, "short") === "full", f = c.colorGrading, [p] = e.useState(() => h((e) => void o.getState().commitEdit(`Colour Grading – ${e}`)));
	e.useEffect(() => () => p.end(), [p]);
	let m = (e) => {
		p.end(), l("colorGrading", e);
	}, g = (e, t) => {
		let n = o.getState().params.colorGrading;
		m({
			...n,
			[e]: {
				...n[e],
				...t
			}
		});
	}, x = (e) => {
		p.end(), u(`Colour Grading – ${e}`);
	}, S = (e, t) => {
		p.drop(t), g(e, {
			hue: 0,
			sat: 0
		}), x(t);
	}, C = (t, n, r) => /* @__PURE__ */ e.createElement(_, {
		label: n,
		lightness: r,
		range: f[t],
		onChange: (e) => g(t, e),
		onCommit: x,
		onClear: (e) => S(t, e),
		clicks: p
	});
	return /* @__PURE__ */ e.createElement(n, {
		title: "Colour Grading",
		defaultOpen: !1
	}, /* @__PURE__ */ e.createElement("div", { className: s.wheels }, C("shadows", "Shadows", .35), C("midtones", "Midtones", .5), C("highlights", "Highlights", .65), C("global", "Global", .5)), /* @__PURE__ */ e.createElement("div", { className: s.ranges }, /* @__PURE__ */ e.createElement(a, { gap: 2 }, y.map((t) => {
		let n = /* @__PURE__ */ e.createElement(i, {
			key: t.key,
			label: d ? t.label : t.short,
			title: v[t.key],
			value: Math.round(f[t.key]),
			min: 0,
			max: 100,
			step: 1,
			defaultValue: 50,
			onChange: (e) => m({
				...o.getState().params.colorGrading,
				[t.key]: e
			}),
			onCommit: () => x(t.label)
		});
		return d ? n : /* @__PURE__ */ e.createElement("div", {
			key: t.key,
			role: "group",
			"aria-label": t.label
		}, n);
	}))));
}
//#endregion
//#region src/stages.ts
var S = "safelight.color-grading.grade", C = [
	"uCGShadowHue",
	"uCGShadowSat",
	"uCGShadowLuma",
	"uCGMidHue",
	"uCGMidSat",
	"uCGMidLuma",
	"uCGHighHue",
	"uCGHighSat",
	"uCGHighLuma",
	"uCGGlobalHue",
	"uCGGlobalSat",
	"uCGGlobalLuma",
	"uCGShadowRange",
	"uCGHighlightRange"
].map((e) => ({
	key: e,
	glslType: "float",
	default: 0
})), w = "// Convert hue+sat to a neutral-axis RGB color offset (equilateral triangle projection).\n// The three cosines are 120° apart so they always sum to zero — no net luminance shift.\nvec3 cgWheelRGB(float hueDeg, float satPct) {\n  if (satPct < 0.001) return vec3(0.0);\n  float rad = hueDeg * 3.14159265358979 / 180.0;\n  float s = satPct / 100.0 * 0.15; // max ±15% per channel at full saturation\n  return vec3(\n    cos(rad),\n    cos(rad - 2.09439510239320), // 2π/3\n    cos(rad - 4.18879020478640)  // 4π/3\n  ) * s;\n}\n\nvec3 applyColorGrading(vec3 c) {\n  float l = luma(c);\n  // Shadow weight: peaks at black, falls off toward midtones.\n  float shRange = max(uCGShadowRange, 0.05);\n  float hiRange = max(uCGHighlightRange, 0.05);\n  float shadowW    = 1.0 - smoothstep(0.0, shRange, l);\n  shadowW          = shadowW * shadowW;\n  float highlightW = smoothstep(1.0 - hiRange, 1.0, l);\n  highlightW       = highlightW * highlightW;\n  float midW       = clamp(1.0 - shadowW - highlightW, 0.0, 1.0);\n\n  vec3 shColor  = cgWheelRGB(uCGShadowHue,  uCGShadowSat);\n  vec3 midColor = cgWheelRGB(uCGMidHue,     uCGMidSat);\n  vec3 hiColor  = cgWheelRGB(uCGHighHue,    uCGHighSat);\n  vec3 glColor  = cgWheelRGB(uCGGlobalHue,  uCGGlobalSat);\n\n  vec3 colorOffset = shadowW    * shColor\n                   + midW       * midColor\n                   + highlightW * hiColor\n                   + glColor;  // global applied uniformly\n  // Strip any net luminance the (weight-blended) offset introduced. cgWheelRGB is\n  // luma-neutral per range, but the per-pixel weighting is not, so without this the\n  // tint lifts/drops tones and washes out contrast/detail. Removing the luma term\n  // keeps the change purely chromatic — color shifts, tonal structure is untouched.\n  colorOffset -= vec3(luma(colorOffset));\n  c += colorOffset;\n\n  // Per-range luminance adjustments, scaled so ±100 → ±0.25 exposure-equivalent.\n  float lumaAdj = shadowW    * (uCGShadowLuma / 100.0) * 0.25\n                + midW       * (uCGMidLuma    / 100.0) * 0.25\n                + highlightW * (uCGHighLuma   / 100.0) * 0.25\n                + (uCGGlobalLuma / 100.0) * 0.25;\n  c += vec3(lumaAdj);\n\n  return clamp(c, 0.0, 1.0);\n}";
function T(e) {
	return [
		e.shadows,
		e.midtones,
		e.highlights,
		e.global
	].every((e) => e.sat < .001 && e.luma === 0);
}
var E = (e) => ({
	uCGShadowHue: e.shadows.hue,
	uCGShadowSat: e.shadows.sat,
	uCGShadowLuma: e.shadows.luma,
	uCGMidHue: e.midtones.hue,
	uCGMidSat: e.midtones.sat,
	uCGMidLuma: e.midtones.luma,
	uCGHighHue: e.highlights.hue,
	uCGHighSat: e.highlights.sat,
	uCGHighLuma: e.highlights.luma,
	uCGGlobalHue: e.global.hue,
	uCGGlobalSat: e.global.sat,
	uCGGlobalLuma: e.global.luma,
	uCGShadowRange: e.shadowRange / 100,
	uCGHighlightRange: e.highlightRange / 100
});
function D(e) {
	let t = {
		id: S,
		name: "Colour Grading",
		phase: "display-adjust",
		anchor: "color-grading"
	};
	return e === 1 ? {
		...t,
		glsl: "c = applyColorGrading(c);",
		helpers: w,
		uniforms: C,
		derive: ({ colorGrading: e }) => E(e)
	} : {
		...t,
		glsl: "if (uColorGradingActive) c = applyColorGrading(clamp(c, 0.0, 1.0));",
		helpers: w,
		uniforms: [...C, {
			key: "uColorGradingActive",
			glslType: "bool",
			default: !1
		}],
		dormantWhen: { uColorGradingActive: !1 },
		derive: ({ colorGrading: e }) => ({
			...E(e),
			uColorGradingActive: !T(e)
		})
	};
}
//#endregion
//#region src/index.tsx
var O = "core.color-grading", k = "safelight.color-grading.styles", A = 3;
function j(e) {
	n(e), e.registerStylesheet({
		id: k,
		css: c(e.ui.tokens)
	}), e.registerProcessingStage(D(3)), e.registerPanel({
		id: O,
		title: "Colour Grading",
		component: x,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 7,
			width: 280,
			height: 200
		},
		modules: ["develop"],
		onReset: () => void e.stores.useDevelopStore.getState().resetParams(["colorGrading"], "Reset Colour Grading")
	}), e.registerSettings(i);
}
//#endregion
export { A as LINE, O as PANEL_ID, k as STYLESHEET_ID, j as activate };

//# sourceMappingURL=index.js.map