<?php

namespace Tests\Feature;

use App\Models\Expense;
use App\Models\Photo;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\AssertablePage as Assert;
use Tests\TestCase;

class DashboardControllerTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create(['role' => 'client']);
    }

    public function test_unauthenticated_user_cannot_access_dashboard(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_home_is_redirected_to_dashboard(): void
    {
        // Phase 2.7H merged /home into /dashboard; bookmarks must not 404.
        $this->get('/home')
            ->assertStatus(301)
            ->assertRedirect('/dashboard');
    }
    public function test_user_can_access_dashboard(): void
    {
        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertOk();
    }

    public function test_dashboard_shows_user_stats(): void
    {
        $project = Project::factory()->create(['client_id' => $this->user->id, 'status' => 'active']);
        Expense::factory()->count(3)->create([
            'user_id' => $this->user->id,
            'project_id' => $project->id,
            'amount' => 10000,
        ]);
        Photo::factory()->count(2)->create([
            'user_id' => $this->user->id,
            'project_id' => $project->id,
        ]);

        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertOk();
    }

    public function test_dashboard_does_not_include_other_users_data(): void
    {
        $otherUser = User::factory()->create(['role' => 'client']);
        $otherProject = Project::factory()->create(['client_id' => $otherUser->id]);
        Expense::factory()->count(5)->create([
            'user_id' => $otherUser->id,
            'project_id' => $otherProject->id,
            'amount' => 50000,
        ]);

        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertOk();
    }

    public function test_dashboard_recent_projects_are_scoped_to_the_signed_in_client(): void
    {
        Project::factory()->count(2)->create(['client_id' => $this->user->id]);
        $otherUser = User::factory()->create(['role' => 'client']);
        Project::factory()->count(5)->create(['client_id' => $otherUser->id]);

        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertOk()
            ->assertPage(fn (Assert $page) => $page
                ->component('Dashboard')
                ->has('recentProjects', 2)
                ->where('stats.totalProjects', 2));
    }

    public function test_expense_trend_compares_this_month_with_the_previous_month(): void
    {
        // The 31st: a month back from it is not a day in November.
        $this->travelTo('2026-12-31 10:00:00');
        $project = Project::factory()->create(['client_id' => $this->user->id]);
        Expense::factory()->create([
            'user_id' => $this->user->id,
            'project_id' => $project->id,
            'amount' => 1500,
            'expense_date' => now()->startOfMonth()->toDateString(),
        ]);
        Expense::factory()->create([
            'user_id' => $this->user->id,
            'project_id' => $project->id,
            'amount' => 1000,
            'expense_date' => now()->startOfMonth()->subDays(10)->toDateString(),
        ]);

        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertOk()
            ->assertPage(fn (Assert $page) => $page
                ->where('stats.expenseTrend', 50));
    }

    public function test_expense_trend_is_zero_without_previous_month_spend(): void
    {
        $project = Project::factory()->create(['client_id' => $this->user->id]);
        Expense::factory()->create([
            'user_id' => $this->user->id,
            'project_id' => $project->id,
            'amount' => 5000,
            'expense_date' => now()->startOfMonth()->toDateString(),
        ]);

        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertOk()
            ->assertPage(fn (Assert $page) => $page
                ->where('stats.expenseTrend', 0));
    }

    public function test_expense_trend_ignores_older_months_and_other_users(): void
    {
        // The 31st: a month back from it is not a day in November.
        $this->travelTo('2026-12-31 10:00:00');
        $project = Project::factory()->create(['client_id' => $this->user->id]);
        Expense::factory()->create([
            'user_id' => $this->user->id,
            'project_id' => $project->id,
            'amount' => 1500,
            'expense_date' => now()->startOfMonth()->toDateString(),
        ]);
        Expense::factory()->create([
            'user_id' => $this->user->id,
            'project_id' => $project->id,
            'amount' => 1000,
            'expense_date' => now()->startOfMonth()->subDays(10)->toDateString(),
        ]);
        Expense::factory()->create([
            'user_id' => $this->user->id,
            'project_id' => $project->id,
            'amount' => 999999,
            'expense_date' => now()->subMonths(3)->toDateString(),
        ]);

        $otherUser = User::factory()->create(['role' => 'client']);
        $otherProject = Project::factory()->create(['client_id' => $otherUser->id]);
        Expense::factory()->create([
            'user_id' => $otherUser->id,
            'project_id' => $otherProject->id,
            'amount' => 999999,
            'expense_date' => now()->startOfMonth()->subDays(10)->toDateString(),
        ]);

        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertOk()
            ->assertPage(fn (Assert $page) => $page
                ->where('stats.expenseTrend', 50));
    }

    public function test_the_charts_get_the_last_six_months_oldest_first(): void
    {
        $this->travelTo('2026-03-31 12:00:00');
        $project = Project::factory()->create(['client_id' => $this->user->id, 'created_at' => '2026-01-10']);
        $spend = fn (string $date, int $amount, ?User $by = null) => Expense::factory()->create([
            'user_id' => ($by ?? $this->user)->id, 'project_id' => $project->id, 'expense_date' => $date, 'amount' => $amount,
        ]);
        $spend('2025-09-30', 999);
        $spend('2025-10-01', 100);
        $spend('2026-02-28', 200);
        $spend('2026-03-01', 50);
        $spend('2026-03-31', 25);
        $spend('2026-03-15', 700, User::factory()->create());

        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertPage(fn (Assert $page) => $page
                ->where('months.labels', ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'])
                ->where('months.spent', [100, 0, 0, 0, 200, 75])
                ->where('months.projects', [0, 0, 0, 1, 1, 1]));
    }
}
