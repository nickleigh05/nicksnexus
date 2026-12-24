// The parts of the billboards that answer back. Each one is a small piece of the real project.
import { lights } from './tower/pictures'

const still = matchMedia('(prefers-reduced-motion: reduce)')
const find = <T extends HTMLElement>(sel: string, from: ParentNode = document) =>
  from.querySelector<T>(sel)

// ---- Cloud Collar: the time on the floor keeps counting while you read it
const clock = find('[data-tick]')
if (clock && !still.matches) {
  let seconds = Number(clock.dataset.tick)
  setInterval(() => (clock.textContent = String(++seconds)), 1000)
}

// ---- Syntax Search: the same ranking idea as the real one, over a handful of symbols.
// Every word has to match, and a dotted name is ranked by its last part, so "add" finds set.add.
const symbols: [name: string, kind: string, about: string][] = [
  ['str.isalnum', 'Method', 'True if every character is a letter or a number.'],
  ['str.split', 'Method', 'Cuts a string into a list at each separator.'],
  ['str.join', 'Method', 'Glues a list of strings together.'],
  ['str.strip', 'Method', 'Removes whitespace from both ends.'],
  ['str.replace', 'Method', 'Swaps every copy of one piece of text for another.'],
  ['str.startswith', 'Method', 'True if the string begins with this.'],
  ['str.zfill', 'Method', 'Pads a number with zeros on the left.'],
  ['list.append', 'Method', 'Adds one item to the end.'],
  ['list.sort', 'Method', 'Sorts the list in place.'],
  ['list.pop', 'Method', 'Removes an item and returns it.'],
  ['dict.get', 'Method', 'Looks up a key, with a fallback if it is missing.'],
  ['dict.items', 'Method', 'Every key with its value.'],
  ['dict.setdefault', 'Method', 'Gets a key, adding it first if needed.'],
  ['set.add', 'Method', 'Adds an item, unless it is already there.'],
  ['set.union', 'Method', 'Everything in either set.'],
  ['json.dumps', 'Function', 'Turns an object into a JSON string.'],
  ['json.loads', 'Function', 'Turns a JSON string into an object.'],
  ['os.path.join', 'Function', 'Builds a path from its parts.'],
  ['os.getenv', 'Function', 'Reads an environment variable.'],
  ['re.findall', 'Function', 'Every match of a pattern.'],
  ['re.sub', 'Function', 'Replaces every match of a pattern.'],
  ['math.gcd', 'Function', 'Greatest common divisor.'],
  ['math.sqrt', 'Function', 'Square root.'],
  ['random.choice', 'Function', 'One item, picked at random.'],
  ['heapq.heappush', 'Function', 'Adds an item and keeps the heap in order.'],
  ['heapq.heappop', 'Function', 'Removes and returns the smallest item.'],
  ['bisect.bisect_left', 'Function', 'Where an item belongs in a sorted list.'],
  ['itertools.permutations', 'Class', 'Every possible ordering.'],
  ['itertools.combinations', 'Class', 'Every way to choose some of the items.'],
  ['functools.lru_cache', 'Function', 'Remembers past results.'],
  ['collections.deque', 'Class', 'A list that is fast at both ends.'],
  ['collections.Counter', 'Class', 'Counts how often each item appears.'],
  ['collections.defaultdict', 'Class', 'A dict that fills in missing keys.'],
  ['pathlib.Path', 'Class', 'A file path with useful methods.'],
  ['time.sleep', 'Function', 'Waits for a number of seconds.'],
  ['asyncio.gather', 'Function', 'Runs several tasks at once and waits for all.'],
  ['enumerate', 'Function', 'Items along with their positions.'],
  ['zip', 'Function', 'Walks several lists side by side.'],
  ['sorted', 'Function', 'A new sorted list.'],
  ['range', 'Class', 'A run of numbers.'],
]
function rank(name: string, query: string) {
  const full = name.toLowerCase()
  const last = full.split('.').pop()!
  let score = 0
  for (const word of query
    .toLowerCase()
    .split(/[\s.]+/)
    .filter(Boolean)) {
    if (last === word) score += 100
    else if (last.startsWith(word)) score += 60
    else if (full.startsWith(word)) score += 40
    else if (full.includes(word)) score += 20
    else return 0
  }
  return score - full.length * 0.1
}
const search = find('[data-search]')
if (search) {
  const input = find<HTMLInputElement>('input', search)!
  const list = find('ul', search)!
  let picked = 0
  const show = () => {
    const query = input.value.trim() || 'json'
    const hits = symbols
      .map((s) => ({ s, score: rank(s[0], query) }))
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
    picked = Math.max(0, Math.min(picked, hits.length - 1))
    list.replaceChildren(
      ...hits.map(({ s: [name, , about] }, i) => {
        const li = document.createElement('li')
        const strong = document.createElement('strong')
        strong.textContent = name
        li.append(strong, about)
        li.classList.toggle('picked', i === picked)
        return li
      }),
    )
    if (hits.length) return
    const li = document.createElement('li')
    li.textContent = `Nothing here called “${query}”. The real one knows 14,695 Python symbols.`
    list.append(li)
  }
  input.addEventListener('input', () => {
    picked = 0
    show()
  })
  input.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    picked += step
    show()
  })
  show()
}

