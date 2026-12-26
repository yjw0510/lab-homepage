/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/dft/text.en.js by integration/port.mjs. Edit it there. */
import { i, n, o, tight, tall, fence, row, sub, sup, name, frac, at, of, under, sum, d3, math, psi, rho, dist, prime, RA, RHO, POT, ORB, ENE, ETC } from "../math.js";
const v = (x) => `<span class="v">${x}</span>`, ink = (x, c) => `<span style="color:${c};font-weight:650;white-space:nowrap">${x}</span>`;
const minus = '<mo form="prefix" lspace="0" rspace="0.05em">−</mo>', d = "<mi>∂</mi>", rhoNew = row(sub(rho, name("new")), at()), rhoIn = row(rho, at());

export default {
  title: "Density Functional Theory",
  lead: `Ab initio or first-principles calculations obtain the energy of a molecule from quantum mechanics without relying on experimental values. One of them, density functional theory (DFT), takes the electron density as its basic variable. The density is needed to obtain the potential, and the potential is needed to obtain the density, so a self-consistent field (SCF) calculation determines the two together.`,
  steps: [
    { tab: "Density", title: "Initial Electron Density",
      text: `An SCF calculation starts from an initial guess of the <b>electron density</b> ${v("𝜌(𝐫)")}. Because the density of the molecule is not yet known, the densities of isolated atoms are superposed to form the initial density.`,
      math: math(under(row("<mo>∫</mo>", rho, at(), d3(i("𝐫"))), "density added over all positions", RHO), o("="), under(i("N"), "total number of electrons", ETC)) },
    { tab: "Potential", title: "Effective Potential",
      text: `The motion of all electrons is difficult to solve at once, so the attraction of the nuclei and the repulsion between electrons are combined into an <b>effective potential</b>, and the Kohn-Sham equation is set up for one electron moving in this potential. This potential also includes <b>exchange-correlation</b> effects, which are approximated by a functional of the density because their exact form is unknown.`,
      math: math(sub(i("v"), name("eff")), at(), o("="),
        under(row('<mo form="prefix" lspace="0" rspace="0">−</mo>', sum("A"), frac(sub(i("Z"), i("A")), dist(i("𝐫"), RA))), "attraction to nuclei", POT), o("+"),
        under(row("<mo>∫</mo>", frac(row(rho, tight("(", "prefix"), prime, tight(")", "postfix")), dist(i("𝐫"), prime)), d3(prime)), "electron repulsion", RHO), o("+"),
        under(row(sub(i("v"), name("xc")), of("ρ"), at()), `<span style="margin:0 -1em">exchange-correlation</span>`, ETC)) },
    { tab: "Orbitals", title: "Orbitals and Electron Configuration",
      text: `Solving the Kohn-Sham equation gives the <b>orbitals</b> ${v("𝜓<sub>𝑖</sub>")} and their energies ${v("𝜀<sub>𝑖</sub>")}. Electrons fill the orbitals from the lowest energy up. The highest occupied orbital is the <b>HOMO</b>, and the lowest unoccupied orbital is the <b>LUMO</b>.`,
      math: math(tall("(", "prefix", 2.3), under(row('<mo form="prefix" lspace="0" rspace="0">−</mo>', frac(n(1), n(2)), sup('<mi mathvariant="normal">∇</mi>', n(2))), "kinetic energy", ETC), o("+"), under(row(sub(i("v"), name("eff")), at()), "effective potential", POT), tall(")", "postfix", 2.3), under(row(psi, at()), "orbital", ORB), o("="), under(sub(i("ε"), i("i")), "orbital energy", POT), psi, at()) },
    { tab: "New density", title: "Comparison of Input and Output Densities",
      text: `Multiplying the <b>probability densities</b> of the occupied orbitals by the occupations ${v("𝑓<sub>𝑖</sub>")} and adding them gives the new electron density as the output. If the input density were correct, the output would equal it, so regions where the density has ${ink("increased", RHO)} or ${ink("decreased", ENE)} show the error of the input density.`,
      math: math(under(rhoNew, "new electron density", RHO), o("="), sum("i"), under(sub(i("f"), i("i")), "its electrons", ETC), '<mspace width="0.4em"/>', under(sup(row(tight("|", "prefix"), psi, at(), tight("|", "postfix")), n(2)), "probability density", ORB)) },
    { tab: "Energy, forces", title: "Energy and Atomic Forces",
      text: `The SCF calculation is considered <b>converged</b> when the difference between the input and output densities falls below a criterion, and the converged density gives the energy ${v("𝐸")} of the molecule. Forces are also needed to find stable structures or to follow the motion of the atoms, and they are obtained by differentiating ${v("𝐸")} with respect to the nuclear positions.`,
      math: math(under(sub(i("𝐅"), i("A")), "force on atom A", ORB), o("="), minus, under(frac(row(d, i("E")), row(d, RA)), "rate of energy change", POT)) },
  ],
  repeat: { title: "Density Mixing",
    text: `Using the output density directly as the next input often makes the calculation oscillate. <b>Density mixing</b> therefore adds only part of the ${ink("increase", RHO)} and ${ink("decrease", ENE)} to form the next input, and the SCF calculation is repeated until the input and output agree.`,
    math: math(under(row(sub(rho, name("next")), at()), "next input density", RHO), o("="), under(rhoIn, "input density", RHO), o("+"), under(i("α"), "mixing fraction", ETC), '<mspace width="0.2em"/>', under(fence("[", row(rhoNew, o("−"), rhoIn), "]", 1.35), "new minus input density", ENE)) },
  curve: { x: "Iterations", y: "Difference between the new and input densities", series: ["Difference between densities"] },
};
