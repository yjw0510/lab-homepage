/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/symbols.js by integration/port-topics.mjs. Edit it there. */
/* 본문과 그래프에 같은 기호와 색을 쓴다. */
import { i, o, n, name, sub, sup, row, math } from "../math.js";

const color = (term, key) => `<mrow style="color:var(--${key})">${term}</mrow>`;
export const energy = i("G"), temp = i("T"), critical = sub(i("T"), name("c")), reduced = row(temp, o("/"), critical), yieldY = color(i("Y"), "at");
export const swap = row(sup(name("K"), o("+")), o("→"), sup(name("Ba"), row(n(2), o("+"))));
export const inline = (symbol, suffix = "") => `<span style="white-space:nowrap">${math(symbol)}${suffix}</span>`;
