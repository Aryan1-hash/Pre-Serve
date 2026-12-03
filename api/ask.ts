import { askGemini } from './_gemini.js'

// Vercel serverless function: POST /api/ask { query, time, options }
export default async function handler(req: { method?: string; body?: unknown }, res: { status: (n: number) => { json: (v: unknown) => void } }) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  const r = await askGemini(body as never, process.env.GEMINI_API_KEY)
  res.status(r.status).json(r.json)
}
