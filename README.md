# Sweet Times Posters

The HTML/CSS source and view-only gallery for Sweet Times posters. All future Sweet Times poster projects belong here. Designs remain editable as code, and downloads are generated at fixed print dimensions independently of the viewer's screen or zoom.

**Projects:** Halal Poster · 6 A4 certification posters; Christmas Tag · 9 gift tags at 5 × 7 cm; Bazaar Dec 2026 · 13 A4 menu designs.

[Gallery address](https://budhi-halim.github.io/st-poster/) · [Authoring guide](docs/authoring.md) · [License](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

GitHub Pages is configured to deploy this repository through GitHub Actions. The gallery address serves the latest successful deployment.

## Browse and download

The landing page lists projects only. The latest project can have a larger card; every other card also represents a complete project. Individual pages appear after opening a project, not as a separate grid on the landing page. Editing takes place in the repository; the published gallery is view-only.

The viewer keeps its thumbnail list in place while changing pages and remembers each page’s zoom and focal position for the session. Use the thumbnail rail, arrow keys, previous/next buttons, page-number field, or the all-pages overview. On touch screens, a horizontal swipe changes pages while the paper fits; zoomed gestures pan the paper. Two-finger pinch, Ctrl/Cmd-wheel, double-tap/double-click, the zoom slider, and the percentage field all zoom the canvas. Fit, Fit width, and 100% are explicit presets. Full screen, collapsible thumbnails, keyboard help, and a compact mobile print-settings dialog keep controls accessible without covering the artwork.

Viewing uses separate, predecoded WebP previews. Once the active page is ready, a bounded two-request queue prepares the alternate margin state and nearby pages. Stale selections cannot replace the current preview. High-resolution print files are loaded only when needed for download or close inspection.

| Selection | PNG | PDF |
| --- | --- | --- |
| One page | One full-resolution PNG | One PDF at the project's declared page size |
| Multiple pages or all pages | A ZIP with one PNG per page | One combined PDF, or a ZIP with one PDF per page |

Margins are chosen **per side**, in 1 mm steps, and remembered separately for each project. **Christmas Tag** supports **0–3 mm**, default **2 mm**, leaving a **46 × 66 mm** design area within a **50 × 70 mm** sheet. **Halal Poster** and **Bazaar Dec 2026** support **0–10 mm**, default **4 mm**, leaving **202 × 289 mm** inside A4. The switch turns margins off and restores that project's last nonzero value. Typography and layout respond to the available artwork area. The preview and download use the same selection.

For the A4 projects, PNG downloads are **2480 × 3508 px at 300 DPI** and PDFs are **210 × 297 mm**. PDFs retain browser-rendered text and vector shapes; included illustrations, food images and raster brand assets retain their source detail. The two final Bazaar pages have prebuilt PNGs for the 0 and 4 mm defaults. Other PNGs are rendered from the exact selected print PDF at 300 DPI, with physical-resolution metadata added to the output. Bundled PDFs are extracted from shared print documents that reuse image/font resources to keep the static site within its hosting limit. Gallery previews are never used as download sources. Screen size, display zoom, and device-pixel ratio do not affect exported dimensions.

## Halal Poster

**Klasik**, the owner's selected design, is page 1. Three progressively stronger Halal-logo levels follow it, keeping the ivory background, gold frame, serif lettering, and certificate section. The size labels describe the visible Sweet Times logo's width and the main Halal mark's height:

| Page | Design | Stable ID | Sweet Times width | Halal height |
| --- | --- | --- | --- | --- |
| 1 | Klasik — original | `klasik` | 116 mm | 78 mm |
| 2 | Klasik — Level 1 | `klasik-level-1` | 100 mm | 90 mm |
| 3 | Klasik — Level 2 | `klasik-level-2` | 84 mm | 102 mm |
| 4 | Klasik — Level 3 | `klasik-level-3` | 68 mm | 114 mm |

**Alam** (`alam`, natural green with foliage) and **Persik Modern** (`persik-modern`, Sweet Times peach with simple graphic shapes) follow on pages 5 and 6. Every page uses the original Sweet Times logo and the existing black Halal Indonesia mark, and includes all three supplied QR images with their matching certificate numbers:

| Original QR file | Certificate number |
| --- | --- |
| `assets/halal-poster/524.webp` | `ID31110019371010524` |
| `assets/halal-poster/825.webp` | `ID31410025626320825` |
| `assets/halal-poster/826.webp` | `ID31110079383030826` |

The original `assets/brand/logo.png`, `assets/brand/halal-indonesia-black.svg`, and QR image files are preserved. Decorations use SVG and CSS. Each QR remains **44 mm square**, retains its complete square and quiet zone, and has its certificate number as editable text.

Margins run from **0 to 10 mm per side**, with **4 mm** as the default. All **66 margin variants** are exported; layout and visual checks use only **0, 1, 5, and 10 mm** as requested. `pdfPackaging: 'project-margins'` stores the six designs and their eleven margins in one shared project PDF, ordered by design and then by ascending margin. Identical embedded image resources are shared without changing their pixels or the page artwork. Downloads extract exactly the selected design and margin; multiple-page PDFs are assembled on demand. `prebuiltPngPages: []` keeps PNGs generated from those selected print pages at the full **2480 × 3508 px, 300 DPI** resolution. Source: `posters/halal-poster/designs.mjs` and the four `styles/halal-*.css` files. The existing Christmas Tag and Bazaar designs remain unchanged.

## Christmas Tag

The page order is **Holly Arch — Logo A, Holly Arch — Logo B, Holly Arch — Logo C, Holly Arch — Logo D, Botanical Reference, Wreath Seal, Nordic Stars, Ribbon Corner, and Midnight Star**. The selected original design 4, Holly Arch, moves to page 1 with four logo options. Only the centered Sweet Times logo changes in size and vertical position; its existing artwork, text, and layout remain unchanged. The other five original designs remain unchanged on pages 5–9. All nine pages preserve the supplied wording and punctuation, including the italic closing **Enjoy your Sweet Times** without a final period.

Logo A and B use visible logo widths of **20 mm** and **24 mm**, centered at **18.5%** of the artwork height. Logo C and D use those same widths at **21.5%**. Each uses the unchanged original `assets/brand/logo.png`; its CSS wrapper excludes transparent outer padding so the visible logo is centered horizontally.

The tag PDFs are exactly **50 × 70 mm**. PNG downloads are **591 × 827 px at 300 DPI**. Every design has all four margin variants; layout and visual checks use **0, 1, and 3 mm** as requested by the owner. The **2 mm** default is exported without a separate layout check. Custom-margin PDF bundles contain **1 and 3 mm**, in that order. Each design has direct PNG and PDF downloads at 0 and 2 mm; the remaining PNGs are rendered from their selected PDF page.

The editable text and vector storage symbols are separate from the six generated backgrounds. The reference recreation moves its lower text group gently upward as the margin grows, keeping the storage line clear of the berries. Source: `posters/christmas-tag/designs.mjs` and `styles/christmas-tag.css`. Artwork provenance: [generated-christmas-tag.json](docs/generated-christmas-tag.json).

## Bazaar Dec 2026

**Maskot (page 1)** is revised for HUT Paroki Kosambi Baru with a straightened mascot, shorter lauk names, regular-weight **3 pc ready to eat** for Katsu, softened background gradient and no price-unit footer. All quantities on final pages 1–2 use **pc**. **Maskot — Mayo (page 2)** duplicates that design exactly and adds Saus mayo beside Saus mentai in the same topping row. Eleven existing designs move, unchanged, to pages 3–13. These designs retain the original Sweet Times logo, mascot, Halal Indonesia mark and All About Tempe label. The four Maskot pages omit Instagram, WhatsApp and Shopee; the Album page remains untouched.

The page order is **Maskot, Maskot — Mayo, Maskot — Sorotan, Maskot — Kartu, Album, Botanica, Persik, Editorial, Pasar, Matcha, Malam, Kertas, Etalase**. The new page 2 is inserted rather than replacing any existing page. The original Sorotan and Kartu layouts move to pages 3–4, Album moves to page 5, and the other eight designs move to pages 6–13. The shared event menu in `posters/bazaar-dec-2026/event-menu.mjs` remains unchanged for those older pages. The corrections apply only to pages 1–2 through `maskot-event.mjs`.

The corrected menu contains Paket Nasi Parade Tempe, Tempeballen with cheese dip, Tempe Katsu, Tempe Chips and Tempe Higienis. Multi-pack offers apply only to chips. The complete current and preserved menus are documented in the [authoring guide](docs/authoring.md#shared-menu-content).

Eleven designs contain no menu food imagery. **Album** illustrates the corrected event menu, including rice with two tempe preparations and the newly added Tempe Katsu. **Etalase** retains its earlier food imagery and menu. The seven PNGs in `assets/products/` are generated images; chips and plain tempe also use original Sweet Times appearance references. The original five assets remain available, and two separate event assets serve Album. One plain-tempe image represents both Reguler and GMO Free without implying a visible difference. Full provenance is in [generated-products.json](docs/generated-products.json); these assets are not documentary photographs of finished Sweet Times servings. Original photographs remain under `assets/photos/` as references.

The earlier menu's **28 September 2026** approval and the corrected event menu's **29 November 2026** source are recorded for maintainers. Source dates are not printed as caveats on the posters. No exact event dates or opening hours have been invented.

### Copy rule for posters and gallery

Use functional labels, project or product names, dates, menu descriptions, quantities, prices and contact details. The approved Bazaar slogan is **Pilihan Cerdas Pecinta #Superfood**; Christmas Tag uses its explicitly supplied reference copy and closing.

For the four Maskot pages and the unchanged Album poster, the owner's later instruction overrides that slogan permission: omit it, omit Instagram and WhatsApp, and use **All About Tempe** instead of **Daftar Menu**. All four Maskot pages omit Shopee, whereas the preserved Album retains it. These exceptions do not change the other eight designs.

Do not add marketing filler, decorative slogans or commentary about the design process, tools or output. Phrases such as “Made for print,” “The same composition on every screen,” “Ten different directions” and “Browse projects. Find a design.” do not belong on either the posters or the gallery. Necessary interface labels, dimensions, file formats, status messages and usage terms remain appropriate. Rich artwork must carry the visual character without invented promotional copy.

## Run locally on Windows

**Terminal:** Windows PowerShell. **Repository folder:** `C:\SweetTimes\st-poster`. Install Git and Node.js 22.13 or newer first; the workflow uses Node.js 24.

For a fresh local copy, run this block in PowerShell. It creates `C:\SweetTimes` and clones the repository into the exact folder above:

```powershell
New-Item -ItemType Directory -Force C:\SweetTimes | Out-Null
Set-Location C:\SweetTimes
git clone https://github.com/budhi-halim/st-poster.git
Set-Location C:\SweetTimes\st-poster
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd run dev
```

Open **http://127.0.0.1:4173/**. Keep that PowerShell window open while viewing the site; press **Ctrl+C** to stop the server. `npm.cmd` and `npx.cmd` avoid PowerShell script-policy issues with the `.ps1` command wrappers.

If the repository is already in that folder, use this shorter block in **Windows PowerShell**, with `C:\SweetTimes\st-poster` as the working directory:

```powershell
Set-Location C:\SweetTimes\st-poster
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd run dev
```

Edit source files in `C:\SweetTimes\st-poster`, then rebuild and refresh the browser. Open a second PowerShell window in that same directory to rebuild while the local server remains running. No account, API key, or backend service is needed to view the generated gallery.

## Development commands

Run these commands from the repository root. In Windows PowerShell use `npm.cmd` in place of `npm`, as in the examples above.

| Command | Purpose |
| --- | --- |
| `npm run build` | Copy source, render all project margin variants, perform each project's requested layout checks, and package print downloads |
| `npm run build:preview` | Refresh the static preview without rendering exports; existing exports are preserved |
| `npm run dev` | Serve `dist` locally at `127.0.0.1:4173` |
| `npm run export` | Generate exports from the prepared static site |
| `npm run validate` | Independently validate generated export files and metadata |
| `npm test` | Run viewer, gesture, cache, download and export regression tests |

Use the full build before publication. The preview-only command can intentionally leave old export files in place while a design is being edited; it is not a publishing build.

## Source and build output

| Location | Responsibility |
| --- | --- |
| `posters/registry.mjs` | Projects, page metadata, physical formats, and renderers indexed by project and page |
| `posters/` and `styles/` | Shared poster content, layouts, and styles |
| `styles/maskot-layouts.css` | Four Maskot pages with three layouts; new Mayo copy uses revised Maskot styling |
| `posters/bazaar-dec-2026/event-menu.mjs` | Shared historical event menu; revised pages 1–2 add isolated corrections |
| `posters/core.mjs` | Earlier menu data retained for the other eight designs, plus common helpers |
| `app/` | Persistent viewer, canvas gestures, bounded preview loading, margin controls and print downloads |
| `poster.html` | Fixed-artboard view used for review and export |
| `assets/brand/` | Original Sweet Times logos and mascots, plus the separate Halal Indonesia vector mark |
| `assets/products/` | Seven generated food PNGs; two event assets serve Album, and the original five are preserved |
| `assets/art/` | Generated themed artwork and textures used within HTML/CSS compositions |
| `assets/christmas-tag/` | Six text-free Christmas illustrations; tag wording remains in editable code |
| `assets/halal-poster/` | Three unchanged owner-supplied QR images for the Halal Poster project |
| `assets/photos/` | Unchanged original Sweet Times photographs retained as appearance references |
| `assets/fonts/` | Self-hosted fonts and their licenses |
| `scripts/` | Local server, build, export, and validation |
| `tests/` | Viewer behavior and print-export checks |
| `.github/workflows/publish.yml` | Build and GitHub Pages publication |
| `dist/` | Generated static site; do not hand-edit |

The build writes print exports to `dist/exports/<project>/<mode>/`, previews to `dist/previews/<project>/<mode>/`, thumbnails to `dist/thumbnails/<project>/<mode>/`, and file metadata to `dist/data/export-manifest.json`. The manifest records paths, byte sizes, checksums, page order, dimensions, and project-specific margin settings. Selected downloads are assembled from these original files. Christmas Tag and Bazaar retain their direct `none` and `print` files and combined all-page PDFs. Halal Poster uses one losslessly deduplicated project bundle at `exports/halal-poster/margins/all.pdf`, with single and combined downloads assembled from the requested designs and margins.

Deployment omits the nine unused source/reference assets listed in `scripts/build.mjs` to stay within the hosting budget. Their originals remain in the repository and local preview builds; all assets used by the current posters and all print downloads are retained.

To add a project or change a layout, follow [Authoring Sweet Times posters](docs/authoring.md). Poster layout responds only to the declared page format and margin mode. Responsive gallery behavior must not cause a poster to reflow with the viewport.

## GitHub Pages

This repository's Pages source is already set to **GitHub Actions**. The workflow builds from `master` and can also be run manually from the repository's **Actions** tab. It renders the posters with Chromium, validates the result, uploads the static build, and deploys it to Pages. No additional Pages setup is needed for this repository or for an ordinary local clone.

For a separately authorized copy hosted in a different GitHub repository, enable deployment by opening **Settings → Pages → Build and deployment → Source**, choosing **GitHub Actions**, and running the publication workflow. The build artifact remains available from a successful Actions run even when deployment is skipped because that repository's Pages source is not configured.

Keep the published gallery and its exports from the same successful build. Changes to menu content, layout, margins, fonts, or images require a new full build.

## Ownership and permitted use

Sweet Times' original code, designs, copy, brand assets, and exports are covered by the [Sweet Times proprietary license](LICENSE). Visitors may view the gallery and download exports for private viewing. Printing, distribution, adaptation, and business use require Sweet Times authorization, except where applicable law, platform terms, or a separate component license grants a right.

A public repository is accessible and can be copied. The license states the permitted uses; it does not technically prevent copying. GitHub's own viewing and forking permissions still apply. See GitHub's [licensing guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) and [Terms of Service](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#d-user-generated-content).

Third-party libraries and fonts retain their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). For additional permission, contact **tempe.sweettimes@gmail.com**.
