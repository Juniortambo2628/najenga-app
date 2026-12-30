import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({ component: 'Dashboard', props: { auth: { projects: [] } } }),
    Head: () => null,
    Link: ({ href, children, ...rest }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock('../../../resources/js/Layouts/AuthenticatedLayout', () => ({ default: ({ children }) => children }));

import Dashboard, { runningTotals } from '../../../resources/js/Pages/Dashboard';
import BudgetBar from '../../../resources/js/Components/BudgetBar';

describe('the dashboard’s figures', () => {
    it('works the total after each month back from today’s', () => {
        expect(runningTotals(1000, [100, 0, 300])).toEqual([700, 700, 1000]);
        expect(runningTotals(5, [])).toEqual([]);
    });
});

describe('the dashboard’s card', () => {
    it('shows one part at a time', () => {
        vi.stubGlobal('route', (name) => `/${name}`);
        render(<Dashboard auth={{ user: { name: 'Wanjiku' } }} recentExpenses={[{ id: 1, title: 'CEMENT', project_name: 'Kitengela site', amount: 32000 }]} />);
        expect(screen.getByText('Upload photos')).toBeInTheDocument();
        expect(screen.queryByText('Cement')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('radio', { name: 'Recent Expenses' }));
        expect(screen.getByText('Cement')).toBeInTheDocument();
        expect(screen.queryByText('Upload photos')).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'All expenses' })).toHaveAttribute('href', '/expenses');
        vi.unstubAllGlobals();
    });
});

describe('BudgetBar', () => {
    it('says what is spent and left', () => {
        render(<BudgetBar spent={250} budget={1000} currency="KES" label="Kitchen" />);
        expect(screen.getByRole('img', { name: /Budget used for Kitchen: Spent .*250.*, Left .*750/ })).toBeInTheDocument();
        expect(screen.getByText('25%')).toBeInTheDocument();
    });

    it('is empty without a budget', () => {
        const { container } = render(<BudgetBar spent={250} budget={null} currency="KES" label="Kitchen" />);
        expect(screen.getByText(/no budget set/)).toBeInTheDocument();
        expect(container.querySelectorAll('[style*="width"]')).toHaveLength(0);
    });
});
