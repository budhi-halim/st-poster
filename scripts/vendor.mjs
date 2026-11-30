import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './export-contract.mjs';

// Browser downloads run offline from these pinned, locally served distributions.
export async function vendorLibraries() {
  const out = path.join(ROOT, 'vendor');
  await mkdir(path.join(out, 'licenses'), { recursive: true });
  const copies = [
    ['pdf-lib/dist/pdf-lib.min.js', 'pdf-lib.min.js'],
    ['fflate/umd/index.js', 'fflate.min.js'],
    ['pdf-lib/LICENSE.md', 'licenses/pdf-lib.txt'],
    ['fflate/LICENSE', 'licenses/fflate.txt'],
    ['@pdf-lib/standard-fonts/LICENSE.md', 'licenses/pdf-lib-standard-fonts.txt'],
    ['@pdf-lib/upng/LICENSE', 'licenses/pdf-lib-upng.txt'],
    ['pako/LICENSE', 'licenses/pako.txt'],
    ['tslib/LICENSE.txt', 'licenses/tslib.txt'],
    ['tslib/CopyrightNotice.txt', 'licenses/tslib-copyright.txt'],
  ];
  for (const [source, target] of copies) {
    await cp(path.join(ROOT, 'node_modules', source), path.join(out, target));
  }
  await mkdir(path.join(out, 'pdfjs'), { recursive: true });
  for (const name of ['pdf.mjs', 'pdf.worker.mjs']) {
    await cp(path.join(ROOT, 'node_modules/pdfjs-dist/legacy/build', name), path.join(out, 'pdfjs', name));
  }
  for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
    await cp(path.join(ROOT, 'node_modules/pdfjs-dist', name), path.join(out, 'pdfjs', name), { recursive: true });
  }
  await cp(path.join(ROOT, 'node_modules/pdfjs-dist/LICENSE'), path.join(out, 'licenses/pdfjs.txt'));
  const versions = {};
  for (const name of ['pdf-lib', 'fflate', '@pdf-lib/standard-fonts', '@pdf-lib/upng', 'pako', 'tslib', 'pdfjs-dist']) {
    const metadata = JSON.parse(await readFile(path.join(ROOT, 'node_modules', name, 'package.json'), 'utf8'));
    versions[name] = { version: metadata.version, license: metadata.license };
  }
  await writeFile(path.join(out, 'versions.json'), JSON.stringify(versions, null, 2) + '\n');
}
