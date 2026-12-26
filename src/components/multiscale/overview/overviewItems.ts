import { LEVELS } from "../scrollState";
import type { OverviewItem } from "./ScaleOverview";

export const overviewItems = (lang: "en" | "ko"): OverviewItem[] =>
  LEVELS.map(({ id, label }) => ({ tier: id, name: label[lang], path: `/${lang}/multiscale/${id}` }));
