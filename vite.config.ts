import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const classicScriptPlugin = (): Plugin => ({
    name: 'classic-script-html',
    enforce: 'post',
    transformIndexHtml: (html: string): string =>
        html
            .replace(
                /<script\s+type="module"\s+crossorigin\s+src="([^"]+)"><\/script>/g,
                '<script defer src="$1"></script>'
            )
            .replace(/\s+crossorigin(?=\s|>)/g, ''),
});

export default defineConfig({
    root: 'src',
    base: './',
    plugins: [react(), classicScriptPlugin()],
    build: {
        outDir: '..',
        emptyOutDir: false,
        cssCodeSplit: false,
        rollupOptions: {
            output: {
                format: 'iife',
                inlineDynamicImports: true,
                entryFileNames: 'script.js',
                assetFileNames: (assetInfo) => {
                    if (assetInfo.name && assetInfo.name.endsWith('.css')) {
                        return 'style.css';
                    }
                    return 'assets/[name]-[hash][extname]';
                },
            },
        },
    },
});
