import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";
import { readFileSync } from "fs";
import * as os from "os";
import { visualizer } from 'rollup-plugin-visualizer';
import stripTestAttributes from "./src/utils/vite-strip-test-attributes";
import viteCompression from 'vite-plugin-compression';

// https://vitejs.dev/config/
const pkgVersion = JSON.parse(readFileSync(path.resolve(__dirname, "package.json"), "utf-8")).version;

export default defineConfig(({ mode }) => {
  const isProduction = mode === 'production';
  const isHttps = process.env.VITE_HTTPS_ENABLED === 'true';
  // The Capacitor shell serves the build locally, so a service worker would
  // only cache the shell against itself.
  const isNativeBuild = process.env.VITE_NATIVE_BUILD === 'true';
  
  return {
    server: {
      host: "0.0.0.0",
      port: 8080,
      https: isHttps ? {
        key: path.resolve(__dirname, '../backend/localhost+2-key.pem'),
        cert: path.resolve(__dirname, '../backend/localhost+2.pem'),
      } : undefined,
      // Add historyApiFallback for SPA routing
      cors: true,
      proxy: isProduction ? undefined : {
        '/api': {
          target: process.env.VITE_API_URL || 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        },
      },
    },
    plugins: [
      react(),
      // Only strip data-testid attributes in production mode
      ...(isProduction ? [stripTestAttributes()] : []),
      ...(isProduction && !isNativeBuild ? [visualizer({
        open: true,
        gzipSize: true,
        brotliSize: true,
        filename: 'dist/stats.html', // Output file
        template: 'treemap', // or 'sunburst', 'network'
      })] : []),
      ...(isProduction && !isNativeBuild ? [viteCompression({
        verbose: true,
        disable: false,
        threshold: 10240, // Only compress files larger than 10kb
        algorithm: 'brotliCompress',
        ext: '.br',
        deleteOriginFile: false,
      })] : []),
      // Optionally, keep Gzip for wider compatibility or if specific CDNs prefer it as a fallback
      // isProduction && viteCompression({
      //   verbose: true,
      //   disable: false,
      //   threshold: 10240,
      //   algorithm: 'gzip',
      //   ext: '.gz',
      // }),
      VitePWA({
        // The Capacitor shell serves the bundle from the APK; a service worker
        // there would only cache the shell against itself.
        disable: isNativeBuild,
        registerType: 'prompt',
        injectRegister: isNativeBuild ? false : 'auto',
        manifest: {
          name: 'Chordium',
          short_name: 'Chordium',
          description: 'A modern, minimalist chord viewer app for guitar players.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#ffffff',
          theme_color: '#9b87f5',
          icons: [
            {
              src: 'favicon-96x96.png',
              sizes: '96x96',
              type: 'image/png'
            },
            {
              src: 'web-app-manifest-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable'
            },
            {
              src: 'web-app-manifest-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ],
          shortcuts: [
            {
              name: 'Search',
              short_name: 'Search',
              description: 'Find guitar chords',
              url: '/search',
              icons: [
                {
                  src: 'web-app-manifest-192x192.png',
                  sizes: '192x192',
                  type: 'image/png'
                }
              ]
            },
            {
              name: 'Upload',
              short_name: 'Upload',
              description: 'Upload a new chord sheet',
              url: '/upload',
              icons: [
                {
                  src: 'web-app-manifest-192x192.png',
                  sizes: '192x192',
                  type: 'image/png'
                }
              ]
            },
            {
              name: 'My Chord Sheets',
              short_name: 'My Songs',
              description: 'View your saved chord sheets',
              url: '/my-chord-sheets',
              icons: [
                {
                  src: 'web-app-manifest-192x192.png',
                  sizes: '192x192',
                  type: 'image/png'
                }
              ]
            }
          ]
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          // Activated without waiting to be asked, because asking is not always
          // possible: a build that crashes on load never renders the prompt that
          // would accept the next one, which leaves the reader stuck on the broken
          // build with no way forward. skipWaiting is run by the incoming worker, so
          // it takes over regardless of what the installed one would have done, and
          // is what makes a bad release recoverable at all.
          skipWaiting: true,

          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2,json}'],
          // Re-enable navigateFallback but with better caching
          navigateFallback: '/index.html',
          navigateFallbackAllowlist: [/^\/(?!.*\.(?:png|jpg|jpeg|svg|webp|gif|ico|js|css|woff2|json|txt|xml|webmanifest)).*/],
          // Only things the app does not ship itself are cached at runtime. Its own
          // code and shell are precached above, with a revision per build and
          // outdated ones pruned, so caching them here as well would serve an
          // index.html from the previous build that no reload could shift.
          runtimeCaching: [
            {
              // Cache the manifest file with CacheFirst strategy
              urlPattern: /manifest\.json$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'chordium-v2-manifest',
                expiration: {
                  maxEntries: 1,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/api\//,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'chordium-v2-api-responses',
                networkTimeoutSeconds: 10,
                expiration: {
                  maxEntries: 50,
                  maxAgeSeconds: 60 * 60 * 24, // 1 day
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\.(?:png|jpg|jpeg|svg|webp|gif|ico)$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'chordium-v2-images',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true, // Enable PWA in development
          type: 'module', // Use ES modules for better development experience
          navigateFallback: '/index.html',
        },
      }),
    ] as any,
    preview: {
      port: 4173,
      host: "0.0.0.0",
      // Enable proxy in preview mode for local testing
      proxy: {
        '/api': {
          target: process.env.VITE_API_URL || 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        },
      },
    },
    // The translation worker loads its models through a dynamic import, which
    // splits its code; the default iife output cannot express that.
    worker: {
      format: 'es',
    },
    build: {
      // Enable tree shaking
      minify: 'terser',
      terserOptions: {
        compress: {
          // Enable tree shaking optimizations
          passes: 2,
          pure_getters: true,
          drop_console: isProduction,
          drop_debugger: isProduction,
          unused: true,
          dead_code: true
        },
        mangle: {
          toplevel: true
        }
      },
      rollupOptions: {
        output: {
          // Remove empty chunks
          manualChunks: {
            // Group major libraries together
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'ui-components': [
              // UI library components - adjust based on your actual imports
              '@radix-ui/react-dialog',
              '@radix-ui/react-popover',
              '@radix-ui/react-dropdown-menu',
              '@radix-ui/react-tooltip',
              '@radix-ui/react-tabs'
            ],
            // Add more chunk definitions as needed
          },
          // Ensure no empty chunks are generated
          compact: true,
          // Improve code splitting
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js'
        },
        treeshake: {
          // Advanced tree shaking options
          moduleSideEffects: 'no-external', // More aggressive - assume no side effects except for external modules
          propertyReadSideEffects: false,  // Properties don't have side effects when read
          tryCatchDeoptimization: false,   // Don't preserve values inside try/catch blocks
          preset: 'recommended'            // Use recommended preset for best tree shaking
        },
        // Optimize dependencies too
        preserveEntrySignatures: 'strict',
      },
      // Increase warning threshold to 750KB (adjust as needed)
      chunkSizeWarningLimit: 750,
      sourcemap: mode !== 'production',
      // Don't emit assets that exceed the intended limit
      emptyOutDir: true
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
        "@music": path.resolve(__dirname, "./src/music"),
      },
    },
    define: {
      // Ensure environment variables are available at build time
      '__APP_VERSION__': JSON.stringify(pkgVersion),
      'process.env.VITE_API_URL': JSON.stringify(process.env.VITE_API_URL),
      'process.env.VITE_DEV_BUILD': JSON.stringify(process.env.VITE_DEV_BUILD),
      'process.env.VERCEL': JSON.stringify(process.env.VERCEL),
      // Distinguishes the production deployment from branch previews, so shared
      // jam links only get rewritten to the canonical host in production.
      'process.env.VERCEL_ENV': JSON.stringify(process.env.VERCEL_ENV),
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['vitest.setup.js', './src/test-setup.ts'],
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/cypress/**',
        '**/backend/**',
        '**/_archive/**',
        '**/.{idea,git,cache,output,temp}/**',
        '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build}.config.*'
      ],
      css: true,
      pool: 'forks',
      poolOptions: {
        forks: {
          singleFork: true,
          isolate: true,
        },
      },
      // Prevent memory leaks and timeouts
      testTimeout: 10000,
      hookTimeout: 10000,
      teardownTimeout: 5000,
      // Improve test isolation and memory management
      isolate: true,
      // Optimize concurrency based on available CPU cores
      maxConcurrency: Math.max(1, Math.floor(os.cpus().length / 2)),
      // Prevent hanging tests
      fileParallelism: true,
      // CPU-aware worker allocation for performance
      maxWorkers: Math.max(1, os.cpus().length - 1),
      // Silent console logs during tests to reduce memory usage
      silent: false,
      // Enable garbage collection between test files
      sequence: {
        shuffle: false,
        concurrent: false,
      },
      // Memory management for large test suites
      forceRerunTriggers: ['**/test-utils.tsx'],
      clearMocks: true,
      mockReset: true,
      restoreMocks: true,
    },
  };
});
