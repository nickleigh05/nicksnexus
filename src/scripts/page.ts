import { picture } from './tower/pictures'

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
  const label = button.textContent
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy!)
      button.textContent = 'Copied'
    } catch {
      button.textContent = 'Copy blocked. Select the address above.'
    }
    setTimeout(() => (button.textContent = label), 1800)
  })
})

// Menus open on hover with a mouse, and on click, tap or Enter for everyone.
const still = matchMedia('(prefers-reduced-motion: reduce)')
document.querySelectorAll<HTMLElement>('[data-menu]').forEach((menu) => {
  const button = menu.querySelector('button')!
  const thumbs = [...menu.querySelectorAll<HTMLCanvasElement>('[data-thumb]')].map((el) =>
    picture(el.dataset.thumb!, el),
  )
  let closing = 0
  let playing = 0
  const draw = () => {
    const t = still.matches ? 2 : performance.now() / 1000
    thumbs.forEach((p) => p.draw(t, document.documentElement.classList.contains('bankai')))
  }
  const set = (open: boolean) => {
    clearTimeout(closing)
    clearInterval(playing)
    button.setAttribute('aria-expanded', String(open))
    if (!open || !thumbs.length) return
    draw()
    if (!still.matches) playing = window.setInterval(draw, 1000 / 12)
  }
  const isOpen = () => button.getAttribute('aria-expanded') === 'true'

  menu.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return
    set(true)
  })
  menu.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') closing = window.setTimeout(() => set(false), 220)
  })
  button.addEventListener('click', (e) => {
    // with a mouse the hover has already opened it, so a click must not shut it again
    const mouse = e.detail > 0 && (e as PointerEvent).pointerType === 'mouse'
    set(mouse || !isOpen())
  })
  menu.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) set(false)
  })
  menu.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget as Node)) set(false)
  })
  menu.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen()) return
    set(false)
    button.focus()
  })
  document.addEventListener('pointerdown', (e) => {
    if (!menu.contains(e.target as Node)) set(false)
  })
})
