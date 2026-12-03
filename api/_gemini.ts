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
const MODELS = [process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview'].filter(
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
