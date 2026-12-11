# Authoring Sweet Times posters

This guide is for people authorized to maintain the Sweet Times poster collection. Every poster is authored in HTML and CSS, with JavaScript for shared data and rendering where useful. Keep the editable source in this repository, alongside the gallery and export pipeline.

## Project and page model

A project is a named collection; a page is one downloadable composition within it. **Bazaar Dec 2026** contains 13 A4 menu designs. Page 1 is the revised **Maskot** and page 2 is its new **Maskot — Mayo** duplicate. The eleven older designs shift to pages **3–13**, keeping their original content and styling.

**Halal Poster** is a separate six-page A4 project. The selected **Klasik** (`klasik`) moves from page 2 to page 1, followed by **Klasik — Level 1** (`klasik-level-1`), **Klasik — Level 2** (`klasik-level-2`), **Klasik — Level 3** (`klasik-level-3`), **Alam** (`alam`), and **Persik Modern** (`persik-modern`). It uses **0–10 mm per-side margins**, default **4 mm**, and layout/visual checks only at **0, 1, 5, and 10 mm**. Its addition does not change any Christmas Tag or Bazaar page.

The Bazaar page order is **Maskot, Maskot — Mayo, Maskot — Sorotan, Maskot — Kartu, Album, Botanica, Persik, Editorial, Pasar, Matcha, Malam, Kertas, Etalase**. The new page uses a unique stable ID; existing page IDs remain untouched.

**Christmas Tag** is one **27-page** project with canonical ID `christmas-tag`. Pages 1–6 are the six Gilded Noel options: full logo, TEMPE Sweet Times, and no logo with the combined Christmas/New Year greeting, followed by the same branding order with Happy New Year only. Pages 7–9 are Royal New Year (full logo, TEMPE, no logo). Pages 10–18 are the nine established fronts in their original relative order, listed in the front table below. Pages 19–27 are **Back — Holly Arch — Logo A**, **Back — Holly Arch — Logo B**, **Back — Holly Arch — Logo C**, **Back — Holly Arch — Logo D**, **Back — Botanical Reference**, **Back — Wreath Seal**, **Back — Nordic Stars**, **Back — Ribbon Corner**, and **Back — Midnight Star**. The `side` metadata records `front` or `back`; the name prefix is used consistently by the viewer and downloads. Do not print the side label onto a design.

All nine approved back render functions, stylesheet rules, artwork, copy, and page IDs are preserved. Front and back source modules remain separate for safe editing but belong to the same collection. `getProject('christmas-tag-front')` resolves to the merged project; the viewer normalizes that old project ID while preserving the requested page and margin. A saved front-only margin preference migrates when there is no existing canonical tag preference.

Festive Red refines the original front reference's general direction; that reference has not been approved as a final front design. The other original front themes need not match a particular back. The six original fronts retain their earlier upper-left punch clearance, and the three peach variants follow the Candy Ribbon screenshot; Peach Celebration and Peach Jubilee are the two more festive versions. The six Gilded Noel variants closely imitate the owner's later cream-and-gold reference, with the full logo, the compact TEMPE ribbon, or no logo, while preserving all nine established fronts. All tag pages use **0–3 mm per-side margins**, with **2 mm** as the default. The owner's requested layout/visual checks are only **0, 1, and 3 mm**; generate 2 mm exports but omit a separate 2 mm layout check. The physical sheet remains **50 × 70 mm**, with **591 × 827 px PNGs at 300 DPI**. These settings do not change the Bazaar project's thirteen designs or its A4 settings.

The landing page must list projects only. It may feature the newest project, with other project cards below. Do not place individual page/design tiles, design filters, or a page gallery on the landing page. Individual pages belong inside their project viewer.

Register projects in `posters/registry.mjs`. The registry has two coordinated exports: `projects` provides public metadata, while `collections` maps each project ID to that project's design definitions and render functions. `renderPage(projectId, pageId)` resolves both IDs and returns the markup for one page. Each project declares its physical format independently of the browser window:

```js
{
  id: "bazaar-dec-2026",
  title: "Bazaar Dec 2026",
  description: "Sweet Times menu for December 2026.",
  created: "2026-11-28",
  format: {
    name: "A4",
    widthMm: 210,
    heightMm: 297,
    marginMm: 4,
    dpi: 300
  },
  contentNote: "Revised Maskot at pages 1–2; eleven existing posters shifted to pages 3–13 unchanged.",
  assetNote: "Original Sweet Times logo and mascot, a separate Halal Indonesia vector mark, generated decorative art and food images.",
  pages: [
    {
      id: "maskot",
      name: "Maskot",
      description: "All About Tempe — HUT Paroki Kosambi Baru",
      hasPhoto: false
    }
  ]
}
```

Keep project IDs unique across the registry and page IDs unique within their project. A different project may reuse a page ID because renderer lookup is scoped by project. Use lowercase words separated by hyphens for URLs and filenames. The example illustrates the metadata shape; the actual project contains all thirteen pages.

`summary`, `contentNote`, `assetNote`, and `format.name` are optional metadata. `contentNote` records the approval/source context; `assetNote` records the project's actual image provenance, including generated assets. The gallery does not display descriptive metadata as promotional copy. Its cards show names, dates, page counts, paper size and file formats. `format.name` supplies a display label such as A4; dimensions remain authoritative. Calculate counts and pixel dimensions from metadata instead of adding hardcoded values to the interface.

The existing `hasPhoto` property is a compatibility field that identifies a page containing menu product imagery. It does not assert that the image is a real photograph. Use the neutral label **Product images** in the interface, and keep the actual provenance in the project metadata and asset documentation.

### Register a new project

