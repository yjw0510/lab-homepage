/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/mlff/text.en.js by integration/port.mjs. Edit it there. */
import { i, n, o, tight, tall, row, sub, sup, name, frac, at, under, sum, math, RHO, POT, ORB, ENE, ETC } from "../math.js";
const v = (x) => `<span class="v">${x}</span>`, ink = (x, c) => `<span style="color:${c};font-weight:650;white-space:nowrap">${x}</span>`;
const subsup = (a, b, c) => `<msubsup>${a}${b}${c}</msubsup>`, bar = tall("|", "prefix", 2.6), bar2 = tall("|", "postfix", 2.6), minus = '<mo form="prefix" lspace="0" rspace="0.05em">−</mo>', d = "<mi>∂</mi>";
const ri = sub(i("𝐫"), i("i")), rj = sub(i("𝐫"), i("j")), hi = sub(i("𝐡"), i("i")), hj = sub(i("𝐡"), i("j")), dft = name("DFT"), theta = i("θ");

export default {
  title: "Machine-Learning Force Fields",
  lead: `Ab initio or first-principles calculations are accurate but too costly for long simulations of large systems. A machine-learning force field (MLFF) learns the potential energy surface obtained from such calculations and rapidly predicts the forces on the atoms.`,
  steps: [
    { tab: "Training data", title: "Training Data",
      text: `To eliminate structures that the <b>training data</b> do not represent, the data are built from the forces and energies of a large number of first-principles calculations.`,
      math: math(tall("(", "prefix", 1.6), under(i("𝐫"), "positions of all atoms", RHO), o(","), '<mspace width="0.3em"/>', under(row(sup(i("E"), dft), at(), o(","), '<mspace width="0.2em"/>', subsup(i("𝐅"), i("i"), dft), at()), "energy and forces (DFT)", ENE), tall(")", "postfix", 1.6)) },
    { tab: "Neighbors", title: "Neighbors and Message Passing",
      text: `The energy of an atom depends on which atoms surround it and how they are arranged. To represent this environment as a feature vector ${v("𝐡<sub>𝑖</sub>")}, <b>message passing</b> collects messages ${v("𝑀")} from neighbors within a <b>cutoff</b>. When this process is repeated, ${v("𝐡<sub>𝑖</sub>")} also includes information from more distant neighbors.`,
      math: math(under(subsup(i("𝐡"), i("i"), name("new")), "updated feature vector", RHO), o("="), under(hi, "feature vector of atom i", RHO), o("+"), `<munder><mo movablelimits="false">∑</mo>${row(i("j"), o("∈"), '<mtext class="ko">neighbors</mtext>')}</munder>`, under(row(i("M"), tight("(", "prefix"), hj, o(","), rj, o("−"), ri, tight(")", "postfix")), "message from neighbor j", ETC)) },
    { tab: "Energy", title: "Atomic Energies",
      text: `So that a model trained on small systems can be applied to large ones, the total energy ${v("𝐸")} is written as a sum of atomic energies ${v("𝐸<sub>𝑖</sub>")}. Each ${v("𝐸<sub>𝑖</sub>")} depends only on an environment of finite range, so the computational cost scales with the number of atoms.`,
      math: math(under(row(i("E"), at()), "total energy", POT), o("="), sum("i"), under(row(sub(i("E"), i("i")), tight("(", "prefix"), hi, tight(")", "postfix")), "energy of atom i", POT)) },
    { tab: "Forces", title: "Force Matching",
      text: `The forces of the model are obtained by differentiating the total energy with respect to the atomic positions. <b>Force matching</b> fits the ${ink("model forces", ORB)} to the ${ink("first-principles forces", ENE)} by using their difference as the <b>loss</b> and adjusting the <b>parameters</b> ${v("𝜃")} of the model.`,
      math: math(under(row(i("L"), at("θ")), "force loss", ENE), o("="), sum("i"), sup(row(bar, under(row(minus, frac(row(d, sub(i("E"), theta), at()), row(d, ri))), "predicted force", ORB), o("−"), under(row(subsup(i("𝐅"), i("i"), dft), at()), "reference force", ENE), bar2), n(2))) },
    { tab: "Dynamics", title: "MLFF Molecular Dynamics",
      text: `Integrating the equations of motion with the forces predicted by the trained MLFF gives the trajectories of the atoms. Such <b>molecular dynamics</b> can simulate larger systems for longer times at an accuracy close to that of first-principles calculations.`,
      math: math(under(sub(i("m"), i("i")), "mass of atom i", ETC), '<mspace width="0.2em"/>', under(frac(row(sup(i("d"), n(2)), ri), row(i("d"), sup(i("t"), n(2)))), "acceleration", RHO), o("="), under(row(sub(i("𝐅"), i("i")), at()), "force predicted by the MLFF", ORB)) },
  ],
  repeat: { title: "Gradient Descent",
    text: `<b>Gradient descent</b> updates the parameters ${v("𝜃")} step by step in the direction that reduces the loss. As training proceeds, the ${ink("model forces", ORB)} approach the ${ink("first-principles forces", ENE)}.`,
    math: math(under(sub(theta, name("new")), "adjusted parameters", RHO), o("="), under(theta, "parameters", RHO), o("−"), under(i("η"), "step size", ETC), '<mspace width="0.2em"/>', under(frac(row(d, i("L"), at("θ")), row(d, theta)), "rate of loss change", ENE)) },
  curve: { x: "Training steps", y: "Difference from first-principles values", series: ["Force (eV/Å)", "Energy (eV)"] },
};