// ---- RGB widget: the swatches drive the lit windows beside them
const swatches = [...document.querySelectorAll<HTMLButtonElement>('[data-light]')]
swatches.forEach((b) =>
  b.addEventListener('click', () => {
    lights.color = b.dataset.light || null
    swatches.forEach((s) => s.setAttribute('aria-pressed', String(s === b)))
  }),
)

// ---- NNFS: the forward pass from the repository, for one point and three classes
const network = find('[data-network]')
if (network) {
  const out = find('output', network)!
  const size = find<HTMLInputElement>('input', network)!
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random())
  const matrix = (rows: number, cols: number) =>
    Array.from({ length: rows }, () => Array.from({ length: cols }, gauss))
  /** inputs times weights; the biases start at zero */
  const dense = (x: number[], w: number[][], scale: number) =>
    w[0].map((_, j) => x.reduce((sum, v, i) => sum + v * w[i][j] * scale, 0))
  const relu = (x: number[]) => x.map((v) => Math.max(0, v))
  const softmax = (x: number[]) => {
    const top = Math.max(...x)
    const e = x.map((v) => Math.exp(v - top))
    const sum = e.reduce((a, b) => a + b)
    return e.map((v) => v / sum)
  }
  let first = matrix(2, 3)
  let second = matrix(3, 3)
  const point = [0.62, -0.48]
  const run = () => {
    const scale = 10 ** Number(size.value)
    const guess = softmax(dense(relu(dense(point, first, scale)), second, scale))
    // cross-entropy, clipped the same way as the original
    const loss = -Math.log(Math.min(1 - 1e-7, Math.max(1e-7, guess[0])))
    out.replaceChildren(
      ...guess.map((p) => {
        const bar = document.createElement('span')
        bar.style.setProperty('--p', String(p))
        bar.textContent = `${(p * 100).toFixed(1)}%`
        return bar
      }),
      `Loss ${loss.toFixed(3)}`,
    )
  }
  size.addEventListener('input', run)
  find('button', network)!.addEventListener('click', () => {
    first = matrix(2, 3)
    second = matrix(3, 3)
    run()
  })
  run()
}

// ---- LeetCode: any one of them
const random = find<HTMLButtonElement>('[data-problems]')
random?.addEventListener('click', () => {
  const all = random.dataset.problems!.split(' ').map(Number)
  const n = all[Math.floor(Math.random() * all.length)]
  const from = Math.floor(n / 500) * 500
  const folder = [from || 1, from + 499].map((v) => String(v).padStart(4, '0')).join('-')
  const url = `https://github.com/nickleigh05/LeetCode/blob/main/problems/${folder}/${n}.py`
  window.open(url, '_blank', 'noopener')
})

// ---- the picture on a billboard can be swapped for a screenshot of the real thing
document.querySelectorAll<HTMLButtonElement>('[data-real]').forEach((button) => {
  const figure = document.getElementById(button.getAttribute('aria-controls')!)!
  const label = button.textContent!
  button.addEventListener('click', () => {
    figure.hidden = !figure.hidden
    button.setAttribute('aria-expanded', String(!figure.hidden))
    button.textContent = figure.hidden ? label : 'Back to the lights'
  })
})
