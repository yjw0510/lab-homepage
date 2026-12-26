/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/notation.js by integration/port-topics.mjs. Edit it there. */
import { gap, i, math, n, o, row, sub, sup, tight } from "../math.js";

const color = (key, term) => `<mrow style="color:var(--${key})">${term}</mrow>`;
const force = color("probe", i("F")), residual = color("probe", sub(i("F"), n(0)));
const squared = color("move", row(tight("⟨", "prefix"), i("Δ"), sup(i("r"), n(2)), tight("⟩", "postfix")));
const limit = `<munder><mo movablelimits="false">lim</mo>${row(i("U"), o("→"), n(0))}</munder>`;

export const T = math(color("grip", i("T"))), t = math(i("t")), U = math(i("U"));
export const F = math(force), F0 = math(residual), phi = math(color("move", i("φ")));
export const x = math(color("grip", i("x"))), psi = math(sub(i("ψ"), n(6))), meanF = math(color("ink", row(tight("⟨", "prefix"), i("F"), tight("⟩", "postfix"))));
export const msd = math(squared), logTime = math(i("log"), gap, i("t")), logMsd = math(i("log"), gap, squared);
export const slowLimit = math(limit, force, o("="), residual);
export const join = (text) => `<span style="white-space:nowrap">${text}</span>`;
export const red = (text) => `<b style="color:var(--probe)">${text}</b>`;
export const blue = (text) => `<b style="color:var(--move)">${text}</b>`;
