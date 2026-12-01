import { getMarginConfig, normalizeMargin } from '../posters/margins.mjs';
import { esc } from '../posters/core.mjs';
import { formatName } from './project-settings.mjs';

export function marginControls(id, value, { compact = false, project } = {}) {
  const config = getMarginConfig(project);
  const mm = normalizeMargin(value, config.defaultMm, project);
  const paper = project ? formatName(project) : 'A4';
  return `<div class="margin-settings ${compact ? 'is-compact' : ''}" data-margin-settings>
    <label class="margin-control" for="${id}"><span><strong>Print margin</strong><small data-margin-hint>${mm ? `${mm} mm per side` : 'Off · edge to edge'}</small></span><input id="${id}" type="checkbox" role="switch" data-margin-toggle ${mm ? 'checked' : ''}><span class="switch-track" aria-hidden="true"></span></label>
    ${compact ? '' : `<div class="margin-adjustment"><label class="sr-only" for="${id}-range">Margin per side</label><input id="${id}-range" type="range" min="0" max="${config.maxMm}" step="1" value="${mm}" data-margin-range aria-valuetext="${mm} millimetres per side"><label class="margin-number" for="${id}-number"><span class="sr-only">Margin in millimetres per side</span><input id="${id}-number" type="number" min="0" max="${config.maxMm}" step="1" inputmode="numeric" value="${mm}" data-margin-number><span>mm</span></label></div><p class="margin-explanation">Each side · 0–${config.maxMm} mm in 1 mm steps.<br>The paper stays ${esc(paper)}.</p>`}
  </div>`;
}

export function bindMarginControls(root, onChange, getPrevious, project) {
  const config = getMarginConfig(project);
  const normalize = value => normalizeMargin(value, config.defaultMm, project);
  root.querySelectorAll('[data-margin-toggle]').forEach(input => input.addEventListener('change', () => onChange(input.checked ? normalize(getPrevious?.() || config.defaultMm) : 0)));
  root.querySelectorAll('[data-margin-range]').forEach(input => input.addEventListener('input', () => onChange(normalize(input.value))));
  root.querySelectorAll('[data-margin-number]').forEach(input => {
    const commit = () => onChange(normalize(input.value));
    input.addEventListener('change', commit);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); commit(); input.blur(); }
    });
  });
}

export function updateMarginControls(value, root = document, project) {
  const mm = normalizeMargin(value, getMarginConfig(project).defaultMm, project);
  root.querySelectorAll('[data-margin-toggle]').forEach(input => { input.checked = mm > 0; });
  root.querySelectorAll('[data-margin-hint]').forEach(node => { node.textContent = mm ? `${mm} mm per side` : 'Off · edge to edge'; });
  root.querySelectorAll('[data-margin-range], [data-margin-number]').forEach(input => {
    input.value = String(mm);
    if (input.type === 'range') input.setAttribute('aria-valuetext', `${mm} millimetres per side`);
  });
}
