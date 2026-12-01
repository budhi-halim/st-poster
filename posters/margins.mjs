// All values are millimetres on EACH side of the unchanged paper size.
// Named keys retain old links; custom presets use a stable path component.
export const DEFAULT_MARGIN_MM = 4;
export const MARGIN_VALUES = Object.freeze(Array.from({ length: 11 }, (_, value) => value));
export const BUNDLE_MARGIN_VALUES = Object.freeze(MARGIN_VALUES.filter(value => value !== 0 && value !== DEFAULT_MARGIN_MM));
export const PREBUILT_PNG_IDS = Object.freeze(['maskot', 'maskot-mayo']);

/** Project settings describe physical margins, never viewer zoom. */
export function getMarginConfig(project) {
  const defaultMm = project?.margins?.defaultMm ?? project?.format?.marginMm ?? DEFAULT_MARGIN_MM;
  const maxMm = project?.margins?.maxMm ?? 10;
  if (!Number.isInteger(defaultMm) || !Number.isInteger(maxMm) || defaultMm < 1 || defaultMm > maxMm || maxMm > 100) {
    throw new RangeError('Invalid project margin settings');
  }
  const values = Array.from({ length: maxMm + 1 }, (_, value) => value);
  const bundleValues = values.filter(value => value !== 0 && value !== defaultMm);
  const validationMm = [...(project?.margins?.validationMm ?? values)];
  return { defaultMm, maxMm, values, bundleValues, validationMm };
}

export function hasPrebuiltPng(pageId, project) {
  const pages = project?.prebuiltPngPages ?? PREBUILT_PNG_IDS;
  return pages === 'all' || (Array.isArray(pages) && pages.includes(pageId));
}

export const bundlePageIndex = (value, project) => getMarginConfig(project).bundleValues.indexOf(normalizeMargin(value, undefined, project));

export function normalizeMargin(value, fallback, project) {
  const { defaultMm, maxMm } = getMarginConfig(project);
  if (value === 'none') return 0;
  if (value === 'print') return defaultMm;
  if (typeof value === 'string' && /^m\d+$/.test(value)) value = value.slice(1);
  const numeric = value === null || value === '' || typeof value === 'boolean' ? Number.NaN : Number(value);
  const fallbackNumber = fallback === undefined ? defaultMm : Number(fallback);
  return Math.max(0, Math.min(maxMm, Math.round(Number.isFinite(numeric) ? numeric : Number.isFinite(fallbackNumber) ? fallbackNumber : defaultMm)));
}

export function marginKey(value, project) {
  const mm = normalizeMargin(value, undefined, project);
  return mm === 0 ? 'none' : mm === getMarginConfig(project).defaultMm ? 'print' : `m${mm}`;
}
