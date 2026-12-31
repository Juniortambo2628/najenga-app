import formatDate from '@/Utils/formatDate';

const SUGGESTION_ICONS = { flight: 'fa-plane-departure', meeting: 'fa-people-group', quote: 'fa-file-signature', invoice: 'fa-file-invoice-dollar', deadline: 'fa-hourglass-half' };

/** What the file asks of people — a flight, a quotation's last day — to add or let go. */
export default function SuggestedToDos({ suggestions, onAdd, onDismiss, isPending }) {
    return (
        <div>
            <p className="text-sm text-gray-400">Found in this file. They also wait under To-dos → Suggested.</p>
            <ul className="mt-2 space-y-2">
                {suggestions.map((s) => (
                    <li key={s.id} className="flex items-start gap-3 rounded-lg border border-contrast/10 bg-contrast/5 p-3">
                        <i aria-hidden="true" className={`fas ${SUGGESTION_ICONS[s.kind] || 'fa-list-check'} text-amber-300 mt-0.5`}></i>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm text-ink">{s.title}</p>
                            {s.due_on && <p className="text-xs text-gray-400">{formatDate(s.due_on)}{s.due_time ? ` · ${s.due_time.slice(0, 5)}` : ''}</p>}
                        </div>
                        {s.settled ? (
                            <span className="text-xs text-gray-400">{s.settled === 'add' ? 'Added' : 'Dismissed'}</span>
                        ) : (
                            <div className="flex gap-1">
                                <button type="button" onClick={() => onAdd(s)} disabled={isPending(s.id)} className="rounded-lg px-2 py-1 text-xs font-medium text-ink bg-contrast/10 hover:bg-contrast/20 transition disabled:opacity-50">
                                    {s.as_event && s.due_on ? 'Add to calendar' : 'Add'}
                                </button>
                                <button type="button" onClick={() => onDismiss(s)} disabled={isPending(s.id)} aria-label={`Dismiss "${s.title}"`} className="rounded-lg px-2 py-1 text-xs text-gray-400 hover:text-ink hover:bg-contrast/10 transition disabled:opacity-50">
                                    <i aria-hidden="true" className="fas fa-times"></i>
                                </button>
                            </div>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}
