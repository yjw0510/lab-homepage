/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/text.en.js by integration/port-topics.mjs. Edit it there. */
import { i, math } from "../math.js";

const color = (term, key) => `<b style="color:var(--${key})">${term}</b>`;
const tint = (term, key) => `<mrow style="color:var(--${key})">${term}</mrow>`;
const variable = (x, key, suffix = "") => `<span style="white-space:nowrap">${math(tint(i(x), key))}${suffix}</span>`;

export default {
  hand: { symbol: math(tint(i("σ"), "chain")), label: "Grafting density of the brush" },
  scenes: [
    { title: `Integrin Clusters`, text: `Integrins, proteins of the cell membrane, transmit cell signals by forming clusters. Clustering involves not only attraction between proteins and deformation of the membrane but also the ${color("glycocalyx", "chain")}, the polymer layer that covers the cell. Because these contributions act together, the role of the glycocalyx has to be studied in a model that leaves out the others.` },
    { title: `The Cylinder Model of Integrins`, text: `The central question is whether passive ${color("integrins", "pillar")}, which do not attract one another, can cluster through the excluded volume effect and their interaction with the glycocalyx alone. A model that represents an integrin as a ${color("rigid cylinder", "pillar")} and the glycocalyx as a ${color("mobile brush", "chain")}, whose grafting points move along the membrane, retains only these two factors, without attraction between proteins or deformation of the membrane. As the ${color("grafting density", "chain")}&nbsp;${variable("σ", "chain")} of the brush increases, the cylinders aggregate even though no direct attraction acts between them.` },
    { title: `Depletion Interactions`, text: `The cylinders aggregate because of the depletion interaction. ${color("Chains", "chain")} are excluded from the surroundings of each cylinder, which leaves a ${color("depletion layer", "zone")} of low density. When the layers of two approaching cylinders overlap, the volume available to the chains grows, and the resulting gain in chain entropy acts as an effective attraction.` },
    { title: `Brush Height`, text: `Because the glycocalyx is tall enough to cover integrins completely, the chains above the integrins also contribute to the interaction. The free energy&nbsp;${variable("F", "ink")} required to separate two cylinders grows with the brush ${color("height", "chain")}&nbsp;${variable("H", "chain")} while the chains cover more of the side walls, but it falls once the brush is taller than the cylinders. As the covered cylinders approach each other, the ${color("depletion layer", "zone")} above them expands and the entropy of the chains decreases. The resulting repulsion offsets part of the attraction at the side walls.` },
    { title: `Integrin Height`, text: `Whether attraction remains between cylinders deep in the brush depends on their height. The attraction at the side walls grows with cylinder height, whereas the repulsion from the top hardly changes, so flat cylinders repel each other and ${color("tall ones", "pillar")} still attract each other. Integrins, which extend on activation, can therefore cluster through depletion interactions in a dense ${color("glycocalyx", "chain")} without attracting one another directly.` },
  ],
};
