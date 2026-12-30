import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SystemHealth from '@/Pages/SystemHealth';
import { PRIVATE_PAGES, reportErrors } from '../../../frontend/src/errorReports';

vi.mock('@/Layouts/AuthenticatedLayout', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('@inertiajs/react', () => ({ Head: () => null, router: { reload: vi.fn() }, usePage: () => ({ component: 'SystemHealth', props: {} }) }));
vi.mock('@/Components/DashboardPage', () => ({ default: ({ children, card }) => <div>{card.description}{children}</div> }));

describe('System Health', () => {
    it('says how each check stands, in words', () => {
        render(<SystemHealth report={{ timestamp: '2026-12-30T12:00:00Z', checks: {
            database: { label: 'Database', status: 'ok', message: 'Connected' },
            backups: { label: 'Backups', status: 'error', message: 'The last scheduled backup was made 2 days ago' },
        } }} />);
        expect(screen.getByText('Working')).toBeTruthy();
        expect(screen.getByText('Not Working')).toBeTruthy();
        expect(screen.getByText('The last scheduled backup was made 2 days ago')).toBeTruthy();
    });
});

describe('error reports', () => {
    it('never come from a page an emailed link opens', () => {
        const skipped = (path) => PRIVATE_PAGES.some((re) => re.test(path));
        ['/reset-password/secret', '/verify-email/1/hash', '/invitations/3/accept'].forEach((p) => expect(skipped(p)).toBe(true));
        ['/', '/expenses', '/projects/3'].forEach((p) => expect(skipped(p)).toBe(false));
    });

    it('go to our own server', () => {
        let onError;
        const sendBeacon = vi.fn(() => true);
        reportErrors({ win: {
            location: { pathname: '/expenses', origin: 'https://x.test', href: 'https://x.test/expenses' },
            navigator: { sendBeacon },
            addEventListener: (name, fn) => { if (name === 'error') onError = fn; },
        } });
        onError({ message: 'x is undefined' });
        expect(sendBeacon.mock.calls.map(([url]) => url)).toEqual(['/client-errors']);
    });
});
