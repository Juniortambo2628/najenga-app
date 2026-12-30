import { installErrorReporter } from '@okjt/ui/helpers';

/**
 * Pages opened from an emailed link, whose address is itself a key: their
 * errors never leave the browser. The server drops them too (config/okjt.php
 * client_errors.skip_paths).
 */
export const PRIVATE_PAGES = [/^\/reset-password/, /^\/verify-email/, /^\/invitations/];

/** An error in someone's browser goes to our own log for 7 days: the error, the page's path, the browser and their account number, never a name or an email. */
export function reportErrors(options = {}) {
  installErrorReporter({ endpoint: '/client-errors', skipPages: PRIVATE_PAGES, ...options });
}
