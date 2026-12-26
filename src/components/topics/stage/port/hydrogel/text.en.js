/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/text.en.js by integration/port-topics.mjs. Edit it there. */
import { i, math } from "../math.js";
const ink = (word, color) => `<b style="color:var(--${color})">${word}</b>`;
const v = (x, color) => math(`<mrow style="color:var(--${color})">${x}</mrow>`);

export default {
  hand: { label: "End-to-end distance of the chains", symbol: v(i("R"), "chainInk") },
  scenes: [
    { title: `Elasticity of Hydrogels`, text: `A hydrogel is a cross-linked polymer network swollen with water. Even at the same polymer content, the elasticity of a polyacrylamide gel depends on how far the ${ink("chains", "chainInk")} in its network are extended, that is, on their end-to-end distance ${v(i("R"), "chainInk")}. Real gels contain chains of different lengths and network defects, which make the origin of this difference hard to identify by experiment alone.` },
    { title: `The MARTINI Coarse-Grained Model`, text: `The relation between chain conformation and elasticity can be found only by simulating the whole network, but a network swollen with water is too large for all-atom calculations. We therefore use the MARTINI coarse-grained model, in which one bead represents several atoms and water is also represented by beads. Even in this simplified model, fitting the bonded potentials by iterative Boltzmann inversion aligns the chain conformation statistically with all-atom simulations.` },
    { title: `Tensile Deformation of the Gel Network`, text: `The elasticity of a gel is obtained by stretching its network. The stress grows as the ${ink("chains", "chainInk")} between ${ink("cross-links", "linkInk")} extend, and the elastic modulus ${v(i("E"), "ink")} derived from it is compared with tensile tests of synthesized gels to validate the model. In both calculation and experiment, gels become stiffer as the polymer content and the cross-link density increase.` },
    { title: `Entropic Elasticity and Monomer Interactions`, text: `Stretching a ${ink("chain", "chainInk")} leaves it fewer conformations and increases its entropic elasticity. Meanwhile, monomers in contact within a folded chain move apart, and the interaction energy of these contacts decreases. The balance between the two changes sets the elasticity of the gel, and even at the same polymer content, gels with folded chains are softer.` },
    { title: `Monomer Sequence and Gelation`, text: `In gels cross-linked by ${ink("micelles", "linkInk")} instead of chemical bonds, the conditions for gelation also depend on the chains. With a blocky sequence, in which like monomers are adjacent, the triblock copolymer PLGA–PEG–PLGA is more hydrophobic and readily forms bridges between micelles. It then gels at lower temperatures and concentrations than with a random sequence of the same composition. Chain conformation thus controls the elasticity of a gel, and monomer sequence the conditions for its formation.` },
  ],
};
