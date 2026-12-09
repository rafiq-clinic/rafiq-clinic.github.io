// @ts-nocheck
// العيادة الذكية — Edge Function: ai-search
// تحوّل سؤال الموظف بلغة طبيعية إلى فلاتر منظمة فقط. لا ترسل بيانات أي مريض إلى النموذج.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const MODEL = Deno.env.get('AI_SEARCH_MODEL') || 'claude-haiku-5-5';

const TOOL = {
  name: 'set_filters',
  description: 'Set the structured filters that match the staff request about patients. Use only the fields provided.',
  input_schema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Part of the patient name or phone number, as written.' },
      sex: { type: 'string', enum: ['m', 'f'] },
      age_min: { type: 'integer', description: 'Minimum age in years.' },
      age_max: { type: 'integer', description: 'Maximum age in years.' },
      blocked: { type: 'boolean', description: 'true only when asking for blocked patients.' },
      inactive_days: { type: 'integer', description: 'Patient has no attended visit in the last N days. Example: six months = 180, one year = 365.' },
      visited_within_days: { type: 'integer', description: 'Patient attended a visit in the last N days.' },
      upcoming_days: { type: 'integer', description: 'Patient has a booked appointment in the next N days.' },
      summary_ar: { type: 'string', description: 'One short sentence describing the interpreted filters, in the same language as the request.' },
    },
    required: ['summary_ar'],
  },
};

const SYSTEM = (today) => `You convert a clinic staff member's search request (Arabic or English, Saudi dialect possible) into filters for a patient list.
Rules:
- Always answer by calling set_filters. Do not answer in text.
- Convert periods to days: a week = 7, a month = 30, three months = 90, six months = 180, a year = 365.
- If the request is not a patient search, call set_filters with only summary_ar explaining that it could not be understood as a patient search.
- Never invent names. Use name only when the staff member mentions a name or phone.
- Today's date: ${today}.`;

function clean(input) {
  const out = {};
  const num = (v, lo, hi) => (Number.isFinite(Number(v)) ? Math.min(Math.max(Math.round(Number(v)), lo), hi) : undefined);
  if (typeof input.name === 'string' && input.name.trim()) out.name = input.name.trim().slice(0, 80);
  if (input.sex === 'm' || input.sex === 'f') out.sex = input.sex;
  const a = num(input.age_min, 0, 120); if (a !== undefined) out.age_min = a;
  const b = num(input.age_max, 0, 120); if (b !== undefined) out.age_max = b;
  if (input.blocked === true) out.blocked = true;
  const i = num(input.inactive_days, 1, 3650); if (i !== undefined) out.inactive_days = i;
  const v = num(input.visited_within_days, 1, 3650); if (v !== undefined) out.visited_within_days = v;
  const u = num(input.upcoming_days, 1, 365); if (u !== undefined) out.upcoming_days = u;
  const summary = typeof input.summary_ar === 'string' ? input.summary_ar.slice(0, 300) : '';
  return { filters: out, summary };
}

async function interpret(query, apiKey) {
  const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL, max_tokens: 400, system: SYSTEM(today),
      tools: [TOOL], tool_choice: { type: 'tool', name: 'set_filters' },
      messages: [{ role: 'user', content: query }],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('ai_provider:' + res.status);
  const block = (data.content || []).find((c) => c.type === 'tool_use' && c.name === 'set_filters');
  if (!block) throw new Error('ai_no_filters');
  return clean(block.input || {});
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const org = String(body.org_id || '');
    const query = String(body.query || '').trim();
    if (!/^[0-9a-f-]{36}$/.test(org)) return json({ error: 'org' }, 400);
    if (!query || query.length > 300) return json({ error: 'query' }, 400);

    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) return json({ error: 'ai_not_configured' }, 503);

    // المستخدم هو من ينفذ البحث: RLS في قاعدة البيانات يحدد ما يراه
    const user = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: who } = await user.auth.getUser();
    if (!who || !who.user) return json({ error: 'auth' }, 401);

    // v47: حد يومي لكل منشأة يحمي التكلفة (يُضبط بالمتغير AI_SEARCH_DAILY_LIMIT)
    const { data: allowed } = await user.rpc('ai_usage_bump', { p_kind: 'search', p_limit: Number(Deno.env.get('AI_SEARCH_DAILY_LIMIT') || 300) });
    if (allowed === false) return json({ error: 'ai_limit' }, 429);

    const { filters, summary } = await interpret(query, apiKey);
    const { data: rows, error } = await user.rpc('patients_smart_search', { p_org: org, p_f: filters });
    if (error) return json({ error: 'search_failed' }, 403);
    return json({ filters, summary, rows: rows || [] });
  } catch (e) {
    const m = String((e && e.message) || e);
    return json({ error: m.startsWith('ai_') ? m : 'server' }, m.startsWith('ai_') ? 502 : 500);
  }
});