1. Add its HTML render functions and page descriptors under `posters/`. A descriptor includes `id`, `name`, `description`, `hasPhoto`, and `render()`. Use shared content data for repeated menu information.
2. Import those descriptors in `posters/registry.mjs`, put them in the intended page order, and add them to `collections` under the new project ID. For the existing collection, `designs` places Maskot and its new Mayo duplicate first, then the eleven previous designs and retains the other designs in their previous relative order:

   ```js
   export const collections = new Map([
     ["bazaar-dec-2026", designs]
   ]);
   ```

3. Add the corresponding object to `projects`, with the same ID, a valid `YYYY-MM-DD` creation date, a positive physical format and DPI, and the ordered page metadata. Derive `pages` from the same descriptors to prevent mismatches:

   ```js
   pages: collections.get("bazaar-dec-2026").map(
     ({ id, name, description, hasPhoto }) => ({ id, name, description, hasPhoto })
   )
   ```

4. Declare the project's ordered `stylesheets` array in its registry entry. The print renderer loads those sheets after the shared `styles/posters.css`. Scope design selectors so that projects do not share styling accidentally. The renderer creates `.sheet` and `.artwork`; a design returns its inner content.
5. Declare `margins: {defaultMm, maxMm, validationMm}` when the project differs from A4. The defaults remain 4 mm, maximum 10 mm, and checks at every integer value. `format.marginMm` must match `defaultMm`. `prebuiltPngPages: 'all'` provides direct PNGs for every design at zero/default margins; `minTypePt` sets an appropriate physical-size floor for that format.
6. Add the assets and their provenance, then build. Every registered page receives previews and vector PDF pages for every supported integer margin. Layout checks use that project's `validationMm`; ordinary file integrity and physical-size checks still apply to every export. Adding pages requires no hand-written download URLs or new dialog controls.

The snippets show the existing project's registration pattern. Extend the current exports rather than replacing them or dropping the existing `getProject()` and `renderPage()` functions. The landing page sorts projects by their `created` date, newest first, and features the newest project. Page order controls navigation, combined PDFs, and numbered download filenames.

Open a single design directly with:

```text
poster.html?project=bazaar-dec-2026&page=maskot&margin=none
poster.html?project=bazaar-dec-2026&page=maskot&margin=print
```

## Physical page and margin rules

The exported sheet is always **210 × 297 mm** for the A4 project. Other projects use their declared `format.widthMm` and `format.heightMm`. Margin controls use each project's maximum and default, in 1 mm steps. A4 retains 0–10 mm and a 4 mm default; its sheet never grows. Its stable URL keys are:

| Margin mode | Sheet | Content area | Intended use |
| --- | --- | --- | --- |
| `none` | 210 × 297 mm | 210 × 297 mm | Design reaching the page edges |
| `print` | 210 × 297 mm | 202 × 289 mm, inset 4 mm on each side | Default print margin |
| `m1`–`m10` except `m4` | 210 × 297 mm | (210 − 2m) × (297 − 2m) mm | Custom margin of m mm per side |

The margin is inside the page. A 4 mm margin subtracts 8 mm from each axis; a 10 mm margin leaves a 190 × 277 mm design area. For any format, the print content area is `widthMm - 2 × marginMm` by `heightMm - 2 × marginMm`; `none` uses the full page. Choose a positive equal margin smaller than half the shorter page dimension. Keep A4's default at 4 mm; `posters/margins.mjs` owns the supported range and URL mapping. Never simulate the print margin by zooming a full-page screenshot down into a frame. The design must lay out its content in the available fixed-size area: column widths, line wrapping, spacing, decoration, and image bounds must respond to the selected margin state. Adjust the composition explicitly when needed to keep the entire supported range balanced.

For Christmas Tag, `none` is 0 mm, `print` is 2 mm, and custom keys are `m1` and `m3`. The 50 × 70 mm page has artwork areas of 50 × 70, 48 × 68, 46 × 66, and 44 × 64 mm at margins 0, 1, 2, and 3 mm. Always pass the project to `normalizeMargin`, `marginKey`, and `bundlePageIndex`; the same `print` key intentionally resolves to different millimetres across projects. Gallery preferences, previews, filenames, and downloads must use the selected project's settings.

The gallery can scale the completed artboard to fit a phone, a desktop, or a zoom setting. That scaling must not change the composition. Do not use viewport units, viewport-based media queries, screen breakpoints, browser zoom, or device-pixel ratio to choose poster typography or layout. Responsive rules belong to the gallery interface. Poster rules depend only on the project format, content, and selected margin mode.

For each new design:

1. Establish a fixed physical artboard and explicit usable bounds.
2. Make its content container fill those bounds at every supported margin.
3. Use grid or flex layout for menu structure, with predictable type sizes and line heights.
4. Keep all meaningful text and images inside the selected content area.
5. Apply the project's requested validation policy. For A4, review 0, 4 and 10 mm visually and validate all integer margins unless the project declares a different policy. For Christmas Tag, check 0, 1 and 3 mm and skip the separate 2 mm layout/visual check.

Decorative art may be intentionally clipped at the artwork boundary. In print-margin mode, nothing may spill into the white margin. Text, logos, prices, food images, and QR codes must never be clipped to solve a spacing problem. If content does not fit, revise spacing or structure; do not silently hide it.

## Halal Poster copy and artwork

Every design must show both existing marks prominently: `assets/brand/logo.png` and `assets/brand/halal-indonesia-black.svg`. Preserve their artwork, colors, wording, and proportions. Alam uses natural green and botanical vector motifs; Klasik uses ivory, a fine gold frame, and serif typography; Persik Modern uses Sweet Times peach and simple graphic shapes. Decorations are SVG/CSS, and source files are `posters/halal-poster/designs.mjs`, `styles/halal-poster.css`, and the three theme stylesheets `halal-nature.css`, `halal-classic.css`, and `halal-modern.css`.

