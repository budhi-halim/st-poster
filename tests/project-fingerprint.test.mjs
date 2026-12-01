import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { projectInputFingerprint } from '../scripts/project-fingerprint.mjs';

test('export reuse notices changed print assets and copy, but ignores unrelated project files', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'poster-fingerprint-test-'));
  const project = {id:'test',title:'Test',format:{widthMm:50,heightMm:70,marginMm:2,dpi:300},
    margins:{defaultMm:2,maxMm:3},stylesheets:['styles/tag.css'],pages:[{id:'one',name:'One'}]};
  try {
    await mkdir(path.join(directory, 'styles'));
    await mkdir(path.join(directory, 'assets'));
    await writeFile(path.join(directory, 'styles/posters.css'), '.sheet{color:black}');
    await writeFile(path.join(directory, 'styles/tag.css'), '@import "detail.css";');
    await writeFile(path.join(directory, 'styles/detail.css'), '.tag{background:url(../assets/art.svg)}');
    await writeFile(path.join(directory, 'assets/art.svg'), '<svg>first</svg>');
    const render = () => '<p>Approved copy</p>';
    const original = await projectInputFingerprint(project, directory, render);
    await writeFile(path.join(directory, 'assets/unrelated.svg'), '<svg>another project</svg>');
    assert.equal(await projectInputFingerprint(project, directory, render), original);
    await writeFile(path.join(directory, 'assets/art.svg'), '<svg>changed</svg>');
    assert.notEqual(await projectInputFingerprint(project, directory, render), original);
    await writeFile(path.join(directory, 'assets/art.svg'), '<svg>first</svg>');
    assert.notEqual(await projectInputFingerprint(project, directory, () => '<p>Changed copy</p>'), original);
  } finally { await rm(directory, {recursive:true,force:true}); }
});
