import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { collectionStatus } from './collection-status.js';

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET, COLLECTION_BROKER_URL, COLLECTION_RESULT_URL } =
    loadEnv(mode, process.cwd(), ['API_', 'COLLECTION_']);
  const apiTarget = API_PROXY_TARGET || 'http://localhost:8080';
  const proxy = { '/api': apiTarget };

  return {
    plugins: [
      react(),
      collectionStatus({ apiTarget, brokerUrl: COLLECTION_BROKER_URL, resultUrl: COLLECTION_RESULT_URL }),
    ],
    server: { proxy },
    preview: { proxy },
  };
});
