export type Category = 'meals' | 'south' | 'quick' | 'snacks' | 'sweets' | 'drinks'

/** A dish in the shared catalog (photo + description). */
export interface Dish {
  id: string
  name: string
  desc: string
  category: Category
  prepMin: number
  veg: boolean
  /** Items that degrade fast (deck slide 18: crispy dosas, tea). */
  bestFresh?: boolean
}

/** A dish as sold by one canteen (own price + live stock). */
export interface MenuItem extends Dish {
  /** `${canteenId}~${dishId}` */
  id: string
  dishId: string
  canteenId: string
  price: number
  stock: number
  popular?: boolean
}

export interface Block {
  id: string
  name: string
  label: string
  /** Rough position on campus in metres, used for walking time. */
  x: number
  y: number
}

export interface Campus {
  id: string
  name: string
  city: string
  blocks: Block[]
}

export type CanteenKind = 'CC' | 'Canteen' | 'Café'

export interface Canteen {
  id: string
  campusId: string
  blockId: string
  name: string
  kind: CanteenKind
  /** Where PreServe orders are handed over, e.g. "Counter 1 & 2". */
  pickupPoint: string
  /** Typical "ready in" window in minutes, shown on cards. */
  readyIn: [number, number]
  tagline: string
  tags: string[]
  cover: string
  opens: string
  closes: string
  rating: number
}

/** Live, kitchen-controlled settings per canteen. */
export interface CanteenOps {
  slotCap: number
  delayMin: number
}

export type OrderStatus = 'placed' | 'preparing' | 'ready' | 'collected' | 'forfeited'

export interface OrderLine {
  itemId: string
  dishId: string
  name: string
  qty: number
  price: number
}

export type PayMethod = 'wallet' | 'upi'

/** How the student will eat: sealed box to carry away, or a tray at the canteen. */
export type Serving = 'packed' | 'dine-in'

export interface Order {
  id: string
  token: string
  canteenId: string
  userId: string
  userName: string
  regNo: string
  lines: OrderLine[]
  total: number
  /** Start of the 5-minute pickup block (demo-clock ms). */
  slotStart: number
  payMethod: PayMethod
  /** Missing on orders made before this option existed → treat as packed. */
  serving?: Serving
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
  leadMin: number
  slotMinutes: number
  autoKitchen: boolean
  sound: boolean
  highContrast: boolean
}

export interface User {
  id: string
  name: string
  regNo: string
  dept: string
  campusId: string
  wallet: number
}

export interface CartLine {
  itemId: string
  qty: number
}
