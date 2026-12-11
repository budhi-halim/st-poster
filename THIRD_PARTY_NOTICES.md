# Third-party notices

The proprietary [Sweet Times license](LICENSE) applies to Sweet Times' original materials. It does not replace or restrict the licenses of the independent components below. Their authors retain their copyrights and their licenses continue to govern those components.

Exact installed JavaScript versions are pinned in `package-lock.json`. Font license files accompany the self-hosted fonts. Retain those files and upstream notices when rebuilding or distributing an authorized copy of the site.

## Fonts shipped with the site

| Typeface | Local font file | License | Upstream license and source |
| --- | --- | --- | --- |
| Outfit | `assets/fonts/outfit.woff2` | SIL Open Font License 1.1 | [Google Fonts / Outfit](https://github.com/google/fonts/tree/main/ofl/outfit) |
| Fraunces | `assets/fonts/fraunces.woff2` | SIL Open Font License 1.1 | [Google Fonts / Fraunces](https://github.com/google/fonts/tree/main/ofl/fraunces) |
| Cormorant Garamond | `assets/fonts/cormorant-garamond.woff2`, `assets/fonts/cormorant-garamond-italic.woff2` | SIL Open Font License 1.1 | [Google Fonts / Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) |
| Barlow Condensed | `assets/fonts/barlow-condensed.woff2` | SIL Open Font License 1.1 | [Google Fonts / Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed) |
| Great Vibes | `assets/fonts/great-vibes-regular.ttf` | SIL Open Font License 1.1 | [Google Fonts / Great Vibes](https://github.com/google/fonts/tree/main/ofl/greatvibes) |
| Playlist Script | `assets/fonts/playlist-script-brand.otf` | Original font-owner terms (not OFL) | [Existing Sweet Times links font](https://github.com/stsweettimes/links/blob/main/assets/fonts/Playlist%20Script.otf) |

The OFL licenses are stored beside the OFL fonts as `outfit-OFL.txt`, `fraunces-OFL.txt`, `cormorant-garamond-OFL.txt`, `barlow-condensed-OFL.txt`, and `great-vibes-OFL.txt`. Playlist Script was already hosted on Sweet Times' official links site, and is reused here only for the compact brand name. It is not claimed to be OFL or generally redistributable; original font-owner restrictions remain applicable. The font licenses apply to the font software. They do not grant permission to reuse Sweet Times' poster layouts, logos, mascots, or photographs. Preserve the font copyright statements, license text, and any reserved-font-name conditions when changing the fonts.

## Browser libraries

The build copies these libraries and their license notices into the generated site's `vendor/` directory. The gallery uses them locally; downloads do not require a public CDN.

| Component | Version | License | Purpose | Upstream |
| --- | --- | --- | --- | --- |
| pdf-lib | 1.17.1 | MIT | Combining selected PDF pages while retaining page content | [Hopding/pdf-lib](https://github.com/Hopding/pdf-lib) |
| fflate | 0.8.3 | MIT | Packaging selected original files as ZIP downloads | [101arrowz/fflate](https://github.com/101arrowz/fflate) |
| PDF.js | 6.5.438 | Apache License 2.0 | Rendering exact print PDFs as full-resolution PNG downloads; loaded only when needed | [mozilla/pdf.js](https://github.com/mozilla/pdf.js) |

The pdf-lib distribution also includes the following dependencies. Their corresponding notices are copied to `vendor/licenses/` in the build:

| Component | Version | License | Upstream |
| --- | --- | --- | --- |
| @pdf-lib/standard-fonts | 1.0.0 | MIT | [Hopding/standard-fonts](https://github.com/Hopding/standard-fonts) |
| @pdf-lib/upng | 1.0.1 | MIT | [Hopding/upng](https://github.com/Hopding/upng) |
| pako | 1.0.11 | MIT and Zlib | [nodeca/pako](https://github.com/nodeca/pako) |
| tslib | 1.14.1 | BSD Zero Clause | [microsoft/tslib](https://github.com/microsoft/tslib) |

## Build tools

These tools run locally or in GitHub Actions. Their licenses apply to the tools and their dependencies, independently of the generated Sweet Times designs.

| Component | Version | License | Purpose | Upstream |
| --- | --- | --- | --- | --- |
| Playwright | 1.62.1 | Apache License 2.0 | Chromium rendering and export checks | [microsoft/playwright](https://github.com/microsoft/playwright) |
| sharp | 0.35.5 | Apache License 2.0 | PNG metadata, dimensions, and thumbnail processing | [lovell/sharp](https://github.com/lovell/sharp) |
| Happy DOM | 21.0.4 | MIT | Viewer navigation and state regression tests | [capricorn86/happy-dom](https://github.com/capricorn86/happy-dom) |

Chromium, sharp's native libraries, Node.js, npm packages, and GitHub Actions have their own applicable notices. They are not relicensed as Sweet Times materials. This table names the project's direct build dependencies; the installed packages contain their complete dependency notices.

## Brand asset provenance

The Sweet Times logos and mascots in `assets/brand/` were supplied by Sweet Times for this project. Their inclusion does not grant a public reuse license. The separate Halal Indonesia mark is documented below.

The photographs in `assets/photos/` were extracted without modification from the embedded images in Sweet Times' own [company profile](https://github.com/stsweettimes/links/blob/main/assets/docs/Sweet%20Times%20Company%20Profile.pdf), from the [`stsweettimes/links`](https://github.com/stsweettimes/links) repository at commit `e7058de762a0ec598297140c2b525b3da56562ce`:

| Photograph | Source page | Original dimensions |
| --- | --- | --- |
| `tempe-chips.jpeg` | 9 | 1118 × 745 px |
| `tempe-higienis-assortment.jpeg` | 6 | 1275 × 850 px |

These original brand photographs are retained as appearance references for the generated chips and plain-tempe visuals. Public availability of the source PDF does not make the photographs stock assets or grant others a general reuse license.

Contact and brand reference provenance is recorded in `docs/brand-sources.json`. The brand's [official links](https://stsweettimes.github.io/links/) establish the current contact destinations. Bazaar menu prices are based on the user's approved menu, not inferred from marketplace listings.

## Halal Indonesia logo

`assets/brand/halal-indonesia-black.svg` uses the existing outlined vector geometry from [Halal Indonesia.svg on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Halal_Indonesia.svg), attributed there to the Halal Product Guarantee Agency, Ministry of Religion (Indonesia), with `halal.go.id` listed as its source. The Commons file was uploaded by Alex Neman on 22 August 2022 and is recorded there under PD-textlogo and PD Indonesian Government.

The user supplied a screenshot of this vertical Halal Indonesia logo as the visual reference. The symbol, lettering, transforms and proportions are preserved from the existing vector file. Its single colour was changed to solid black, with a transparent background; editor metadata and unused style classes were removed. The asset contains vector outlines rather than raster imagery or live font text. It was not generated or redrawn by AI.

The [official BPJPH logo-usage document](https://cmsbl.halal.go.id/uploads/Keputusan_Kepala_Badan_No_145_Tahun_2022_Tentang_Penggunaan_Logo_Halal_Dan_Label_Halal_Pada_Produk_Yang_Telah_Memperoleh_Sertifikat_Halal_dc508db296.pdf) is retained as a primary reference link. Source URLs, transformation details and file hashes are recorded in [halal-logo.json](docs/halal-logo.json). This official mark is separate from Sweet Times' proprietary artwork.

## Contact icons

The WhatsApp, Instagram and Shopee vector paths come from [Simple Icons](https://github.com/simple-icons/simple-icons). Their original SVG files and the upstream CC0 1.0 Universal license are retained in `assets/icons/`. `posters/icons.mjs` embeds the same paths in the posters so they print as vectors and inherit the composition's ink color. The respective brand owners retain their trademarks.

The QR graphic in `assets/icons/contact-qr.svg` encodes `https://stsweettimes.github.io/links/`. It was generated from that URL; it is not an image-generation output.

## Generated artwork and food visuals

The six decorative PNGs in `assets/art/` were generated for this project with the built-in image-generation tool. Full prompts are in [generated-art.json](docs/generated-art.json).

The six Christmas tag backgrounds in `assets/christmas-tag/` were generated as text-free illustrations. The first uses the user's Christmas tag photograph as its botanical composition reference. Prompts, reference details, encoding settings, and output hashes are recorded in [generated-christmas-tag.json](docs/generated-christmas-tag.json). All tag wording is separately typeset; the italic Cormorant Garamond font is a Latin WOFF2 subset of the upstream italic variable font under the accompanying SIL Open Font License.

The seven food PNGs in `assets/products/` were generated under the user's instruction to create missing menu imagery. The Parade Tempe, Tempeballen and Tempe-Kwa visuals use the approved menu descriptions. Chips and plain tempe use the original Sweet Times photographs above as appearance references. They are generated illustrations in a photographic style, not documentary photographs of finished Sweet Times servings. The same plain-tempe image is used for Reguler and GMO Free, without inventing a visible distinction.

Full prompts, reference details and file hashes are recorded in [generated-products.json](docs/generated-products.json). Original logos and mascots remain unchanged. The proprietary license applies to rights held by Sweet Times to the extent protected by applicable law; it does not assert ownership of third-party marks or unprotectable material.
