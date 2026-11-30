import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { iamApi } from '../infrastructure/iam-api.js'

export const PLANS = Object.freeze({
  TARIFA: 'tarifa',
  PRO: 'pro'
})

export const useIamStore = defineStore('iam', () => {
  const currentUser = ref(null)
  const token       = ref(localStorage.getItem('bicigo_token') || null)
  const errors      = ref([])
  const loading     = ref(false)

  const isAuthenticated = computed(() => !!token.value && !!currentUser.value)
  const isTarifa        = computed(() => currentUser.value?.plan === PLANS.TARIFA)
  const canManageMaintenance = computed(() => ['ADMIN', 'OPERATOR'].includes(currentUser.value?.role))
  const isPro           = computed(() => currentUser.value?.plan === PLANS.PRO)

  // Rehydrate user from localStorage on cold load
  const savedUser = localStorage.getItem('users')
  if (savedUser) {
    try { currentUser.value = JSON.parse(savedUser) } catch {}
  }

  /** Guarda el perfil. NO toca el token: refreshProfile() tambien usa esto. */
  function persistSession(user) {
    const { password: _password, ...sessionUser } = user
    currentUser.value = sessionUser
    localStorage.setItem('users', JSON.stringify(sessionUser))
  }

  /** Guarda el JWT emitido por POST /tokens. */
  function setToken(jwt) {
    token.value = jwt
    localStorage.setItem('bicigo_token', jwt)
  }

  async function login(email, password) {
    errors.value = []
    loading.value = true
    try {
      // 1) Pedir el JWT. El servidor verifica la contrasena; 401 si no coincide.
      const res = await iamApi.login(email, password)
      const jwt = res.data?.token
      if (!jwt) {
        errors.value = ['invalidCredentials']
        return false
      }

      // 2) Guardarlo PRIMERO: la llamada siguiente ya viaja con el header.
      setToken(jwt)

      // 3) /tokens solo trae id, email, username y token.
      //    El perfil completo (plan, balance, role) viene de /users/{id}.
      const profile = await iamApi.getProfile(res.data.id)
      if (profile.status !== 200) {
        console.error(`${profile.status}, ${profile.statusText}`)
        logout()
        errors.value = ['invalidCredentials']
        return false
      }

      persistSession(profile.data)
      return true
    } catch (e) {
      // Deja la sesion limpia si fallo despues de guardar el token.
      logout()
      errors.value = ['invalidCredentials']
      return false
    } finally {
      loading.value = false
    }
  }

  async function register(data) {
    errors.value = []
    loading.value = true
    try {
      const payload = { ...data, plan: data.plan || PLANS.TARIFA }
      const res = await iamApi.register(payload)
      if (![200, 201].includes(res.status)) { console.error(`${res.status}, ${res.statusText}`); return false }
      // POST /users no emite token: hay que iniciar sesion para obtenerlo.
      return await login(data.email, data.password)
    } catch (e) {
      // 409 = el correo ya existe (lo decide el backend).
      errors.value = ['registerError']
      return false
    } finally {
      loading.value = false
    }
  }

  async function updateProfile(data) {
    if (!currentUser.value?.id) return false
    errors.value = []
    loading.value = true
    try {
      const res = await iamApi.updateProfile(currentUser.value.id, data)
      if (res.status !== 200) { console.error(`${res.status}, ${res.statusText}`); return false }
      const { password: _password, ...sessionUser } = res.data
      currentUser.value = sessionUser
      localStorage.setItem('users', JSON.stringify(sessionUser))
      return true
    } catch (e) {
      errors.value = ['updateError']
      return false
    } finally {
      loading.value = false
    }
  }

  async function requestPasswordReset(email) {
    errors.value = []
    loading.value = true
    try {
      await iamApi.requestPasswordReset(email)
      return true
    } catch (e) {
      errors.value = ['resetError']
      return false
    } finally {
      loading.value = false
    }
  }

  // Single-flight guard so sidebar and map view racing on mount don't double-GET.
  let refreshPromise = null

  async function refreshProfile() {
    if (!currentUser.value?.id) return false
    if (refreshPromise) return refreshPromise
    refreshPromise = (async () => {
      try {
        const res = await iamApi.getProfile(currentUser.value.id)
        if (res.status !== 200) { console.error(`${res.status}, ${res.statusText}`); return false }
        persistSession(res.data)
        return true
      } catch (e) {
        console.error('refreshProfile failed', e)
        return false
      } finally {
        refreshPromise = null
      }
    })()
    return refreshPromise
  }

  function applyPlanUpgrade(planKey) {
    if (!currentUser.value) return
    if (!Object.values(PLANS).includes(planKey)) return
    currentUser.value = { ...currentUser.value, plan: planKey }
    localStorage.setItem('users', JSON.stringify(currentUser.value))
  }

  function logout() {
    currentUser.value = null
    token.value = null
    localStorage.removeItem('bicigo_token')
    localStorage.removeItem('users')
  }

  return {
    currentUser, token, errors, loading,
    isAuthenticated, isTarifa, isPro, canManageMaintenance,
    login, register, updateProfile, requestPasswordReset, refreshProfile, applyPlanUpgrade, logout
  }
})
