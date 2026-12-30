import { AdminSummaryCards } from '@okjt/dashboard';

/**
 * A page's figures, beside its title: the kit's plain large numbers.
 * cards: [{ label, value, hint? (on hover), onClick?, active? }].
 */
export default function SummaryCards(props) {
    return <AdminSummaryCards variant="stats" {...props} />;
}

/**
 * The figures as cards with a small chart under each, for the pages that are
 * about the figures (Dashboard, Overview): DashboardPage's `figures`. One of
 * them has `contrast`, the light card, for what to see first.
 * cards: also { trend, goodWhen, format, chart: { values, labels, kind } }.
 */
export function ChartCards(props) {
    return <AdminSummaryCards variant="plain" countUp {...props} />;
}
