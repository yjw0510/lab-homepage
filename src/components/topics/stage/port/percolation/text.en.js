/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/text.en.js by integration/port-topics.mjs. Edit it there. */
import { i, sub, math } from "../math.js";

const keep = (x) => `<span style="white-space:nowrap">${x}</span>`, tint = (c, x) => `<b style="color:var(--${c})">${x}</b>`;
const L = math(i("L")), sigma = math(i("σ")), count = math(i("n")), phi = math(i("φ")), threshold = math(sub(i("φ"), i("c")));

export default {
  hand: { label: "Volume fraction of nanocrystals", symbol: phi },
  scenes: [
    { title: `Conductivity of Nanocrystal Films`, text: `The conductivity ${sigma} of thin films made of tetrapod-shaped CdSe nanocrystals increases with the arm length ${L} of the crystals. Charges move less easily between crystals than within them, so the conductivity is limited by hopping, in which a charge crosses from one crystal to another in contact with it.` },
    { title: `Contacts along the Conduction Path`, text: `Fewer hops between two electrodes should give a higher conductivity. We traced the paths that connect the two ends of simulated films and counted the ${keep(tint("a", `number of contacts ${count}`))} along them. At the same volume fraction of crystals, ${count} is smaller in films of crystals with longer arms. Because each of these crystals spans a greater distance, a charge makes fewer hops and the conductivity is higher.` },
    { title: `Percolation`, text: `Percolation occurs when clusters of touching crystals connect into a path that spans the whole system. Current can flow through a film only after this path exists. As the volume fraction ${phi} of crystals increases, separate clusters join one another until a path reaches both ends.` },
    { title: `Percolation Threshold`, text: `The volume fraction at which this path forms and conduction begins is the percolation threshold ${threshold}. Crystals that reach over a wide space touch one another even in small amounts, so the threshold decreases as the arms become longer. At the same arm length, it is lower for tetrapods, whose arms point in several directions, than for rods.` },
    { title: `Interpenetration of Nanocrystals`, text: `The space occupied by a crystal can be approximated by the ${tint("r", "circumsphere")} that touches the ends of its arms, but the threshold does not fall as far as the size of this sphere suggests. A likely reason is that long arms enter the circumsphere of a neighbor without touching its arms. Long arms nevertheless lower the threshold ${keep(`${threshold},`)} so that conduction begins with fewer crystals, and once a path has formed, they reduce the ${keep(tint("a", `number of contacts ${count}`))} and raise the conductivity ${keep(`${sigma}.`)}` },
  ],
};
