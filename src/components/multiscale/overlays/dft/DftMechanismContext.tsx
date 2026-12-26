import { createContext, useContext } from "react";
import type { ReactNode } from "react";

export type DftOutputMode = "density" | "homo" | "lumo";
export type DftSceneKey = "D4_scf" | "D6_outputs";

export interface DftMechanismData {
  homoEV?: number;
  lumoEV?: number;
  outputMode?: DftOutputMode;
  onOutputModeChange?: (mode: DftOutputMode) => void;
  scfSnapshot?: {
    index: number;
  };
}

const DftMechanismDataContext = createContext<DftMechanismData>({});

export function DftMechanismDataProvider({
  value,
  children,
}: {
  value: DftMechanismData;
  children: ReactNode;
}) {
  return (
    <DftMechanismDataContext.Provider value={value}>
      {children}
    </DftMechanismDataContext.Provider>
  );
}

export function useDftMechanismData() {
  return useContext(DftMechanismDataContext);
}
