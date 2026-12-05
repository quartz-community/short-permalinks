import enUS from "./locales/en-US";
import nlNL from "./locales/nl-NL";
import deDE from "./locales/de-DE";
import frFR from "./locales/fr-FR";
import esES from "./locales/es-ES";
import itIT from "./locales/it-IT";
import ptBR from "./locales/pt-BR";
import plPL from "./locales/pl-PL";
import ruRU from "./locales/ru-RU";
import jaJP from "./locales/ja-JP";
import koKR from "./locales/ko-KR";
import zhCN from "./locales/zh-CN";
import zhTW from "./locales/zh-TW";
import type { Translation } from "./locales/en-US";

const locales: Record<string, Translation> = {
  "en-US": enUS,
  "nl-NL": nlNL,
  "de-DE": deDE,
  "fr-FR": frFR,
  "es-ES": esES,
  "it-IT": itIT,
  "pt-BR": ptBR,
  "pl-PL": plPL,
  "ru-RU": ruRU,
  "ja-JP": jaJP,
  "ko-KR": koKR,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};

/** Strings for `locale`: an exact match, else the same language (`fr-CA` → `fr-FR`), else English. */
export function i18n(locale: string | undefined): Translation {
  if (locale && locales[locale]) return locales[locale];
  const language = locale?.split("-")[0];
  const sameLanguage = Object.keys(locales).find((key) => key.split("-")[0] === language);
  return (sameLanguage && locales[sameLanguage]) || enUS;
}
