import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'

const blogPages = [
  '/blog',
  '/blog/best-ai-skills-to-learn-in-2027',
  '/blog/things-to-know-before-learning-ai-in-2027',
  '/blog/jobs-ai-may-transform-in-2027',
]

const config = defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    viteTsConfigPaths({
      projects: ['./tsconfig.json'],
    }),
    tailwindcss(),
    tanstackStart({
      // Publish real HTML for the blog index and each article. This ensures
      // direct visits and refreshes work even if a CDN misses the SSR handler.
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        failOnError: true,
      },
      pages: blogPages.map((path) => ({
        path,
        prerender: {
          enabled: true,
          outputPath: `${path}/index.html`,
        },
      })),
    }),
    viteReact(),
  ],
})

export default config
