<?php

namespace App\Http\Controllers;

use App\Http\Page;
use App\Models\Expense;
use App\Models\Photo;
use App\Models\Project;
use Illuminate\Support\Facades\Cache;

class DashboardController extends Controller
{
    public function index()
    {
        $user = auth()->user();

        [$totalExpenses, $activeProjects, $totalPhotos, $totalProjects, $expenseTrend, $recentExpenses, $recentProjects, $months] =
            Cache::remember("dashboard:v2:{$user->id}", now()->addSeconds(60), function () use ($user) {
                $recentExpenses = Expense::where('user_id', $user->id)
                    ->with('project:id,name')
                    ->orderBy('created_at', 'desc')
                    ->limit(5)
                    ->get()
                    ->map(fn ($e) => [
                        'id' => $e->id,
                        'title' => $e->title,
                        'amount' => floatval($e->amount),
                        'project_name' => $e->project?->name ?? 'N/A',
                    ]);

                $recentProjects = Project::where('client_id', $user->id)
                    ->orderBy('created_at', 'desc')
                    ->limit(5)
                    ->get(['id', 'name', 'location', 'status']);

                $currentMonthTotal = Expense::where('user_id', $user->id)
                    ->whereBetween('expense_date', [
                        now()->startOfMonth()->toDateString(),
                        now()->endOfMonth()->toDateString(),
                    ])
                    ->sum('amount');

                $previousMonthTotal = Expense::where('user_id', $user->id)
                    ->whereBetween('expense_date', [
                        now()->startOfMonth()->subMonth()->toDateString(),
                        now()->startOfMonth()->subMonth()->endOfMonth()->toDateString(),
                    ])
                    ->sum('amount');

                $expenseTrend = $previousMonthTotal > 0
                    ? round((($currentMonthTotal - $previousMonthTotal) / $previousMonthTotal) * 100, 1)
                    : 0;

                return [
                    Expense::where('user_id', $user->id)->sum('amount'),
                    Project::where('client_id', $user->id)->where('status', 'active')->count(),
                    Photo::where('user_id', $user->id)->count(),
                    Project::where('client_id', $user->id)->count(),
                    $expenseTrend,
                    $recentExpenses,
                    $recentProjects,
                    $this->lastSixMonths($user->id),
                ];
            });

        return Page::render('Dashboard', [
            'stats' => [
                'totalExpenses' => floatval($totalExpenses),
                'activeProjects' => $activeProjects,
                'totalPhotos' => $totalPhotos,
                'totalProjects' => $totalProjects,
                'expenseTrend' => $expenseTrend,
            ],
            'recentExpenses' => $recentExpenses,
            'recentProjects' => $recentProjects,
            'months' => $months,
        ]);
    }

    /**
     * What the charts on the figures draw, oldest first: each month's spending
     * and photos, and how many projects there were by its end.
     */
    private function lastSixMonths(int $userId): array
    {
        $months = collect(range(5, 0))->map(fn ($ago) => now()->startOfMonth()->subMonths($ago));
        $since = $months->first()->toDateString();

        $spent = Expense::where('user_id', $userId)
            ->where('expense_date', '>=', $since)
            ->where('expense_date', '<', now()->startOfMonth()->addMonth()->toDateString())
            ->selectRaw('SUBSTR(expense_date, 1, 7) as month, SUM(amount) as total')
            ->groupBy('month')
            ->pluck('total', 'month');

        $photos = Photo::where('user_id', $userId)
            ->where('created_at', '>=', $since)
            ->selectRaw('SUBSTR(created_at, 1, 7) as month, COUNT(*) as total')
            ->groupBy('month')
            ->pluck('total', 'month');

        $started = Project::where('client_id', $userId)->pluck('created_at');

        return [
            'labels' => $months->map(fn ($month) => $month->format('M'))->all(),
            'spent' => $months->map(fn ($month) => floatval($spent[$month->format('Y-m')] ?? 0))->all(),
            'photos' => $months->map(fn ($month) => intval($photos[$month->format('Y-m')] ?? 0))->all(),
            'projects' => $months->map(fn ($month) => $started->filter(fn ($at) => $at && $at->lte($month->copy()->endOfMonth()))->count())->all(),
        ];
    }
}
