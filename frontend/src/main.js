import { createApp } from 'vue';
import App from './App.vue';
import router from './router';

/**
 * Vue 应用启动入口
 *
 * 职责非常单一：
 * 1. 创建 Vue 应用实例
 * 2. 挂载路由系统
 * 3. 将根组件 App.vue 挂到 index.html 中的 #app
 *
 * 当前阶段没有引入 Element Plus，因为现有三大视图已经使用原生样式完成。
 * 这样可以避免额外增加 UI 库依赖，保持前端启动链路最短。
 */
createApp(App).use(router).mount('#app');
