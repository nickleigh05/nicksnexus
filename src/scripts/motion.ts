import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'

// No-motion-first: global.css only hides [data-hero]/[data-reveal] when the
// user allows motion, and this guard mirrors that media query exactly.
// Reduced-motion users also keep native scrolling — Lenis never initializes.
if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  init()
}

async function init() {
  gsap.registerPlugin(ScrollTrigger, SplitText)
  gsap.defaults({ ease: 'expo.out', duration: 0.8 })

  smoothScroll()

  // SplitText must measure real line breaks, so wait for webfonts
  await document.fonts.ready

  heroIntro()
  scrollReveals()
  glassShine()
}

// inertia scrolling driven by GSAP's ticker so Lenis and ScrollTrigger never
// disagree about where the page is
function smoothScroll() {
  const lenis = new Lenis()
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)

  // CSS smooth scrolling would fight Lenis's per-frame scrollTop writes; it
  // stays in the markup as the fallback for reduced-motion and no-JS
  document.documentElement.classList.remove('scroll-smooth')

  // anchor links glide; the offset stands in for scroll-margin, which only
  // native jumps respect. links that also carry a path (e.g. `/#projects`
  // from a different page) only glide when that path is the current page —
  // otherwise the browser needs to navigate there first
  document
    .querySelectorAll<HTMLAnchorElement>('a[href*="#"]')
    .forEach((link) => {
      if (!link.hash) return
      if (link.pathname !== window.location.pathname) return

      link.addEventListener('click', (e) => {
        const target = document.querySelector<HTMLElement>(link.hash)
        if (!target) return
        e.preventDefault()
        lenis.scrollTo(target, { offset: -100 })
      })
    })
}

function heroIntro() {
  const tl = gsap.timeline()

  tl.fromTo(
    '[data-hero="frame"]',
    { autoAlpha: 0, y: -16 },
    { autoAlpha: 1, y: 0, duration: 0.6 },
    0,
  )
  tl.fromTo(
    '[data-hero="kicker"]',
    { autoAlpha: 0, y: 12 },
    { autoAlpha: 1, y: 0, duration: 0.6 },
    0.1,
  )

  document
    .querySelectorAll<HTMLElement>('[data-hero="headline"], [data-hero="subheadline"]')
    .forEach((el, i) => {
      let firstRun = true
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        onSplit(self) {
          gsap.set(el, { autoAlpha: 1 })
          const lines = gsap.from(self.lines, {
            yPercent: 110,
            duration: 0.9,
            stagger: 0.08,
            delay: firstRun ? 0.3 + i * 0.35 : 0,
          })
          // re-splits (resize, late font swaps) must not replay the entrance
          if (!firstRun) lines.progress(1)
          firstRun = false
          return lines
        },
      })
    })
}

function scrollReveals() {
  document.querySelectorAll<HTMLElement>('[data-reveal-group]').forEach((group) => {
    const items = group.querySelectorAll<HTMLElement>('[data-reveal]')
    if (!items.length) return
    gsap.fromTo(
      items,
      { autoAlpha: 0, y: 28, scale: 0.98 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 1,
        stagger: 0.12,
        scrollTrigger: { trigger: group, start: 'top 85%', once: true },
      },
    )
  })
}

// light reflects off the glass as it scrolls: each surface's --shine tracks
// its travel through the viewport (CSS slides the streak); the fixed nav
// never moves, so its glint follows overall page progress instead
function glassShine() {
  document.querySelectorAll<HTMLElement>('.glass, .glass-bright').forEach((el) => {
    const setShine = (progress: number) => el.style.setProperty('--shine', String(progress))
    ScrollTrigger.create(
      el.closest('header')
        ? { start: 0, end: 'max', onUpdate: (self) => setShine(self.progress) }
        : {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            onUpdate: (self) => setShine(self.progress),
          },
    )
  })
}
