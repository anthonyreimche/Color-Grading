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
}, a = "safelight-color-grading", o = {
	wheels: `${a}-wheels`,
	ranges: `${a}-ranges`
};
function s(e) {
	return `
:where(.${o.wheels}) { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, max(6.5rem, calc((100% - 0.5rem) / 2))), 1fr)); column-gap: 0.5rem; row-gap: 0.75rem; }
:where(.${o.ranges}) { margin-top: 0.75rem; border-top: 1px solid ${e.borderSubtle}; padding-top: 0.75rem; }
`;
}
//#endregion
//#region src/ColorGradingPanel.tsx
var c = {
	shadowRange: "Shadow Range: how far the Shadows wheel reaches up into the midtones",
	highlightRange: "Highlight Range: how far the Highlights wheel reaches down into the midtones"
}, l = [{
	key: "shadowRange",
	label: "Shadow Range",
	short: "Shadows"
}, {
	key: "highlightRange",
	label: "Highlight Range",
	short: "Highlights"
}], u = [
	{
		key: "shadows",
		label: "Shadows",
		lightness: 35
	},
	{
		key: "midtones",
		label: "Midtones",
		lightness: 50
	},
	{
		key: "highlights",
		label: "Highlights",
		lightness: 65
	},
	{
		key: "global",
		label: "Global",
		lightness: 50
	}
];
function d(n, r) {
	let i = () => t.settings.get(n, r), [a, o] = e.useState(i);
	return e.useEffect(() => t.settings.onChange(() => o(i())), []), a;
}
function f() {
	let { Panel: n, Slider: i, ColourWheel: a } = t.components, { Stack: s } = t.ui, f = t.stores.useDevelopStore, p = f((e) => e.params), m = f((e) => e.setParam), h = f((e) => e.commitEdit), g = d(r, "short") === "full", _ = t.i18n.useT(), v = p.colorGrading, y = (e, t) => {
		let n = f.getState().params.colorGrading;
		m("colorGrading", {
			...n,
			[e]: {
				...n[e],
				...t
			}
		});
	}, b = (e, t) => void h(`Colour Grading – ${e}`, t === void 0 ? void 0 : { detail: t }), x = (e, t) => {
		let { hue: n, sat: r } = f.getState().params.colorGrading[e];
		b(t, `Hue ${Math.round(n)}° · Saturation ${Math.round(r)}%`);
	};
	return /* @__PURE__ */ e.createElement(n, {
		id: "Colour Grading",
		title: _("Colour Grading"),
		defaultOpen: !1
	}, /* @__PURE__ */ e.createElement("div", { className: o.wheels }, u.map(({ key: t, label: n, lightness: r }) => /* @__PURE__ */ e.createElement(a, {
		key: t,
		label: _(n),
		hue: v[t].hue,
		saturation: v[t].sat,
		lightness: r,
		maxSize: 112,
		onChange: ({ hue: e, saturation: n }) => y(t, {
			hue: e,
			sat: n
		}),
		onCommit: () => x(t, n),
		level: {
			label: _("brightness"),
			value: Math.round(v[t].luma),
			min: -100,
			max: 100,
			step: 1,
			defaultValue: 0,
			onChange: (e) => y(t, { luma: e }),
			onCommit: () => b(n)
		}
	}))), /* @__PURE__ */ e.createElement("div", { className: o.ranges }, /* @__PURE__ */ e.createElement(s, { gap: 2 }, l.map((t) => {
		let n = /* @__PURE__ */ e.createElement(i, {
			key: t.key,
			label: _(g ? t.label : t.short),
			title: _(c[t.key]),
			value: Math.round(v[t.key]),
			min: 0,
			max: 100,
			step: 1,
			defaultValue: 50,
			onChange: (e) => m("colorGrading", {
				...f.getState().params.colorGrading,
				[t.key]: e
			}),
			onCommit: () => b(t.label)
		});
		return g ? n : /* @__PURE__ */ e.createElement("div", {
			key: t.key,
			role: "group",
			"aria-label": _(t.label)
		}, n);
	}))));
}
//#endregion
//#region src/stages.ts
var p = "safelight.color-grading.grade", m = [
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
})), h = "// Convert hue+sat to a neutral-axis RGB color offset (equilateral triangle projection).\n// The three cosines are 120° apart so they always sum to zero — no net luminance shift.\nvec3 cgWheelRGB(float hueDeg, float satPct) {\n  if (satPct < 0.001) return vec3(0.0);\n  float rad = hueDeg * 3.14159265358979 / 180.0;\n  float s = satPct / 100.0 * 0.15; // max ±15% per channel at full saturation\n  return vec3(\n    cos(rad),\n    cos(rad - 2.09439510239320), // 2π/3\n    cos(rad - 4.18879020478640)  // 4π/3\n  ) * s;\n}\n\nvec3 applyColorGrading(vec3 c) {\n  float l = luma(c);\n  // Shadow weight: peaks at black, falls off toward midtones.\n  float shRange = max(uCGShadowRange, 0.05);\n  float hiRange = max(uCGHighlightRange, 0.05);\n  float shadowW    = 1.0 - smoothstep(0.0, shRange, l);\n  shadowW          = shadowW * shadowW;\n  float highlightW = smoothstep(1.0 - hiRange, 1.0, l);\n  highlightW       = highlightW * highlightW;\n  float midW       = clamp(1.0 - shadowW - highlightW, 0.0, 1.0);\n\n  vec3 shColor  = cgWheelRGB(uCGShadowHue,  uCGShadowSat);\n  vec3 midColor = cgWheelRGB(uCGMidHue,     uCGMidSat);\n  vec3 hiColor  = cgWheelRGB(uCGHighHue,    uCGHighSat);\n  vec3 glColor  = cgWheelRGB(uCGGlobalHue,  uCGGlobalSat);\n\n  vec3 colorOffset = shadowW    * shColor\n                   + midW       * midColor\n                   + highlightW * hiColor\n                   + glColor;  // global applied uniformly\n  // Strip any net luminance the (weight-blended) offset introduced. cgWheelRGB is\n  // luma-neutral per range, but the per-pixel weighting is not, so without this the\n  // tint lifts/drops tones and washes out contrast/detail. Removing the luma term\n  // keeps the change purely chromatic — color shifts, tonal structure is untouched.\n  colorOffset -= vec3(luma(colorOffset));\n  c += colorOffset;\n\n  // Per-range luminance adjustments, scaled so ±100 → ±0.25 exposure-equivalent.\n  float lumaAdj = shadowW    * (uCGShadowLuma / 100.0) * 0.25\n                + midW       * (uCGMidLuma    / 100.0) * 0.25\n                + highlightW * (uCGHighLuma   / 100.0) * 0.25\n                + (uCGGlobalLuma / 100.0) * 0.25;\n  c += vec3(lumaAdj);\n\n  return clamp(c, 0.0, 1.0);\n}";
function g(e) {
	return [
		e.shadows,
		e.midtones,
		e.highlights,
		e.global
	].every((e) => e.sat < .001 && e.luma === 0);
}
var _ = (e) => ({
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
function v(e) {
	let t = {
		id: p,
		name: "Colour Grading",
		phase: "display-adjust",
		anchor: "color-grading"
	};
	return e === 1 ? {
		...t,
		glsl: "c = applyColorGrading(c);",
		helpers: h,
		uniforms: m,
		derive: ({ colorGrading: e }) => _(e)
	} : {
		...t,
		glsl: "if (uColorGradingActive) c = applyColorGrading(clamp(c, 0.0, 1.0));",
		helpers: h,
		uniforms: [...m, {
			key: "uColorGradingActive",
			glslType: "bool",
			default: !1
		}],
		dormantWhen: { uColorGradingActive: !1 },
		derive: ({ colorGrading: e }) => ({
			..._(e),
			uColorGradingActive: !g(e)
		})
	};
}
//#endregion
//#region src/index.tsx
var y = "core.color-grading", b = "safelight.color-grading.styles", x = 3;
function S(e) {
	n(e), e.registerStylesheet({
		id: b,
		css: s(e.ui.tokens)
	}), e.registerProcessingStage(v(3)), e.registerPanel({
		id: y,
		title: "Colour Grading",
		component: f,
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
export { x as LINE, y as PANEL_ID, b as STYLESHEET_ID, S as activate };

//# sourceMappingURL=index.js.map