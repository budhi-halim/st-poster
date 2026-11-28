# Authoring Sweet Times posters

This guide is for people authorized to maintain the Sweet Times poster collection. Every poster is authored in HTML and CSS, with JavaScript for shared data and rendering where useful. Keep the editable source in this repository, alongside the gallery and export pipeline.

## Project and page model

A project is a named collection; a page is one downloadable composition within it. **Bazaar Dec 2026** is one project with ten alternative A4 menu designs. Future projects may contain different designs, a sequence of related pages, or both.

Register projects in `posters/registry.mjs`. The registry has two coordinated exports: `projects` provides public metadata, while `collections` maps each project ID to that project's design definitions and render functions. `renderPage(projectId, pageId)` resolves both IDs and returns the markup for one page. Each project declares its physical format independently of the browser window:

```js
{
  id: "bazaar-dec-2026",
  title: "Bazaar Dec 2026",
  description: "Ten A4 menu designs for Sweet Times.",
  summary: "Ten different compositions for the Sweet Times menu.",
  created: "2026-11-28",
  format: {
    name: "A4",
    widthMm: 210,
    heightMm: 297,
    marginMm: 8,
    dpi: 300
  },
  contentNote: "Menu approved on 28 September 2026.",
  assetNote: "Original Sweet Times brand assets and product photographs.",
  pages: [
    {
      id: "botanica",
      name: "Botanica",
      description: "A botanical menu composition.",
      hasPhoto: false
    }
  ]
}
```

Keep project IDs unique across the registry and page IDs unique within their project. A different project may reuse a page ID because renderer lookup is scoped by project. Use lowercase words separated by hyphens for URLs and filenames. The example illustrates the metadata shape; the actual project contains all ten pages.

`summary`, `contentNote`, `assetNote`, and `format.name` are optional. `summary` supplies the gallery-card description, falling back to `description`. `contentNote` records the approval/source context; `assetNote` records the project's actual image provenance. `format.name` supplies a display label such as A4; dimensions remain authoritative. The gallery calculates page/photo counts and pixel dimensions from metadata, so do not add hardcoded counts or output sizes to the interface.

### Register a new project

1. Add its HTML render functions and page descriptors under `posters/`. A descriptor includes `id`, `name`, `description`, `hasPhoto`, and `render()`. Use shared content data for repeated menu information.
2. Import those descriptors in `posters/registry.mjs` and add them to `collections` under the new project ID. The current entry follows this pattern:

   ```js
   export const collections = new Map([
     ["bazaar-dec-2026", [...designsA, ...designsB]]
   ]);
   ```

3. Add the corresponding object to `projects`, with the same ID, a valid `YYYY-MM-DD` creation date, a positive physical format and DPI, and the ordered page metadata. Derive `pages` from the same descriptors to prevent mismatches:

   ```js
   pages: collections.get("bazaar-dec-2026").map(
     ({ id, name, description, hasPhoto }) => ({ id, name, description, hasPhoto })
   )
   ```

4. Load any new poster stylesheet from `poster.html`. Scope design selectors so that pages in different projects do not accidentally share styling. The shared print renderer creates `.sheet` and `.artwork`; a design returns its inner content, normally inside `.poster-content`.
5. Add original assets and their provenance, then run the full build. Every registered page receives exports and previews in both margin modes. Adding a page requires no hand-written download URLs or new dialog controls.

The snippets show the existing project's registration pattern. Extend the current exports rather than replacing them or dropping the existing `getProject()` and `renderPage()` functions. The order of `projects` controls the project list, and its first entry is the featured collection on the landing page. Page order controls navigation, combined PDFs, and numbered download filenames.

Open a single design directly with:

```text
poster.html?project=bazaar-dec-2026&page=botanica&margin=none
poster.html?project=bazaar-dec-2026&page=botanica&margin=print
```

## Physical page and margin rules

The exported sheet is always **210 × 297 mm** for the A4 project. Other projects use their declared `format.widthMm` and `format.heightMm`. The universal margin control selects one of two authored states; for the current A4 format these are:

| Margin mode | Sheet | Content area | Intended use |
| --- | --- | --- | --- |
| `none` | 210 × 297 mm | 210 × 297 mm | Design reaching the page edges |
| `print` | 210 × 297 mm | 194 × 281 mm, inset 8 mm on each side | A version with clear print margins |

The margin is inside the page. Never add 16 mm to the A4 sheet dimensions. For any format, the print content area is `widthMm - 2 × marginMm` by `heightMm - 2 × marginMm`; `none` uses the full page. Choose a positive equal margin smaller than half the shorter page dimension. Keep A4's agreed margin at 8 mm unless the user changes it. Never simulate the print margin by zooming a full-page screenshot down into a frame. The design must lay out its content in the available fixed-size area: column widths, line wrapping, spacing, decoration, and image bounds must respond to the selected margin state. Adjust the composition explicitly when needed to keep both versions balanced.

The gallery can scale the completed artboard to fit a phone, a desktop, or a zoom setting. That scaling must not change the composition. Do not use viewport units, viewport-based media queries, screen breakpoints, browser zoom, or device-pixel ratio to choose poster typography or layout. Responsive rules belong to the gallery interface. Poster rules depend only on the project format, content, and selected margin mode.

For each new design:

1. Establish a fixed physical artboard and explicit usable bounds.
2. Make its content container fill those bounds in both margin modes.
3. Use grid or flex layout for menu structure, with predictable type sizes and line heights.
4. Keep all meaningful text and images inside the selected content area.
5. Check the two versions independently at full size before accepting their previews.

