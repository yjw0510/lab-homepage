/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/math.js by integration/port-topics.mjs. Edit it there. */
/* 식의 부품. 함수에는 인수를 쓰고, 항마다 아래 중괄호로 뜻을 단다 */
const i = (x) => `<mi>${x}</mi>`, n = (x) => `<mn>${x}</mn>`, o = (x) => `<mo>${x}</mo>`, tight = (x, form) => `<mo form="${form}" stretchy="false" lspace="0" rspace="0">${x}</mo>`;
/* 내용을 다 감싸는 괄호. size는 괄호의 높이(em)이고, 글꼴이 갖춘 큰 글리프를 쓰므로 획이 굵어지지 않는다 */
const tall = (x, form, size) => `<mo form="${form}" stretchy="true" symmetric="true" minsize="${size}em" maxsize="${size}em" lspace="0" rspace="0">${x}</mo>`, fence = (l, x, r, size) => row(tall(l, "prefix", size), x, tall(r, "postfix", size));
const row = (...x) => `<mrow>${x.join("")}</mrow>`, sub = (a, b) => `<msub${/>[φρψμηχβγζξgjpqy]</.test(a) ? ' class="deep"' : ""}>${a}${b}</msub>`, sup = (a, b) => `<msup>${a}${b}</msup>`, name = (x) => `<mtext>${x}</mtext>`, frac = (a, b) => `<mfrac>${a}${b}</mfrac>`;
const at = (x = "𝐫") => tight("(", "prefix") + i(x) + tight(")", "postfix"), of = (f) => tight("[", "prefix") + i(f) + tight("]", "postfix");
/* 같은 양은 어느 식에서나 같은 색: 밀도와 위치, 에너지와 퍼텐셜(지형의 색), 오비탈과 힘, 기준값과 차이, 그 밖의 항. BLK는 메조스케일의 바깥 블록과 전원자의 반데르발스 항이다 */
const RHO = "#745399", POT = "#925b00", ORB = "#2f55a4", ENE = "#a93838", ETC = "#1f7674", BLK = "#1b5e3c";
const under = (x, label, c) => `<munder><munder>${row(x)}<mo stretchy="true" style="color:${c}">⏟</mo></munder><mtext class="ko" style="color:${c}">${label}</mtext></munder>`;
const sum = (k) => `<munder><mo movablelimits="false">∑</mo>${i(k)}</munder>`, gap = '<mspace width="0.17em"/>', d3 = (x) => gap + sup(i("d"), n(3)) + x;
const math = (...x) => `<math displaystyle="true">${row(...x)}</math>`;
const psi = sub(i("ψ"), i("i")), rho = i("ρ"), dist = (a, b) => row(tight("|", "prefix"), a, o("−"), b, tight("|", "postfix")), prime = '<mrow><mi>𝐫</mi><mo form="postfix" lspace="0" rspace="0">′</mo></mrow>', RA = sub(i("𝐑"), i("A"));

/* 글에서 용어가 처음 나올 때 다는 영문 병기 */
const en = (ko, english) => `${ko}(${english})\u2060`;

export { en, i, n, o, tight, tall, fence, row, sub, sup, name, frac, at, of, under, sum, gap, d3, math, psi, rho, dist, prime, RA, RHO, POT, ORB, ENE, ETC, BLK };