Klasik remains the original composition on page 1. Its three additional levels progressively reduce the visible Sweet Times logo's width and increase the main Halal logo's height. Level names belong to the gallery metadata and do not add text to the printed poster. Keep the classic styling and QR section intact:

| Page / stable ID | Sweet Times width | Main Halal height |
| --- | --- | --- |
| 1 · `klasik` | 116 mm | 78 mm |
| 2 · `klasik-level-1` | 100 mm | 90 mm |
| 3 · `klasik-level-2` | 84 mm | 102 mm |
| 4 · `klasik-level-3` | 68 mm | 114 mm |

Alam and Persik Modern retain their original artwork on pages 5 and 6. All six pages include these unchanged owner-supplied images and exact certificate numbers, in this order:

| QR image | Certificate number |
| --- | --- |
| `assets/halal-poster/524.webp` | `ID31110019371010524` |
| `assets/halal-poster/825.webp` | `ID31410025626320825` |
| `assets/halal-poster/826.webp` | `ID31110079383030826` |

Keep each entire **44 mm QR square** and its quiet zone visible, preserve its aspect ratio, and keep decorations outside it. Certificate numbers remain editable text. The shared `halalCertificates` array supplies every design; do not invent certificate details or change the mapping between an image and its number.

Declare `margins: {defaultMm:4, maxMm:10, validationMm:[0,1,5,10]}`, `prebuiltPngPages: []`, and `pdfPackaging: 'project-margins'`. Export all eleven margins for each design, but run layout and visual checks only at the four requested margins. Every PDF remains exactly **210 × 297 mm**; PNG downloads are rendered from the selected full-quality PDF at **2480 × 3508 px, 300 DPI**. These settings preserve the existing projects' margins and export behavior.

## Christmas Tag back copy and artwork

Preserve this wording and punctuation in all nine back pages:

> The Christmas wreath and stars are crafted from Sweet Times fresh tempeh.
>
> Keep refrigerated.
> Best consumed within one week.
>
> Enjoy your Sweet Times

The closing has no final period. Do not add a Christmas greeting, date, menu information, or extra slogan. The owner's later request authorizes adding the Sweet Times logo only to the selected Holly Arch design and its variants. Preserve every existing artwork, text, and layout position; only the added logo's size and vertical position vary. The other five original designs receive no logo or layout changes. Botanical Reference retains its close recreation of the supplied reference, including its intentional open upper area.

Holly Arch — Logo A keeps the stable page ID `holly-arch`; B, C, and D use `holly-arch-logo-b`, `holly-arch-logo-c`, and `holly-arch-logo-d`. All four reuse `assets/christmas-tag/holly-arch.jpg` and the unchanged `assets/brand/logo.png`. A CSS wrapper excludes only the logo's transparent outer padding, centers its visible artwork horizontally, and preserves its aspect ratio. The logo settings are:

| Variant | Visible width | Vertical center within artwork |
| --- | --- | --- |
| Logo A | 20 mm | 18.5% |
| Logo B | 24 mm | 18.5% |
| Logo C | 20 mm | 21.5% |
| Logo D | 24 mm | 21.5% |

`posters/christmas-tag/designs.mjs` contains the shared copy, live typography, and logo variants. `styles/christmas-tag.css` scopes the six original compositions and the added Holly Arch logo. Text remains at 7.9–9.7 pt; the small-format validation floor is 7.5 pt. The serif is Cormorant Garamond, with a separately loaded real italic face for the closing. Nordic Stars uses Outfit for its main paragraph. Storage symbols are vector paths. The six unchanged decorative backgrounds are separate 1000 × 1400 px illustrations, documented in `generated-christmas-tag.json`.

Keep the reference's long storage line clear of the edge berries. Its lower text positions depend smoothly on the artwork's container width as the margin changes. No composition uses viewport units or viewer zoom to choose its layout.

## Christmas Tag front copy and artwork

The front renderers are independent of the approved back-side artwork. Keep the eighteen front pages first in the merged project, in this order:

| Page | Name | Stable ID | Theme |
| --- | --- | --- | --- |
| 1 | Front — Gilded Noel — With Logo | `gilded-noel` | Close cream-and-gold reference recreation with the original Sweet Times logo |
| 2 | Front — Gilded Noel — TEMPE Sweet Times | `gilded-noel-tempe` | Cropped original ribbon with Playlist Script text below |
| 3 | Front — Gilded Noel — Without Logo | `gilded-noel-no-logo` | Same artwork with the greeting rebalanced into the former logo area |
| 4 | Front — Gilded Noel — With Logo — Happy New Year | `gilded-noel-new-year` | Same artwork and branding; rebalanced Happy New Year-only greeting |
| 5 | Front — Gilded Noel — TEMPE Sweet Times — Happy New Year | `gilded-noel-tempe-new-year` | Same artwork and branding; rebalanced Happy New Year-only greeting |
| 6 | Front — Gilded Noel — Without Logo — Happy New Year | `gilded-noel-no-logo-new-year` | Same artwork and branding; rebalanced Happy New Year-only greeting |
| 7 | Front — Royal New Year — With Logo | `royal-new-year` | Blue and gold fireworks, satin ribbon, original full logo |
| 8 | Front — Royal New Year — TEMPE Sweet Times | `royal-new-year-tempe` | Same New Year artwork with compact original TEMPE treatment |
| 9 | Front — Royal New Year — Without Logo | `royal-new-year-no-logo` | Same artwork, rebalanced greeting without logo |
| 10 | Front — Festive Red | `festive-red` | Refined red-and-green reference direction |
| 11 | Front — Evergreen | `evergreen` | Ivory botanical stationery |
| 12 | Front — Midnight Gold | `midnight-gold` | Deep blue, gold stars and ivory type |
| 13 | Front — Candy Ribbon | `candy-ribbon` | Red-and-cream candy border and an upper-right ribbon |
| 14 | Front — Peach Noel | `peach-noel` | Peach paper with festive cut-paper motifs |
| 15 | Front — Snowy Village | `snowy-village` | Pale blue winter watercolor |
| 16 | Front — Peach Ribbon | `peach-ribbon` | Soft peach Candy Ribbon variation |
| 17 | Front — Peach Celebration | `peach-celebration` | More festive peach with red ribbon, gold accents, ornaments and edge gifts |
| 18 | Front — Peach Jubilee | `peach-jubilee` | More festive apricot peach with burgundy ribbon, gold bells and Christmas botanicals |

