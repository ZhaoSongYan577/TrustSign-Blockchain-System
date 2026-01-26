import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import HomeView from '../views/HomeView.vue'
import ContractEditor from '../views/ContractEditor.vue'
import ProfileView from '../views/ProfileView.vue'
import ContractDetail from '../views/ContractDetail.vue'
// 👇 引入新写的协同页面
import SocialView from '../views/SocialView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'login',
      component: LoginView
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: HomeView
    },
    {
      path: '/contracts/create',
      name: 'create-contract',
      component: ContractEditor
    },
    {
      path: '/profile',
      name: 'profile',
      component: ProfileView
    },
    {
      path: '/contracts/detail/:id',
      name: 'contract-detail',
      component: ContractDetail
    },
    // 👇 新增：协同工作台路由
    {
      path: '/collaboration',
      name: 'collaboration',
      component: SocialView
    }
  ]
})

export default router