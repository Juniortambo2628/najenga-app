import { formatDay, formatDayTime } from '@okjt/ui/helpers';

/** "20 Oct 2026" (the kit's): null for no date, the value as given when it isn't one. Date-only values keep their calendar day everywhere. */
const formatDate = (value) => formatDay(value, { none: value || null });
export default formatDate;

/** "20 Oct": for summary cards, with the year in the hint. */
export const shortDate = (value) => formatDay(value, { year: false, none: value || null });

/** A week: "23 Nov – 29 Nov 2026". */
export const weekLabel = (start, end) => `${shortDate(start)} – ${formatDate(end)}`;

/** "20 Oct 2026, 14:05" */
export const formatDateTime = (value) => formatDayTime(value) || null;

/** "2026" */
export const yearOf = (value) => formatDate(value)?.split(' ').at(-1) ?? null;
