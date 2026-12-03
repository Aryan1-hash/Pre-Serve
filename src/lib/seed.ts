import type { Campus, Canteen, CanteenOps, Category, Dish, MenuItem, Settings } from './types'

export const CATEGORY_LABEL: Record<Category, string> = {
  meals: 'Meals',
  south: 'South Indian',
  quick: 'Quick bites',
  snacks: 'Snacks',
  sweets: 'Sweets',
  drinks: 'Drinks',
}

/** Shared dish catalog. Photo for each lives at /food/<id>.webp (Wikimedia Commons, see photoCredits.ts). */
export const DISHES: Dish[] = [
  { id: 'rajma-chawal', name: 'Rajma Chawal', desc: 'Comfort bowl of rajma, jeera rice, salad and achaar', category: 'meals', prepMin: 4, veg: true },
  { id: 'chole-bhature', name: 'Chole Bhature', desc: 'Two fluffy bhature, spicy chole, onion and lemon', category: 'meals', prepMin: 7, veg: true },
  { id: 'thali', name: 'Veg Thali', desc: 'Roti, rice, dal, two sabzis, papad and salad', category: 'meals', prepMin: 5, veg: true },
  { id: 'aloo-paratha', name: 'Aloo Paratha', desc: 'Two parathas with curd, butter and pickle', category: 'meals', prepMin: 6, veg: true },
  { id: 'biryani', name: 'Chicken Biryani', desc: 'Hyderabadi dum biryani with raita and salan', category: 'meals', prepMin: 5, veg: false },
  { id: 'paneer-tikka', name: 'Paneer Tikka', desc: 'Tandoor-charred paneer, peppers, mint chutney', category: 'meals', prepMin: 9, veg: true },
  { id: 'misal-pav', name: 'Misal Pav', desc: 'Kolhapuri spicy misal, farsan, onion, two pav', category: 'meals', prepMin: 5, veg: true },
  { id: 'masala-dosa', name: 'Masala Dosa', desc: 'Crisp dosa, potato masala, sambar and chutney', category: 'south', prepMin: 8, veg: true, bestFresh: true },
  { id: 'idli', name: 'Idli Sambar', desc: 'Four soft idlis with sambar and coconut chutney', category: 'south', prepMin: 3, veg: true },
  { id: 'medu-vada', name: 'Medu Vada', desc: 'Two crisp lentil vadas with sambar', category: 'south', prepMin: 4, veg: true, bestFresh: true },
  { id: 'upma', name: 'Upma', desc: 'Rava upma with veggies, curry leaves and cashew', category: 'south', prepMin: 4, veg: true },
  { id: 'bisi-bele-bath', name: 'Bisi Bele Bath', desc: 'Spiced rice-lentil one-pot with boondi', category: 'south', prepMin: 4, veg: true },
  { id: 'poha', name: 'Kanda Poha', desc: 'Onion poha with sev, peanuts and pomegranate', category: 'south', prepMin: 3, veg: true },
  { id: 'sandwich', name: 'Bombay Grilled Sandwich', desc: 'Cheese, veggies, green chutney, grilled crisp', category: 'quick', prepMin: 6, veg: true },
  { id: 'kathi-roll', name: 'Paneer Kathi Roll', desc: 'Paratha roll with paneer tikka and pickled onion', category: 'quick', prepMin: 6, veg: true },
  { id: 'pav-bhaji', name: 'Pav Bhaji', desc: 'Buttery bhaji, two toasted pav, onion and lemon', category: 'quick', prepMin: 5, veg: true },
  { id: 'momos', name: 'Veg Momos', desc: 'Eight steamed momos with red chutney', category: 'quick', prepMin: 7, veg: true },
  { id: 'chowmein', name: 'Hakka Chowmein', desc: 'Wok-tossed noodles, cabbage, spring onion', category: 'quick', prepMin: 6, veg: true },
  { id: 'vada-pav', name: 'Vada Pav', desc: 'Mumbai-style with fried chilli and garlic chutney', category: 'snacks', prepMin: 3, veg: true },
  { id: 'samosa', name: 'Samosa (2 pc)', desc: 'Crisp aloo samosa with green and sweet chutney', category: 'snacks', prepMin: 2, veg: true },
  { id: 'pakora', name: 'Onion Pakora', desc: 'Crunchy onion bhajiya with mint chutney', category: 'snacks', prepMin: 4, veg: true, bestFresh: true },
  { id: 'jalebi', name: 'Jalebi (100 g)', desc: 'Hot, syrupy, crisp. Best eaten right away', category: 'sweets', prepMin: 3, veg: true, bestFresh: true },
  { id: 'chai', name: 'Cutting Chai', desc: 'Adrak-elaichi chai in a kulhad', category: 'drinks', prepMin: 2, veg: true, bestFresh: true },
  { id: 'filter-coffee', name: 'Filter Coffee', desc: 'Strong South Indian decoction coffee', category: 'drinks', prepMin: 2, veg: true, bestFresh: true },
  { id: 'cold-coffee', name: 'Cold Coffee', desc: 'Thick, chilled, with a dusting of cocoa', category: 'drinks', prepMin: 3, veg: true },
  { id: 'lassi', name: 'Sweet Lassi', desc: 'Thick Punjabi lassi with malai', category: 'drinks', prepMin: 2, veg: true },
  { id: 'shikanji', name: 'Shikanji', desc: 'Fresh lime soda, black salt, mint', category: 'drinks', prepMin: 1, veg: true },
  { id: 'sugarcane', name: 'Sugarcane Juice', desc: 'Freshly pressed with ginger and lemon', category: 'drinks', prepMin: 2, veg: true },
]

