import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:5000',
        ws: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) {
            return 'react-vendor';
          }
          if (id.includes('/leaflet') || id.includes('/react-leaflet') || id.includes('/@react-leaflet')) {
            return 'map-vendor';
          }
          if (id.includes('/recharts') || id.includes('/d3-') || id.includes('/victory-vendor')) {
            return 'charts-vendor';
          }
          if (id.includes('/socket.io-client') || id.includes('/engine.io-client')) {
            return 'socket-vendor';
          }
          return 'vendor';
        },
      },
    },
  },
});
