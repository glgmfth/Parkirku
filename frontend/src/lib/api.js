import axios from 'axios'

export const TOKEN_KEY = 'apk_parkir_token'
export const USER_KEY = 'apk_parkir_user'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: { Accept: 'application/json' },
  timeout: 20000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const isAuthCall = error.config?.url?.includes('/auth/')
    if (status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export function apiErrorMessage(error, fallback = 'Terjadi kesalahan. Silakan coba lagi.') {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.errors?.email?.[0] ||
    error?.message ||
    fallback
  )
}

export function apiFieldErrors(error) {
  const errors = error?.response?.data?.errors
  if (!errors) return {}
  return Object.fromEntries(Object.entries(errors).map(([key, value]) => [key, value?.[0]]))
}

export default api
