// Each project is drawn in lit windows: a 36 by 24 picture where one pixel is one window.
const PW = 36
const PH = 24
/** the contribution graph is a year: one floor a week, one window a day */
export const WEEKS = 53
export const gridOf = (id: string) => (id === 'github' ? [WEEKS, 7] : [PW, PH])

/** what the RGB widget's swatches have chosen; nothing means every color at once */
export const lights: { color: string | null } = { color: null }

interface Pen {
  lamp: string
  white: string
  dim: string
  dot: (x: number, y: number, c: string, w?: number, h?: number) => void
  line: (x0: number, y0: number, x1: number, y1: number, c: string) => void
  box: (x: number, y: number, w: number, h: number, c: string) => void
}
type Picture = (p: Pen, t: number) => void

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ramp = (t: number) => {
  const k = Math.min(1, Math.max(0, t))
  return k * k * (3 - 2 * k)
}

function person(p: Pen, x: number, y: number, step: number, c: string) {
  p.dot(x - 1, y, c, 3, 3)
  p.dot(x - 1, y + 4, c, 3, 5)
  const s = Math.sin(step) * 2.4
  p.line(x, y + 9, x + s, y + 13, c)
  p.line(x, y + 9, x - s, y + 13, c)
  p.line(x - 1, y + 4, x - 2 - s * 0.6, y + 7, c)
  p.line(x + 1, y + 4, x + 2 + s * 0.6, y + 7, c)
}

function fighter(
  p: Pen,
  x: number,
  d: number,
  punch: number,
  kick: number,
  lean: number,
  c: string,
) {
  const y = 4 + Math.abs(lean)
  const hx = x + lean * 2
  p.dot(hx - 1, y, c, 3, 3)
  p.line(hx, y + 3, x, y + 10, c)
  p.line(hx - d, y + 3, x - d, y + 10, c)
  p.line(hx, y + 4, hx + d * lerp(3, 8, punch), y + lerp(5, 3, punch), c)
  p.line(hx, y + 5, hx + d * 3, y + 3, c)
  p.line(x - d, y + 10, x - d * 4, 21, c)
  p.line(x, y + 10, x + d * lerp(3, 9, kick), lerp(21, 9, kick), c)
}

const RAIN = (h: number) => `hsl(${((h % 360) + 360) % 360} 95% 60%)`

