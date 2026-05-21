import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';
import { resolve } from 'path';

export default defineConfig(({ command }) => {
  // Dev mode - run the demo
  if (command === 'serve') {
    return {
      plugins: [react()],
      css: {
        postcss: './postcss.config.js',
      },
    };
  }

  // Build mode - build the library
  return {
    plugins: [
      react(),
      dts({ include: ['src'], insertTypesEntry: true }),
    ],
    css: {
      postcss: './postcss.config.js',
    },
    build: {
      lib: {
        entry: resolve(__dirname, 'src/index.ts'),
        name: 'DataLensReact',
        formats: ['es', 'cjs'],
        fileName: (format) => `index.${format === 'es' ? 'js' : 'cjs'}`,
      },
      rollupOptions: {
        external: ['react', 'react-dom', 'react/jsx-runtime'],
        output: {
          globals: {
            react: 'React',
            'react-dom': 'ReactDOM',
          },
        },
      },
    },
  };
});
