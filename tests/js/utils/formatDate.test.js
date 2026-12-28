import { describe, it, expect } from 'vitest';
import formatDate, { formatDateTime, shortDate, yearOf } from '../../../resources/js/Utils/formatDate';

describe('formatDate', () => {
    it('reads date-only values as that calendar day', () => {
        expect(formatDate('2026-10-01')).toBe('1 Oct 2026');
        expect(formatDate('2026-10-01T00:00:00.000000Z')).toBe('1 Oct 2026');
        expect(shortDate('2026-10-20T00:00:00.000000Z')).toBe('20 Oct');
        expect(yearOf('2026-10-20')).toBe('2026');
    });

    it('leaves empty and unreadable values alone', () => {
        expect(formatDate(null)).toBeNull();
        expect(formatDate('')).toBeNull();
        expect(formatDateTime(null)).toBeNull();
        expect(formatDateTime('2026-10-01T14:05:00')).toBe('1 Oct 2026, 14:05');
        expect(formatDate('soon')).toBe('soon');
    });
});