### Physical punch clearance

Reserve the upper-left corner on every front as plain matching background for the physical punch hole. Fine border lines and rules are acceptable there; keep foliage, bows, ornaments, branding, and text outside the clear area. Do not print a hole outline, crosshair, or other punch guide. Preserve the six original fronts' earlier clearance edits in place. For Candy Ribbon, apply `transform: scaleX(-1)` only to `.ctf-background`, so its bow moves to the upper right. Never mirror the whole tag, logo, greeting, writing fields, or contacts.

The three peach additions share Candy Ribbon's typesetting and writing-field layout. Use a transparent header background on all three peach variants, retaining the centered original logo and thin divider so the upper-right ribbon and bell decorations remain fully visible. Candy Ribbon itself keeps its cream header. Peach Ribbon is the quieter version; Peach Celebration and Peach Jubilee provide the two more festive decorative variants. All eighteen fronts must keep the upper-left space clear throughout the 0–3 mm margin range.

### Front copy and logo treatments

Every branded front uses the original `assets/brand/logo.png` (including the cropped TEMPE ribbon) without changing its pixels, colors, or proportions. The owner explicitly requested **Gilded Noel — Without Logo** and its Happy New Year-only companion, plus Royal New Year — Without Logo, without brand artwork. Preserve the shared content in `christmasFrontCopy` across the original fronts, with the requested greeting exception on pages 4–9:

- Greeting: **Merry Christmas & Happy New Year** on the original fronts; **Happy New Year** only on the six New Year-only designs, with no ampersand.
- Writing labels: **To:** and **From:**, each followed by an empty line for handwriting.
- Phone: **0852-1694-8899**.
- Instagram: **sweettimes.tempe**.

The phone and Instagram values come from the owner's new front reference. Preserve them on branded fronts only. Pages 3, 6 and 9 (the three no-logo/no-icon fronts) omit the complete contact footer, including its icons and links; leave all other layout positions unchanged. Do not add a year, extra slogan, or unprovided contact details. Writing fields should remain clear and usable at the full 0–3 mm margin range. The greeting's line breaks may differ by theme without changing its wording. Do not copy the back-side storage instructions onto a front.

Festive Red takes the original reference's Christmas palette and ornament direction while simplifying its composition and improving text and writing-field spacing. It is not an imitation target. The other established front themes are alternatives for selection and need not be paired with any specific back-side design.

### Gilded Noel reference set

The six Gilded Noel variants are close imitations of the owner's later AI-generated cream-and-gold reference. Preserve its evergreen swag, warm fairy lights, pinecones, red-and-gold baubles, lower-left tree and presents, lower-right holly, gold frame, stars, and flowing bottom ribbon. Remove its upper-left circle and adapt nearby linework naturally, retaining clear punch space. Replace the placeholder branding with the centered original Sweet Times logo directly on the cream artwork, without a filled oval, on `gilded-noel`. For `gilded-noel-tempe`, crop only the original V-notched brown TEMPE banner from `assets/brand/logo.png` and set live Sweet Times lettering below in Playlist Script as used by the brand's official links site. Preserve the corrected greeting spacing. Omit brand artwork entirely on `gilded-noel-no-logo` and place a larger greeting higher to occupy the freed space. Keep the existing nine fronts and nine backs unchanged.

All six versions share `assets/christmas-tag-front/gilded-noel.jpg`; do not duplicate or bake lettering into that background. Set the greeting, writing labels and lines, contact icons, and contact text separately. The WhatsApp and Instagram text is **7.75 pt Barlow Condensed**, arranged in two compact centered rows while retaining the exact existing values. A single line cannot fit the available width at the project's 7.5 pt minimum, so retain this readable two-row arrangement. Adapt the composition to the project's **5:7** ratio and check only **0, 1, and 3 mm** margins. The source module is `posters/christmas-tag-front/gilded-noel.mjs`, with styles isolated in `styles/christmas-tag-gilded.css`. Space the composition using the actual Great Vibes ink extents, keeping Merry Christmas, the ampersand, and Happy New Year clear of each other and nearby decorations. Inset the To/From labels within their rounded writing fields. The original three Gilded Noel fronts retain their corrected combined-greeting spacing. Both TEMPE versions use a 33.5cqw ribbon and 11.5pt lettering (formerly 38cqw and 13pt), with the group beginning at 9.5% of artwork height. The three New Year-only companions use dedicated Happy and New Year spans in two larger red/green lines, with separate positioning for the no-logo version; they contain neither the Christmas wording nor the ampersand. Fit the actual painted glyphs inside the clear cream area rather than the overall canvas: keep Happy within 24–75% of artwork width and New Year within 20–87%, with visual clearance from the tree, stars, gold border, baubles and handwriting fields. Omit the conflicting flourish on New Year-only pages; the original no-logo Christmas flourish is lowered to clear the bauble. Run `node scripts/review-gilded-noel.mjs` after installing Chromium to render all six candidates at 0, 1 and 3 mm, check horizontal ink extents and produce contact sheets. Personally inspect all three sheets before publishing design changes; automated geometric checks alone do not validate visual composition.