export const pictures: Record<string, Picture> = {
  // two people cross the floor and keep their boxes
  'cloud-collar'(p, t) {
    p.line(0, 22, 35, 22, p.dim)
    for (const [side, c] of [
      [1, p.lamp],
      [-1, p.white],
    ] as const) {
      const x = Math.round(18 - side * 9 + 3 * Math.sin(t * 0.7 + side))
      person(p, x, 7, t * 5 + side, c)
      const l = x - 6
      const r = x + 6
      for (const [cx, dx] of [
        [l, 1],
        [r, -1],
      ])
        for (const [cy, dy] of [
          [4, 1],
          [22, -1],
        ]) {
          p.line(cx, cy, cx + dx * 2, cy, p.white)
          p.line(cx, cy, cx, cy + dy * 2, p.white)
        }
    }
  },
  // type, and the list narrows to one answer
  'syntax-search'(p, t) {
    const k = t % 6
    const typed = Math.min(8, Math.floor(k * 3))
    p.box(1, 1, 34, 6, p.white)
    for (let i = 0; i < typed; i++) p.dot(4 + i * 3, 3, p.lamp, 2, 2)
    if (Math.floor(t * 3) % 2) p.dot(4 + typed * 3, 3, p.white, 1, 2)
    const rows = [
      [22, 6],
      [14, 9],
      [26, 4],
      [18, 8],
      [11, 10],
    ]
    rows.forEach(([a, b], i) => {
      const hit = i === 2
      const gone = !hit && typed > 2 + ((i * 2) % 5)
      if (gone) return
      const y = hit ? Math.round(lerp(15, 9, ramp((k - 2.6) * 2))) : 9 + i * 3
      const c = hit && k > 2.6 ? p.lamp : p.dim
      p.dot(2, y, c, Math.min(a, 22), 2)
      p.dot(35 - b, y, c, b, 2)
    })
    if (k > 3.3)
      for (let i = 0; i < 4; i++)
        p.dot(2, 14 + i * 2.6, p.white, [30, 26, 31, 17][i] * ramp((k - 3.3 - i * 0.15) * 3), 1)
  },
  // self-play
  'mma-machine'(p, t) {
    const k = (t * 1.1) % 4
    const hit = (at: number) =>
      Math.max(0, Math.sin(Math.min(1, Math.max(0, k - at) * 1.8) * Math.PI))
    const bob = Math.sin(t * 5) * 0.5
    fighter(p, 10 + bob + hit(0) * 3, 1, hit(0), hit(2), -hit(1) * 1.2 - hit(3) * 1.4, p.lamp)
    fighter(p, 26 + bob - hit(1) * 3, -1, hit(1), hit(3), hit(0) * 1.2 + hit(2) * 1.4, p.white)
    p.line(0, 22, 35, 22, p.dim)
  },
  // every color, because that one really does
  'rgb-widget'(p, t) {
    for (let x = 0; x < PW; x++) {
      const h = 10 + Math.sin(x * 0.32 + t * 2.4) * 5 + Math.sin(x * 0.75 - t * 3.1) * 4
      for (let y = 0; y < h; y++) p.dot(x, 23 - y, lights.color ?? RAIN(x * 10 + y * 5 - t * 90))
    }
  },
  // the icon that was out of line drops into place
  'zen-browser'(p, t) {
    const k = t % 4
    const off = 1 - ramp((k - 1.2) * 2.2)
    for (let i = 0; i < 3; i++) {
      const y = 3 + i * 7
      const mine = i === 1
      const fixed = mine && off < 0.02
      p.dot(
        3 + (mine ? Math.round(off * 5) : 0),
        y - (mine ? Math.round(off * 3) : 0),
        mine ? p.lamp : p.white,
        5,
        5,
      )
      p.dot(13, y + 1, fixed ? p.lamp : p.dim, [18, 21, 14][i], 3)
    }
  },
  // one forward pass after another
  nnfs(p, t) {
    const layers = [3, 5, 5, 2]
    const at = (l: number, i: number) => [4 + l * 9, 12 + (i - (layers[l] - 1) / 2) * 4.6] as const
    const wave = (t * 1.6) % 4.4
    // layer, from, to
    const wires = [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 2],
      [0, 2, 3],
      [0, 2, 4],
      [1, 0, 0],
      [1, 1, 1],
      [1, 1, 2],
      [1, 3, 2],
      [1, 3, 3],
      [1, 4, 4],
      [2, 0, 0],
      [2, 2, 0],
      [2, 2, 1],
      [2, 4, 1],
    ]
    for (const [l, a, b] of wires) p.line(...at(l, a), ...at(l + 1, b), p.dim)
    for (const [l, a, b] of wires) {
      const k = wave - l
      if (k < 0 || k > 1) continue
      const [x0, y0] = at(l, a)
      const [x1, y1] = at(l + 1, b)
      p.line(
        lerp(x0, x1, Math.max(0, k - 0.3)),
        lerp(y0, y1, Math.max(0, k - 0.3)),
        lerp(x0, x1, k),
        lerp(y0, y1, k),
        p.lamp,
      )
    }
    layers.forEach((n, l) => {
      for (let i = 0; i < n; i++) {
        const [x, y] = at(l, i)
        p.dot(x - 1, y - 1, Math.abs(wave - l) < 0.5 ? p.lamp : p.white, 3, 3)
      }
    })
  },
  // a binary tree, walked depth first
  leetcode(p, t) {
    const pos = (i: number) => {
      const d = Math.floor(Math.log2(i + 1))
      return [(36 / 2 ** d) * (i + 1 - 2 ** d + 0.5), 3 + d * 6] as const
    }
    const order = [0, 1, 3, 7, 8, 4, 9, 10, 2, 5, 11, 12, 6, 13, 14]
    const seen = order.slice(0, Math.floor((t * 3.2) % 20))
    for (let i = 1; i < 15; i++) {
      const [x0, y0] = pos((i - 1) >> 1)
      const [x1, y1] = pos(i)
      p.line(x0, y0, x1, y1, seen.includes(i) ? p.lamp : p.dim)
    }
    for (let i = 0; i < 15; i++) {
      const [x, y] = pos(i)
      p.dot(x - 1, y - 1, seen.includes(i) ? p.lamp : p.white, i < 7 ? 3 : 2, i < 7 ? 3 : 2)
    }
  },
  // the initial, and the cut
  nicksnexus(p, t) {
    const k = t % 4
    const cut = k > 1
    const slip = cut ? Math.round(ramp((k - 1.3) * 2) * 3 * (1 - ramp((k - 3.2) * 2))) : 0
    for (let y = 0; y < 20; y++)
      for (let x = 0; x < 20; x++) {
        if (!(x < 5 || x > 14 || Math.abs(x - y) < 3)) continue
        const above = x + y < 19
        p.dot(8 + x + (above ? -slip : slip), 2 + y, above ? p.lamp : p.white)
      }
    if (k > 0.8 && k < 1.5)
      p.line(34, 0, lerp(34, 4, ramp((k - 0.8) * 4)), lerp(0, 23, ramp((k - 0.8) * 4)), p.white)
  },
  // PC, gym, money, sword, baseball
  'off-the-clock'(p, t) {
    const n = Math.floor(t / 1.8) % 5
    const b = (t % 1.8) / 1.8
    if (n === 0) {
      p.box(6, 3, 24, 14, p.white)
      p.dot(15, 17, p.white, 6, 3)
      p.dot(11, 20, p.white, 14, 1)
      p.dot(9, 6, p.lamp, 4 + 12 * b, 1)
      p.dot(9, 9, p.lamp, 9, 1)
      p.dot(9, 12, p.lamp, 13, 1)
    } else if (n === 1) {
      const y = 11 - Math.round(Math.sin(b * Math.PI) * 5)
      p.dot(3, y, p.white, 30, 2)
      for (const x of [5, 28]) p.dot(x, y - 6, p.lamp, 3, 14)
      for (const x of [9, 25]) p.dot(x, y - 4, p.lamp, 2, 10)
    } else if (n === 2) {
      const v = [4, 7, 5, 10, 8, 13, 12, 18]
      v.slice(0, Math.ceil(b * 9)).forEach((h, i) =>
        p.dot(2 + i * 4, 22 - h, i % 3 === 2 ? p.white : p.lamp, 3, h),
      )
    } else if (n === 3) {
      for (let i = 0; i < 3; i++) p.line(8 + i, 20, 30 + i, 1, p.white)
      p.line(6, 15, 13, 21, p.lamp)
      p.line(9, 19, 4, 23, p.lamp)
    } else {
      for (let y = -9; y <= 9; y++)
        for (let x = -9; x <= 9; x++) if (x * x + y * y < 88) p.dot(18 + x, 12 + y, p.white)
      for (let y = -8; y <= 8; y += 1)
        for (const s of [-1, 1]) if (y % 2) p.dot(18 + s * (4 + (y * y) / 18), 12 + y, p.lamp)
    }
  },
  // the real graph, with a glint passing over it
  github(p, t) {
    const days = document.querySelector<HTMLElement>('[data-days]')?.dataset.days ?? ''
    const first = Math.max(0, Math.ceil(days.length / 7) - WEEKS) * 7
    const green = ['', '#0f6b41', '#1f9d52', '#3fd06c', '#9bf6a8']
    const sweep = ((t * 11) % (WEEKS + 40)) - 4
    for (let i = first; i < days.length; i++) {
      const x = Math.floor((i - first) / 7)
      const level = Number(days[i])
      if (!level) continue
      const near = Math.abs(x + ((i % 7) - 3) * 0.4 - sweep) < 1.2
      p.dot(x, i % 7, green[Math.min(4, level + (near ? 1 : 0))])
    }
  },
  contact(p, t) {
    const y = 4 + Math.round(Math.sin(t * 2.2))
    p.box(4, y, 28, 16, p.white)
    p.line(5, y + 1, 18, y + 9, p.lamp)
    p.line(31, y + 1, 18, y + 9, p.lamp)
  },
}

/** A small canvas that can draw one of the pictures at any moment. */
export function picture(id: string, el = document.createElement('canvas')) {
  const [w, h] = gridOf(id)
  el.width = w
  el.height = h
  const c = el.getContext('2d', { willReadFrequently: true })!
  const dot: Pen['dot'] = (x, y, col, w = 1, h = 1) => {
    c.fillStyle = col
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  const pen: Pen = {
    lamp: '',
    white: '',
    dim: '',
    dot,
    line(x0, y0, x1, y1, col) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
      for (let i = 0; i <= n; i++) dot(lerp(x0, x1, i / n), lerp(y0, y1, i / n), col)
    },
    box(x, y, w, h, col) {
      dot(x, y, col, w)
      dot(x, y + h - 1, col, w)
      dot(x, y, col, 1, h)
      dot(x + w - 1, y, col, 1, h)
    },
  }
  return {
    el,
    draw(t: number, night: boolean) {
      pen.lamp = night ? '#ff2a7a' : '#ff8a2b'
      pen.white = '#ffffff'
      pen.dim = night ? '#77707a' : '#6f8fe8'
      c.clearRect(0, 0, w, h)
      pictures[id](pen, t)
    },
  }
}
