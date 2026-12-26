import "server-only";

const dictionaries = {
  en: () => import("../../../messages/en.json").then((m) => m.default),
  ko: () => import("../../../messages/ko.json").then((m) => m.default),
};

export type Locale = keyof typeof dictionaries;
export const locales: Locale[] = ["en", "ko"];

export const hasLocale = (locale: string): locale is Locale =>
  Object.hasOwn(dictionaries, locale);

export const getDictionary = async (locale: Locale) => dictionaries[locale]();

export type Dictionary = Awaited<ReturnType<typeof getDictionary>>;
