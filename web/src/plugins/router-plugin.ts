import { createRouter, createWebHistory } from "vue-router"
import { authGuard } from "@auth0/auth0-vue"

import { APPLICATION_NAME } from "@/config"
import routes from "@/routes"
import useCurrentUser from "@/use/use-current-user"

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  document.title = to.meta.title ? `${APPLICATION_NAME}: ${to.meta.title}` : APPLICATION_NAME

  if (to.meta.requiresAuth === false) return true

  const isAuthenticated = await authGuard(to)
  if (!isAuthenticated) return false

  if (to.meta.requiresSystemAdmin !== true) return true

  // System configuration pages (Retentions, Categories, Yukon First Nations) are for
  // System Admins only, even by direct URL. See TK-24.
  const { isCached, isSystemAdmin, fetch } = useCurrentUser()
  if (!isCached.value) await fetch()
  if (isSystemAdmin.value === true) return true

  return { name: "ForbiddenPage" }
})

router.onError((error, to) => {
  if (
    error.message.includes("Failed to fetch dynamically imported module") ||
    error.message.includes("Importing a module script failed")
  ) {
    window.location.href = to.fullPath
  }
})

export default router
