"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

export type AppLanguage = "uk" | "en";
export type AppTheme = "dark" | "light";

const LANGUAGE_KEY = "gpx-video.language.v1";
const THEME_KEY = "gpx-video.theme.v1";
const PREFERENCES_EVENT = "gpx-video-preferences-change";

function subscribePreferences(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(PREFERENCES_EVENT, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(PREFERENCES_EVENT, callback); };
}
function getLanguage(): AppLanguage { return window.localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "uk"; }
function getTheme(): AppTheme { return window.localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark"; }
function notifyPreferenceChange() { window.dispatchEvent(new Event(PREFERENCES_EVENT)); }

const translations = {
  uk: {
    beta: "Бета-студія", help: "Довідка", theme: "Тема інтерфейсу", language: "Мова інтерфейсу",
    dark: "Темна", light: "Світла", day: "День", night: "Ніч", routeStudio: "ВАША МАРШРУТНА СТУДІЯ", hero: "Кожен маршрут", heroAccent: "вартий великого кадру.",
    intro: "Перетворіть свою активність на короткий фільм.", intro2: "Почніть із GPX-файлу — решту створимо разом.", newProject: "НОВИЙ ПРОЄКТ", importRoute: "Імпортуйте маршрут",
    privacy: "Ваші GPS-дані приватні. Файл не передається на сервер.", workflowImport: "Імпорт маршруту", workflowPreview: "Перегляд анімації", workflowVideo: "Створення відео",
    footer: "СТВОРЕНО ДЛЯ РУХУ", chooseFile: "Обрати файл", changeFile: "Змінити файл", dropFile: "Перетягніть файл у цю область", gpxSupport: "Підтримується формат .gpx",
    reading: "Читаю GPX локально в браузері…", processed: "маршрут оброблено", invalidExtension: "Оберіть файл із розширенням .gpx.", emptyFile: "Цей файл порожній. Оберіть інший GPX-файл.",
    multipleFiles: "Перетягніть один GPX-файл за раз.", parseError: "Не вдалося відкрити файл. Спробуйте інший GPX.", reset: "Завантажити інший маршрут",
    previewSettings: "НАЛАШТУВАННЯ ПЕРЕГЛЯДУ", savedLocally: "Зберігаються лише у вашому браузері", videoTitle: "НАЗВА ВІДЕО", titlePlaceholder: "Назва активності",
    aspect: "ФОРМАТ КАДРУ", camera: "КАМЕРА", follow: "Слідувати", overview: "Огляд", resolution: "РОЗДІЛЬНА ЗДАТНІСТЬ", duration: "ТРИВАЛІСТЬ ПЕРЕГЛЯДУ", metrics: "КАРТКИ МЕТРИК",
    distance: "Дистанція", activityTime: "Час активності", avgSpeed: "Середня швидкість", gain: "Набір висоти", loss: "Спуск", unavailable: "немає в GPX",
    localExport: "Локальний експорт", finalHold: "фіналу", recording: "Запис відео", mapMetrics: "Карта, маршрут і синхронізовані показники", export: "Експортувати відео", exportAgain: "Створити ще раз", cancel: "Скасувати",
    mapLoading: "Завантажую карту…", mapError: "Карта не завантажилася. Перевірте підключення до інтернету й спробуйте ще раз.", mapBrowserError: "Не вдалося запустити мапу в цьому браузері.",
    preview: "ПОПЕРЕДНІЙ ПЕРЕГЛЯД", map2d: "МАРШРУТ · 2D", elevation: "ПРОФІЛЬ ВИСОТИ", unavailableTime: "Час активності недоступний: у GPX немає повних послідовних часових міток.",
    routeSync: "Час і дистанція змінюються разом із маршрутом.", segments: "сегмент", segmentsPlural: "сегменти", downloaded: "Відео завантажено у форматі",
  },
  en: {
    beta: "Beta studio", help: "Help", theme: "Interface theme", language: "Interface language", dark: "Dark", light: "Light", day: "Day", night: "Night", routeStudio: "YOUR ROUTE STUDIO",
    hero: "Every route", heroAccent: "deserves a big frame.", intro: "Turn your activity into a short film.", intro2: "Start with a GPX file — we’ll create the rest together.", newProject: "NEW PROJECT", importRoute: "Import your route",
    privacy: "Your GPS data stays private. The file is not sent to a server.", workflowImport: "Import route", workflowPreview: "Preview animation", workflowVideo: "Create video", footer: "MADE FOR MOVEMENT",
    chooseFile: "Choose file", changeFile: "Change file", dropFile: "Drop a file here", gpxSupport: "Supported format: .gpx", reading: "Reading GPX locally in your browser…", processed: "route processed",
    invalidExtension: "Choose a file with the .gpx extension.", emptyFile: "This file is empty. Choose another GPX file.", multipleFiles: "Drop one GPX file at a time.", parseError: "Could not open the file. Try another GPX.", reset: "Load another route",
    previewSettings: "PREVIEW SETTINGS", savedLocally: "Stored only in your browser", videoTitle: "VIDEO TITLE", titlePlaceholder: "Activity title", aspect: "FRAME FORMAT", camera: "CAMERA", follow: "Follow", overview: "Overview", resolution: "RESOLUTION", duration: "PREVIEW DURATION", metrics: "METRIC CARDS",
    distance: "Distance", activityTime: "Activity time", avgSpeed: "Average speed", gain: "Elevation gain", loss: "Descent", unavailable: "not in GPX", localExport: "Local export", finalHold: "final hold", recording: "Recording video", mapMetrics: "Map, route and synchronized metrics", export: "Export video", exportAgain: "Create again", cancel: "Cancel",
    mapLoading: "Loading map…", mapError: "The map could not load. Check your connection and try again.", mapBrowserError: "Could not start the map in this browser.", preview: "PREVIEW", map2d: "ROUTE · 2D", elevation: "ELEVATION PROFILE", unavailableTime: "Activity time is unavailable: the GPX has no complete sequence of timestamps.", routeSync: "Time and distance move with the route.", segments: "segment", segmentsPlural: "segments", downloaded: "Video downloaded as",
  },
} as const;

type TranslationKey = keyof typeof translations.uk;
type PreferencesContextValue = { language: AppLanguage; theme: AppTheme; setLanguage: (language: AppLanguage) => void; setTheme: (theme: AppTheme) => void; t: (key: TranslationKey) => string };
const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore<AppLanguage>(subscribePreferences, getLanguage, () => "uk");
  const theme = useSyncExternalStore<AppTheme>(subscribePreferences, getTheme, () => "dark");
  const setLanguage = (next: AppLanguage) => { window.localStorage.setItem(LANGUAGE_KEY, next); notifyPreferenceChange(); };
  const setTheme = (next: AppTheme) => { window.localStorage.setItem(THEME_KEY, next); notifyPreferenceChange(); };
  useEffect(() => { document.documentElement.lang = language; document.documentElement.dataset.theme = theme; }, [language, theme]);
  const value = useMemo(() => ({ language, theme, setLanguage, setTheme, t: (key: TranslationKey) => translations[language][key] }), [language, theme]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("usePreferences must be used inside LocaleProvider");
  return context;
}
