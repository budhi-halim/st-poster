// Build rewrites local module references with a content revision. Reuse that
// revision for generated artwork so a successful publish cannot mix old files.
const revision = new URL(import.meta.url).searchParams.get('v');
export function versioned(url) {
  if (!revision) return url;
  return `${url}${String(url).includes('?') ? '&' : '?'}v=${encodeURIComponent(revision)}`;
}