export const dishPhoto = (dishId: string) => `/food/${dishId}.webp`

// ── Campuses (mock) ──────────────────────────────────────────────────────────
export const CAMPUSES: Campus[] = [
  {
    id: 'lpu',
    name: 'Lovely Professional University',
    city: 'Phagwara, Punjab',
    blocks: [
      { id: '25', name: 'Block 25', label: 'North Academic', x: 0, y: 0 },
      { id: '26', name: 'Block 26', label: 'Central Innovation', x: 160, y: 70 },
      { id: '27', name: 'Block 27', label: 'Engineering', x: 320, y: 10 },
      { id: '28', name: 'Block 28', label: 'CSE & Management', x: 450, y: 140 },
    ],
  },
  {
    id: 'sit',
    name: 'Shivalik Institute of Technology',
    city: 'Mohali, Punjab',
    blocks: [
      { id: 'A', name: 'Block A', label: 'Admin & Library', x: 0, y: 0 },
      { id: 'B', name: 'Block B', label: 'Engineering', x: 230, y: 40 },
      { id: 'C', name: 'Block C', label: 'Management', x: 110, y: 260 },
      { id: 'D', name: 'Block D', label: 'Sciences', x: 430, y: 210 },
      { id: 'E', name: 'Block E', label: 'Hostels & Sports', x: 620, y: 470 },
    ],
  },
  {
    id: 'sie',
    name: 'Sahyadri Institute of Engineering',
    city: 'Pune, Maharashtra',
    blocks: [
      { id: 'M', name: 'Main Building', label: 'Admin & Civil', x: 0, y: 0 },
      { id: 'IT', name: 'IT Block', label: 'Computer & IT', x: 260, y: 90 },
      { id: 'ME', name: 'Mech Block', label: 'Mechanical & Workshops', x: 120, y: 340 },
      { id: 'G2', name: 'Gate 2', label: 'Parking & Bus stop', x: 470, y: 300 },
    ],
  },
  {
    id: 'ku',
    name: 'Kaveri University',
    city: 'Bengaluru, Karnataka',
    blocks: [
      { id: 'A', name: 'A Block', label: 'Humanities', x: 0, y: 0 },
      { id: 'B', name: 'B Block', label: 'Commerce & Law', x: 180, y: 160 },
      { id: 'C', name: 'C Block', label: 'Engineering', x: 420, y: 60 },
      { id: 'D', name: 'D Block', label: 'Design & Media', x: 380, y: 360 },
    ],
  },
]

