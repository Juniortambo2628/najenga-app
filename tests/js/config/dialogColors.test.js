import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../../../resources/js');
const files = (dir) => readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(jsx|js)$/.test(name) ? [path] : [];
});

// Not in the dashboard, or drawn on a photo: these keep their own whites.
const OWN = /Pages\/Auth\/|Pages\/Errors\.jsx|Layouts\/GuestLayout\.jsx|Components\/ImageAnnotator\.jsx/;

describe('dialogs are white with dark words (kit 0.56)', () => {
    it("writes the dashboard's whites as the theme's names, which turn dark inside a dialog", () => {
        const wrong = files(root)
            .filter((path) => !OWN.test(path))
            .filter((path) => /\b(?:text|bg|border|divide|ring)-white\//.test(readFileSync(path, 'utf8')))
            .map((path) => path.slice(root.length + 1));

        expect(wrong).toEqual([]);
    });

    it('turns the pale greys and status colours dark inside a dialog', () => {
        const css = readFileSync(resolve(root, '../../frontend/src/najenga/najenga.css'), 'utf8');
        const block = css.match(/\.admin-theme \.okjt-dialog \{([^}]*)\}/)[1];

        for (const name of ['gray', 'red', 'amber', 'emerald', 'green', 'blue']) {
            for (const step of [200, 300, 400]) expect(block).toContain(`--color-${name}-${step}:`);
        }
        expect(css).toContain('.admin-theme .okjt-dialog select.appearance-none { background-image:');
    });
});
