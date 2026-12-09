# Publishing performance

The December 2026 workflow review compared successful GitHub Actions runs before changing the publishing steps. The goal is the same validated artwork, print downloads, and retained review files with less redundant packaging work. Print dimensions, image quality, supported margins, and layout checks are unchanged by these workflow edits.

## Measured baseline

Durations below come from the job and step timestamps exposed by GitHub Actions. Overall duration runs from workflow creation to its final update, so it includes job startup and scheduling gaps.

| Stage | [Run 21](https://github.com/budhi-halim/st-poster/actions/runs/47004577092) | [Run 23](https://github.com/budhi-halim/st-poster/actions/runs/47305046529) | [Run 24](https://github.com/budhi-halim/st-poster/actions/runs/47311641755) |
| --- | ---: | ---: | ---: |
| Overall | 3 min 42 sec | 4 min 12 sec | 9 min 6 sec |
| Install print browser and system dependencies | 22 sec | 53 sec | 21 sec |
| Reuse, render, package, and validate print files | 79 sec | 59 sec | 96 sec |
| Complete-site artifact | 30 sec | 27 sec | 31 sec |
| Pages artifact | 31 sec | 28 sec | 31 sec |
| GitHub Pages deployment | 21 sec | 32 sec | 330 sec |

Run 24's unusually long duration was mainly the **5 min 30 sec GitHub Pages deployment**. Its deployment log repeatedly reported `syncing_files`; the build and uploads had already completed. The similarly sized earlier deployment took 32 seconds. Changing local render code cannot guarantee a shorter platform-controlled synchronization step.

The existing reuse mechanism was already effective: Run 24 hydrated **937.3 MB** of unchanged Christmas Tag and Bazaar print files in approximately **15 seconds**, verified their sizes and SHA-256 checksums, and rendered only the changed Halal project. It did not rerender every project.

Run 24 produced a **995.9 MB** site. Its complete-site archive was **978,143,199 bytes**, and its Pages archive was **978,067,150 bytes**. Both archive uploads used compression level 6, saving only about **1.8%** against the rounded source size. The two steps together took **62 seconds**. They retain different download formats, so both remain available.

## Changes

### Install only the browser used by the exporter

The workflow now runs:

```sh
npx playwright install --with-deps --no-shell chromium
```

The existing exporter resolves `chromium.executablePath()` and passes that full Chromium executable explicitly to `chromium.launch()`. It does not use Playwright's separate Chromium Headless Shell. The original command downloaded both binaries; Run 24 spent **3.70 seconds** downloading and extracting the unused Headless Shell alone. The new flag keeps the same full Chromium build and its system dependencies, and skips only the unused second browser. The installed Playwright CLI supports this flag.

### Avoid recompressing the large print archives

The complete-site artifact now uses `compression-level: 0`. The Pages package uses the same GNU tar flags and exclusions as the official `actions/upload-pages-artifact@v4` Linux implementation, followed by `actions/upload-artifact@v7` with compression level 0:

- Artifact name remains `github-pages` and contains one `artifact.tar`.
- Symbolic and hard links are dereferenced, matching the official action.
- `.git`, `.github`, and hidden paths retain the official exclusions.
- Pages artifact retention remains **1 day**.
- Complete-site artifact retention remains **30 days**, with hidden files included as before.
- Review screenshots remain available for **30 days**. The front tag project's requested **0, 1, and 3 mm** previews join the existing review images.

The print files inside either archive are byte-for-byte unchanged by the archive compression setting. Level 0 avoids compression CPU work and slightly increases transferred archive bytes. The official upload action recommends this setting for large files that compress poorly. Subsequent run timings, especially the two artifact steps, are the appropriate evidence for the actual improvement; no fixed overall speedup is promised.

### Remove duplicate images within the existing Bazaar PDFs

Bazaar now opts into `pdfPackaging: 'deduplicated'`. This removes repeated embedded image resources within each existing PDF, while retaining the separate files and their existing download paths. The measured pass over the **41 existing Bazaar PDFs** produced:

| Measurement | Result |
| --- | ---: |
| Original PDF bytes | 796,526,104 |
| Deduplicated PDF bytes | 676,745,944 |
| Bytes saved | **119,780,160** (119.78 MB) |
| Duplicate image resources removed | **578** |
| Initial isolated packaging duration | **6.29 seconds** |

The existing PDF paths, page counts, page content streams, encoded image bytes, page geometry, and link annotations are preserved. Only duplicate resource references and the surrounding PDF storage change. Direct PNG files remain untouched, and the frontend download module is unchanged. Subsequent passes are idempotent: they verify already packaged files without repackaging them.

This reduces the data uploaded to both artifacts and synchronized by Pages without lowering print quality. The **6.29-second** measurement covers the initial isolated packaging pass; it is not an end-to-end workflow timing or a promised net publishing speedup.

A single shared Bazaar project bundle was considered and rejected. Its unique embedded image data alone would exceed **260 MB**, making a phone fetch that large shared file even for a single-page download. Deduplicating each existing PDF keeps downloads separate while still removing about **119.78 MB** of repeated data.

### Preserve the checks and reuse safeguards

The workflow still runs the source tests, all required print validation, the built viewer module checks, and the site-size gate before publishing. The full-rebuild dispatch option remains available. This change does not modify the renderer, its fingerprints, or the existing verified reuse logic.

No browser-binary cache was added: Playwright's official CI guidance notes that restoring that cache can cost about as much as downloading it, while Linux system dependencies still need installation. No additional near-1 GB export cache was added either; the existing checksum-verified published-file reuse already completed quickly, and an extra restore/save cycle would introduce more transfer and storage.

## Primary implementation references

- [GitHub upload-artifact: compression-level guidance](https://github.com/actions/upload-artifact/blob/v7/README.md#altering-compressions-level-speed-v-size)
- [Official Pages artifact action: Linux archive flags](https://github.com/actions/upload-pages-artifact/blob/v4/action.yml)
- [Pages artifact format requirements](https://github.com/actions/upload-pages-artifact/blob/v4/README.md#artifact-validation)
- [Playwright CI: browser caching guidance](https://playwright.dev/docs/ci#caching-browsers)

The raw run/job timestamps and logs in the linked Actions runs are the source for the measurements above. Differences in changed projects, artifact size, runner provisioning, network throughput, and Pages synchronization mean total durations from different revisions are not controlled performance benchmarks.
