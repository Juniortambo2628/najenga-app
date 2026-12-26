import { http } from '../../dashboard/api';

const KINDS = {
  project: { group: 'Projects', icon: 'fa-diagram-project' },
  task: { group: 'To-dos', icon: 'fa-list-check' },
  event: { group: 'Calendar', icon: 'fa-calendar-days' },
  expense: { group: 'Expenses', icon: 'fa-receipt' },
  photo: { group: 'Photos', icon: 'fa-image' },
  document: { group: 'Documents', icon: 'fa-file-alt' },
};

/** The header search's records: the server gives only those of your own projects, and events you're invited to. */
export async function findRecords(query) {
  const { data } = await http.get('/api/search/live', { params: { q: query } });
  return data.results.map((r) => ({ to: r.url, title: r.title, text: r.subtitle, image: r.thumb_url || undefined, ...KINDS[r.type] }));
}
