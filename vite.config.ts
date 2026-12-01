import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const buildTime = Date.now();

function versionPlugin(): Plugin {
  return {
    name: 'emit-version-json',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({
          version: buildTime,
          buildTime,
          builtAt: new Date(buildTime).toISOString(),
        }),
      });
    },
  };
}

function injectSwEnvPlugin(env: Record<string, string>): Plugin {
  const supabaseUrl = (env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  return {
    name: 'inject-sw-env',
    closeBundle() {
      const swDistPath = path.resolve(process.cwd(), 'dist', 'sw.js');
      if (!fs.existsSync(swDistPath)) return;
      const content = fs.readFileSync(swDistPath, 'utf8');
      const updated = content
        .replace(/__VITE_SUPABASE_URL__/g, supabaseUrl)
        .replace(/__VITE_SUPABASE_ANON_KEY__/g, supabaseAnonKey);
      fs.writeFileSync(swDistPath, updated, 'utf8');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), versionPlugin(), injectSwEnvPlugin(env)],
    define: {
      __APP_BUILD_TIME__: JSON.stringify(buildTime),
    },
    base: './',
    server: {
      port: 5173,
      open: false,
    },
  };
});
