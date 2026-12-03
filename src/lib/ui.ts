import { create } from 'zustand'

export type Tone = 'ok' | 'warn' | 'info' | 'bad'
export interface Toast {
  id: number
  title: string
  body?: string
  tone: Tone
}

let n = 0
export const useToasts = create<{ toasts: Toast[]; push: (t: Omit<Toast, 'id' | 'tone'> & { tone?: Tone }) => void; drop: (id: number) => void }>(
  (set) => ({
    toasts: [],
    push: (t) => {
      const id = ++n
      set((s) => ({ toasts: [...s.toasts.slice(-2), { tone: 'info', ...t, id }] }))
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), 4200)
    },
    drop: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
  }),
)

export const toast = (title: string, body?: string, tone: Tone = 'info') => useToasts.getState().push({ title, body, tone })

// ── Sound: tiny Web Audio "ping" (deck slide 16: offline audio pings) ──
let ctx: AudioContext | null = null
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* no audio */
  }
}
export function ping(kind: 'new' | 'ready' = 'new') {
  try {
    ctx ??= new AudioContext()
    const tones = kind === 'new' ? [880, 1320] : [660, 990, 1320]
    tones.forEach((f, i) => {
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      const t0 = ctx!.currentTime + i * 0.12
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25)
      o.connect(g).connect(ctx!.destination)
      o.start(t0)
      o.stop(t0 + 0.3)
    })
  } catch {
    /* no audio */
  }
}

// ── Notifications ──
export async function notify(title: string, body: string, tag?: string) {
  navigator.vibrate?.([120, 60, 120])
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) return await reg.showNotification(title, { body, tag, icon: '/pwa-192x192.png', badge: '/pwa-64x64.png' })
  } catch {
    /* fall through */
  }
  try {
    new Notification(title, { body, tag, icon: '/pwa-192x192.png' })
  } catch {
    /* Android Chrome needs the SW path */
  }
}

// ── Install prompt ──
interface BIPEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
export const useInstall = create<{ evt: BIPEvent | null; installed: boolean }>(() => ({
  evt: null,
  installed:
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true),
}))
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    useInstall.setState({ evt: e as BIPEvent })
  })
  window.addEventListener('appinstalled', () => useInstall.setState({ evt: null, installed: true }))
}
export const isIOS = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
