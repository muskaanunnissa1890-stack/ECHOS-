import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-helium';
const GEMINI_TIMEOUT_MS = 15_000;

function logStep(route: string, message: string): void {
  console.log(`[${new Date().toISOString()}] [${route}] ${message}`);
}

const VALID_CATEGORIES = [
  'Road and pothole',
  'Garbage and sanitation',
  'Water leakage',
  'Streetlight malfunction',
  'Drainage',
  'Public infrastructure',
  'Environmental concerns',
  'Other',
] as const;

const VALID_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'] as const;

const analyzeSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().min(4).max(2500),
  category: z.string().max(80).optional(),
  address: z.string().max(300).optional(),
  imageBase64: z.string().max(8_000_000).optional(),
  imageMimeType: z
    .enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
    .optional(),
});

const compactIssueSchema = z.object({
  id: z.string(),
  reportCode: z.string(),
  title: z.string(),
  description: z.string().optional(),
  category: z.string(),
  severity: z.string(),
  status: z.string(),
  area: z.string(),
  address: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
  createdAt: z.string().optional(),
});

const duplicateSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().min(4).max(2500),
  category: z.string().max(80),
  latitude: z.number(),
  longitude: z.number(),
  existingIssues: z.array(compactIssueSchema).max(60),
});

const summarySchema = z.object({
  issues: z.array(compactIssueSchema).min(1).max(80),
});

const askSchema = z.object({
  question: z.string().min(2).max(600),
  issues: z.array(compactIssueSchema).max(80),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      }),
    )
    .max(12)
    .optional(),
});

const contactSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email().max(160),
  organization: z.string().max(120).optional(),
  subject: z.string().min(3).max(160),
  message: z.string().min(10).max(2000),
});

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function getGeminiApiKey(): string {
  const raw = process.env.GEMINI_API_KEY || '';
  return raw.trim().replace(/^["']|["']$/g, '').trim();
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: GEMINI_TIMEOUT_MS },
  });
}

async function createInteractionWithTimeout(
  ai: GoogleGenAI,
  route: string,
  params: Parameters<GoogleGenAI['interactions']['create']>[0],
) {
  const start = Date.now();
  const hasKey = Boolean(getGeminiApiKey());
  logStep(
    route,
    `Calling Gemini model="${MODEL_NAME}" (hasKey=${hasKey}, timeout=${GEMINI_TIMEOUT_MS}ms)`,
  );

  const signal = AbortSignal.timeout(GEMINI_TIMEOUT_MS);
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const sdkPromise = ai.interactions.create(
      { ...params, stream: false, automatic_continuation: false },
      {
        timeout_ms: GEMINI_TIMEOUT_MS,
        retries: { strategy: 'none' },
        fetch_options: { signal },
      },
    );

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error(
          `Gemini API request timed out after ${GEMINI_TIMEOUT_MS / 1000} seconds.`,
        );
        err.name = 'TimeoutError';
        reject(err);
      }, GEMINI_TIMEOUT_MS);
    });

    const interaction = await Promise.race([sdkPromise, timeoutPromise]);
    const elapsed = Date.now() - start;
    const outLen = interaction.output_text?.length ?? 0;
    logStep(route, `Gemini responded in ${elapsed}ms (chars=${outLen})`);
    return interaction;
  } catch (err) {
    const elapsed = Date.now() - start;
    const errName = err instanceof Error ? err.name : 'Error';
    const errMsg = err instanceof Error ? err.message : String(err);
    logStep(route, `Gemini failed after ${elapsed}ms (${errName}): ${errMsg}`);
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const errName = err instanceof Error ? err.name : '';
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();
  if (
    errName === 'TimeoutError' ||
    errName === 'AbortError' ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('timeout')
  ) {
    return {
      status: 504,
      message: `The AI service timed out after ${GEMINI_TIMEOUT_MS / 1000} seconds on model "${MODEL_NAME}". Please retry, or verify GEMINI_API_KEY and GEMINI_MODEL in Vercel Environment Variables.`,
    };
  }
  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message:
        'AI analysis is unavailable because GEMINI_API_KEY is not configured in your hosting environment variables. Add it in Vercel and redeploy.',
    };
  }
  if (
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('API key not valid') ||
    rawMessage.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Gemini API key was rejected. Verify GEMINI_API_KEY in Vercel Environment Variables (no extra quotes/spaces) and redeploy.',
    };
  }
  if (
    rawMessage.includes('NOT_FOUND') ||
    rawMessage.includes('is not found') ||
    (rawMessage.includes('404') && lower.includes('model'))
  ) {
    return {
      status: 404,
      message: `Model "${MODEL_NAME}" is unavailable for this API key. Set GEMINI_MODEL in Vercel Environment Variables to a model enabled for your key and redeploy.`,
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota reached. Please retry shortly or check your API key quota.',
    };
  }
  return {
    status: 500,
    message: rawMessage || 'Unexpected server error during AI processing.',
  };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function normalizeRoutePath(pathname: string): string {
  return (
    pathname
      .replace(/^\/\.netlify\/functions\/api/, '')
      .replace(/^\/api/, '')
      .replace(/\/+$/, '') || '/'
  );
}

