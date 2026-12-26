<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class PagesSaveToTheirRoutesTest extends TestCase
{
    /** Edit User sent PATCH to a route that only takes PUT, so nothing was ever saved. */
    public function test_every_page_saves_with_a_method_its_route_takes(): void
    {
        $wrong = [];
        $checked = 0;
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(resource_path('js')));
        foreach ($files as $file) {
            if (! preg_match('/\.jsx?$/', $file->getFilename())) {
                continue;
            }
            $code = file_get_contents($file->getPathname());
            // A form that carries files is posted, and says its real method inside.
            $spoofs = preg_match('/_method: [\'"](\w+)/', $code, $m) ? strtoupper($m[1]) : null;
            preg_match_all('/(?<!\w)(post|put|patch|delete)\(\s*route\(\s*\'([^\']+)\'/', $code, $calls, PREG_SET_ORDER);
            preg_match_all('/method="(post|put|patch|delete)"\s+action=\{route\(\'([^\']+)\'/', $code, $forms, PREG_SET_ORDER);
            foreach ([...$calls, ...$forms] as [, $method, $name]) {
                $checked++;
                $route = Route::getRoutes()->getByName($name);
                $takes = $route ? collect(Route::getRoutes()->getRoutes())->filter(fn ($r) => $r->uri() === $route->uri())->flatMap(fn ($r) => $r->methods())->all() : [];
                if (! in_array(strtoupper($method), $takes, true) && ! ($method === 'post' && $spoofs && in_array($spoofs, $takes, true))) {
                    $wrong[] = $file->getFilename() . ": {$method} {$name}";
                }
            }
        }

        $this->assertGreaterThan(30, $checked);
        $this->assertSame([], $wrong);
    }
}
