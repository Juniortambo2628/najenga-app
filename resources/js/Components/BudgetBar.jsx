import { Meter } from '@okjt/ui';
import { formatCurrency } from '@/Config/currencies';

/** Spent as a share of the budget (0 when there's no budget), and whether it's over. */
export function budgetUse({ spent, budget }) {
    if (!budget) return { percent: 0, over: false };
    const percent = Math.round((spent / budget) * 100);
    return { percent, over: percent > 100 };
}

/**
 * Spending against a budget: "KES 1,200 of KES 5,000", the share, and a bar
 * that turns red when it's over. A project's (Overview) or a zone's.
 *
 * @param {number}  spent
 * @param {number}  [budget]   - none: "no budget set"
 * @param {string}  [currency]
 * @param {string}  label      - What it's the budget of, for the bar's name
 */
export default function BudgetBar({ spent, budget, currency, label }) {
    const { percent, over } = budgetUse({ spent, budget });
    return (
        <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
                <span className="text-ink/60">
                    {formatCurrency(spent, currency)} of {budget ? formatCurrency(budget, currency) : 'no budget set'}
                </span>
                {budget > 0 && <span className={over ? 'font-semibold text-rose-300' : 'text-ink/50'}>{percent}%</span>}
            </div>
            <Meter
                label={`Budget used for ${label}`}
                total={budget || 0}
                rest="Left"
                // No budget: nothing to fill.
                parts={budget ? [{ label: 'Spent', value: spent, tone: over ? 'risk' : undefined }] : []}
                format={(n) => formatCurrency(n, currency)}
                legend={false}
            />
        </div>
    );
}
