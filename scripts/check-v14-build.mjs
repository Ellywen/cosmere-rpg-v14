// Run from the repository root after compiling the system and all packs.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const manifest = read('build/system.json');
assert.deepEqual(manifest, read('src/system.json'), 'Stale manifest in build/');
assert.equal(manifest.id, 'cosmere-rpg');
assert.equal(manifest.version, read('package.json').version);
assert.equal(manifest.compatibility.minimum, '14');
assert.equal(manifest.compatibility.maximum, '14');
assert.ok(
    !manifest.download && !manifest.manifest,
    'Local builds should not auto-update from another release.',
);
function checkFile(path) {
    const stat = statSync(join('build', path));
    assert.ok(stat.isFile() && stat.size, 'Missing or empty file ' + path);
}
for (const path of [
    ...manifest.esmodules,
    ...manifest.styles,
    ...manifest.languages.map((lang) => lang.path),
    'templates/general/context-menu.hbs',
    'templates/general/ownership-visibility-menu.hbs',
    'templates/item/talent-tree/components/prerequisite-item-list.hbs',
    manifest.background.replace('systems/' + manifest.id + '/', ''),
])
    checkFile(path);
for (const file of manifest.esmodules)
    execFileSync(process.execPath, ['--check', join('build', file)]);
for (const pack of manifest.packs) {
    const current = join(pack.path, 'CURRENT');
    checkFile(current);
    const filename = readFileSync(join('build', current), 'utf8').trim();
    assert.match(filename, /^MANIFEST-\d+$/);
    checkFile(join(pack.path, filename));
}
console.log(
    'Verified local system files and ' +
        manifest.packs.length +
        ' compiled pack manifests.',
);
