import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';

/**
 * Vite 启动配置
 *
 * 这里只做最小必要配置：
 * 1. 挂载 Vue SFC 插件
 * 2. 提供 `@` -> `src` 的路径别名，便于后续继续扩展页面
 * 3. 固定开发端口为 5173，便于手动启动时直接访问
 */
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  server: {
    port: 5173,
    host: '0.0.0.0'
  }
});
