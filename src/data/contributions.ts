import saved from './contributions.json'

interface Contributions {
  total: number
  /** one digit per day, 0 to 4, oldest first, starting on a Sunday */
  days: string
}

function parse(html: string): Contributions | null {
  const days = [...html.matchAll(/data-date="([\d-]+)"[^>]*data-level="([0-4])"/g)]
    .map((m) => [m[1], m[2]] as const)
    .sort(([a], [b]) => a.localeCompare(b))
  const total = html.match(/([\d,]+)\s+contributions?\s+in the last year/)
  if (days.length < 300 || !total) return null
  return { total: Number(total[1].replace(/,/g, '')), days: days.map(([, l]) => l).join('') }
}

let once: Promise<Contributions> | undefined

/** Read from the public profile when the site is built; the saved copy covers for GitHub. */
export function contributions() {
  once ??= fetch('https://github.com/users/nickleigh05/contributions', {
    signal: AbortSignal.timeout(6000),
  })
    .then(async (r) => (r.ok && parse(await r.text())) || saved)
    .catch(() => saved)
  return once
}
