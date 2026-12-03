/**
 * Gemini meal finder: turns a student's free-text craving into picks from the
 * live menus of open canteens. Shared by the Vercel function and the Vite dev server.
 */
export interface MenuOption {
  itemId: string
  name: string
  canteen: string
  price: number
  veg: boolean
  prepMin: number
  walkMin: number | null
  category: string
}

export interface AskBody {
  query: string
  time: string
  options: MenuOption[]
}

export interface AskResult {
  reply: string
  picks: { itemId: string; reason: string }[]
}

// Tried in order; the next one is used when a model is busy (503/429) or retired (404).
const MODELS = [process.env.GEMINI_MODEL, 'gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3.1-flash-lite', 'gemini-3-flash-preview'].filter(
  (m, i, a): m is string => !!m && a.indexOf(m) === i,
)

export async function askGemini(body: AskBody, apiKey: string | undefined): Promise<{ status: number; json: AskResult | { error: string } }> {
  if (!apiKey) return { status: 503, json: { error: 'Gemini is not configured on this server (GEMINI_API_KEY missing).' } }
  const query = String(body?.query ?? '').slice(0, 300).trim()
  const options = Array.isArray(body?.options) ? body.options.slice(0, 120) : []
  if (!query) return { status: 400, json: { error: 'Tell me what you are craving.' } }
  if (!options.length) return { status: 400, json: { error: 'No open canteens to choose from right now.' } }

  const prompt = [
    'You are PreServe, a friendly campus canteen assistant at an Indian university.',
    `It is ${body.time}. A student between classes asks: "${query}"`,
    'Pick the 1 to 3 best dishes for them ONLY from this live menu (JSON). Respect budget, veg/non-veg, spice, hunger and time limits they mention.',
    'Prefer short prep time and short walks when they are in a hurry. Never invent items or prices.',
    JSON.stringify(options),
    'Reply with a one-sentence friendly summary in "reply", and for each pick give its exact itemId and a short reason (max 14 words) mentioning price, prep or walk time.',
  ].join('\n')

  const request = JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            reply: { type: 'STRING' },
            picks: {
              type: 'ARRAY',
              items: { type: 'OBJECT', properties: { itemId: { type: 'STRING' }, reason: { type: 'STRING' } }, required: ['itemId', 'reason'] },
            },
          },
          required: ['reply', 'picks'],
        },
      },
    })
  let res: Response | undefined
  for (const model of MODELS) {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: request,
    })
    if (res.ok || ![404, 429, 500, 503].includes(res.status)) break
  }
  if (!res) return { status: 502, json: { error: 'Gemini is unavailable right now.' } }
  if (!res.ok) return { status: 502, json: { error: `Gemini error ${res.status}: ${(await res.text()).slice(0, 200)}` } }
  const data = await res.json()
  const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}'
  let parsed: AskResult
  try {
    parsed = JSON.parse(text)
  } catch {
    return { status: 502, json: { error: 'Gemini returned an unreadable answer. Try again.' } }
  }
  const valid = new Set(options.map((o) => o.itemId))
  parsed.picks = (parsed.picks ?? []).filter((p) => valid.has(p.itemId)).slice(0, 3)
  return { status: 200, json: parsed }
}

// ── PreServe assistant: free text (typed or spoken) → a ready-to-pay cart ──

export interface AssistItem {
  itemId: string
  canteenId: string
  name: string
  price: number
  veg: boolean
  prepMin: number
  stock: number
  category: string
}
export interface AssistCanteen {
  id: string
  name: string
  block: string
  walkMin: number | null
  open: boolean
}
export interface AssistBody {
  message: string
  history?: { role: 'user' | 'assistant'; text: string }[]
  time: string
  here: string | null
  canteens: AssistCanteen[]
  items: AssistItem[]
  /** The student's own recent orders (newest first). */
  orders?: Record<string, unknown>[]
}
type Lines = { itemId: string; qty: number }[]
export interface AssistResult {
  status: 'ok' | 'over_budget' | 'not_found' | 'need_info' | 'answer'
  reply: string
  budget: number | null
  pick: { canteenId: string; items: Lines; total: number } | null
  alternatives: { canteenId: string; items: Lines; total: number; note: string }[]
  chips: string[]
}

const linesSchema = {
  type: 'ARRAY',
  items: { type: 'OBJECT', properties: { itemId: { type: 'STRING' }, qty: { type: 'INTEGER' } }, required: ['itemId', 'qty'] },
}

