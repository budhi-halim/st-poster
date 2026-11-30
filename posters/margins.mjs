// All values are millimetres on EACH side of the unchanged paper size.
// Named keys retain old links; custom presets use a stable path component.
export const DEFAULT_MARGIN_MM = 4;
export const MARGIN_VALUES = Object.freeze(Array.from({ length: 11 }, (_, value) => value));
export const BUNDLE_MARGIN_VALUES = Object.freeze(MARGIN_VALUES.filter(value => value !== 0 && value !== DEFAULT_MARGIN_MM));
export const PREBUILT_PNG_IDS = Object.freeze(['maskot', 'maskot-mayo']);
export const hasPrebuiltPng = pageId => PREBUILT_PNG_IDS.includes(pageId);
export const bundlePageIndex = value => BUNDLE_MARGIN_VALUES.indexOf(normalizeMargin(value));

export function normalizeMargin(value, fallback = DEFAULT_MARGIN_MM) {
  if (value === 'none') return 0;
  if (value === 'print') return DEFAULT_MARGIN_MM;
  if (typeof value === 'string' && /^m\d+$/.test(value)) value = value.slice(1);
  const numeric = value === null || value === '' || typeof value === 'boolean' ? Number.NaN : Number(value);
  const fallbackNumber = Number(fallback);
  return Math.max(0, Math.min(10, Math.round(Number.isFinite(numeric) ? numeric : Number.isFinite(fallbackNumber) ? fallbackNumber : DEFAULT_MARGIN_MM)));
}

export function marginKey(value) {
  const mm = normalizeMargin(value);
  return mm === 0 ? 'none' : mm === DEFAULT_MARGIN_MM ? 'print' : `m${mm}`;
}
