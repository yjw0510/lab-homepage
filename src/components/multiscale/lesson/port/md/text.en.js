/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/md/text.en.js by integration/port.mjs. Edit it there. */
import { i, n, o, tight, fence, row, sub, sup, name, frac, at, under, math, RHO, ORB, ENE, ETC, BLK } from "../math.js";
const v = (x) => `<span class="v">${x}</span>`, ink = (x, c) => `<span style="color:${c};font-weight:650;white-space:nowrap">${x}</span>`;
const ri = sub(i("𝐫"), i("i")), vi = sub(i("𝐯"), i("i")), Fi = sub(i("𝐅"), i("i")), mi = sub(i("m"), i("i")), dt = row('<mi mathvariant="normal">Δ</mi>', i("t")), open = tight("(", "prefix"), close = tight(")", "postfix");
const next = row(open, i("t"), o("+"), dt, close), U = (k, x) => row(sub(i("U"), name(k)), at(x)), avg = (x, size) => fence("⟨", x, "⟩", size), abs2 = (...x) => sup(row(tight("|", "prefix"), ...x, tight("|", "postfix")), n(2)), t0 = sub(i("t"), n(0));

export default {
  title: "All-Atom Molecular Dynamics",
  lead: `All-atom molecular dynamics (MD) integrates Newton's equations of motion to obtain the trajectories of all atoms. A classical force field, which evaluates the forces rapidly, makes it possible to follow slow dynamics such as diffusion.`,
  steps: [
    { tab: "Start", title: "Positions and Velocities",
      text: `A simulation starts from the initial positions ${v("𝐫<sub>𝑖</sub>")} and velocities ${v("𝐯<sub>𝑖</sub>")} of the atoms. To set the temperature of the system to ${v("𝑇")}, the ${ink("velocities", ETC)} are drawn from the Maxwell-Boltzmann distribution at that temperature.`,
      math: math(under(avg(row(frac(n(1), n(2)), mi, abs2(vi)), 2.3), "average kinetic energy", ETC), o("="), under(row(frac(n(3), n(2)), sub(i("k"), name("B")), i("T")), "energy proportional to temperature", ENE)) },
    { tab: "Forces", title: "Classical Force Field",
      text: `To evaluate the forces rapidly at every time step, a <b>classical force field</b> expresses the potential energy ${v("𝑈")} as a sum of simple functions. Their variables are the bond length ${v("𝑏")}, bond angle ${v("𝜃")}, torsion angle ${v("𝜙")}, and distance ${v("𝑟")} between nonbonded atoms. The ${ink("force", ORB)} ${v("𝐅<sub>𝑖</sub>")} on an atom is the negative gradient of ${v("𝑈")}.`,
      math: math(i("U"), at(), o("="), under(U("b", "b"), "bonds", RHO), o("+"), under(U("a", "θ"), "angles", ORB), o("+"), under(U("t", "ϕ"), "torsions", ETC), o("+"), under(U("vdW", "r"), "van der Waals", BLK), o("+"), under(U("q", "r"), "electrostatics", ENE)) },
    { tab: "Positions", title: "Velocity Verlet Integration",
      text: `The <b>velocity Verlet</b> algorithm updates the positions by treating the forces as constant over a <b>time step</b> ${v("Δ𝑡")}. For this approximation to hold even for bond vibrations, the fastest motion, ${v("Δ𝑡")} must be on the order of femtoseconds.`,
      math: math(under(row(ri, next), "new position", RHO), o("="), under(row(ri, at("t")), "current position", RHO), o("+"), under(row(vi, at("t"), dt), "motion from velocity", ETC), o("+"), under(row(frac(row(Fi, at("t")), row(n(2), mi)), sup(dt, n(2))), "motion from force", ORB)) },
    { tab: "Velocities", title: "Velocity Update",
      text: `The forces are recalculated at the new positions, and the velocities are updated with the average of the forces before and after the move. Because the forces at the two times are weighted equally, the integration is time-reversible, and the drift of the total energy remains small even in long simulations.`,
      math: math(under(row(vi, next), "new velocity", ETC), o("="), under(row(vi, at("t")), "current velocity", ETC), o("+"), under(row(frac(row(Fi, at("t"), o("+"), Fi, next), row(n(2), mi)), dt), "change from the average force", ORB)) },
    { tab: "Properties", title: "Trajectory and Properties",
      text: `To compare a simulation with experiments, measurable properties must be calculated from the <b>trajectory</b> of the atoms. For example, the <b>mean squared displacement</b>, obtained from the ${ink("displacements", RHO)} of the ions, is proportional to time ${v("𝑡")} at long times, and the Einstein relation gives the <b>diffusion coefficient</b> ${v("𝐷")} from its slope.`,
      math: math(under(avg(abs2(ri, open, t0, o("+"), i("t"), close, o("−"), ri, open, t0, close), 1.45), "mean squared displacement", RHO), o("≈"), n(6), under(i("D"), "diffusion coefficient", ETC), i("t")) },
  ],
  repeat: { title: "Accessible Time Scales",
    text: `Each time the forces are calculated and the positions and velocities are updated, time advances by ${v("Δ𝑡")}. A long trajectory requires a very large number of these steps, so the accessible time depends on how fast the forces can be calculated.`,
    math: math(under(i("t"), "simulated time", RHO), o("="), under(i("n"), "number of steps", ETC), o("×"), under(dt, "time step", ORB)) },
  curve: { x: "Time (ps)", y: "Mean squared displacement (Å²)", series: ["Mean squared displacement"] },
};
