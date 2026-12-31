import { NotificationsBell } from '@okjt/dashboard';
import { formatDateTime } from '@/Utils/formatDate';

const ICONS = {
    comment: 'fa-comment',
    mention: 'fa-comment',
    report: 'fa-newspaper',
    reminder: 'fa-clock',
    event: 'fa-calendar-alt',
    task: 'fa-list-check',
    receipt: 'fa-receipt',
};

/** One of the server's notifications, as the kit's panel shows it. */
export function forPanel({ id, data = {}, read_at, created_at }) {
    let link = null;
    if (data.action_url) {
        const url = new URL(data.action_url, window.location.origin);
        link = `${url.pathname}${url.search}${url.hash}`;
    }
    return {
        id,
        title: data.title || data.body,
        message: data.title ? data.body : undefined,
        link,
        icon: ICONS[data.type] ?? 'fa-thumbtack',
        avatar: data.user_avatar,
        read_at,
        created_at,
        time: formatDateTime(created_at),
    };
}

/**
 * The header's notifications: the OKJT kit's bell and panel (kit 0.72), with
 * Najenga's icon. One opens the page it is about. The server answers with
 * unread notifications only; one marked read leaves the list.
 */
export default function NotificationsDropdown() {
    return (
        <NotificationsBell
            listPath="/notifications"
            markOnePath="/notifications/:id/read"
            markAllPath="/notifications/read-all"
            map={forPanel}
            renderButton={(bell) => <BellButton {...bell} />}
        />
    );
}

function BellButton({ open, toggle, unreadCount }) {
    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            aria-expanded={open}
            className="relative rounded-full p-2 text-gray-400 transition hover:bg-contrast/10 hover:text-ink"
        >
            <i aria-hidden="true" className="fas fa-bell text-xl" />
            {unreadCount > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-gray-900 bg-red-500" />}
        </button>
    );
}