async function callGemini(apiKey: string, contents: unknown, schema: unknown, models: string[] = MODELS) {
  const request = JSON.stringify({ contents, generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: schema } })
  let res: Response | undefined
  for (const model of models) {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: request,
    })
    if (res.ok || ![404, 429, 500, 503].includes(res.status)) break
  }
  if (!res || !res.ok) throw new Error(`Gemini error ${res?.status ?? ''}`)
  const data = await res.json()
  return JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}')
}

export async function assistOrder(body: AssistBody, apiKey: string | undefined): Promise<{ status: number; json: AssistResult | { error: string } }> {
  if (!apiKey) return { status: 503, json: { error: 'Gemini is not configured on this server.' } }
  const message = String(body?.message ?? '').slice(0, 400).trim()
  if (!message) return { status: 400, json: { error: 'Tell me what you want to eat.' } }
  const canteens = (body.canteens ?? []).slice(0, 20)
  const items = (body.items ?? []).slice(0, 200)
  const history = (body.history ?? []).slice(-6)
  const orders = (body.orders ?? []).slice(0, 5)

  const prompt = `You are Petu, PreServe's cheerful, always-hungry food buddy at an Indian university. If you refer to yourself, you are Petu. Students talk to you in English, Hindi or Hinglish, typed or spoken.
Time now: ${body.time}. Student is currently in: ${body.here ?? 'unknown block'}.

You do two jobs:
A) Ordering: turn a food request into ONE cart from ONE canteen that the student can pay for immediately.
B) Order help: answer questions about the student's own orders ("is my order placed?", "ready hua?", "which shelf?", "kab tak milega?", "kitna refund mila?", "what did I order?").

The student's own recent orders, newest first (status: placed = paid and confirmed, waiting for the kitchen; preparing = being cooked; ready = waiting on the shelf; collected = picked up; forfeited = not collected in time; cancelled = cancelled with a 50% refund):
${orders.length ? JSON.stringify(orders) : '[] (no orders yet)'}

Data (JSON). Canteens (open=false means closed now, walkMin = walking minutes from the student):
${JSON.stringify(canteens)}
Menu items (stock 0 = sold out):
${JSON.stringify(items)}

Rules:
- Use ONLY itemIds from the menu. Never invent dishes or prices. In reply and chips, only name dishes that exist in the menu data above (no burgers, pizza etc. unless they are listed). Only open canteens, only items with stock > 0, qty <= stock.
- One order = one canteen. Prefer the canteen that has everything requested; among those, the shortest walk; then lower total.
- Quantities: "2 samosa" = qty 2. If no quantity, use 1. Match dishes loosely ("dosa" can be "Masala Dosa", "chai" can be "Cutting Chai").
- Budget: read it from words like "under 80", "80 ke andar", "budget 100", "₹60". total = sum(price*qty) must be <= budget for status "ok".
- status "ok": pick fits everything (and the budget if given). reply: one friendly sentence naming canteen, total and walk time.
- status "over_budget": the requested dish exists but nothing fits the budget. pick = the cheapest way to get exactly what they asked (it will be shown with an "Add anyway" button). alternatives = up to 2 carts that DO fit the budget with similar food. reply says how much over budget it is.
- status "not_found": the dish is not on any open menu or is sold out everywhere. Say that plainly (mention "sold out" or "closed" if that is the reason). pick = null. alternatives = up to 2 similar options within budget.
- status "need_info": the request is too vague to choose (e.g. "kuch bhi"). Ask ONE short question in reply. pick = null.
- chips: 2-3 short follow-up replies the student might tap, e.g. "Raise to ₹100", "Veg only", "Add a chai", "Nearest canteen". Use the student's language style.
- status "answer": for order-help questions (job B) or general questions about PreServe. Never say food is being cooked unless status is "preparing"; "placed" means paid and confirmed, the kitchen hasn't started yet. Answer ONLY from the orders data above: token, status in plain words, expected ready time / minutes left, shelf and pickup point when ready, collect-by time, refund. If there are no orders, say they haven't ordered anything yet and offer to help order. Never invent an order, time or shelf. pick = null, alternatives = [].
- If the question is unrelated to food or orders, reply briefly that you only help with canteen orders (status "answer").
- Keep reply under 40 words. Match the student's language (Hinglish in, Hinglish out).`

  const contents = [
    ...history.map((h) => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.text }] })),
    { role: 'user', parts: [{ text: `${prompt}\n\nStudent says: "${message}"` }] },
  ]
  const schema = {
    type: 'OBJECT',
    properties: {
      status: { type: 'STRING', enum: ['ok', 'over_budget', 'not_found', 'need_info', 'answer'] },
      reply: { type: 'STRING' },
      budget: { type: 'NUMBER', nullable: true },
      pick: { type: 'OBJECT', nullable: true, properties: { canteenId: { type: 'STRING' }, items: linesSchema }, required: ['canteenId', 'items'] },
      alternatives: {
        type: 'ARRAY',
        items: { type: 'OBJECT', properties: { canteenId: { type: 'STRING' }, items: linesSchema, note: { type: 'STRING' } }, required: ['canteenId', 'items', 'note'] },
      },
      chips: { type: 'ARRAY', items: { type: 'STRING' } },
    },
    required: ['status', 'reply', 'alternatives', 'chips'],
  }

  let raw: { status?: string; reply?: string; budget?: number | null; pick?: { canteenId: string; items: Lines } | null; alternatives?: { canteenId: string; items: Lines; note: string }[]; chips?: string[] }
  try {
    // Fast model first: students are waiting between classes.
    raw = await callGemini(apiKey, contents, schema, [...new Set([process.env.GEMINI_ASSIST_MODEL || 'gemini-flash-lite-latest', ...MODELS])])
  } catch (e) {
    return { status: 502, json: { error: e instanceof Error ? e.message : 'Gemini is unavailable right now.' } }
  }

  // Validate everything against the live menu: Gemini can't invent items, prices or quantities.
  const openIds = new Set(canteens.filter((c) => c.open).map((c) => c.id))
  const clean = (canteenId: string, lines: Lines) => {
    if (!openIds.has(canteenId)) return null
    const merged = new Map<string, number>()
    for (const l of lines ?? []) {
      const it = items.find((x) => x.itemId === l.itemId && x.canteenId === canteenId && x.stock > 0)
      if (it) merged.set(it.itemId, Math.min(it.stock, 10, (merged.get(it.itemId) ?? 0) + Math.max(1, Math.round(l.qty || 1))))
    }
    const out = [...merged].map(([itemId, qty]) => ({ itemId, qty }))
    if (!out.length) return null
    const total = out.reduce((a, l) => a + l.qty * (items.find((x) => x.itemId === l.itemId)?.price ?? 0), 0)
    return { canteenId, items: out, total }
  }
  const budget = typeof raw.budget === 'number' && raw.budget > 0 ? raw.budget : null
  const pick = raw.pick ? clean(raw.pick.canteenId, raw.pick.items) : null
  const alternatives = (raw.alternatives ?? [])
    .map((a) => {
      const c = clean(a.canteenId, a.items)
      return c ? { ...c, note: String(a.note ?? '').slice(0, 80) } : null
    })
    .filter((a): a is NonNullable<typeof a> => !!a && (!budget || a.total <= budget))
    .slice(0, 2)
  let status = (['ok', 'over_budget', 'not_found', 'need_info', 'answer'].includes(raw.status ?? '') ? raw.status : 'need_info') as AssistResult['status']
  if (status === 'answer') return { status: 200, json: { status, reply: String(raw.reply ?? '').slice(0, 400), budget: null, pick: null, alternatives: [], chips: (raw.chips ?? []).map(String).slice(0, 3) } }
  if (status === 'ok' && !pick) status = alternatives.length ? 'not_found' : 'need_info'
  let reply = String(raw.reply ?? '').slice(0, 300)
  // The server owns the arithmetic: correct Gemini if its budget verdict disagrees with the real total.
  if (pick && budget && status === 'ok' && pick.total > budget) status = 'over_budget'
  if (pick && status === 'over_budget' && (!budget || pick.total <= budget)) {
    status = 'ok'
    const c = canteens.find((x) => x.id === pick.canteenId)
    const names = pick.items.map((l) => `${l.qty}× ${items.find((x) => x.itemId === l.itemId)?.name}`).join(', ')
    reply = `${names} from ${c?.name ?? 'the canteen'}, ₹${pick.total}${budget ? ` (within your ₹${budget})` : ''}${c?.walkMin != null ? `, ${c.walkMin} min walk` : ''}.`
  }
  return {
    status: 200,
    json: { status, reply, budget, pick, alternatives, chips: (raw.chips ?? []).map(String).slice(0, 3) },
  }
}
