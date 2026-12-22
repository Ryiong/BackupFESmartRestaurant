import { defineConfig } from 'vite';

export default defineConfig({
    root: '',
    server: {
        host: '127.0.0.1',
        port: 5173,
        allowedHosts: true,
        open: '/templates/auth.html',
        proxy: {
            '/smart-restaurant': {
                target: 'http://localhost:8080',
                changeOrigin: true,
                configure: proxy => {
                    proxy.on('proxyReq', req => {
                        req.removeHeader('origin');
                    });
                },
            },
        },
    },
});