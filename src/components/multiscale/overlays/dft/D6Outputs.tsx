import { MechanismHeader, MechanismPanel } from "../../MechanismPanel";
import { MULTISCALE_MOTION, MULTISCALE_PANEL, MULTISCALE_TYPE } from "../../visualRules";
import { useDftMechanismData } from "./DftMechanismContext";

export function D6Outputs({ lang, isMobile }: { lang: string; isMobile: boolean }) {
  const ko = lang === "ko";
  const data = useDftMechanismData();
  const mode = data.outputMode ?? "density";
  const hasOrbitalLevels =
    typeof data.homoEV === "number" && typeof data.lumoEV === "number";
  const rows = [
    {
      id: "density" as const,
      label: ko ? "전자 밀도" : "electron density",
      value: ko ? "위치마다 전자가 모여 있는 정도" : "How the electrons are spread around the molecule",
    },
    {
      id: "homo" as const,
      label: "HOMO",
      value: ko ? "전자가 차 있는 가장 높은 오비탈" : "The highest orbital occupied by electrons",
    },
    {
      id: "lumo" as const,
      label: "LUMO",
      value: ko ? "비어 있는 가장 낮은 오비탈" : "The lowest unoccupied orbital",
    },
  ];
  const activeRow = rows.find((row) => row.id === mode) ?? rows[0];

  // Three tiles on one rule. The current tile's 2px bar covers the rule under it, so the two share
  // their bottom face.
  const renderModeTabs = (tile: string, labelSize: string) => (
    <div className="grid grid-cols-3 divide-x divide-border border-b border-border">
      {rows.map((row) => {
        const active = mode === row.id;
        return (
          <button
            type="button"
            key={row.id}
            aria-pressed={active}
            className={`pointer-events-auto relative flex flex-col items-start py-3 text-left ${tile} ${MULTISCALE_MOTION.stateTransition} ${active ? "bg-lv-dft-wash" : "bg-surface-sunken"}`}
            onMouseEnter={() => data.onOutputModeChange?.(row.id)}
            onFocus={() => data.onOutputModeChange?.(row.id)}
            onClick={() => data.onOutputModeChange?.(row.id)}
          >
            <p className={`font-semibold ${labelSize} ${active ? "text-foreground" : "text-muted-foreground"}`}>{row.label}</p>
            {active ? <span className="absolute inset-x-0 -bottom-px h-0.5 bg-lv-dft" /> : null}
          </button>
        );
      })}
    </div>
  );

  const renderLevel = (level: "homo" | "lumo") => (
    <>
      <span className={`text-base font-semibold leading-6 ${mode === level ? "text-lv-dft-text" : "text-muted-foreground"}`}>
        {level.toUpperCase()}
      </span>
      <span className={`h-0.5 ${mode === level ? "bg-lv-dft" : "bg-border-strong"}`} />
    </>
  );
  const renderLevelEnergy = (level: "homo" | "lumo", text: string) => (
    <span className={`col-start-2 text-right text-sm leading-5 ${mode === level ? "text-lv-dft-text" : "text-muted-foreground"}`}>
      {text}
    </span>
  );

  // Two equal lines, each named at its own height. What describes a level sits outside the pair and
  // what describes the gap between the pair sits inside.
  // The in-diagram density caption only fits the wide desktop box; the mobile
  // 10.5rem column shows either the caption or the level diagram, never both.
  const renderEnergyLevels = (showDensityCaption: boolean) => (
    <div className="grid h-full min-h-[10rem] grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_1.5rem_minmax(0,1fr)_1.5rem_auto] items-center gap-x-3">
      {renderLevelEnergy("lumo", ko ? "높은 에너지" : "higher energy")}
      {renderLevel("lumo")}
      <div className="relative col-span-2 flex items-center justify-end gap-4 self-stretch">
        {mode === "density" && showDensityCaption ? (
          <p className="min-w-0 flex-1 text-sm leading-5 text-muted-foreground">
            {ko
              ? "전자 밀도는 전자가 채워진 모든 오비탈의 기여를 더한 값이다."
              : "The electron density is the sum of the contributions from all occupied orbitals."}
          </p>
        ) : null}
        {hasOrbitalLevels ? (
          <>
            <div className="pr-3 text-right">
              <p className="text-sm text-muted-foreground">{ko ? "오비탈 간격" : "orbital gap"}</p>
              <p className="mt-1 text-sm font-semibold text-lv-dft-text">
                {ko ? "에너지 차이" : "energy difference"}
              </p>
            </div>
            {/* From the lower face of one line to the upper face of the other. Each line is 2px in
                the middle of its 1.5rem row, so the faces are half a row less 1px away. */}
            <span className="absolute inset-y-[calc(1px-0.75rem)] right-0 w-px bg-lv-dft" />
          </>
        ) : null}
      </div>
      {renderLevel("homo")}
      {renderLevelEnergy("homo", ko ? "낮은 에너지" : "lower energy")}
    </div>
  );

  if (isMobile) {
    return (
      <MechanismPanel className={`dft-enter ${MULTISCALE_PANEL.mobileBand}`}>
        <div className="border-b border-lv-dft-line bg-lv-dft-wash px-4 py-3">
          <p className="text-base font-semibold text-lv-dft-text">
            {ko ? "전자 밀도와 HOMO, LUMO" : "Electron density, HOMO, and LUMO"}
          </p>
        </div>
        {renderModeTabs("px-4", "text-sm")}
        {/* The right column is capped rather than fixed. A flat 10.5rem doubles under a 200%
            text-resize setting and, with the gap and padding, exceeds a 390px viewport. */}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,10.5rem)] gap-4 px-4 py-3">
          <div>
            <h4 className="mt-2 text-lg font-semibold text-foreground">{activeRow.label}</h4>
            <p className="mt-2 text-sm leading-5 text-foreground">{activeRow.value}</p>
            <p className="mt-3 text-sm leading-5 text-muted-foreground">
              {mode === "density"
                ? ko
                  ? "분자의 크기와 결합 주변의 전자 분포를 알 수 있다."
                  : "It shows the size of the molecule and the electron distribution around its bonds."
                : mode === "homo"
                  ? ko
                    ? "분자가 전자를 잃으면 이 오비탈의 전자가 먼저 빠져나간다."
                    : "When the molecule loses an electron, the electron comes from this orbital first."
                  : ko
                    ? "분자가 새 전자를 받으면 그 전자는 이 오비탈에 먼저 들어간다."
                    : "When the molecule gains an electron, the electron enters this orbital first."}
            </p>
          </div>
          <div>
            {mode === "density" ? (
              <p className="text-sm leading-5 text-muted-foreground">
                {ko
                  ? "전자 밀도는 전자가 채워진 모든 오비탈의 기여를 더한 값이다."
                  : "The electron density is the sum of the contributions from all occupied orbitals."}
              </p>
            ) : (
              renderEnergyLevels(false)
            )}
          </div>
        </div>
        {hasOrbitalLevels ? (
          <p className="border-t border-border px-4 py-2.5 text-sm leading-5 text-muted-foreground">
            {ko
              ? "오비탈 간격은 HOMO와 LUMO의 에너지 차이이다."
              : "The orbital gap is the energy difference between the HOMO and the LUMO."}
          </p>
        ) : null}
      </MechanismPanel>
    );
  }

  return (
    <MechanismPanel className={`dft-enter ${MULTISCALE_PANEL.desktopOverlay}`}>
      <MechanismHeader
        tone="sky"
        title={
          ko
            ? "전자 밀도와 HOMO, LUMO"
            : "Electron density, HOMO, and LUMO"
        }
        aside={
          <p className={MULTISCALE_TYPE.description}>{ko ? "양자 계산" : "QUANTUM CALCULATION"}</p>
        }
      />

      <div className="grid lg:grid-cols-[minmax(30rem,1.15fr)_minmax(20rem,.85fr)]">
        <section className="bg-surface-sunken">
          {renderModeTabs("px-5", "text-base")}

          <div className="grid min-h-[11.5rem] grid-cols-[9rem_minmax(0,1fr)] gap-5 px-5 py-4">
            <div>
              <p className="mt-3 text-base font-semibold text-foreground">{activeRow.label}</p>
            </div>
            <div>
              <p className="text-lg font-semibold leading-7 text-foreground">{activeRow.value}</p>
              <p className="mt-3 text-base leading-6 text-muted-foreground">
                {mode === "density"
                  ? ko
                    ? "분자의 크기와 결합 주변의 전자 분포를 알 수 있다."
                    : "It shows the size of the molecule and the electron distribution around its bonds."
                  : mode === "homo"
                    ? ko
                      ? "분자가 전자를 잃으면 이 오비탈의 전자가 먼저 빠져나간다."
                      : "When the molecule loses an electron, the electron comes from this orbital first."
                    : ko
                      ? "분자가 새 전자를 받으면 그 전자는 이 오비탈에 먼저 들어간다."
                      : "When the molecule gains an electron, the electron enters this orbital first."}
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-surface-sunken px-5 py-4 lg:border-l lg:border-t-0">
          <h4 className="text-base font-semibold text-foreground">
            {ko ? "HOMO와 LUMO의 에너지" : "HOMO and LUMO energies"}
          </h4>
          <div className="mt-3 h-[12.5rem]">{renderEnergyLevels(true)}</div>
        </section>
      </div>

      <div className="flex items-center justify-between gap-5 border-t border-border px-5 py-3">
        {hasOrbitalLevels ? (
          <p className="text-sm leading-5 text-muted-foreground">
            {ko
              ? "오비탈 간격은 HOMO와 LUMO의 에너지 차이이다."
              : "The orbital gap is the energy difference between the HOMO and the LUMO."}
          </p>
        ) : null}
        <span className="ml-auto shrink-0 text-sm font-semibold text-lv-dft-text">
          {mode === "density" ? (ko ? "전자 밀도" : "DENSITY") : mode.toUpperCase()}
        </span>
      </div>
    </MechanismPanel>
  );
}
