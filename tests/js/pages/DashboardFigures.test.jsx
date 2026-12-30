import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { runningTotals } from '../../../resources/js/Pages/Dashboard';
import BudgetBar from '../../../resources/js/Components/BudgetBar';

describe('the dashboard’s figures', () => {
    it('works the total after each month back from today’s', () => {
        expect(runningTotals(1000, [100, 0, 300])).toEqual([700, 700, 1000]);
        expect(runningTotals(5, [])).toEqual([]);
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