The front logo treatments use the original transparent logo without an added oval backing:

| Front | Logo presentation |
| --- | --- |
| Festive Red | Directly on the red artwork, without a backing shape |
| Evergreen | Transparent placement with a fine moss-green underline |
| Midnight Gold | Open gold corner marks, with no filled panel |
| Candy Ribbon | Wide cream header with a fine red bottom rule |
| Peach Noel | Transparent placement with short brown side rules |
| Snowy Village | Spacious ivory rectangular panel with a blue-grey border |
| Peach Ribbon, Peach Celebration, Peach Jubilee | Centered original logo on a transparent header, with a thin lower divider |
| Gilded Noel — With Logo | Centered original Sweet Times logo directly on the cream artwork, without a filled oval |
| Gilded Noel — TEMPE Sweet Times | Brown TEMPE ribbon cropped exactly from the full logo and live Playlist Script lettering underneath |
| Gilded Noel — Without Logo | No logo; a larger, higher greeting fills the former branding area |

These are independent presentation choices for comparison and later mixing with any front theme. Keep the original brand artwork, its colors, proportions, and horizontal centering intact.


Source files are `posters/christmas-tag-front/designs.mjs`, `posters/christmas-tag-front/gilded-noel.mjs`, `styles/christmas-tag-front.css`, and `styles/christmas-tag-gilded.css`. Eleven text-free background illustrations serve eighteen fronts in `assets/christmas-tag-front/`. Original generation history is recorded in [christmas-front-art-a.json](christmas-front-art-a.json) and [christmas-front-art-b.json](christmas-front-art-b.json). Current corner-edit prompts and hashes are recorded in [christmas-front-punch-art-a.json](christmas-front-punch-art-a.json) and [christmas-front-punch-art-b.json](christmas-front-punch-art-b.json); the three additional peach backgrounds are documented in [christmas-front-peach-art.json](christmas-front-peach-art.json). The shared Gilded Noel reference artwork is documented in [christmas-front-gilded-art.json](christmas-front-gilded-art.json). Typography, contact symbols, writing fields, and the original brand logo are rendered separately. Keep styles scoped to the front design classes; never edit `styles/christmas-tag.css` or the approved back backgrounds to adjust a front.

The merged project declares `margins: {defaultMm:2, maxMm:3, validationMm:[0,1,3]}`, `minTypePt: 7.5`, `pdfPackaging: 'deduplicated'`, and an explicit `prebuiltPngPages` list containing only the nine approved back IDs. Export all **84 variants** and run **63 layout checks**, only at **0, 1, and 3 mm**. Export the 21 variants at 2 mm without a separate layout check. Direct PDFs serve 0 and 2 mm; per-design bundles contain 1 and 3 mm. Front PNGs are rendered from the selected full-quality PDF at **591 × 827 px, 300 DPI**. Back PNGs at 0 and 2 mm remain prebuilt.

## Shared menu content

Share menu names, descriptions, portions and prices between designs that use the same menu revision. Avoid manually copied price strings scattered across templates. The two content sets in this collection are intentionally separate: `posters/bazaar-dec-2026/event-menu.mjs` supplies the Maskot family and Album, while `posters/core.mjs` retains the earlier menu used by the other eight designs. Do not propagate a correction to preserved designs without the owner's instruction.

### Event menu — revised Maskot pages 1–2 and preserved pages 3–5

The shared menu supplied on **29 November 2026** for **HUT Paroki Kosambi Baru** remains unchanged for the original Maskot — Sorotan, Maskot — Kartu and Album. Only revised Maskot (page 1) and its exact duplicate (page 2) receive shortened lauk labels, the new Katsu portion description, and a removed price-unit footer; page 2 alone adds Saus mayo.

| Item | Price | Details |
| --- | ---: | --- |
| Paket Nasi Parade Tempe | Rp25.000 | Nasi + 2 lauk tempe. Pilihan lauk: 4 pcs ballen, 1 pcs katsu, tempe lada hitam, tempe kecombrang |
| Tempeballen + Cheese Dip | Rp25.000 | 10 pcs ready to eat / 12 pcs frozen |
| Tempe Katsu | Rp25.000 | Pilihan topping: Saus mentai, Bumbu tabur BBQ, Bumbu tabur Balado |
| Tempe Chips | Rp18.000 / Rp35.000 / Rp50.000 | 1 pack / 2 pack / 3 pack, respectively |
| Tempe Higienis | Rp12.500 / Rp14.000 | Reguler / GMO Free, respectively |

Maskot pages 1–4 list **Original, BBQ, Cheese, Rendang, Kaffir Lime Leaves and Balado** for Tempe Chips; Album is unchanged. In revised pages **1–2 only**, the Parade Tempe options read **Lada hitam** and **Kecombrang**, Tempe Katsu includes **3 pc ready to eat** beneath its title, the mascot is upright, the white title glow is subtler, and the price-unit footer and its container are removed. Every quantity on pages 1–2 uses **pc**; preserved pages retain **pcs**. Design 2 alone adds **Saus mayo**, aligned next to **Saus mentai** in the same first topping row. Pages 3–13 retain their prior content.

