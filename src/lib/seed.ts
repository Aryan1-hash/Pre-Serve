import type { Category, MenuItem, Settings } from './types'

export const CATEGORIES: { id: Category | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'meals', label: 'Meals' },
  { id: 'quick', label: 'Quick bites' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'drinks', label: 'Drinks' },
]

export const CATEGORY_TINT: Record<Category, string> = {
  meals: '#FDF3DC',
  quick: '#EEF0FA',
  snacks: '#FDECE4',
  drinks: '#E6F4EC',
}

export const SEED_MENU: MenuItem[] = [
  { id: 'rajma-chawal', name: 'Rajma Chawal', desc: 'Comfort bowl with salad and achaar', price: 70, category: 'meals', emoji: '🍛', prepMin: 4, stock: 30, veg: true, popular: true },
  { id: 'masala-dosa', name: 'Masala Dosa', desc: 'Sambar and coconut chutney on the side', price: 60, category: 'meals', emoji: '🫓', prepMin: 8, stock: 20, veg: true, bestFresh: true },
  { id: 'mini-thali', name: 'Mini Thali', desc: '2 roti, dal, seasonal sabzi, jeera rice', price: 90, category: 'meals', emoji: '🍱', prepMin: 5, stock: 22, veg: true },
  { id: 'chole-bhature', name: 'Chole Bhature', desc: 'Two bhature, spicy chole, onion and lemon', price: 80, category: 'meals', emoji: '🥘', prepMin: 7, stock: 15, veg: true },
  { id: 'veg-sandwich', name: 'Veg Grilled Sandwich', desc: 'Cheese, capsicum, onion and tomato', price: 50, category: 'quick', emoji: '🥪', prepMin: 6, stock: 25, veg: true, popular: true },
  { id: 'paneer-roll', name: 'Paneer Tikka Roll', desc: 'Smoky paneer, mint mayo, pickled onion', price: 70, category: 'quick', emoji: '🌯', prepMin: 6, stock: 18, veg: true },
  { id: 'egg-roll', name: 'Double Egg Roll', desc: 'Two eggs, onion, green chilli, ketchup', price: 50, category: 'quick', emoji: '🌯', prepMin: 5, stock: 12, veg: false },
  { id: 'maggi', name: 'Masala Maggi', desc: 'With veggies. Ready to slurp', price: 40, category: 'quick', emoji: '🍜', prepMin: 5, stock: 35, veg: true },
  { id: 'samosa', name: 'Samosa (2 pc)', desc: 'Crisp aloo samosa with green chutney', price: 20, category: 'snacks', emoji: '🥟', prepMin: 2, stock: 40, veg: true, popular: true },
  { id: 'vada-pav', name: 'Vada Pav', desc: 'Mumbai-style, dry garlic chutney', price: 25, category: 'snacks', emoji: '🍔', prepMin: 3, stock: 30, veg: true },
  { id: 'poha', name: 'Indori Poha', desc: 'Sev, pomegranate and a squeeze of lemon', price: 30, category: 'snacks', emoji: '🍚', prepMin: 3, stock: 0, veg: true },
  { id: 'chai', name: 'Cutting Chai', desc: 'Adrak-elaichi, served hot', price: 10, category: 'drinks', emoji: '☕', prepMin: 2, stock: 120, veg: true, bestFresh: true, popular: true },
  { id: 'cold-coffee', name: 'Cold Coffee', desc: 'Thick, chilled, a little sweet', price: 45, category: 'drinks', emoji: '🧋', prepMin: 3, stock: 30, veg: true },
  { id: 'nimbu-pani', name: 'Nimbu Pani', desc: 'Fresh lime, black salt, mint', price: 20, category: 'drinks', emoji: '🍋', prepMin: 1, stock: 50, veg: true },
  { id: 'lassi', name: 'Sweet Lassi', desc: 'Thick Punjabi lassi with malai', price: 35, category: 'drinks', emoji: '🥛', prepMin: 2, stock: 3, veg: true },
]

export const SEED_SETTINGS: Settings = {
  slotCap: 15,
  slotMinutes: 5,
  leadMin: 15,
  delayMin: 0,
  autoKitchen: true,
  sound: true,
  highContrast: false,
  canteenName: 'Block C Canteen',
}

/** Mock timetable: same every day for the prototype. */
export const TIMETABLE = [
  { label: 'Short break', start: '10:50', end: '11:05' },
  { label: 'Lunch break', start: '13:00', end: '13:45' },
  { label: 'Tea break', start: '15:30', end: '15:50' },
]

export const DEPARTMENTS = ['CSE', 'ECE', 'Mechanical', 'Civil', 'BBA', 'B.Des', 'Biotech']

export const DEMO_USER = { name: 'Aarav Sharma', roll: '22BCS1047', dept: 'CSE', walkMin: 5 }

export const MOCK_NAMES = [
  'Ishita Verma', 'Kabir Mehta', 'Ananya Iyer', 'Rohan Gupta', 'Meera Nair', 'Arjun Singh', 'Sana Khan',
  'Dev Malhotra', 'Priya Reddy', 'Yash Agarwal', 'Tanvi Joshi', 'Aditya Rao', 'Nikhil Bansal', 'Riya Kapoor',
  'Harsh Chauhan', 'Simran Kaur', 'Vivek Pandey', 'Neha Bhatt', 'Kunal Saxena', 'Diya Menon', 'Aman Tiwari',
  'Pooja Das', 'Siddharth Jain', 'Kavya Pillai', 'Rahul Yadav', 'Aisha Siddiqui', 'Manav Arora', 'Sneha Kulkarni',
]

/** Average minutes a student loses to the counter queue (deck slide 4: 15 queue + 10 wait). */
export const MINUTES_SAVED_PER_ORDER = 12
