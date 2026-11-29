# Sweet Times Posters

The HTML/CSS source and view-only gallery for Sweet Times posters. All future Sweet Times poster projects belong here. Designs remain editable as code, and downloads are generated at fixed print dimensions independently of the viewer's screen or zoom.

**Current collection:** Bazaar Dec 2026 · 12 A4 menu designs · 10 without menu food imagery, 2 with generated menu food imagery.

[Gallery address](https://budhi-halim.github.io/st-poster/) · [Authoring guide](docs/authoring.md) · [License](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

GitHub Pages is configured to deploy this repository through GitHub Actions. The gallery address serves the latest successful deployment.

## Browse and download

The landing page lists projects only. The latest project can have a larger card; every other card also represents a complete project. Individual pages appear after opening a project, not as a separate grid on the landing page. The viewer supports zoom, page navigation, and selection of individual pages or the entire project. Editing takes place in the repository; the published gallery is view-only.

| Selection | PNG | PDF |
| --- | --- | --- |
| One page | One full-resolution PNG | One PDF at the project's declared page size |
| Multiple pages or all pages | A ZIP with one PNG per page | One combined PDF, or a ZIP with one PDF per page |

Choose **no margin** or **print margin** before downloading. For A4, the print version has an 8 mm margin inside the same 210 × 297 mm sheet. The composition lays out within that smaller content area; the sheet size stays unchanged. Both margin versions are available for every design.

For the current A4 collection, PNG downloads are **2480 × 3508 px at 300 DPI** and PDFs are **210 × 297 mm**. Future projects declare their own physical dimensions, margin, and export DPI in the registry. PDFs retain browser-rendered text and vector shapes; included illustrations, food images and raster brand assets retain their source detail. Gallery thumbnails are separate, smaller files and are never used as download sources. Screen size, display zoom, and device-pixel ratio do not affect exported dimensions.

## Bazaar Dec 2026

**Maskot appears in three closely related versions on pages 1–3**; the existing Album is preserved on page 4. All four use the corrected menu supplied on **29 November 2026** for **HUT Paroki Kosambi Baru**. Their heading is **All About Tempe**. Each includes the original Sweet Times logo and mascot plus the black Halal Indonesia vector mark. The slogan, Instagram and WhatsApp are omitted in all four event designs. Shopee is also removed from the three Maskot variants; Album remains unchanged. The three Maskot layouts enlarge the brand/event titles and menu details and show six Tempe Chips flavors. Design 1 retains the classic stacked menu, design 2 features Parade Tempe in a tall column beside Ballen and Katsu, and design 3 puts Parade Tempe across the top with two menu cards beneath it. “All About Tempe” uses an ivory paper-and-botanical label with high-contrast green lettering.

The page order is **Maskot, Maskot — Sorotan, Maskot — Kartu, Album, Botanica, Persik, Editorial, Pasar, Matcha, Malam, Kertas, Etalase**. The original Album and eight other designs are unchanged. The corrected event menu is shared by Maskot and Album through `posters/bazaar-dec-2026/event-menu.mjs`; the three Maskot pages also list chip flavors through `maskot-event.mjs`. `posters/core.mjs` preserves the earlier menu used by pages 5–12.

The corrected menu contains Paket Nasi Parade Tempe, Tempeballen with cheese dip, Tempe Katsu, Tempe Chips and Tempe Higienis. Multi-pack offers apply only to chips. The complete current and preserved menus are documented in the [authoring guide](docs/authoring.md#shared-menu-content).

Ten designs contain no menu food imagery. **Album** illustrates the corrected event menu, including rice with two tempe preparations and the newly added Tempe Katsu. **Etalase** retains its earlier food imagery and menu. The seven PNGs in `assets/products/` are generated images; chips and plain tempe also use original Sweet Times appearance references. The original five assets remain available, and two separate event assets serve Album. One plain-tempe image represents both Reguler and GMO Free without implying a visible difference. Full provenance is in [generated-products.json](docs/generated-products.json); these assets are not documentary photographs of finished Sweet Times servings. Original photographs remain under `assets/photos/` as references.

The earlier menu's **28 September 2026** approval and the corrected event menu's **29 November 2026** source are recorded for maintainers. Source dates are not printed as caveats on the posters. No exact event dates or opening hours have been invented.

### Copy rule for posters and gallery

Use functional labels, project or product names, dates, menu descriptions, quantities, prices and contact details. The only standing exception for a slogan is the approved **Pilihan Cerdas Pecinta #Superfood**.

For the three Maskot versions and the unchanged Album poster, the owner's later instruction overrides that slogan permission: omit it, omit Instagram and WhatsApp, and use **All About Tempe** instead of **Daftar Menu**. The three Maskot versions also omit Shopee, whereas the preserved Album retains it. These exceptions do not change the other eight designs.

Do not add marketing filler, decorative slogans or commentary about the design process, tools or output. Phrases such as “Made for print,” “The same composition on every screen,” “Ten different directions” and “Browse projects. Find a design.” do not belong on either the posters or the gallery. Necessary interface labels, dimensions, file formats, status messages and usage terms remain appropriate. Rich artwork must carry the visual character without invented promotional copy.

## Run locally on Windows

**Terminal:** Windows PowerShell. **Repository folder:** `C:\SweetTimes\st-poster`. Install Git and Node.js 22 or newer first; the workflow uses Node.js 24.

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
| `npm run build` | Copy source, generate both margin versions, and validate the exports |
| `npm run build:preview` | Refresh the static preview without rendering exports; existing exports are preserved |
| `npm run dev` | Serve `dist` locally at `127.0.0.1:4173` |
| `npm run export` | Generate exports from the prepared static site |
| `npm run validate` | Independently validate generated export files and metadata |
| `npm test` | Run the export-contract tests |

Use the full build before publication. The preview-only command can intentionally leave old export files in place while a design is being edited; it is not a publishing build.

## Source and build output

| Location | Responsibility |
| --- | --- |
| `posters/registry.mjs` | Projects, page metadata, physical formats, and renderers indexed by project and page |
| `posters/` and `styles/` | Shared poster content, layouts, and styles |
| `styles/maskot-layouts.css` | Three distinct Maskot page layouts and the readable subtitle treatment (pages 1–3 only) |
| `posters/bazaar-dec-2026/event-menu.mjs` | Corrected event menu used by Maskot pages 1–3 and Album page 4 |
| `posters/core.mjs` | Earlier menu data retained for the other eight designs, plus common helpers |
| `app/` | Gallery navigation, selection, margin state, and original-file downloads |
| `poster.html` | Fixed-artboard view used for review and export |
| `assets/brand/` | Original Sweet Times logos and mascots, plus the separate Halal Indonesia vector mark |
| `assets/products/` | Seven generated food PNGs; two event assets serve Album, and the original five are preserved |
| `assets/art/` | Generated themed artwork and textures used within HTML/CSS compositions |
| `assets/photos/` | Unchanged original Sweet Times photographs retained as appearance references |
| `assets/fonts/` | Self-hosted fonts and their licenses |
| `scripts/` | Local server, build, export, and validation |
| `tests/` | Export-contract checks |
| `.github/workflows/publish.yml` | Build and GitHub Pages publication |
| `dist/` | Generated static site; do not hand-edit |

The build writes full-size exports to `dist/exports/<project>/<mode>/`, previews to `dist/thumbnails/<project>/<mode>/`, and file metadata to `dist/data/export-manifest.json`. The manifest records paths, byte sizes, checksums, page order, and image dimensions. Selected downloads are assembled from these original files. A combined all-page PDF is generated for each margin mode.

To add a project or change a layout, follow [Authoring Sweet Times posters](docs/authoring.md). Poster layout responds only to the declared page format and margin mode. Responsive gallery behavior must not cause a poster to reflow with the viewport.

## GitHub Pages

This repository's Pages source is already set to **GitHub Actions**. The workflow builds from `master` and can also be run manually from the repository's **Actions** tab. It renders the posters with Chromium, validates the result, uploads the static build, and deploys it to Pages. No additional Pages setup is needed for this repository or for an ordinary local clone.

For a separately authorized copy hosted in a different GitHub repository, enable deployment by opening **Settings → Pages → Build and deployment → Source**, choosing **GitHub Actions**, and running the publication workflow. The build artifact remains available from a successful Actions run even when deployment is skipped because that repository's Pages source is not configured.

Keep the published gallery and its exports from the same successful build. Changes to menu content, layout, margins, fonts, or images require a new full build.

## Ownership and permitted use

Sweet Times' original code, designs, copy, brand assets, and exports are covered by the [Sweet Times proprietary license](LICENSE). Visitors may view the gallery and download exports for private viewing. Printing, distribution, adaptation, and business use require Sweet Times authorization, except where applicable law, platform terms, or a separate component license grants a right.

A public repository is accessible and can be copied. The license states the permitted uses; it does not technically prevent copying. GitHub's own viewing and forking permissions still apply. See GitHub's [licensing guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) and [Terms of Service](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#d-user-generated-content).

Third-party libraries and fonts retain their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). For additional permission, contact **tempe.sweettimes@gmail.com**.
