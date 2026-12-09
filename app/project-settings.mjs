import { getMarginConfig, normalizeMargin } from '../posters/margins.mjs';

export function physicalSize(project) {
  const { widthMm, heightMm } = project.format;
  return `${widthMm} × ${heightMm} mm`;
}

export function formatName(project) {
  const format = project.format;
  return format.name || (format.widthMm === 210 && format.heightMm === 297 ? 'A4' : physicalSize(project));
}

export function formatDescription(project) {
  const name = formatName(project), size = physicalSize(project);
  return name === size ? size : `${name} · ${size}`;
}

export function pixelDimensions(project) {
  const { widthMm, heightMm, dpi = 300 } = project.format;
  return { width: Math.round(widthMm / 25.4 * dpi), height: Math.round(heightMm / 25.4 * dpi), dpi };
}

export function pixelSize(project) {
  const { width, height, dpi } = pixelDimensions(project);
  return `${width} × ${height} px · ${dpi} DPI`;
}

/** Margin preferences are scoped to a project, including its last nonzero value. */
export function createProjectMarginPreferences(storage) {
  const key = 'sweet-times-project-margins';
  const entries = new Map();
  try {
    const stored = JSON.parse(storage?.getItem(key) || '{}');
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      for (const [id, value] of Object.entries(stored)) {
        if (value && typeof value === 'object') entries.set(id, value);
      }
    }
    // Reuse a front-only visitor's preference after the tag projects merge.
    // An existing canonical tag preference always takes precedence.
    if (!entries.has('christmas-tag') && entries.has('christmas-tag-front')) {
      entries.set('christmas-tag', entries.get('christmas-tag-front'));
    }
    // The previous global setting belonged to the original Bazaar project.
    // Migrating it to another physical format would override that project's default.
    if (!entries.has('bazaar-dec-2026')) {
      const margin = storage?.getItem('sweet-times-poster-margin-mm');
      const old = storage?.getItem('sweet-times-poster-margin');
      const lastNonzero = storage?.getItem('sweet-times-poster-last-margin');
      if (margin != null || old != null || lastNonzero != null) {
        entries.set('bazaar-dec-2026', { margin: margin ?? (old === 'none' ? 0 : 4), lastNonzero });
      }
    }
  } catch {}

  const get = project => {
    const config = getMarginConfig(project);
    const stored = entries.get(project.id);
    const margin = normalizeMargin(stored?.margin, config.defaultMm, project);
    const lastNonzero = normalizeMargin(stored?.lastNonzero, margin || config.defaultMm, project) || config.defaultMm;
    return { margin, lastNonzero };
  };
  return {
    get,
    set(project, value) {
      const previous = get(project);
      const margin = normalizeMargin(value, getMarginConfig(project).defaultMm, project);
      const result = { margin, lastNonzero: margin || previous.lastNonzero };
      entries.set(project.id, result);
      try { storage?.setItem(key, JSON.stringify(Object.fromEntries(entries))); } catch {}
      return result;
    },
  };
}
