<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Mockery;
use Okjt\Kit\Backups\BackupService;
use Tests\Support\AssertablePage;
use Tests\TestCase;

/** The nightly backup, the health page (/system-health) and browser errors. */
class HealthAndBackupsTest extends TestCase
{
    use RefreshDatabase;

    private string $storage;

    protected function setUp(): void
    {
        parent::setUp();
        $this->storage = sys_get_temp_dir().'/najenga-backups-'.uniqid();
        $this->app->useStoragePath($this->storage);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->storage);
        parent::tearDown();
    }

    public function test_a_backup_holds_the_projects_and_restores(): void
    {
        $project = Project::factory()->create(['name' => 'Kitengela site']);

        $this->artisan('backups:create --label=scheduled --keep=14')->assertSuccessful();
        $backups = app(BackupService::class);
        $name = $backups->list()[0]['name'];
        $path = $backups->path($name);
        $tables = $backups->manifest($path)['tables'];

        $this->assertSame(1, $tables['projects']);
        $this->assertArrayNotHasKey('sessions', $tables);
        $this->assertSame('0600', substr(sprintf('%o', fileperms($path)), -4), 'Only the app’s own account reads it');

        $result = $backups->verify($name);
        $this->assertTrue($result['ok'], (string) $result['error']);

        Project::query()->update(['name' => 'Changed by mistake']);
        $backups->restore($name, safetyBackup: false);
        $this->assertSame('Kitengela site', $project->fresh()->name);
    }

    public function test_it_is_made_every_night(): void
    {
        $event = collect(app(Schedule::class)->events())->first(fn ($e) => str_contains((string) $e->command, 'backups:create'));

        $this->assertNotNull($event);
        $this->assertSame(['30 3 * * *', 'Africa/Nairobi'], [$event->expression, (string) $event->timezone]);
        $this->assertStringContainsString('--keep=14', $event->command);
    }

    public function test_the_health_page_is_for_administrators_and_says_when_the_backup_was_made(): void
    {
        $this->get('/system-health')->assertRedirect('/login');
        $this->actingAs(User::factory()->create(['role' => 'client']))->get('/system-health')->assertForbidden();

        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->get('/system-health')->assertOk()->assertPage(fn (AssertablePage $page) => $page
            ->component('SystemHealth')
            ->where('report.checks.database.status', 'ok')
            ->where('report.checks.backups.status', 'warning'));

        $this->artisan('backups:create --label=scheduled')->assertSuccessful();
        $this->get('/system-health')->assertPage(fn (AssertablePage $page) => $page->where('report.checks.backups.status', 'ok'));
    }

    public function test_a_browser_error_is_kept_with_an_account_number_and_no_name_email_or_link(): void
    {
        $user = User::factory()->create(['email' => 'wanjiku@example.com']);
        $channel = Mockery::mock();
        $channel->shouldReceive('warning')->once()->withArgs(fn ($message, $context) => $context['page'] === '/expenses'
            && $context['user_id'] === $user->id
            && ! preg_match('/secret|wanjiku/', $message.json_encode($context)));
        Log::shouldReceive('channel')->with('okjt_client')->andReturn($channel);

        $this->actingAs($user)->postJson('/client-errors', [
            'message' => 'No one called wanjiku@example.com at https://najenga.test/x?signature=secret',
            'page' => 'https://najenga.test/expenses?token=secret',
        ])->assertNoContent();
    }

    public function test_nothing_is_kept_from_a_page_an_emailed_link_opens(): void
    {
        Log::shouldReceive('channel')->never();

        foreach (['/reset-password/a-secret', '/verify-email/1/hash', '/invitations/3/accept?signature=x'] as $page) {
            $this->postJson('/client-errors', ['message' => 'boom', 'page' => "https://najenga.test{$page}"])->assertNoContent();
        }
    }
}