type MenuSpec = [dishId: string, price: number, stock?: number, popular?: boolean]

const CANTEEN_SPECS: (Canteen & { menu: MenuSpec[] })[] = [
  // LPU
  {
    id: 'lpu-25', kind: 'Canteen', pickupPoint: 'Counter 1 & 2', readyIn: [8, 12], campusId: 'lpu', blockId: '25', name: 'Block 25 Canteen',
    tagline: 'Thalis and Punjabi classics for the North Academic blocks', tags: ['North Indian', 'Meals'],
    cover: 'thali', opens: '08:00', closes: '19:00', rating: 4.3,
    menu: [['thali', 80, 30, true], ['rajma-chawal', 60, 25, true], ['chole-bhature', 70, 20], ['aloo-paratha', 45, 25], ['samosa', 15, 50, true], ['chai', 10, 150], ['lassi', 30, 4]],
  },
  {
    id: 'lpu-26', kind: 'CC', pickupPoint: 'Counter A & B', readyIn: [10, 15], campusId: 'lpu', blockId: '26', name: 'Block 26 Food Hub',
    tagline: 'Rolls, momos and noodles near the Innovation centre', tags: ['Fast food', 'Chinese'],
    cover: 'momos', opens: '09:00', closes: '20:00', rating: 4.2,
    menu: [['momos', 60, 30, true], ['chowmein', 70, 25, true], ['kathi-roll', 70, 20], ['sandwich', 50, 25], ['pav-bhaji', 70, 18], ['cold-coffee', 50, 30], ['shikanji', 20, 40]],
  },
  {
    id: 'lpu-27', kind: 'Café', pickupPoint: 'Express Pickup Counter 2', readyIn: [10, 14], campusId: 'lpu', blockId: '27', name: 'Block 27 Cafeteria',
    tagline: 'Coffee, quick snacks and something sweet', tags: ['Café', 'Snacks'],
    cover: 'cold-coffee', opens: '08:30', closes: '18:00', rating: 4.4,
    menu: [['cold-coffee', 60, 30, true], ['filter-coffee', 25, 60], ['sandwich', 55, 20, true], ['vada-pav', 25, 30], ['pakora', 35, 20], ['jalebi', 30, 15], ['chai', 12, 120]],
  },
  {
    id: 'lpu-28', kind: 'CC', pickupPoint: 'Counters 1–4', readyIn: [12, 16], campusId: 'lpu', blockId: '28', name: 'Block 28 Food Court',
    tagline: 'Biryani, South Indian and tandoor for CSE & Management', tags: ['Food court', 'Biryani', 'South Indian'],
    cover: 'biryani', opens: '10:00', closes: '21:00', rating: 4.5,
    menu: [['biryani', 130, 35, true], ['masala-dosa', 60, 25, true], ['idli', 40, 30], ['paneer-tikka', 110, 15], ['pav-bhaji', 70, 20], ['sugarcane', 30, 40], ['lassi', 35, 20]],
  },
  // Shivalik
  {
    id: 'sit-c', kind: 'Canteen', pickupPoint: 'Counters 1 & 2', readyIn: [10, 14], campusId: 'sit', blockId: 'C', name: 'Block C Canteen', tagline: 'North Indian meals since 2009', tags: ['North Indian', 'Meals'],
    cover: 'chole-bhature', opens: '08:30', closes: '17:30', rating: 4.3,
    menu: [['rajma-chawal', 70, 30, true], ['chole-bhature', 80, 15, true], ['thali', 90, 22], ['aloo-paratha', 50, 25], ['samosa', 20, 40, true], ['pakora', 30, 20], ['jalebi', 30, 15], ['chai', 10, 120], ['lassi', 35, 3]],
  },
  {
    id: 'sit-b', kind: 'Canteen', pickupPoint: 'Express Counter', readyIn: [8, 12], campusId: 'sit', blockId: 'B', name: 'Dakshin Express', tagline: 'Dosas off the tawa, filter coffee on tap', tags: ['South Indian', 'Breakfast'],
    cover: 'masala-dosa', opens: '08:00', closes: '17:00', rating: 4.6,
    menu: [['masala-dosa', 60, 20, true], ['idli', 40, 30, true], ['medu-vada', 40, 24], ['upma', 35, 18], ['bisi-bele-bath', 60, 14], ['poha', 30, 0], ['filter-coffee', 20, 80, true]],
  },
  {
    id: 'sit-a', kind: 'CC', pickupPoint: 'Kiosk window', readyIn: [6, 10], campusId: 'sit', blockId: 'A', name: 'Quick Bites Kiosk', tagline: 'Rolls, sandwiches and street food', tags: ['Snacks', 'Rolls'],
    cover: 'kathi-roll', opens: '09:00', closes: '18:00', rating: 4.1,
    menu: [['sandwich', 50, 25, true], ['kathi-roll', 70, 18, true], ['vada-pav', 25, 30], ['pav-bhaji', 70, 20], ['momos', 60, 24, true], ['cold-coffee', 45, 30], ['shikanji', 20, 50]],
  },
  {
    id: 'sit-d', kind: 'Café', pickupPoint: 'Juice counter', readyIn: [4, 8], campusId: 'sit', blockId: 'D', name: 'Press & Pour', tagline: 'Fresh juices and shakes', tags: ['Drinks', 'Juices'],
    cover: 'sugarcane', opens: '09:00', closes: '17:00', rating: 4.4,
    menu: [['sugarcane', 30, 40, true], ['shikanji', 20, 50], ['lassi', 40, 20, true], ['cold-coffee', 50, 25]],
  },
  {
    id: 'sit-e', kind: 'Canteen', pickupPoint: 'Main counter', readyIn: [10, 15], campusId: 'sit', blockId: 'E', name: 'Night Canteen', tagline: 'Late-night biryani and chai for hostellers', tags: ['Dinner', 'Late night'],
    cover: 'biryani', opens: '18:00', closes: '23:30', rating: 4.5,
    menu: [['biryani', 120, 30, true], ['paneer-tikka', 110, 15], ['chowmein', 70, 25, true], ['momos', 60, 30], ['chai', 15, 100]],
  },
  // Sahyadri
  {
    id: 'sie-main', kind: 'Canteen', pickupPoint: 'Counter 1', readyIn: [8, 12], campusId: 'sie', blockId: 'M', name: 'Main Canteen', tagline: 'Pune favourites, fast', tags: ['Maharashtrian', 'Meals'],
    cover: 'misal-pav', opens: '08:00', closes: '17:30', rating: 4.4,
    menu: [['misal-pav', 60, 25, true], ['poha', 30, 30, true], ['vada-pav', 20, 50, true], ['pav-bhaji', 70, 20], ['thali', 85, 20], ['chai', 10, 120]],
  },
  {
    id: 'sie-it', kind: 'Café', pickupPoint: 'Pickup shelf', readyIn: [8, 12], campusId: 'sie', blockId: 'IT', name: 'IT Block Café', tagline: 'Fuel for late labs', tags: ['Café', 'Chinese'],
    cover: 'momos', opens: '09:00', closes: '19:00', rating: 4.2,
    menu: [['momos', 60, 30, true], ['chowmein', 70, 25, true], ['sandwich', 50, 20], ['kathi-roll', 70, 15], ['cold-coffee', 45, 30]],
  },
  // Kaveri
  {
    id: 'ku-darshini', kind: 'Canteen', pickupPoint: 'Counter 2', readyIn: [5, 9], campusId: 'ku', blockId: 'A', name: 'Campus Darshini', tagline: 'Stand-up South Indian, Bengaluru style', tags: ['South Indian'],
    cover: 'idli', opens: '07:30', closes: '16:30', rating: 4.7,
    menu: [['idli', 35, 40, true], ['masala-dosa', 55, 25, true], ['medu-vada', 35, 30], ['bisi-bele-bath', 55, 15], ['upma', 30, 20], ['filter-coffee', 18, 100, true]],
  },
  {
    id: 'ku-fc', kind: 'CC', pickupPoint: 'Counters 1–3', readyIn: [10, 15], campusId: 'ku', blockId: 'D', name: 'D Block Food Court', tagline: 'Biryani, tandoor and juices', tags: ['North Indian', 'Biryani'],
    cover: 'biryani', opens: '11:00', closes: '20:00', rating: 4.3,
    menu: [['biryani', 140, 30, true], ['chole-bhature', 90, 15], ['paneer-tikka', 120, 15], ['sandwich', 60, 20], ['sugarcane', 30, 40], ['jalebi', 40, 15]],
  },
]

