# Third-party notices

The proprietary [Sweet Times license](LICENSE) applies to Sweet Times' original materials. It does not replace or restrict the licenses of the independent components below. Their authors retain their copyrights and their licenses continue to govern those components.

Exact installed JavaScript versions are pinned in `package-lock.json`. Font license files accompany the self-hosted fonts. Retain those files and upstream notices when rebuilding or distributing an authorized copy of the site.

## Fonts shipped with the site

| Typeface | Local font file | License | Upstream license and source |
| --- | --- | --- | --- |
| Outfit | `assets/fonts/outfit.woff2` | SIL Open Font License 1.1 | [Google Fonts / Outfit](https://github.com/google/fonts/tree/main/ofl/outfit) |
| Fraunces | `assets/fonts/fraunces.woff2` | SIL Open Font License 1.1 | [Google Fonts / Fraunces](https://github.com/google/fonts/tree/main/ofl/fraunces) |
| Cormorant Garamond | `assets/fonts/cormorant-garamond.woff2` | SIL Open Font License 1.1 | [Google Fonts / Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) |
| Barlow Condensed | `assets/fonts/barlow-condensed.woff2` | SIL Open Font License 1.1 | [Google Fonts / Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed) |

The full licenses are stored beside the fonts as `outfit-OFL.txt`, `fraunces-OFL.txt`, `cormorant-garamond-OFL.txt`, and `barlow-condensed-OFL.txt`. The font licenses apply to the font software. They do not grant permission to reuse Sweet Times' poster layouts, logos, mascots, or photographs. Preserve the font copyright statements, license text, and any reserved-font-name conditions when changing the fonts.

## Browser libraries

The build copies these libraries and their license notices into the generated site's `vendor/` directory. The gallery uses them locally; downloads do not require a public CDN.

| Component | Version | License | Purpose | Upstream |
| --- | --- | --- | --- | --- |
| pdf-lib | 1.17.1 | MIT | Combining selected PDF pages while retaining page content | [Hopding/pdf-lib](https://github.com/Hopding/pdf-lib) |
| fflate | 0.8.3 | MIT | Packaging selected original files as ZIP downloads | [101arrowz/fflate](https://github.com/101arrowz/fflate) |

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

Chromium, sharp's native libraries, Node.js, npm packages, and GitHub Actions have their own applicable notices. They are not relicensed as Sweet Times materials. This table names the project's direct build dependencies; the installed packages contain their complete dependency notices.

## Brand asset provenance

The logos and mascots in `assets/brand/` were supplied by Sweet Times for this project. Their inclusion does not grant a public reuse license.

The photographs in `assets/photos/` were extracted without modification from the embedded images in Sweet Times' own [company profile](https://github.com/stsweettimes/links/blob/main/assets/docs/Sweet%20Times%20Company%20Profile.pdf), from the [`stsweettimes/links`](https://github.com/stsweettimes/links) repository at commit `e7058de762a0ec598297140c2b525b3da56562ce`:

| Photograph | Source page | Original dimensions |
| --- | --- | --- |
| `tempe-chips.jpeg` | 9 | 1118 × 745 px |
| `tempe-higienis-assortment.jpeg` | 6 | 1275 × 850 px |

These are original brand photographs used for the authorized Sweet Times poster project. Public availability of the source PDF does not make the photographs stock assets or grant others a general reuse license.

Contact and brand reference provenance is recorded in `docs/brand-sources.json`. The brand's [official links](https://stsweettimes.github.io/links/) establish the current contact destinations. Bazaar menu prices are based on the user's approved menu, not inferred from marketplace listings.
