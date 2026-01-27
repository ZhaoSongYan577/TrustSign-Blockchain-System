import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import HomeView from '../views/HomeView.vue'
import ContractEditor from '../views/ContractEditor.vue'
import ProfileView from '../views/ProfileView.vue'
import ContractDetail from '../views/ContractDetail.vue'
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
      path: '/admin',
      name: 'admin',
      component: () => import('../views/AdminDashboard.vue')
    },
    {
      path: '/verify',
      name: 'verify',
      component: () => import('../views/VerifyView.vue')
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
    {
      path: '/collaboration',
      name: 'collaboration',
      component: SocialView
    }
  ]
})

export default router