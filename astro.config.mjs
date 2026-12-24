// @ts-check
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://nickleigh05.github.io',
  base: '/nicksnexus',
  output: 'static',
  // the old about page now lives in a section of the front page
  redirects: { '/about': '/nicksnexus/#off-the-clock' },
})
