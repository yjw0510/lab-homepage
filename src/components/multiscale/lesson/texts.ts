import type { LevelId } from "../scrollState";
import dftEn from "./port/dft/text.en.js";
import dftKo from "./port/dft/text.ko.js";
import mdEn from "./port/md/text.en.js";
import mdKo from "./port/md/text.ko.js";
import mesoEn from "./port/meso/text.en.js";
import mesoKo from "./port/meso/text.ko.js";
import mlffEn from "./port/mlff/text.en.js";
import mlffKo from "./port/mlff/text.ko.js";
import type { LessonText } from "./types";

/** Read by the server only: a page sends the browser the one text it shows. */
export const LESSON_TEXT: Record<LevelId, Record<"en" | "ko", LessonText>> = {
  dft: { en: dftEn, ko: dftKo },
  mlff: { en: mlffEn, ko: mlffKo },
  allatom: { en: mdEn, ko: mdKo },
  meso: { en: mesoEn, ko: mesoKo },
};
