import { existsSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BG, FEATURE_GROUPS, photoUrl } from '../../../frontend/src/content/marketing';

const FOLDER = [resolve(process.cwd(), 'public'), resolve(process.cwd(), '../public')].find((dir) => existsSync(dir + BG)) + BG;

describe('the public pages’ photos', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('have a smaller copy for phones, and none is heavier than 400 KB', () => {
        const photos = readdirSync(FOLDER).filter((name) => /^pexels-.*\d\.webp$/.test(name));
        expect(photos.length).toBeGreaterThan(10);
        for (const name of photos) {
            const small = `${FOLDER}/${name.replace('.webp', '-sm.webp')}`;
            expect(existsSync(small), small).toBe(true);
            expect(statSync(`${FOLDER}/${name}`).size).toBeLessThan(400 * 1024);
            expect(statSync(small).size).toBeLessThan(220 * 1024);
        }
    });

    it('are the small ones on a phone, and the full ones on a laptop', () => {
        const { image } = FEATURE_GROUPS[0];
        vi.stubGlobal('matchMedia', () => ({ matches: false }));
        expect(photoUrl(image)).toBe(image);
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        expect(photoUrl(image)).toBe(image.replace('.webp', '-sm.webp'));
        expect(photoUrl('/marketing/expenses.webp')).toBe('/marketing/expenses.webp');
    });
});