### Preserved earlier-price menu — pages 6–13

The other eight designs retain the menu originally approved on **28 September 2026**, including its earlier prices and four bundle offers:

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

These dates describe content history. Keep them in project metadata and documentation for maintainers and reviewers, not as draft notices on printed posters. Update the relevant menu data and its source note when new information is confirmed, respecting any instruction to preserve other pages. Public marketplace prices may differ and must not silently replace the approved bazaar prices.

Do not invent a venue, exact event dates, opening hours, discounts, scarcity, nutritional claims, or certifications. A project name is not evidence for those details.

## Copy rules for posters and gallery

These rules apply to printed posters, gallery headings, project cards, page details, download dialogs, badges and status messages. They are not optional style suggestions.

Use only content with a clear function: names, dates, menu information, quantities, prices, contact details and necessary interface labels. File formats, physical dimensions, selected-page counts, download status and usage terms are functional information. The approved slogan **Pilihan Cerdas Pecinta #Superfood** may be used exactly as written.

The owner's **29 November 2026** instructions override that slogan permission for **Maskot variants and Album only**. Omit the slogan, Instagram and WhatsApp from those posters. Shopee is also omitted from the four Maskot pages, while the preserved Album keeps it. Print **HUT Paroki Kosambi Baru** and use **All About Tempe** in place of **Daftar Menu**. Keep the remaining eight designs unchanged.

Do not add promotional filler or commentary about the composition, creative process, tools or production workflow. This excludes “Made for print,” “The same composition on every screen,” “Ten different directions,” “Browse projects. Find a design.” and “HTML · CSS · Made for A4.” Do not create replacement slogans, motivational lines or decorative claims to fill empty space. Use spacing, typography, artwork and material detail to complete the composition.

Keep maintainer explanations in this guide and provenance records, not in customer-facing poster copy or gallery prose. Metadata descriptions are not permission to introduce marketing sentences into the interface. Unless the user explicitly requests otherwise, keep gallery copy to functional labels and project facts.

## Brand and visual assets

The original logo and mascot are under `assets/brand/`. Preserve their proportions, wording, artwork and colors. Use proportional image sizing and an appropriate supplied variant. Do not redraw or retype the logo, stretch it, recolor it, or replace the mascot with an approximation.

All four Maskot pages and Album must each contain both original Sweet Times brand assets and `assets/brand/halal-indonesia-black.svg`. Keep the Halal Indonesia mark's proportions and outlined lettering intact. Its source and monochrome conversion are recorded separately in `docs/halal-logo.json`.

HTML and CSS remain the poster authoring system. Use JavaScript for shared content and rendering where useful. Finished bitmap assets, generated illustrations, textures, materials and layered depth are valid parts of those compositions. The user has explicitly authorized rich generated artwork where the theme calls for it. Keep menu text, prices, layout and controls editable as code rather than flattening the entire poster into a generated image.

Themed designs need finished visual assets when their concept depends on botanical detail, paper, sculpture or atmosphere. Simple colored blocks and generic decorations are not a substitute for the visual work those themes require. Compose the assets with deliberate hierarchy, cropping, light, shadow and whitespace so they support a readable menu. Distinct designs should differ in structure, typography and imagery, not just background color.

The current decorative asset set is under `assets/art/`:

- `botanical-cluster.png`
- `night-botanical.png`
- `peach-sculpture.png`
- `paper-texture.png`
- `botanical-engraving.png`
- `woven-paper.png`

These are generated decorative assets, not replacements for the original Sweet Times logo or mascot.

## Menu food imagery and provenance

For **Bazaar Dec 2026**, ten designs contain no menu food imagery. Brand logos, the mascot, botanical motifs and non-food decorative materials do not count as menu food images. **Etalase** and **Album** are the two food-image designs. Preserve this 10/2 split unless the user changes it.

Those two designs must depict the menu foods themselves. A bag, label, box or assortment of packaged tempe is not a substitute for food imagery. Show the relevant dish or food with enough detail to relate it to the menu entry, and keep the image secondary to legible names, portions and prices.

The user has authorized generating missing food images from menu descriptions. Generated images are permitted here; presenting them as documentary photographs of actual prepared products is not. Record their generated origin explicitly in `assetNote` and the project's asset provenance. Use neutral **Product images** language in the gallery rather than **Original photos** or **Actual product photos**.

The seven generated food assets are:

| Asset under `assets/products/` | Menu use | Source guidance |
| --- | --- | --- |
| `parade-tempe.png` | Earlier Paket Nasi Parade Tempe in Etalase | Rice with tempe katsu, tempe lada hitam and tempe kecombrang; preserved for the earlier menu |
| `tempeballen.png` | Tempeballen + Cheese Dip | Based on the menu description; include the cheese dip |
| `tempe-kwa.png` | Tempe-Kwa in Etalase | Based on the earlier supplied product description; not used in the corrected Album menu |
| `tempe-chips.png` | Tempe Chips | Generated using original Sweet Times chips appearance references |
| `tempe-higienis.png` | Both Tempe Higienis Reguler and Tempe Higienis GMO Free | Generated using original Sweet Times plain-tempe appearance references; the same asset serves both entries |
| `parade-tempe-event.png` | Corrected Paket Nasi Parade Tempe in Album | Rice with two tempe preparations: katsu and black-pepper tempe. The printed menu also lists the other selectable sides |
| `tempe-katsu-event.png` | Tempe Katsu in Album | Sliced tempe katsu with mentai sauce, illustrating one topping choice; BBQ and Balado remain in the printed options |

Keep the original five assets untouched for the preserved designs. The two event assets use separate filenames and the existing generated Parade Tempe image as a photography-style reference; they are not edits to the original five files.

