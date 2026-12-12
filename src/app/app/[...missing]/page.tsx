import { notFound } from 'next/navigation';

/**
 * Any /app URL that isn't a page. Matching it here, inside the app, shows the
 * app's own not-found page (app/app/not-found.tsx) with the sidebar, instead
 * of the site's root 404. It also keeps the server and the browser agreeing
 * on the path: the root 404 reports "/" in the browser, so the site Navbar,
 * hidden on /app pages, rendered differently on each side (a hydration error).
 */
export default function MissingAppPage() {
  notFound();
}
