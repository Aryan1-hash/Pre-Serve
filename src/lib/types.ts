export type Category = 'meals' | 'quick' | 'snacks' | 'drinks'

export interface MenuItem {
  id: string
  name: string
  desc: string
  price: number
  category: Category
  emoji: string
  prepMin: number
  stock: number
  veg: boolean
  popular?: boolean
  /** Items that degrade fast (deck slide 18: crispy dosas, tea). */
  bestFresh?: boolean
}

export type OrderStatus = 'placed' | 'preparing' | 'ready' | 'collected' | 'forfeited'

export interface OrderLine {
  itemId: string
  name: string
  emoji: string
  qty: number
  price: number
}

export type PayMethod = 'wallet' | 'upi'

export interface Order {
  id: string
  token: string
  userId: string
  userName: string
  roll: string
  lines: OrderLine[]
  total: number
  /** Start of the 5-minute pickup block (demo-clock ms). */
  slotStart: number
  payMethod: PayMethod
  status: OrderStatus
  createdAt: number
  preparingAt?: number
  readyAt?: number
  collectedAt?: number
  forfeitedAt?: number
  shelf?: string
  handoverMs?: number
  simulated?: boolean
  /** Set when the throttling engine moved it to a later slot. */
  rerouted?: boolean
}

export interface Settings {
  slotCap: number
  slotMinutes: number
  leadMin: number
  delayMin: number
  autoKitchen: boolean
  sound: boolean
  highContrast: boolean
  canteenName: string
}

export interface User {
  id: string
  name: string
  roll: string
  dept: string
  walkMin: number
  wallet: number
}

export interface CartLine {
  itemId: string
  qty: number
}

export interface Break {
  label: string
  start: number
  end: number
}