Sharing the plain-tempe asset does not establish a visible difference between Reguler and GMO Free. Keep the menu names and prices distinct without inventing a visual distinction, new package, ingredient or claim.

Original Sweet Times photographs remain untouched under `assets/photos/` as appearance references. Preserve them and distinguish them from the generated files under `assets/products/`. When a generated image uses a reference, record both that it is generated and which reference informed its appearance. Do not rename generated assets or describe them in documentation as original company-profile photographs.

### Maskot page layouts (pages 1–4)

The four Maskot pages share the original logo, mascot, halal mark and artwork. Revised pages 1–2 have the same layout and differ only in the Mayo topping. Pages 3 and 4 preserve the two existing alternative layouts:

- **Maskot (page 1):** Revised classic full-width parchment menu, upright mascot, Katsu portion line and no footer note.
- **Maskot — Mayo (page 2):** Exact copy of revised page 1, with Saus mayo adjacent to Saus mentai.
- **Maskot — Sorotan (page 3):** Parade Tempe as the large left-hand column; Tempeballen and Katsu stacked in two smaller right-hand cards.
- **Maskot — Kartu (page 4):** Parade Tempe as a full-width feature, followed by side-by-side Tempeballen and Katsu cards.

The large **Sweet Times** and **HUT Paroki Kosambi Baru** display titles sit directly over the poster artwork, supported only by a borderless, feathered transparency gradient and subtle hairline text strokes/shadows—not a title card, background rectangle, or hard-edged container. The smaller `em-topic-lockup` retains a pale-sage label, green lettering, a fine border and a botanical ornament for **All About Tempe**. The black/white Halal Indonesia mark and original Sweet Times logo/mascot are unchanged. Shopee, Instagram and WhatsApp are absent from these four designs. The page-specific layouts and margin adjustments reside in `styles/maskot-layouts.css`. Do not propagate the latest menu revisions to Sorotan, Kartu, Album or pages 6–13.

## Printed text sizes

Judge text on the physical sheet, not at a comfortable screen zoom. The following are the minimum authored sizes for these A4 menus, including the margin-on version:

| Text | Minimum size |
| --- | ---: |
| Menu item names in Outfit | 14 pt |
| Menu item names in Cormorant Garamond | 17 pt |
| Descriptions, flavours, portions and bundle qualifiers | 11 pt |
| Bundle names | 11.5 pt |
| Contact details and the K price suffix | 10.5 pt |
| Dates, price notes and QR captions | 10 pt |
| Approved slogan | 11 pt |
| Small indices and other typeset labels | 9.5 pt |

These are project design limits, not a claim that every typeface at the same point size is equally readable. Check letter shape, weight, line spacing and contrast against the actual background. Cormorant Garamond needs larger item names than Outfit because its lowercase letters appear smaller. The original raster logo and mascot remain unchanged.

Keep supporting text at the same readable size in both margin states and keep all text at or above its minimum. Reallocate heading space, artwork, padding and columns as the chosen margin reduces the available area. Do not shrink supporting information, put text over busy imagery, or hide it to preserve a layout. Contact details may use two rows. Each flavour, portion and bundle qualifier must remain present.

The export step checks physical type sizes alongside clipping, price collisions, page dimensions and viewport independence. Every affected design still requires a visual review of both margin versions; passing a minimum-size check alone does not establish legibility.

## Image and font quality

For the four Maskot pages and Album, the dark Maskot chips panel and Album cover use ordinary alpha layers over their paper texture. Keep these layers free of `background-blend-mode`: Chromium's PDF export can omit its tint even when the browser and PNG look correct. Inspect the rendered PDFs in both margin modes as well as the PNGs before publishing.

A 300 DPI export does not add detail to a small bitmap source. Choose source assets with enough native pixels for their printed size; the width at native resolution is `pixel width / dpi × 25.4` millimeters. Inspect the new art and food assets at the sizes actually used in both margin versions. Avoid distorted proportions, soft oversized assets, accidental halos, repeated lossy recompression and cropping that changes the meaning of a dish. Keep originals and generated source assets available for later revisions.

Self-host production fonts in `assets/fonts/` and retain their license files. A production export must wait until its fonts and images are fully loaded. Do not rely on a system font silently standing in for a missing brand font or on a remote font service being available at export time. Third-party font and software permissions remain separate from the proprietary poster license; see [third-party notices](../THIRD_PARTY_NOTICES.md).

## Export contract

The build renders each project's supported margins from the original HTML/CSS artboards and applies its declared layout-check policy. For Bazaar, this means all eleven integer margins from 0 to 10 mm. Every A4 margin variant provides:

- A **210 × 297 mm PDF** rendered directly from HTML/CSS, preserving text and vector shapes where the browser supports them. Included decorative art, food images and raster logos retain their source resolution.
- A **2480 × 3508 px PNG at 300 DPI**. For Bazaar's final designs 1–2, the 0 and 4 mm PNG files are prebuilt. Other PNG downloads are rendered at that fixed pixel size from their full-quality vector PDF page in the browser. They are never enlarged gallery previews.
- A 1400 px WebP viewer preview and 600 px thumbnail, used only for browsing.

The thirteen-page collection produces **143 margin variants**. The 0 and 4 mm PDFs retain their direct file URLs. A separate nine-page PDF bundle for each design stores the custom margins in ascending order: **1, 2, 3, 5, 6, 7, 8, 9, 10 mm**. Use `BUNDLE_MARGIN_VALUES` and `bundlePageIndex()`; the PDF page index is not the margin value. The download module extracts the requested page, preserving exact physical dimensions and vector content. Printing all margins in one browser operation shares embedded fonts and images, keeping the site within its hosting budget without reducing artwork quality. The `none` and `print` per-page PDFs, final-design PNGs, and all-page PDFs retain their stable URLs.

