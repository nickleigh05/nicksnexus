import saved from './leetcode.json'

const tree = 'https://api.github.com/repos/nickleigh05/LeetCode/git/trees/main?recursive=1'

let once: Promise<number[]> | undefined

/** The numbers of the problems solved, read from the repository when the site is built. */
export function solved() {
  once ??= fetch(tree, { signal: AbortSignal.timeout(6000) })
    .then(async (r) => {
      if (!r.ok) return saved
      const files = ((await r.json()) as { tree: { path: string }[] }).tree
      const found = files
        .map((f) => Number(f.path.match(/^problems\/[\d-]+\/(\d+)\.py$/)?.[1]))
        .filter(Boolean)
        .sort((a, b) => a - b)
      return found.length ? found : saved
    })
    .catch(() => saved)
  return once
}
