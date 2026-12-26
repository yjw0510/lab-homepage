/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/text.en.js by integration/port-topics.mjs. Edit it there. */
import { i, math } from "../math.js";
const w = (x, c) => `<b style="color:var(--${c})">${x}</b>`, v = (x, c, tail = "") => `<span style="white-space:nowrap"><span style="color:var(--${c})">${math(x).replace("<math", '<math style="display:inline math"')}</span>${tail}</span>`;

export default {
  hand: { label: "Electric field", symbol: v(i("E"), "grip") },
  scenes: [
    { tab: `Polarization Switching`, title: `Polarization Switching in HfO₂`, text: `HfO₂ is a ferroelectric, in which a ${w("polarization", "p")} ${v(i("P"), "p")} reversed by an electric field ${v(i("E"), "grip")} remains after the field is removed. This polarization switching occurs through the displacement of ${w("oxygen", "r")} atoms, and we use calculations to find which motions along the path control the reversal.` },
    { tab: `Proton Transport`, title: `Conductivity of Confined Water`, text: `${w("Protons", "h")} move through water by the Grotthuss mechanism, in which they are passed to neighboring molecules along hydrogen bonds. To find out why water confined between graphene sheets has a higher DC conductivity than bulk water, we study how confinement affects this process.` },
    { tab: `Electrode Reactions`, title: `Mechanisms of Electrode Reactions`, text: `Reactions that exchange ${w("electrons", "blue")} with an electrode can proceed by different mechanisms at different potentials. We study how the potential changes the electrode surface under operando conditions, as the reaction proceeds, and which pathway is then favored. To follow the atoms at a fixed potential, we combine grand canonical DFT, an ab initio or first-principles calculation, with machine-learning force fields.` },
    { tab: `Liquid Metal`, title: `Reactions on Liquid Metal Surfaces`, text: `The surface of a liquid metal rearranges constantly, and the structure of the site at which a ${w("molecule", "silver")} reacts differs each time. Because no single structure can represent such a surface, we estimate how fast reactions proceed on it from an ensemble of surface structures.` },
    { tab: `Self-Assembly`, title: `Self-Assembly at the Colloidal Scale`, text: `We aim to predict the structures that polymer-grafted nanoparticles form at the colloidal scale from the length and grafting density of their chains. Because models that represent every chain can hardly reach this scale, we coarse-grain each nanoparticle into one ${w("bead", "ball")} and describe the ${w("forces", "force")} due to the chains by effective interactions learned by machine learning.` },
  ],
};