Bazaar declares `pdfPackaging: 'deduplicated'`. The packaging pass deduplicates identical image resources within each existing PDF, preserving its direct or custom-bundle path, page order, geometry, text, and original encoded image data. It does not combine the whole Bazaar project into a larger download or recompress image pixels. Prebuilt PNG records and files are retained unchanged. File sizes and checksums in the manifest describe the optimized PDFs. This storage change does not alter any approved poster design or the supported download choices.

Halal Poster provides **66 margin variants**: six designs × eleven margins. The renderer first produces the same direct and custom PDFs as Bazaar. A packaging pass combines every design and margin into one project document at `exports/halal-poster/margins/all.pdf`, shares identical embedded image objects, and removes the redundant per-design, direct, and combined files. The stored order follows the registry's design order, with margins **0–10 mm in ascending order within each design**; the zero-based PDF index is `designIndex × 11 + marginMm`. This changes storage only: image bytes, vector content, text, page dimensions, and artwork remain intact. `pdfPackaging: 'project-margins'` tells the downloader and validator to use this **66-page** bundle, including for 0 and 4 mm. The manifest records its file details, design order, and margin values in `projectBundle`, while each selectable output records its exact `bundlePath` and `pageIndex`. Single-page PDFs are extracted, combined PDFs are assembled, and PNGs are rendered from the selected PDF pages. Its layout-check policy remains **0, 1, 5, 10 mm** only. The earlier per-design `all-margins` packaging remains supported for other opted-in projects.

For other formats, PNG width and height are `Math.round(millimeters × dpi / 25.4)`, and PDF dimensions match the project's physical size. **Christmas Tag** provides **108 variants**: 27 pages × four margins, exact **50 × 70 mm PDFs**, and **591 × 827 px PNGs at 300 DPI**. Every front and back design has direct PDFs at 0 and 2 mm and a custom PDF bundle containing **1 and 3 mm**, in that order. Use `getMarginConfig(project).bundleValues` and `bundlePageIndex(value, project)` for custom-margin extraction.

The merged tag project uses `pdfPackaging: 'deduplicated'` to remove repeated image resources within each direct, custom, or combined PDF while preserving encoded pixels, page geometry, vector content, and links. It retains small per-design downloads instead of requiring a 108-page project bundle. Existing back PDFs and prebuilt 0/2 mm PNGs keep their paths under `exports/christmas-tag/`; fronts use the same canonical directory and render their PNGs from selected PDF pages. The explicit `prebuiltPngPages` list contains the nine back IDs. Combined downloads follow registry order: eighteen fronts followed by nine backs. Individual filenames include the **Front** or **Back** name prefix. All four margins are exported, with layout checks limited to **0, 1, and 3 mm**.

Export manifest version 3 records direct files, preview files, bundle paths, custom page indices, validated margin values, and project input/render fingerprints. Downloaded PNGs carry their DPI in a PNG `pHYs` chunk. Downloads and ZIP archives always use the print resources, never the displayed preview, a scaled iframe, or a canvas sized from the user's screen.

A changed poster, font, asset, menu value, or margin rule requires regenerating its exports before publication. Keep the shipped gallery, export metadata, and actual files from the same build. Do not manually edit generated output to hide a source problem.

Deployment packaging omits the nine unused source/reference assets listed in `scripts/build.mjs`, saving space without altering rendered assets or print downloads. Originals remain tracked in the repository and are copied into local preview builds. If a future design uses an excluded asset, remove it from that exclusion set before publishing.

## Review before publishing

Review affected designs using their project's validation policy. Check menu or tag wording against its shared source, then inspect full-resolution previews and rendered PDFs for clipping, unintended line breaks, inaccurate copy, image distortion, missing fonts, and unreadable contrast. Confirm PDF page size and PNG dimensions. Automated text bounds do not detect decorative foliage behind letters; visual review is still required.

Review copy on both the posters and the gallery against the functional-copy rule. Check that the landing page contains project cards only, that individual pages appear within projects, and that generated food imagery has accurate provenance.

In the gallery, verify opening a project, changing pages, changing margins, and downloading one page, a selected group, and all pages. For PDF selections of more than one page, verify both one combined PDF and a ZIP containing one PDF per page. Check PNG ZIPs, filename ordering, and selected-page order. Confirm exports are identical regardless of display zoom or screen size.

Commit source changes and publish through the repository's Pages workflow. See the [README](../README.md) for installation, build, and local viewing commands.

For measured workflow timings, archive choices, unchanged-output reuse, and the distinction between local work and GitHub's deployment time, see [Publishing performance](workflow-performance.md). Preserve the required validation and print quality when changing the publishing workflow.


Royal New Year: pages 7–9 use `posters/christmas-tag-front/royal-new-year.mjs` and `styles/christmas-tag-royal.css`. Shared SVG fireworks and ribbons contain no baked lettering. Keep the upper-left punch area clear. All nine priority fronts clip ornaments to the artwork bounds, not to the decorative frame. Royal New Year renders the existing frame behind its vector ornaments and extends the side and lower motifs outward. Gilded Noel uses local cropped layers of the existing JPEG to extend the tree, gifts, ribbon and holly; do not replace the source raster or zoom the full composition. The frame remains visible through the clear central section. Review colored edge pixels and white physical margins at 0, 1 and 3 mm. Preserve actual brand assets and the existing To/From and contact copy. Inspect all three new pages at 0, 1 and 3 mm before merging.