export const CANTEENS: Canteen[] = CANTEEN_SPECS.map(({ menu: _menu, ...c }) => c)

export function seedMenu(): MenuItem[] {
  return CANTEEN_SPECS.flatMap((c) =>
    c.menu.map(([dishId, price, stock = 25, popular]) => {
      const d = DISHES.find((x) => x.id === dishId)!
      return { ...d, id: `${c.id}~${dishId}`, dishId, canteenId: c.id, price, stock, popular }
    }),
  )
}

export function seedOps(): Record<string, CanteenOps> {
  return Object.fromEntries(CANTEENS.map((c) => [c.id, { slotCap: 15, delayMin: 0 }]))
}

export const SEED_SETTINGS: Settings = {
  leadMin: 15,
  slotMinutes: 5,
  autoKitchen: true,
  sound: true,
  highContrast: false,
}

export const DEPARTMENTS = ['CSE', 'ECE', 'Mechanical', 'Civil', 'BBA', 'B.Des', 'Biotech', 'Law']

export const DEMO_USER = { name: 'Aarav Sharma', regNo: '12215047', dept: 'CSE' }

export const MOCK_NAMES = [
  'Ishita Verma', 'Kabir Mehta', 'Ananya Iyer', 'Rohan Gupta', 'Meera Nair', 'Arjun Singh', 'Sana Khan',
  'Dev Malhotra', 'Priya Reddy', 'Yash Agarwal', 'Tanvi Joshi', 'Aditya Rao', 'Nikhil Bansal', 'Riya Kapoor',
  'Harsh Chauhan', 'Simran Kaur', 'Vivek Pandey', 'Neha Bhatt', 'Kunal Saxena', 'Diya Menon', 'Aman Tiwari',
  'Pooja Das', 'Siddharth Jain', 'Kavya Pillai', 'Rahul Yadav', 'Aisha Siddiqui', 'Manav Arora', 'Sneha Kulkarni',
]

/** Average minutes a student loses to the counter queue (deck slide 4: 15 queue + 10 wait). */
export const MINUTES_SAVED_PER_ORDER = 12

// ── Lookups ──────────────────────────────────────────────────────────────────
export const campusById = (id?: string) => CAMPUSES.find((c) => c.id === id)
export const canteenById = (id?: string) => CANTEENS.find((c) => c.id === id)
export const canteensOf = (campusId?: string) => CANTEENS.filter((c) => c.campusId === campusId)
export function blockOf(c: Canteen) {
  return campusById(c.campusId)!.blocks.find((b) => b.id === c.blockId)!
}
export function blockById(campusId: string | undefined, blockId: string | null | undefined) {
  return campusById(campusId)?.blocks.find((b) => b.id === blockId)
}

/** Walking minutes between two blocks (~75 m/min, 1 min minimum). */
export function walkMin(campusId: string, fromBlock: string, toBlock: string) {
  const bl = campusById(campusId)?.blocks
  const a = bl?.find((b) => b.id === fromBlock)
  const b = bl?.find((x) => x.id === toBlock)
  if (!a || !b) return 5
  return Math.max(1, Math.round(Math.hypot(a.x - b.x, a.y - b.y) / 75))
}
