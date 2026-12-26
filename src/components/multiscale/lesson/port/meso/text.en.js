/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/meso/text.en.js by integration/port.mjs. Edit it there. */
import { i, n, o, tight, row, sub, sup, name, frac, at, under, math, RHO, POT, ORB, ENE, ETC, BLK } from "../math.js";
const v = (x) => `<span class="v">${x}</span>`, ink = (x, c) => `<span style="color:${c};font-weight:650;white-space:nowrap">${x}</span>`;
const kT = row(sub(i("k"), name("B")), i("T")), ln = '<mi mathvariant="normal">ln</mi>', minus = '<mo form="prefix" lspace="0" rspace="0">−</mo>', thin = '<mspace width="0.17em"/>';
const P = (k) => row(k ? sub(i("P"), name(k)) : i("P"), at("b")), U = (k) => row(k ? sub(i("U"), name(k)) : i("U"), at("b")), ri = sub(i("𝐫"), i("i")), RI = sub(i("𝐑"), i("I")), MI = sub(i("M"), i("I"));

export default {
  title: "Coarse-Grained Modeling",
  lead: `The self-assembly of polymers takes place on the mesoscale, which all-atom simulations can hardly reach. Coarse-grained models treat this scale by representing several atoms as one bead, and the potentials between beads are chosen to reproduce the structure found in all-atom simulations.`,
  steps: [
    { tab: "All-atom", title: "All-Atom Reference Trajectory",
      text: `The structure that a coarse-grained model must reproduce comes from all-atom molecular dynamics. A short polymer chain is simulated to obtain the distribution of conformations that it adopts.`,
      math: math(under(row(sub(i("𝐫"), n(1)), at("t"), o(","), thin, sub(i("𝐫"), n(2)), at("t"), o(","), thin, o("…"), o(","), thin, sub(i("𝐫"), i("n")), at("t")), "positions of n atoms at time t", RHO)) },
    { tab: "Mapping", title: "Mapping",
      text: `<b>Mapping</b> assigns several neighboring atoms to one <b>bead</b> at their <b>center of mass</b> ${v("𝐑<sub>𝐼</sub>")}. This preserves the connectivity of the chain but removes the fast vibrations of the atoms, so the time step can be increased.`,
      math: math(under(RI, "position of bead I", RHO), o("="), `<munder><mo movablelimits="false">∑</mo>${row(i("i"), o("∈"), i("I"))}</munder>`, under(frac(sub(i("m"), i("i")), MI), "mass fraction", ETC), thin, under(ri, "position of atom i", RHO)) },
    { tab: "Potential", title: "Iterative Boltzmann Inversion",
      text: `<b>Iterative Boltzmann inversion</b> (IBI) obtains the potential ${v("𝑈(𝑏)")} from the <b>distribution</b> ${v("𝑃(𝑏)")} of the distance ${v("𝑏")} between beads in the all-atom trajectory. In a Boltzmann distribution, distances with lower energy occur more often, and inverting this relation gives the energy from the distribution.`,
      math: math(under(U(), "potential between beads", POT), o("="), minus, under(kT, "thermal energy", ETC), thin, ln, thin, under(frac(P("AA"), sup(i("b"), n(2))), "all-atom distribution / b²", ENE)) },
    { tab: "Distributions", title: "Comparison of Distributions",
      text: `The first potential also contains the influence of surrounding beads, so the ${ink("coarse-grained distribution", RHO)} calculated with it deviates from the ${ink("all-atom distribution", ENE)}. To reduce this deviation, the potential is corrected with the ratio of the two distributions.`,
      math: math(under(U("new"), "corrected potential", POT), o("="), under(U(), "current potential", POT), o("+"), under(row(kT, thin, ln, thin, frac(P(), P("AA"))), "correction from the difference", ENE)) },
    { tab: "Self-assembly", title: "Formation of Mesoscale Structures",
      text: `With fewer degrees of freedom and a longer time step, the coarse-grained model can follow the self-assembly of many chains. Chains of ${ink("hydrophobic beads", RHO)} and ${ink("hydrophilic beads", BLK)} gather in water and form <b>micelles</b>.`,
      math: math(under(MI, "mass of bead", ETC), thin, under(frac(row(sup(i("d"), n(2)), RI), row(i("d"), sup(i("t"), n(2)))), "acceleration of bead", RHO), o("="), under(sub(i("𝐅"), i("I")), "force from other beads", ORB)) },
  ],
  repeat: { title: "Iterative Correction",
    text: `The corrected potential changes the distribution again, so IBI repeats simulation and correction until the ${ink("distance distribution", RHO)} of the coarse-grained model converges to the ${ink("all-atom distribution", ENE)}. The resulting potential is a <b>free energy</b> averaged over the atomic arrangements that the beads leave out, so it depends on temperature and concentration.`,
    math: math(under(P(), "coarse-grained distribution", RHO), o("−"), under(P("AA"), "all-atom distribution", ENE), o("→"), n(0)) },
  curve: { x: "Number of corrections", y: "Difference from the all-atom distribution", series: ["Difference from the all-atom distribution"] },
};
