import type { ResearchTopic } from "@/types/topic";

export const topics: ResearchTopic[] = [
  {
    id: "self-assembly",
    title: "Self-Assembly of Polymers and Colloids",
    titleKo: "고분자와 콜로이드의 자기조립",
    short: "Self-Assembly",
    shortKo: "자기조립",
    intro: "The symmetry of a self-assembled structure depends on how its chains and particles are designed.",
    introKo: "사슬과 입자를 어떻게 설계하는지에 따라 자기조립한 구조의 대칭이 달라진다.",
    tagline: "Chain conformation and the symmetry of self-assembled structures",
    taglineKo: "사슬의 conformation과 자기조립한 구조의 대칭",
    description: `Block copolymers form cylinders and layers by microphase separation, and polymer-grafted nanoparticles arrange into superlattices. Changing the ratio of the block lengths or the number of grafted chains changes the symmetry of these structures. Because the symmetry emerges from collective interactions among many chains and particles, however, it is difficult to predict from the design of the chains and particles alone.

We use coarse-grained simulations to study chain conformation, which connects design and symmetry. Chains grafted to a nanoparticle are extended in the concentrated polymer brush (CPB) near the core and become flexible in the outer semidilute polymer brush (SDPB). The CPB regime is hard like the core, and as it thickens with the grafting density, the particles pack like hard spheres into a dense lattice. The symmetry of the superlattice is therefore explained by the effective softness, the length of the flexible outer chains divided by the radius of the hard region formed by the core and the CPB. The rate of assembly also affects the order. Microscopy shows that colloidal particles confined in a droplet are ordered to the center when the droplet shrinks slowly.`,
    descriptionKo: `블록 공중합체는 microphase separation을 거쳐 원통이나 층을 이루고, 고분자를 접합한 나노 입자는 초격자(superlattice)로 배열된다. 블록의 길이 비율이나 접합한 사슬의 수를 바꾸면 이러한 구조의 대칭도 달라진다. 그러나 대칭은 수많은 사슬과 입자의 집단적 상호작용에서 나오므로, 사슬과 입자의 설계만으로 예측하기는 어렵다.

우리 연구실은 설계와 대칭을 잇는 사슬의 conformation을 조대화 시뮬레이션으로 연구한다. 나노 입자에 접합된 사슬은 코어 가까이의 CPB(concentrated polymer brush) 영역에서 신장되고, 바깥의 SDPB(semidilute polymer brush) 영역에서 유연해진다. Grafting density가 높아져 코어처럼 단단한 CPB 영역이 두꺼워지면, 입자는 단단한 구처럼 조밀한 격자로 쌓인다. 그래서 초격자의 대칭은 바깥쪽에 남은 유연한 사슬의 길이를 코어와 CPB 영역을 합친 단단한 부분의 반지름으로 나눈 effective softness로 설명된다. 질서는 조립 속도에 따라서도 달라진다. 액적에 가둔 콜로이드 입자를 현미경으로 관찰하면, 액적이 천천히 줄어들 때 중심까지 규칙적으로 배열된다.`,
    icon: "Hexagon",
    color: "#f59e0b",
    gridSpan: [2, 2],
    tags: ["Self-Assembly"],
  },
  {
    id: "depletion",
    title: "Polymer-Induced Depletion Interactions",
    titleKo: "고분자가 만드는 고갈 상호작용",
    short: "Depletion",
    shortKo: "고갈 상호작용",
    intro: "Polymer entropy brings together objects that do not attract one another.",
    introKo: "서로 끌어당기지 않는 물체도 고분자의 엔트로피 때문에 모인다.",
    tagline: "Attraction and repulsion between objects in polymer solutions and brushes",
    taglineKo: "고분자 용액과 브러시에서 물체 사이에 작용하는 인력과 척력",
    description: `The depletion interaction makes particles that do not attract one another cluster in a polymer solution. The excluded volume effect leaves a depletion layer with a low chain concentration around each particle, and the volume available to the chains grows when particles gather and their layers overlap. The effective attraction between the particles comes from the resulting gain in polymer entropy.

With polymer theory and coarse-grained simulations, we study when this force becomes stronger and when it turns into repulsion. In semidilute solutions, where chains overlap, the correlation length shortens as the concentration increases, and the attraction becomes stronger but shorter in range. In a mobile brush, whose grafted chain ends move along the surface, the same principle also produces repulsion. When objects covered by the brush approach each other, the depletion layer above them grows and the entropy of the chains decreases. Whether the attraction from the sides or the repulsion from the top prevails depends on the heights of the objects and the brush.`,
    descriptionKo: `고갈 상호작용(depletion interaction)은 서로 끌어당기지 않는 입자들을 고분자 용액 속에서 모이게 한다. 배제 부피 효과(excluded volume effect)로 입자 주위에는 사슬의 농도가 낮은 고갈층이 형성되고, 입자들이 모여 고갈층이 중첩되면 사슬이 차지할 수 있는 부피가 늘어난다. 입자 사이의 유효 인력은 이때 증가하는 고분자의 엔트로피에서 나온다.

이 힘이 언제 강해지고 언제 척력으로 바뀌는지를 고분자 이론과 조대화 시뮬레이션으로 연구한다. 사슬이 서로 겹치는 semidilute 용액에서는 농도가 높을수록 상관 길이(correlation length)가 짧아져, 인력은 강해지고 작용 범위는 좁아진다. 접합된 말단이 표면을 따라 움직이는 mobile brush에서는 같은 원리로 척력도 나타난다. 브러시에 덮인 물체들이 접근하면 윗면의 고갈층이 넓어져 사슬의 엔트로피가 줄어들기 때문이다. 옆면의 인력과 윗면의 척력 가운데 어느 쪽이 우세한지는 물체와 브러시의 높이에 달려 있다.`,
    icon: "Layers",
    color: "#f43f5e",
    gridSpan: [1, 1],
    tags: ["Depletion"],
  },
  {
    id: "hydrogel",
    title: "Structure and Mechanics of Hydrogels",
    titleKo: "하이드로겔의 구조와 역학 거동",
    short: "Hydrogels",
    shortKo: "하이드로겔",
    intro: "When a gel forms and how stiff it becomes depend on the monomer sequence and the conformation of its chains.",
    introKo: "겔이 언제 형성되고 얼마나 단단한지는 단위체의 서열과 사슬의 conformation에 달려 있다.",
    tagline: "Connectivity and elasticity of polymer networks controlled by monomer sequence and chain conformation",
    taglineKo: "단위체의 서열과 사슬의 conformation으로 조절하는 고분자 네트워크의 연결 구조와 탄성",
    description: `Hydrogels with the same polymer content can differ in elasticity. Because the load on a gel is carried by a polymer network swollen with water, its mechanical properties depend on how the chains are connected and how far they are extended. The cross-links between chains can be chemical bonds or, in physical gels, micelles formed by the hydrophobic parts of the chains.

As the chains extend, their entropic elasticity increases, but the contribution of contacts between monomers decreases. To calculate an elastic modulus that reflects both changes, we represent the entire network with the MARTINI coarse-grained model and simulate its deformation. Even at the same polymer content, a gel is softer when its chains are folded. In gels cross-linked by micelles, the monomer sequence controls the sol-gel transition. Blockier sequences are more hydrophobic and readily form bridges between micelles, so the gel forms at lower temperatures and concentrations.`,
    descriptionKo: `고분자의 함량이 같은 하이드로겔도 탄성은 서로 다를 수 있다. 겔에 걸리는 하중은 물에 팽윤된 고분자 네트워크가 지지하므로, 겔의 역학적 성질은 사슬이 어떻게 연결되고 얼마나 신장되어 있는지에서 나온다. 사슬을 잇는 가교점은 화학 결합일 수도 있고, physical gel에서처럼 사슬의 소수성 부분이 모인 미셀일 수도 있다.

사슬이 신장되면 엔트로피 탄성은 커지지만 단위체 사이의 접촉에서 나오는 기여는 줄어든다. 두 변화를 모두 반영한 탄성률을 구하기 위해, 우리 연구실은 네트워크 전체를 MARTINI 조대화 모델로 나타내어 겔의 변형을 시뮬레이션한다. 고분자의 함량이 같아도 사슬이 접혀 있는 겔은 더 무르다. 미셀이 가교점인 겔에서는 단위체의 서열이 졸-겔 전이(sol-gel transition)를 조절한다. 서열이 블록형에 가까우면 소수성이 커지고 미셀 사이에 bridge가 쉽게 형성되어, 더 낮은 온도와 농도에서 겔이 된다.`,
    icon: "FlaskConical",
    color: "#10b981",
    gridSpan: [1, 1],
    tags: ["Hydrogel"],
  },
  {
    id: "percolation",
    title: "Percolation of Anisotropic Particles",
    titleKo: "비등방 입자의 퍼콜레이션",
    short: "Percolation",
    shortKo: "퍼콜레이션",
    intro: "Particles with longer arms connect into a path across the whole system at a lower density.",
    introKo: "팔이 긴 입자일수록 더 낮은 밀도에서 서로 이어져 계 전체를 가로지르는 경로를 이룬다.",
    tagline: "Percolation thresholds and paths set by particle shape",
    taglineKo: "입자의 모양에 따라 달라지는 퍼콜레이션 문턱과 경로",
    description: `Percolation occurs when clusters of touching particles begin to span an entire system. Charges that move along contacts can cross the system only when the particle density exceeds the percolation threshold. Particles with extended arms, such as rods and tetrapods, have a lower threshold than spheres. Because such particles can reach between the arms of their neighbors, however, their size alone does not predict the threshold.

We therefore follow all contacts in particle configurations obtained with molecular dynamics and determine the threshold and the paths directly. The threshold obtained in this way is lower for longer arms. Particle shape continues to affect conduction after a path has formed. In films of nanocrystals with long arms, charges cross fewer contacts, and the conductivity is higher.`,
    descriptionKo: `퍼콜레이션(percolation)은 접촉한 입자들의 클러스터가 계 전체를 가로지르기 시작하는 현상이다. 접촉을 따라 이동하는 전하는 입자의 밀도가 퍼콜레이션 문턱(percolation threshold)을 넘어야 계를 통과한다. 막대나 테트라포드처럼 팔을 뻗은 입자는 구형 입자보다 문턱이 낮다. 그러나 이러한 입자는 서로의 팔 사이로 침투할 수 있어, 입자의 크기만으로는 문턱을 예측하기 어렵다.

그래서 우리 연구실은 분자동역학으로 얻은 입자의 배치에서 모든 접촉을 추적하여 문턱과 경로를 직접 구한다. 이렇게 구한 문턱은 팔이 길수록 낮다. 입자의 모양은 경로가 이어진 뒤에도 전도를 좌우하여, 팔이 긴 나노 결정의 박막에서는 전하가 거치는 접촉이 줄어 전도도가 높아진다.`,
    icon: "Network",
    color: "#84cc16",
    gridSpan: [1, 1],
    tags: ["Percolation"],
  },
  {
    id: "glass",
    title: "Glass Dynamics and Microrheology",
    titleKo: "유리의 동역학과 미시유변학",
    short: "Glass Dynamics",
    shortKo: "유리 동역학",
    intro: "Glasses are disordered like liquids yet rigid like solids, and we seek the origin of this rigidity in their local dynamics.",
    introKo: "액체처럼 무질서한 유리가 고체처럼 단단해지는 원인을 국소 동역학에서 찾는다.",
    tagline: "Local dynamics of a glass reflected in the friction on a probe",
    taglineKo: "탐침이 받는 마찰력에 나타나는 유리의 국소 동역학",
    description: `At the glass transition, a liquid becomes rigid like a solid while its atomic arrangement remains disordered. Why this happens is not yet understood. One difficulty is that regions that move fast and regions that move slowly coexist inside a glass. This dynamic heterogeneity becomes more pronounced on cooling, but measurements that deform the whole material average over the different motions of its regions.

We implement active microrheology in molecular dynamics by pulling a probe through a model metallic glass, and we analyze the local dynamics around the probe through the friction on it. At high temperatures, the friction approaches zero as the probe is pulled more slowly, but at low temperatures a friction similar to a yield stress remains however slowly the probe is pulled. Analysis of the friction fluctuations distinguishes the fast relaxation of atoms vibrating in the cages formed by their neighbors from the slow relaxation of atoms leaving them.`,
    descriptionKo: `액체는 유리 전이(glass transition)를 거치며 무질서한 원자 배열을 유지한 채 고체처럼 단단해진다. 그 원인은 아직 규명되지 않았다. 유리 안에 빠르게 움직이는 영역과 느리게 움직이는 영역이 섞여 있다는 점이 한 가지 어려움이다. 이러한 동적 불균일성(dynamic heterogeneity)은 온도를 낮출수록 뚜렷해지지만, 재료 전체를 변형하는 측정에서는 영역마다 다른 움직임이 평균에 묻힌다.

우리 연구실은 모델 금속 유리 속에서 탐침을 끌어당기는 능동 미시유변학(active microrheology)을 분자동역학으로 구현하여, 탐침이 받는 마찰력으로 그 주위의 국소 동역학을 분석한다. 고온에서는 탐침을 천천히 끌수록 마찰력이 0에 가까워지지만, 저온에서는 아무리 천천히 끌어도 항복 응력(yield stress)과 유사한 마찰력이 남는다. 마찰력의 요동을 분석하면 원자가 이웃이 만든 케이지(cage) 안에서 진동하는 빠른 완화와 케이지를 벗어나는 느린 완화를 구분할 수 있다.`,
    icon: "Atom",
    color: "#06b6d4",
    gridSpan: [1, 1],
    tags: ["Metallic Glass"],
  },
  {
    id: "aqueous-solution",
    title: "Structure and Dynamics of Non-Simple Fluids",
    titleKo: "비단순 유체의 구조와 동역학",
    short: "Non-Simple Fluids",
    shortKo: "비단순 유체",
    intro: "The diffusion of water arises from the collective motion of hydrogen-bonded molecules.",
    introKo: "물의 확산은 수소 결합으로 이어진 분자들의 집단 운동에서 나온다.",
    tagline: "Structure and collective motion in water, salt solutions, and liquid ammonia",
    taglineKo: "물과 염 수용액, 액체 암모니아의 구조와 집단 운동",
    description: `A non-simple fluid is one whose structure and dynamics cannot be explained by the size and density of its particles alone. In water, a typical example, directional hydrogen bonds form a tetrahedral network, and the movement of one molecule is accompanied by the cooperative rearrangement of those around it. Water diffusion follows the Hofmeister series, becoming slower in sodium chloride (NaCl) solution and faster in potassium chloride (KCl) solution. No such trend is found in the structural changes that the two salts cause, so we seek the origin of their opposite effects on diffusion in the collective motion of the molecules.

Analyzing this collective motion in simulations requires a force field that reproduces the opposite effects of the two salts, but the classical force fields we compared did not reproduce the faster diffusion in KCl solution. We therefore analyze the collective motion with a machine-learning force field (MLFF) trained on ab initio or first-principles calculations. Water diffuses faster when larger groups of molecules move together and when their relaxation time is shorter. In NaCl solution, the effect of slower relaxation exceeds that of larger groups, and in KCl solution, the effect of faster relaxation exceeds that of smaller groups.`,
    descriptionKo: `비단순 유체(non-simple fluid)는 입자의 크기와 밀도만으로 구조와 동역학을 설명할 수 없는 유체이다. 대표적인 비단순 유체인 물에서는 방향성이 있는 수소 결합이 사면체 네트워크를 이루고, 한 분자의 이동은 주위 분자들의 협동적 재배열을 동반한다. 물의 확산은 Hofmeister series를 따라 염화 나트륨(NaCl) 용액에서 느려지고 염화 칼륨(KCl) 용액에서 빨라진다. 두 염은 물의 구조도 바꾸지만 그 변화에서는 이 순서를 따르는 경향이 발견되지 않아, 확산이 달라지는 원인을 분자들의 집단 운동에서 찾는다.

이 집단 운동을 시뮬레이션으로 분석하려면 두 염의 상반된 효과를 재현하는 역장이 필요하지만, 우리가 비교한 고전 역장은 KCl 용액에서 확산이 빨라지는 현상을 재현하지 못했다. 그래서 제일원리 계산(ab initio or first-principles calculation)을 학습한 머신러닝 역장(MLFF)으로 집단 운동을 분석한다. 물은 함께 움직이는 분자 집단이 클수록, 그리고 집단의 완화 시간(relaxation time)이 짧을수록 빠르게 확산한다. NaCl 용액에서는 집단이 커지는 효과보다 완화가 느려지는 효과가 크고, KCl 용액에서는 집단이 작아지는 효과보다 완화가 빨라지는 효과가 크다.`,
    icon: "Droplets",
    color: "#3b82f6",
    gridSpan: [1, 1],
    tags: ["Hydrogen-Bonded Liquid"],
  },
  {
    id: "reaction-mlff",
    title: "Chemical Reaction Pathways and Energy Barriers",
    titleKo: "화학 반응의 경로와 에너지 장벽",
    short: "Chemical Reactions",
    shortKo: "화학 반응",
    intro: "Among competing reaction pathways, the one with the lowest free energy barrier is favored.",
    introKo: "경쟁하는 반응 경로 가운데 자유 에너지 장벽이 가장 낮은 경로가 우세하다.",
    tagline: "Competing reaction pathways in solution and in supercritical fluids",
    taglineKo: "용액과 초임계 유체에서 경쟁하는 반응 경로",
    description: `When several pathways compete in a reaction, the products of the pathway with the lowest activation free energy are favored. In the oxidation of acetic acid, for example, the subsequent reactions depend on whether a hydroxyl radical abstracts hydrogen from the methyl or the carboxyl group. To understand this selectivity, we need the structure and energy of the transition state on each pathway, but transition states exist too briefly to be observed easily in experiments.

With ab initio or first-principles calculations and machine-learning force fields (MLFFs) trained on them, we calculate the energy barrier of each pathway and study what changes it. In reactions that use a base, replacing only its cation can change the energies of the transition states and thereby the main product. A pathway in which two molecules combine loses a large amount of entropy and can be slower than one within a single molecule even if its enthalpy barrier is lower. When solvent molecules take part in the reaction, we obtain free energies from MLFF simulations that include the solvent.`,
    descriptionKo: `여러 경로가 경쟁하는 반응에서는 활성화 자유 에너지(activation free energy)가 가장 낮은 경로의 생성물이 우세하다. 가령 아세트산의 산화에서는 하이드록실 라디칼이 메틸기와 카복실기 가운데 어느 쪽의 수소를 떼어 내는지에 따라 이어지는 반응이 달라진다. 이러한 선택성(selectivity)을 이해하려면 경로마다 전이 상태의 구조와 에너지를 알아야 하지만, 전이 상태는 짧은 순간만 존재하여 실험으로 관찰하기 어렵다.

우리 연구실은 제일원리 계산(ab initio or first-principles calculation)과 이를 학습한 머신러닝 역장(MLFF)으로 경로마다 에너지 장벽을 구하고, 무엇이 장벽을 바꾸는지 연구한다. 염기를 쓰는 반응에서는 염기의 양이온만 달라져도 전이 상태의 에너지가 변하여 주된 생성물이 바뀔 수 있다. 두 분자가 결합하는 경로는 엔트로피를 크게 잃어, 엔탈피 장벽이 더 낮더라도 한 분자 안에서 일어나는 경로보다 느릴 수 있다. 용매 분자가 반응에 관여할 때는 용매까지 포함한 MLFF 시뮬레이션으로 자유 에너지를 구한다.`,
    icon: "FlaskConical",
    color: "#8b5cf6",
    gridSpan: [1, 1],
    tags: ["Reaction"],
  },
  {
    id: "future",
    title: "Research Directions under Development",
    titleKo: "개발 중인 연구 방향",
    short: "In Development",
    shortKo: "개발 중인 연구",
    intro: "We study how polarization switches, how protons move through water, how reactions proceed on surfaces, and how colloids self-assemble.",
    introKo: "Polarization switching과 양성자 수송, 표면 반응, 콜로이드의 자기조립이 어떻게 일어나는지 연구한다.",
    tagline: "Mechanisms of polarization switching, proton transport, surface reactions, and self-assembly",
    taglineKo: "Polarization switching과 양성자 수송, 표면 반응, 자기조립의 메커니즘",
    description: `- **Polarization switching in HfO₂**: HfO₂ is a ferroelectric used in memory and neuromorphic computing. Its polarization is reversed by an electric field and remains after the field is removed. We use calculations to find the atomic motions that control this reversal.
- **Proton transport in confined water**: Protons move through water by the Grotthuss mechanism, in which they are passed to neighboring molecules along hydrogen bonds. We study how confining water in nanometer-wide spaces changes this transport.
- **Self-assembly at the colloidal scale**: We aim to predict the structures that polymer-grafted nanoparticles form at the colloidal scale. Instead of representing every chain, we coarse-grain each nanoparticle into one bead and learn the effective interactions between beads by machine learning.
- **Mechanisms of electrode reactions**: Reactions that exchange electrons with an electrode can proceed by different mechanisms at different potentials. Using grand canonical DFT and machine-learning force fields (MLFFs) to hold the potential fixed, we study how the potential changes the electrode surface and the reaction pathway under operando conditions, as the reaction proceeds.
- **Reactions on liquid metal surfaces**: The surface of a liquid metal rearranges constantly, and no single structure can represent it. We therefore estimate how fast reactions proceed from an ensemble of surface structures.`,
    descriptionKo: `- **HfO₂의 polarization switching**: HfO₂는 메모리와 뉴로모픽 연산에 쓰이는 강유전체(ferroelectric)로, 전기장으로 반전시킨 분극이 전기장을 제거한 뒤에도 유지된다. 이 반전을 좌우하는 원자의 움직임을 계산으로 찾고 있다.
- **Confined water의 양성자 수송**: 물속의 양성자는 수소 결합을 따라 이웃 분자로 전달되는 Grotthuss mechanism으로 이동한다. 나노미터 폭의 공간에 물을 가두는 confinement가 이 이동을 어떻게 바꾸는지 연구한다.
- **콜로이드 규모의 자기조립**: 고분자를 접합한 나노 입자가 콜로이드 규모에서 이루는 구조를 예측하려 한다. 사슬을 모두 나타내는 대신 입자 하나를 bead 하나로 조대화하고, bead 사이의 유효 상호작용(effective interaction)을 머신러닝으로 학습한다.
- **전극 반응의 메커니즘**: 전극과 전자를 주고받는 반응은 전위에 따라 메커니즘이 달라질 수 있다. 전위를 고정하는 grand canonical DFT와 머신러닝 역장(MLFF)으로, 반응이 진행되는 operando condition에서 전위가 전극 표면과 반응 경로를 어떻게 바꾸는지 연구한다.
- **액체 금속 표면의 반응**: 액체 금속의 표면은 계속 재배열되어 구조 하나로 대표할 수 없다. 그래서 표면 구조의 앙상블(ensemble)에서 반응이 얼마나 빠른지 추정한다.`,
    icon: "Orbit",
    color: "#a855f7",
    gridSpan: [2, 1],
    tags: [],
    kind: "future",
  },
];
