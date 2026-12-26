import { AdminSummaryCards } from '@okjt/dashboard';

/**
 * A page's figures, beside its title: the kit's plain large numbers.
 * cards: [{ label, value, hint? (on hover), onClick?, active? }].
 */
export default function SummaryCards(props) {
    return <AdminSummaryCards variant="stats" {...props} />;
}
