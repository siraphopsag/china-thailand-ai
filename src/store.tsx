// In-app navigation: clean URLs (e.g. /hire), Back that never leaves the site, links that route without a reload.
// (This file used to hold the business-planning tool's store too; that tool was removed in Oct 2026.)
import { useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react'

const ROUTE_EVENT = 'app:navigate'
/** the offline copy opened straight from a file (owner, 5 Dec 2026: "a backup that works with no Wi-Fi"): a file:// page has no
 *  server to send every path to index.html, so the route lives after '#' (file:///…/C.A.L.L.html#/board?id=…) */
export const IS_FILE = typeof window !== 'undefined' && window.location.protocol === 'file:'
const hashPart = () => window.location.hash.replace(/^#\/?/, '')
const pathNow = () => (IS_FILE ? hashPart().split('?')[0] : window.location.pathname)
/** the query string of the current page ('?a=b' or ''), wherever the route lives */
export const searchNow = () => { if (!IS_FILE) return window.location.search; const q = hashPart().split('?')[1]; return q ? '?' + q : '' }
/** the href for an in-app route */
export const appHref = (r: string) => (IS_FILE ? '#/' : '/') + r
const current = () => pathNow().split('/').filter(Boolean).join('/')
/** how many in-app pages lie behind the current history entry (0 = the visitor arrived here directly) */
export const appDepth = (): number => { const d = (window.history.state as { d?: unknown } | null)?.d; return typeof d === 'number' ? d : 0 }
/** `replace`: take the place of the current entry (after signing in, so Back does not return to the sign-in page and bounce) */
export const go = (r: string, opts?: { replace?: boolean }) => {
  // compare path + query, so going from /post?id=… to another post is a real navigation (paths without a query behave as before)
  if ('/' + current() + searchNow() !== '/' + r) {
    if (opts?.replace) window.history.replaceState({ d: appDepth() }, '', appHref(r))
    else window.history.pushState({ d: appDepth() + 1 }, '', appHref(r))
  }
  window.dispatchEvent(new Event(ROUTE_EVENT)); window.scrollTo(0, 0)
}
/** "Back": the previous in-app page when there is one, otherwise the given parent page (never leaves the site) */
export const goBack = (parent: string) => { if (appDepth() > 0) window.history.back(); else go(parent) }
/** In-app link: a real <a href> (so it is announced as a link and can be opened in a new tab) that routes without a reload on a plain click. */
export function NavLink({ to, onNavigate, children, ...rest }: { to: string; onNavigate?: () => void; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'>) {
  return <a href={appHref(to)} {...rest} onClick={(e) => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); onNavigate?.(); go(to) }}>{children}</a>
}
export function useRoute() {
  const [r, setR] = useState(current)
  useEffect(() => {
    const f = () => setR(current())
    window.addEventListener('popstate', f); window.addEventListener(ROUTE_EVENT, f)
    return () => { window.removeEventListener('popstate', f); window.removeEventListener(ROUTE_EVENT, f) }
  }, [])
  return r
}
/** One query-string value of the current URL (e.g. `id` in /post?id=post-s1); '' when absent or when there is no window. Treat it as untrusted input. */
export function useSearchParam(name: string): string {
  const read = () => (typeof window === 'undefined' ? '' : new URLSearchParams(searchNow()).get(name) ?? '')
  const [v, setV] = useState(read)
  useEffect(() => {
    const f = () => setV(read())
    window.addEventListener('popstate', f); window.addEventListener(ROUTE_EVENT, f)
    return () => { window.removeEventListener('popstate', f); window.removeEventListener(ROUTE_EVENT, f) }
  }, [name])
  return v
}
