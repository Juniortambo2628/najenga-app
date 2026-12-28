const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00(?:\.0+)?Z$)/;

/**
 * A date for people to read: "20 Oct 2026" (or as `options` say).
 *
 * Date-only values ("2026-10-20", or Laravel's date cast "2026-10-20T00:00:00.000000Z")
 * are read as that calendar day wherever the reader is, so they never slip to
 * the day before. Anything else is a moment, shown in the reader's time zone.
 *
 * @returns {string|null} null for no date; the value as given when it isn't a date
 */
export default function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
    if (!value) return null;
    const day = String(value).match(DATE_ONLY);
    const date = day ? new Date(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]))) : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString('en-GB', day ? { ...options, timeZone: 'UTC' } : options);
}

/** "20 Oct": for summary cards, with the year in the hint. */
export const shortDate = (value) => formatDate(value, { day: 'numeric', month: 'short' });

/** A week: "23 Nov – 29 Nov 2026". */
export const weekLabel = (start, end) => `${shortDate(start)} – ${formatDate(end)}`;

/** "20 Oct 2026, 14:05" */
export const formatDateTime = (value) => {
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return null;
    return `${formatDate(value)}, ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`;
};

/** "2026" */
export const yearOf = (value) => formatDate(value, { year: 'numeric' });