Decorative overflow is deliberate only within the physical page. Text, logos, prices, food images, and QR codes must never be clipped to solve a spacing problem. If content does not fit, revise spacing or structure; do not silently hide it.

## Shared menu content

Keep menu names, descriptions, portions, prices, and bundle definitions in shared data consumed by every design. A price change should require one content edit, followed by a complete rebuild. Avoid manually copied price strings scattered across templates.

The starting menu for **Bazaar Dec 2026** is the user's last approved menu, dated **28 September 2026**:

| Item | Price | Details |
| --- | ---: | --- |
| Paket Nasi Parade Tempe | Rp35.000 | Tempe katsu, tempe lada hitam, tempe kecombrang |
| Tempeballen + Cheese Dip | Rp27.000 | Ready to eat: 10 pcs; frozen: 12 pcs |
| Tempe-Kwa | Rp35.000 | 100 g |
| Tempe Chips | Rp20.000 | Original, BBQ, Cheese, Rendang, Daun Jeruk, Balado |
| Tempe Higienis Reguler | Rp15.000 | Regular soybeans |
| Tempe Higienis GMO Free | Rp16.000 | GMO-free soybeans |

| Bundle | Price |
| --- | ---: |
| Paket Nasi Parade Tempe + 1 pack Tempe Chips | Rp50.000 |
| 2 packs Tempeballen, ready to eat or frozen | Rp50.000 |
| Tempe-Kwa + 1 pack Tempe Chips | Rp50.000 |
| 3 packs Tempe Chips | Rp55.000 |

That date describes the content's approval history. It is shown in project details for maintainers and reviewers, not as a draft notice on the printed posters. Update both the menu data and its approval/source note when new information is confirmed. Public marketplace prices may differ and must not silently replace the approved bazaar prices.

Do not invent a venue, exact event dates, opening hours, discounts, scarcity, nutritional claims, or certifications. A project name is not evidence for those details.

## Brand and copy

The established slogan is **Pilihan Cerdas Pecinta #Superfood**. It may be used as written. Prefer direct menu labels, useful product information, and clear pricing. Do not add sentimental, exaggerated, or novelty slogans just to fill space.

The collection draws on the brand's peach, cream, brown, orange, and botanical palette, while allowing clearly different compositions and typography. Differences between designs should be visible in hierarchy and structure, not just in background color.

Use the original logo and mascot assets under `assets/brand`. Preserve their proportions, wording, artwork, and colors. Fit them with proportional image sizing; do not retype the logo, stretch it, recolor it, or replace it with an approximation. Select an existing supplied variant when a different shape works better.

Use real product photographs under `assets/photos`. The two photo-led Bazaar designs use photographs extracted unchanged from Sweet Times' own company profile. Do not generate a food image and present it as the product. Keep any future proposed illustrative product concepts distinct from the actual product photography.

Eight of the ten starting designs have no product photographs; the logo and mascot are brand illustrations and do not count as product photographs. The other two designs allow comparison with actual product images. Preserve that 8/2 split unless the user requests a change.

## Image and font quality

Exporting a page at 300 DPI does not add detail to a small source photograph. Keep the chips photo (1118 px wide) at about 95 mm wide or less and the assortment photo (1275 px wide) at about 108 mm wide or less when native 300 DPI detail is desired. Preserve the originals and avoid repeated lossy recompression.

Self-host production fonts in `assets/fonts` and retain their license files. A production export must wait until its fonts and images are fully loaded. Do not rely on a system font silently standing in for a missing brand font or on a remote font service being available at export time. Third-party font and software permissions remain separate from the proprietary poster license; see [third-party notices](../THIRD_PARTY_NOTICES.md).

## Export contract

The build generates both margin variants from the original HTML/CSS artboards. Each A4 variant at 300 DPI has:

- A full-resolution **2480 × 3508 px PNG**, corresponding to A4 at 300 DPI after whole-pixel rounding.
- A **210 × 297 mm PDF** rendered directly from HTML/CSS, preserving text and vector shapes where the browser supports them. Included photographs and raster logos retain their source resolution.
- A smaller preview used only for browsing.

For other formats, PNG width and height are `Math.round(millimeters × dpi / 25.4)`, and PDF dimensions match the project's physical size. The total number of page variants is twice the sum of registered pages: the starting ten-page collection produces twenty variants. Every project also receives one all-page PDF per margin mode. Assets may be shared between projects when their provenance and permissions allow it; neither asset count nor page count is fixed by the interface.

Downloads must use the full-resolution exports. Never export from the gallery thumbnail, the displayed preview, a scaled iframe, or a canvas sized from the user's screen. Combining selected PDF pages must preserve their physical dimensions and existing content. ZIP downloads must contain the original page files, not recompressed preview images.

A changed poster, font, asset, menu value, or margin rule requires regenerating its exports before publication. Keep the shipped gallery, export metadata, and actual files from the same build. Do not manually edit generated output to hide a source problem.

## Review before publishing

Review all affected designs in both margin modes. Check the menu against the shared source, then inspect the full-resolution PNGs and rendered PDFs for clipping, unintended line breaks, inconsistent prices, image distortion, missing fonts, and unreadable contrast. Confirm the PDF page size and the PNG dimensions.

In the gallery, verify opening a project, changing pages, changing margins, and downloading one page, a selected group, and all pages. For PDF selections of more than one page, verify both one combined PDF and a ZIP containing one PDF per page. Check PNG ZIPs, filename ordering, and selected-page order. Confirm exports are identical regardless of display zoom or screen size.

Commit source changes and publish through the repository's Pages workflow. See the [README](../README.md) for installation, build, and local viewing commands.
