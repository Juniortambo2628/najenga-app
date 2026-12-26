<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * What WhatsApp, Facebook, LinkedIn and search engines read: they don't run the
 * app, so each page's title and picture are in the HTML Laravel sends
 * (frontend/src/seo.js, written to seo.json by the app's build).
 */
class LinkPreviewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['okjt.site.tags' => __DIR__.'/../fixtures/seo.json']);
    }

    public function test_a_page_is_shared_with_its_own_words_and_picture(): void
    {
        $this->get('/for-homeowners')->assertOk()
            ->assertSee('<title>For homeowners | Najenga</title>', false)
            ->assertSee('<meta property="og:image" content="https://najenga.okjtech.co.ke/share.jpg" />', false)
            ->assertSee('<link rel="canonical" href="https://najenga.okjtech.co.ke/for-homeowners" />', false)
            ->assertDontSee('noindex');
    }

    public function test_a_page_inside_the_app_gives_nothing_away(): void
    {
        $user = User::factory()->create();
        Project::factory()->create(['client_id' => $user->id, 'name' => 'Invented House']);

        $html = $this->actingAs($user)->get('/overview')->assertOk()->assertSee('Invented House')->getContent();
        $head = substr($html, strpos($html, '<title>'), strpos($html, '<script id="kit-page"') - strpos($html, '<title>'));

        $this->assertStringContainsString('<title>Najenga</title>', $head);
        $this->assertStringContainsString('noindex, nofollow', $head);
        $this->assertStringNotContainsString('Invented House', $head);
        $this->assertStringNotContainsString('canonical', $head);
    }

    public function test_the_sitemap_lists_the_public_pages_only(): void
    {
        $this->get('/sitemap.xml')->assertOk()
            ->assertHeader('Content-Type', 'application/xml; charset=UTF-8')
            ->assertSee('<loc>https://najenga.okjtech.co.ke/for-homeowners</loc>', false)
            ->assertDontSee('/login');
    }
}
