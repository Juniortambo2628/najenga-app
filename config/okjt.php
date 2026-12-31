<?php

use App\Models\Account;
use App\Models\Project;

/*
 * Najenga's settings for the OKJT kit (okjt/laravel-kit): only what differs
 * from the kit; everything else, and what each setting means, is in
 * vendor/okjt/laravel-kit/config/okjt.php. Lists are replaced whole.
 *
 * A project is the workspace; a client's account holds their projects, and
 * a manager is staff on the accounts whose projects they manage.
 */
$kit = require base_path('vendor/okjt/laravel-kit/config/okjt.php');

$config = array_replace_recursive($kit, [
    'workspace' => [
        'model' => Project::class,
        'foreign_key' => 'project_id',
        'members_table' => 'project_user',
        'scope' => 'project',
        'header' => 'X-Project',
        'query' => 'project',
        'folder' => 'projects',
    ],
    'label' => 'project',
    'accounts' => [
        'model' => Account::class,
    ],
    // Signing in on Najenga's own origin: the session cookie, as before.
    'auth' => [
        'mode' => 'session',
        'guard' => 'web',
        // Najenga doesn't ask people to verify their address (User isn't MustVerifyEmail).
        'verified_to_sign_in' => false,
        // Secrets and recovery codes encrypted as Laravel Fortify kept them.
        'two_factor' => ['secrets_encrypted' => true],
        'login_codes' => ['notification' => \App\Notifications\LoginCodeNotification::class],
        // link_to_app: the emailed reset link keeps opening
        // {FRONTEND_URL}/reset-password/{token}, as before laravel-kit 0.10
        // (whose default, with a password.reset route here, would use the
        // route's own host instead).
        'password_reset' => ['path' => '/reset-password', 'link_to_app' => true],
    ],
    'messages' => [
        'bad_credentials' => 'These credentials do not match our records.',
    ],
]);

// The nightly backup (routes/console.php), in storage/app/backups: a file only
// the app's own account may read, because everyone's details are in it.
$config['backups']['file_mode'] = 0600;
// The health page (/system-health): whether the scheduler runs, and whether
// last night's backup was made (26 hours: a day, and some room).
$config['health']['scheduler'] = true;
$config['health']['backup_hours'] = 26;
// Browser errors (storage/logs/client-errors.log, 7 days). Nothing is kept from
// the pages emailed links open, whose address is itself a key. The same pages
// are named in frontend/src/errorReports.js.
$config['client_errors']['skip_paths'] = ['reset-password', 'verify-email', 'invitations'];

$config['roles']['all'] = ['owner', 'editor', 'viewer'];

// Who may put these pages in a frame, and what may run inside them. The rest
// of the kit's policy (which hosts scripts, pictures and calls may use) stays
// off until the signed-in pages are checked against it.
$config['security_headers']['csp'] = [
    'frame-ancestors' => ["'self'"],
    'base-uri' => ["'self'"],
    'object-src' => ["'self'"],
];

return $config;
