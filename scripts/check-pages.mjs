import { appendFile } from 'node:fs/promises';

// A new repository can build and retain all print files before its owner enables
// Pages. Inspect configuration instead of failing an otherwise valid build.
const repository = process.env.GITHUB_REPOSITORY;
const token = process.env.GITHUB_TOKEN;
if (!repository || !token || !process.env.GITHUB_OUTPUT) throw new Error('This helper runs inside GitHub Actions');
const base = process.env.GITHUB_API_URL || 'https://api.github.com';
const response = await fetch(`${base}/repos/${repository}/pages`, {
  headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
});
let ready = false;
let explanation;
if (response.ok) {
  const pages = await response.json();
  ready = pages.build_type === 'workflow';
  explanation = ready
    ? 'GitHub Pages is configured for Actions. The validated site will be deployed.'
    : 'The complete site and print files are available in the workflow artifact. In Settings > Pages, set Source to GitHub Actions, then rerun this workflow to publish.';
} else if (response.status === 404) {
  explanation = 'The complete site and print files are available in the workflow artifact. Enable GitHub Pages in Settings > Pages with Source set to GitHub Actions, then rerun this workflow to publish.';
} else {
  throw new Error(`Cannot inspect GitHub Pages configuration (HTTP ${response.status}). The completed artifact has already been uploaded.`);
}
await appendFile(process.env.GITHUB_OUTPUT, `ready=${ready}\n`);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `## Poster build\n\n${explanation}\n`);
console.log(explanation);
