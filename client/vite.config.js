import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
        // Makes the app installable and lets it open without internet
        VitePWA({
            registerType: 'autoUpdate',
            manifest: {
                name: 'Digital Louage',
                short_name: 'Louage',
                description: 'Find a louage, see the queue and book your seats.',
                theme_color: '#e23636',
                background_color: '#ffffff',
                display: 'standalone',
                icons: [
                    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                    {
                        src: 'icon-512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'maskable'
                    }
                ]
            },
            workbox: {
                globPatterns: ['**/*.{js,css,html,svg,woff2}'],
                navigateFallbackDenylist: [/^\/api\//]
            }
        })
    ],
    test: {
        environment: 'jsdom',
        setupFiles: './setupTests.js'
    },
    server: {
        proxy: {
            // Requests to /api will be proxied to your backend server
            '/api': {
                target: 'http://localhost:5001',
                changeOrigin: true // Recommended for virtual-hosted sites
            }
        }
    }
});
