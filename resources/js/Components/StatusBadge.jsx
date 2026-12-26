import { Badge } from '@okjt/ui';

const TONES = {
    completed: 'ok',
    active: 'info',
    planning: 'wait',
    pending: 'wait',
    on_hold: 'wait',
    delayed: 'risk',
    cancelled: 'risk',
    rejected: 'risk',
    paid: 'ok',
    approved: 'ok',
    verified: 'ok',
    auto_verified: 'info',
};

export function formatStatus(status) {
    return status
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Najenga's statuses on the kit's badge: the words, with a short line in the status's colour. */
export default function StatusBadge({ status }) {
    return <Badge tone={TONES[status]}>{formatStatus(status)}</Badge>;
}
