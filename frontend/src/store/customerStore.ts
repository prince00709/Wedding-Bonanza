import { create } from 'zustand'
import { CUSTOMER_TOKEN, CUSTOMER_USER } from '../lib/api'
import { customerLogin, customerLogout, customerRegister, fetchCustomerMe, type Customer } from '../lib/commerce'

interface CustomerState {
  customer: Customer | null
  token: string | null
  ready: boolean
  hydrate: () => void
  refresh: () => Promise<Customer | null>
  login: (email: string, password: string) => Promise<Customer>
  register: (payload: { name: string; email: string; phone?: string; password: string; password_confirmation: string }) => Promise<Customer>
  logout: () => Promise<void>
  setCustomer: (customer: Customer) => void
}

function store(token: string, customer: Customer) {
  localStorage.setItem(CUSTOMER_TOKEN, token)
  localStorage.setItem(CUSTOMER_USER, JSON.stringify(customer))
}

function clear() {
  localStorage.removeItem(CUSTOMER_TOKEN)
  localStorage.removeItem(CUSTOMER_USER)
}

export const useCustomerStore = create<CustomerState>((set, get) => ({
  customer: null,
  token: null,
  ready: false,
  hydrate: () => {
    if (get().ready) return
    const token = localStorage.getItem(CUSTOMER_TOKEN)
    const raw = localStorage.getItem(CUSTOMER_USER)
    let customer: Customer | null = null
    try {
      customer = raw ? (JSON.parse(raw) as Customer) : null
    } catch {
      customer = null
    }
    set({ token, customer: token ? customer : null, ready: true })
  },
  refresh: async () => {
    const token = localStorage.getItem(CUSTOMER_TOKEN)
    if (!token) {
      set({ token: null, customer: null, ready: true })
      return null
    }
    try {
      const customer = await fetchCustomerMe()
      store(token, customer)
      set({ token, customer, ready: true })
      return customer
    } catch {
      clear()
      set({ token: null, customer: null, ready: true })
      return null
    }
  },
  login: async (email, password) => {
    const { token, customer } = await customerLogin({ email, password })
    store(token, customer)
    set({ token, customer, ready: true })
    return customer
  },
  register: async (payload) => {
    const { token, customer } = await customerRegister(payload)
    store(token, customer)
    set({ token, customer, ready: true })
    return customer
  },
  logout: async () => {
    try {
      await customerLogout()
    } catch {
      /* the token is discarded locally either way */
    }
    clear()
    set({ token: null, customer: null })
  },
  setCustomer: (customer) => {
    const token = get().token
    if (token) store(token, customer)
    set({ customer })
  },
}))