async function readJsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export async function handleApiRequest(req: Request, explicitRoute?: string): Promise<Response> {
  const url = new URL(req.url);
  const route = explicitRoute
    ? `/${explicitRoute.replace(/^\/+|\/+$/g, '')}`
    : normalizeRoutePath(url.pathname);
  const method = req.method.toUpperCase();

  if (route === '/health' && method === 'GET') {
    return jsonResponse({
      ok: true,
      model: MODEL_NAME,
      hasGeminiKey: Boolean(getGeminiApiKey()),
      nodeVersion: process.version,
    });
  }

  if (route === '/ai/analyze-issue' && method === 'POST') {
    const parsed = analyzeSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) {
      return jsonResponse(
        { error: 'Invalid issue analysis payload.', details: parsed.error.flatten() },
        400,
      );
    }

    try {
      const ai = getGeminiClient();
      const { title, description, category, address, imageBase64, imageMimeType } = parsed.data;

      const promptText = `Analyze this citizen civic issue report for Hyderabad, India.

Title: ${title}
Description: ${description}
User-selected category (if any): ${category || 'Not selected'}
Location / Address: ${address || 'Not provided'}
Image attached: ${imageBase64 ? 'Yes' : 'No'}

Rules:
- Suggest the single best category strictly from: ${VALID_CATEGORIES.join(', ')}.
- Suggest severity strictly from: Critical, High, Medium, Low using transparent civic triage rules:
  * Critical: immediate public safety hazard (major road collapse, open manhole, live wire, severe arterial flooding).
  * High: major disruption or health risk (large pothole on busy corridor, burst water main, overflowing waste near dense corridor).
  * Medium: localized service degradation (partial streetlight outage, slow drainage backup, footpath damage).
  * Low: minor maintenance or aesthetic concern (small litter spot, faded signage).
- Never claim that an image proves hidden structural causes, official fault, or exact measurements it cannot visually establish.
- Explicitly mention any uncertainty in uncertaintyNote.
- Provide a confidence integer from 0 to 100 reflecting how clear the evidence is (never claim 100).`;

      const inputContent =
        imageBase64 && imageMimeType
          ? [
              { type: 'image' as const, mime_type: imageMimeType, data: imageBase64 },
              { type: 'text' as const, text: promptText },
            ]
          : promptText;

      const interaction = await createInteractionWithTimeout(ai, '/api/ai/analyze-issue', {
        model: MODEL_NAME,
        input: inputContent,
        system_instruction:
          'You are the ECHOS civic triage assistant. Provide objective, restrained, evidence-bounded infrastructure issue analysis. Never fabricate facts or official municipal determinations.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              suggestedCategory: { type: 'string', enum: [...VALID_CATEGORIES] },
              shortSummary: { type: 'string' },
              visibleProblem: { type: 'string' },
              suggestedSeverity: { type: 'string', enum: [...VALID_SEVERITIES] },
              severityReasoning: { type: 'string' },
              confidence: { type: 'integer' },
              recommendedAction: { type: 'string' },
              uncertaintyNote: { type: 'string' },
            },
            required: [
              'suggestedCategory',
              'shortSummary',
              'visibleProblem',
              'suggestedSeverity',
              'severityReasoning',
              'confidence',
              'recommendedAction',
              'uncertaintyNote',
            ],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return jsonResponse({ error: 'Gemini returned an empty analysis response.' }, 502);
      }

      const result = JSON.parse(jsonText);
      const boundedConfidence = Math.max(0, Math.min(99, Math.round(Number(result.confidence) || 65)));

      return jsonResponse({
        ...result,
        confidence: boundedConfidence,
        analyzedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      return jsonResponse({ error: message }, status);
    }
  }

  if (route === '/ai/check-duplicates' && method === 'POST') {
    const parsed = duplicateSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) {
      return jsonResponse(
        { error: 'Invalid duplicate check payload.', details: parsed.error.flatten() },
        400,
      );
    }

    try {
      const { title, description, category, latitude, longitude, existingIssues } = parsed.data;
      const withDistance = existingIssues
        .map((item) => ({
          ...item,
          distanceKm: haversineKm(latitude, longitude, item.latitude, item.longitude),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 15);

      if (withDistance.length === 0) {
        return jsonResponse({
          matches: [],
          summary: 'No nearby existing reports available for comparison.',
        });
      }

      const ai = getGeminiClient();
      const candidatesText = withDistance
        .map(
          (c) =>
            `ID: ${c.id} | Code: ${c.reportCode} | Area: ${c.area} | Distance: ${c.distanceKm} km | Category: ${c.category} | Status: ${c.status} | Title: ${c.title} | Desc: ${(c.description || '').slice(0, 180)}`,
        )
        .join('\n');

      const interaction = await createInteractionWithTimeout(ai, '/api/ai/check-duplicates', {
        model: MODEL_NAME,
        input: `Compare this report against existing candidate reports and flag potentially related/duplicate records.
Never instruct automatic deletion or discarding—only suggest matches for human review.

Target Report:
Title: ${title}
Category: ${category}
Description: ${description}

Nearby / Existing Candidates:
${candidatesText}`,
        system_instruction:
          'You identify potentially related civic reports using category alignment, geographic distance, and description similarity. Return an empty matches array if none appear meaningfully related.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              matches: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    similarityScore: { type: 'integer' },
                    reason: { type: 'string' },
                  },
                  required: ['id', 'similarityScore', 'reason'],
                },
              },
            },
            required: ['summary', 'matches'],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return jsonResponse({ error: 'Gemini returned an empty duplicate check response.' }, 502);
      }

      const aiOutput = JSON.parse(jsonText) as {
        summary: string;
        matches: Array<{ id: string; similarityScore: number; reason: string }>;
      };

      const candidateMap = new Map(withDistance.map((c) => [c.id, c]));
      const enrichedMatches = (aiOutput.matches || [])
        .map((m) => {
          const ref = candidateMap.get(m.id);
          if (!ref) return null;
          return {
            id: ref.id,
            reportCode: ref.reportCode,
            title: ref.title,
            category: ref.category,
            area: ref.area,
            distanceKm: ref.distanceKm,
            similarityScore: Math.max(0, Math.min(99, Math.round(Number(m.similarityScore) || 50))),
            reason: m.reason,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 5);

      return jsonResponse({ summary: aiOutput.summary, matches: enrichedMatches });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      return jsonResponse({ error: message }, status);
    }
  }

  if (route === '/ai/admin-summary' && method === 'POST') {
    const parsed = summarySchema.safeParse(await readJsonBody(req));
    if (!parsed.success) {
      return jsonResponse(
        { error: 'Invalid summary payload.', details: parsed.error.flatten() },
        400,
      );
    }

    try {
      const { issues } = parsed.data;
      const byCategory: Record<string, number> = {};
      const byStatus: Record<string, number> = {};
      const bySeverity: Record<string, number> = {};
      const byArea: Record<string, number> = {};

      for (const item of issues) {
        byCategory[item.category] = (byCategory[item.category] || 0) + 1;
        byStatus[item.status] = (byStatus[item.status] || 0) + 1;
        bySeverity[item.severity] = (bySeverity[item.severity] || 0) + 1;
        byArea[item.area] = (byArea[item.area] || 0) + 1;
      }

      const statsBlock = JSON.stringify(
        {
          totalReports: issues.length,
          byCategory,
          byStatus,
          bySeverity,
          byArea,
          recentSample: issues.slice(0, 12).map((i) => ({
            reportCode: i.reportCode,
            title: i.title,
            area: i.area,
            category: i.category,
            severity: i.severity,
            status: i.status,
          })),
        },
        null,
        2,
      );

      const ai = getGeminiClient();
      const interaction = await createInteractionWithTimeout(ai, '/api/ai/admin-summary', {
        model: MODEL_NAME,
        input: `Generate a concise, grounded executive briefing for urban administrators based strictly on this dataset (clearly noting that demonstration records may be included). Do NOT invent any numbers or trends outside the provided counts.\n\nDataset Aggregates:\n${statsBlock}`,
        system_instruction:
          'You are the ECHOS Urban Intelligence Analyst. Summarize actual report counts, clusters, and priority review recommendations in crisp, measured prose.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              overview: { type: 'string' },
              patterns: { type: 'array', items: { type: 'string' } },
              recommendedActions: { type: 'array', items: { type: 'string' } },
            },
            required: ['headline', 'overview', 'patterns', 'recommendedActions'],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return jsonResponse({ error: 'Gemini returned an empty summary.' }, 502);
      }

      return jsonResponse({
        ...JSON.parse(jsonText),
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      return jsonResponse({ error: message }, status);
    }
  }

  if (route === '/ai/ask' && method === 'POST') {
    logStep('/api/ai/ask', 'Request received');
    const parsed = askSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) {
      logStep('/api/ai/ask', 'Validation failed (400)');
      return jsonResponse(
        { error: 'Invalid question payload.', details: parsed.error.flatten() },
        400,
      );
    }

    try {
      const { question, issues, history } = parsed.data;
      logStep('/api/ai/ask', `Payload validated (${issues.length} issues, qLen=${question.length})`);
      const byCategory: Record<string, number> = {};
      const byStatus: Record<string, number> = {};
      const byArea: Record<string, number> = {};
      const byAreaPending: Record<string, number> = {};
      const bySeverity: Record<string, number> = {};

      for (const item of issues) {
        byCategory[item.category] = (byCategory[item.category] || 0) + 1;
        byStatus[item.status] = (byStatus[item.status] || 0) + 1;
        bySeverity[item.severity] = (bySeverity[item.severity] || 0) + 1;
        byArea[item.area] = (byArea[item.area] || 0) + 1;
        if (
          item.status === 'Pending' ||
          item.status === 'Submitted' ||
          item.status === 'Under Review'
        ) {
          byAreaPending[item.area] = (byAreaPending[item.area] || 0) + 1;
        }
      }

      const contextData = JSON.stringify({
        totalReports: issues.length,
        byCategory,
        byStatus,
        bySeverity,
        byArea,
        pendingByArea: byAreaPending,
        records: issues.map((i) => ({
          code: i.reportCode,
          title: i.title,
          cat: i.category,
          sev: i.severity,
          status: i.status,
          area: i.area,
          date: i.createdAt?.slice(0, 10),
        })),
      });

      const conversationContext = (history || [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Admin' : 'ECHOS AI'}: ${m.content}`)
        .join('\n');

      const ai = getGeminiClient();
      const interaction = await createInteractionWithTimeout(ai, '/api/ai/ask', {
        model: MODEL_NAME,
        input: `Exact live dataset (JSON):\n${contextData}\n\n${conversationContext ? `Previous conversation:\n${conversationContext}\n\n` : ''}Administrator Question: ${question}`,
        system_instruction:
          'You are the ECHOS Intelligence Assistant for city administrators. Answer strictly using the exact JSON dataset provided. Never fabricate statistics, percentages, or trends not supported by the data. Keep answers concise (2-5 sentences or a clean bullet list), factual, and transparently mention when data represents demonstration records.',
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        logStep('/api/ai/ask', 'Gemini returned empty answer (502)');
        return jsonResponse({ error: 'Gemini returned an empty answer.' }, 502);
      }

      logStep('/api/ai/ask', `Returning JSON response (200, answerLen=${answer.length})`);
      return jsonResponse({ answer, answeredAt: new Date().toISOString() });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      logStep('/api/ai/ask', `Returning error JSON (${status}): ${message}`);
      return jsonResponse({ error: message }, status);
    }
  }

  if (route === '/contact' && method === 'POST') {
    const parsed = contactSchema.safeParse(await readJsonBody(req));
    if (!parsed.success) {
      return jsonResponse(
        { error: 'Please complete all required fields accurately.', details: parsed.error.flatten() },
        400,
      );
    }
    return jsonResponse({
      ok: true,
      referenceId: `ECH-MSG-${Math.floor(10000 + Math.random() * 89999)}`,
      receivedAt: new Date().toISOString(),
    });
  }

  return jsonResponse({ error: 'API route not found.' }, 404);
}
