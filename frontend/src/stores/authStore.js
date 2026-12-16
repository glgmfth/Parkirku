import { create } from 'zustand'
import api, { TOKEN_KEY, USER_KEY } from '../lib/api'

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null')
  } catch {
    return null
  }
}

function persistUser(user) {
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user))
  else localStorage.removeItem(USER_KEY)
}

export const useAuthStore = create((set, get) => ({
  user: readStoredUser(),
  token: localStorage.getItem(TOKEN_KEY),
  loading: false,
  initialized: false,

  setSession({ token, user }) {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    persistUser(user)
    set({ token, user, initialized: true })
  },

  async login(credentials) {
    const { data } = await api.post('/auth/login', credentials)
    get().setSession({ token: data.token, user: data.user })
    return data.user
  },

  async registerUser(payload) {
    const { data } = await api.post('/auth/register', { ...payload, role: 'user' })
    get().setSession({ token: data.token, user: data.user })
    return data.user
  },

  async registerProvider(payload) {
    const { data } = await api.post('/auth/register', { ...payload, role: 'provider' })
    get().setSession({ token: data.token, user: data.user })
    return data.user
  },

  async fetchMe() {
    try {
      const { data } = await api.get('/auth/me')
      persistUser(data.data)
      set({ user: data.data, initialized: true })
    } catch (error) {
      const status = error?.response?.status
      if (status === 401 || status === 403) {
        get().clearSession()
      } else {
        // Transient failures (network, 429, 5xx) must not silently log the user out.
        set({ initialized: true })
      }
    }
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    set({ token: null, user: null, initialized: true })
  },

  async logout() {
    try {
      await api.post('/auth/logout')
    } finally {
      get().clearSession()
    }
  },

  hasRole(...roles) {
    const role = get().user?.role
    return Boolean(role) && roles.includes(role)
  },
}))
