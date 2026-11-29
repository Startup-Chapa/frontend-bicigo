import axios from 'axios'

export class BaseApi {
  #http

  constructor() {
    this.#http = axios.create({
      baseURL: import.meta.env.VITE_BICIGO_API_URL || import.meta.env.VITE_LEARNING_PLATFORM_API_URL,
      headers: { 'Content-Type': 'application/json' }
    })

    // Peticion: adjunta el JWT guardado en el login.
    this.#http.interceptors.request.use(config => {
      const token = localStorage.getItem('bicigo_token')
      if (token) config.headers.Authorization = `Bearer ${token}`
      return config
    })

    // Respuesta: un 401 significa token vencido o invalido -> cerrar sesion.
    this.#http.interceptors.response.use(
        response => response,
        error => {
          const status = error.response?.status
          const url = error.config?.url ?? ''
          // El 401 de POST /tokens es "credenciales incorrectas", no "sesion vencida".
          // Lo muestra la vista de login; no debe limpiar nada ni redirigir.
          const isSignIn = url.includes('/tokens')

          if (status === 401 && !isSignIn) {
            localStorage.removeItem('bicigo_token')
            localStorage.removeItem('users')
            // Evita el bucle si ya estamos en una pantalla de /auth/
            if (!window.location.hash.startsWith('#/auth/')) {
              window.location.hash = '#/auth/login'
            }
          }
          return Promise.reject(error)
        }
    )
  }

  get http() { return this.#http }
}