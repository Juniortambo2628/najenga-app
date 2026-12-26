<?php

namespace Tests\Feature;

use App\Models\CalendarEvent;
use App\Models\Document;
use App\Models\Expense;
use App\Models\Photo;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Support\ProjectRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\AssertablePage as Assert;
use Tests\TestCase;

/** The search finds the records of someone's own projects, and nobody else's. */
class SearchTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Project $project;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create(['role' => 'client']);
        $this->project = Project::factory()->create(['client_id' => $this->owner->id]);
        $on = ['user_id' => $this->owner->id, 'project_id' => $this->project->id];
        Expense::factory()->create([...$on, 'title' => 'Roofing sheets', 'recipient' => 'Example Hardware']);
        Photo::factory()->create([...$on, 'title' => 'Roof going on']);
        Document::factory()->create([...$on, 'title' => 'Roof drawings']);
        Expense::factory()->create([...$on, 'title' => 'Cement']);
    }

    private function titles(User $user, string $query): array
    {
        return collect($this->actingAs($user)->getJson('/api/search/live?q='.urlencode($query))->assertOk()->json('results'))
            ->pluck('title')->sort()->values()->all();
    }

    public function test_it_finds_records_of_every_kind_by_their_words(): void
    {
        $this->assertSame(['Roof drawings', 'Roof going on', 'Roofing sheets'], $this->titles($this->owner, 'roof'));
        $this->assertSame(['Roofing sheets'], $this->titles($this->owner, 'hardware roof'));
        $this->assertSame([], $this->titles($this->owner, 'r'));
    }

    public function test_someone_outside_the_project_finds_nothing_and_a_viewer_does(): void
    {
        $stranger = User::factory()->create(['role' => 'client']);
        $viewer = User::factory()->create(['role' => 'client']);
        $this->project->users()->attach($viewer->id, ['role' => ProjectRole::VIEWER, 'accepted_at' => now()]);

        $this->assertSame([], $this->titles($stranger, 'roof'));
        $this->assertCount(3, $this->titles($viewer, 'roof'));
        $this->actingAs($stranger)->get('/search?q=roof')->assertPage(fn (Assert $page) => $page->has('results', 0));
    }

    public function test_the_search_page_can_show_one_kind(): void
    {
        $this->actingAs($this->owner)->get('/search?q=roof&type=photo')
            ->assertPage(fn (Assert $page) => $page->has('results', 1)->where('results.0.title', 'Roof going on'));
    }

    public function test_it_finds_projects_todos_and_events_and_each_opens(): void
    {
        $this->project->update(['name' => 'Tigoni house', 'location' => 'Tigoni', 'budget' => 48123]);
        $on = ['user_id' => $this->owner->id, 'project_id' => $this->project->id];
        Task::create([...$on, 'title' => 'Survey at Tigoni', 'due_on' => '2027-01-14', 'status' => 'done']);
        // 01:30 on the 15th in Nairobi: the day it's on there.
        CalendarEvent::create([...$on, 'title' => 'Tigoni walkthrough', 'kind' => 'meeting', 'starts_at' => '2027-01-14 22:30:00', 'uid' => 'walkthrough@example.com']);

        $found = collect($this->actingAs($this->owner)->getJson('/api/search/live?q=tigoni')->assertOk()->json('results'))->keyBy('type');
        $this->assertSame(['project', 'task', 'event'], $found->keys()->all());
        $this->assertSame(['Tigoni house', 'Tigoni'], [$found['project']['title'], $found['project']['subtitle']]);
        $this->assertSame('Done, Tigoni house', $found['task']['subtitle']);
        $this->assertSame('15 Jan 2027', $found['event']['subtitle']);
        $this->assertStringContainsString('date=2027-01-15&event=', $found['event']['url']);
        $this->assertSame([], $this->titles($this->owner, '48123'));

        $this->get($found['project']['url'])->assertOk();
        $this->get($found['task']['url'])->assertPage(fn (Assert $page) => $page->where('openTaskId', $found['task']['id'])->has('tasks', 1));
        $this->get($found['event']['url'])->assertPage(fn (Assert $page) => $page->where('openEventId', $found['event']['id'])->where('events.0.date', '2027-01-15'));

        $this->assertSame([], $this->titles(User::factory()->create(['role' => 'client']), 'tigoni'));
    }

    public function test_someone_invited_to_an_event_finds_it_but_nothing_else_of_the_project(): void
    {
        $event = CalendarEvent::create(['user_id' => $this->owner->id, 'project_id' => $this->project->id, 'title' => 'Roof inspection', 'kind' => 'meeting', 'starts_at' => '2027-01-14 09:00:00', 'uid' => 'inspection@example.com']);
        $guest = User::factory()->create(['role' => 'client']);
        $event->attendees()->attach($guest->id);

        $this->assertSame(['Roof inspection'], $this->titles($guest, 'roof'));
    }
}
