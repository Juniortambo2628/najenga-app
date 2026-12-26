<?php

namespace App\Http\Controllers;

use App\Http\Page;
use App\Models\CalendarEvent;
use App\Models\Document;
use App\Models\Expense;
use App\Models\Photo;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * One search over projects, to-dos, events, documents, photos and expenses, of
 * the projects someone is in, and the events they organise or are invited to.
 * GET /search?q=roof, or with &type=document for one kind.
 */
class SearchController extends Controller
{
    /**
     * Render the global search page (used by the sidebar search bar).
     */
    public function index(Request $request)
    {
        $query = trim((string) $request->input('q', ''));
        $type = $request->input('type'); // optional filter
        $perPage = $request->integer('per_page', 20);
        $perPage = max(1, min(100, $perPage));

        $results = $query === '' ? [] : $this->runSearch($request->user(), $query, $type, $perPage);

        return Page::render('Search/Index', [
            'query' => $query,
            'type' => $type,
            'results' => $results,
            'totals' => [
                'projects' => collect($results)->where('type', 'project')->count(),
                'tasks' => collect($results)->where('type', 'task')->count(),
                'events' => collect($results)->where('type', 'event')->count(),
                'documents' => collect($results)->where('type', 'document')->count(),
                'photos' => collect($results)->where('type', 'photo')->count(),
                'expenses' => collect($results)->where('type', 'expense')->count(),
            ],
        ]);
    }

    /**
     * JSON endpoint for live search-as-you-type (sidebar dropdown).
     * Returns the 8 newest matches of each kind.
     */
    public function live(Request $request)
    {
        $query = trim((string) $request->input('q', ''));
        if ($query === '' || strlen($query) < 2) {
            return response()->json(['results' => []]);
        }

        $results = $this->runSearch($request->user(), $query, null, 8);

        return response()->json(['results' => $results]);
    }

    /**
     * The records whose fields hold every word of the query, newest first:
     * only what this person's own lists show (visibleTo, accessibleBy).
     */
    protected function runSearch(User $user, string $query, ?string $typeFilter, int $perPage): array
    {
        $tz = config('app.display_timezone');
        $kinds = [
            'project' => fn () => $this->matches(Project::accessibleBy($user), ['name', 'location'], $query, $perPage)
                ->map(fn (Project $p) => [
                    'id' => $p->id,
                    'type' => 'project',
                    'title' => $p->name,
                    'subtitle' => $p->location,
                    'date' => $p->created_at->toDateString(),
                    'url' => '/overview?project='.$p->id,
                ]),
            'task' => fn () => $this->matches(Task::visibleTo($user)->with('project:id,name'), ['title', 'notes'], $query, $perPage)
                ->map(fn (Task $t) => [
                    'id' => $t->id,
                    'type' => 'task',
                    'title' => $t->title,
                    'subtitle' => collect([$t->status === 'done' ? 'Done' : null, $t->project?->name])->filter()->implode(', '),
                    'date' => $t->due_on?->toDateString() ?? $t->created_at->toDateString(),
                    'url' => '/tasks?task='.$t->id,
                ]),
            'event' => fn () => $this->matches(CalendarEvent::visibleTo($user), ['title', 'location'], $query, $perPage)
                ->map(fn (CalendarEvent $e) => [
                    'id' => $e->id,
                    'type' => 'event',
                    'title' => $e->title,
                    'subtitle' => collect([$e->starts_at->setTimezone($tz)->format('j M Y'), $e->location])->filter()->implode(', '),
                    'date' => $e->starts_at->setTimezone($tz)->toDateString(),
                    'url' => '/calendar?date='.$e->starts_at->setTimezone($tz)->toDateString().'&event='.$e->id,
                ]),
            'document' => fn () => $this->matches(Document::visibleTo($user), ['title', 'description', 'category', 'original_name', 'filename'], $query, $perPage)
                ->map(fn (Document $d) => [
                    'id' => $d->id,
                    'type' => 'document',
                    'title' => $d->title,
                    'subtitle' => $d->original_name ?? $d->filename,
                    'category' => $d->category,
                    'thumb_url' => $d->thumb_url,
                    'preview_url' => $d->getFirstMediaUrl('files'),
                    'mime_type' => $d->mime_type,
                    'date' => $d->document_date?->toDateString() ?? $d->created_at->toDateString(),
                    'url' => '/documents#doc-'.$d->id,
                ]),
            'photo' => fn () => $this->matches(Photo::visibleTo($user), ['title', 'description', 'category', 'location'], $query, $perPage)
                ->map(fn (Photo $p) => [
                    'id' => $p->id,
                    'type' => 'photo',
                    'title' => $p->title,
                    'subtitle' => $p->location ?? $p->category,
                    'category' => $p->category,
                    'thumb_url' => $p->thumb_url,
                    'preview_url' => $p->preview_url,
                    'mime_type' => $p->mime_type,
                    'date' => $p->photo_date?->toDateString() ?? $p->created_at->toDateString(),
                    'url' => '/photos#photo-'.$p->id,
                ]),
            'expense' => fn () => $this->matches(Expense::visibleTo($user), ['title', 'description', 'recipient', 'reference_number', 'purpose', 'category', 'payment_method'], $query, $perPage)
                ->map(fn (Expense $e) => [
                    'id' => $e->id,
                    'type' => 'expense',
                    'title' => $e->title,
                    'subtitle' => $e->recipient ?? $e->reference_number,
                    'category' => $e->category,
                    'thumb_url' => $e->receipt_thumb_url,
                    'preview_url' => $e->receipt_url,
                    'mime_type' => null,
                    'date' => $e->expense_date?->toDateString() ?? $e->created_at->toDateString(),
                    'amount' => $e->amount,
                    'recipient' => $e->recipient,
                    'reference_number' => $e->reference_number,
                    'url' => '/expenses#expense-'.$e->id,
                ]),
        ];

        return collect($typeFilter ? array_intersect_key($kinds, [$typeFilter => true]) : $kinds)
            ->flatMap(fn ($find) => $find()->all())
            ->values()
            ->all();
    }

    /**
     * @param  Builder  $records  only what this person may see
     * @param  list<string>  $fields
     */
    private function matches(Builder $records, array $fields, string $query, int $limit): Collection
    {
        $found = $records->latest()->limit($limit);
        foreach (preg_split('/\s+/u', $query, -1, PREG_SPLIT_NO_EMPTY) as $word) {
            $found->whereAny($fields, 'like', '%'.$word.'%');
        }

        return $found->get();
    }
}
