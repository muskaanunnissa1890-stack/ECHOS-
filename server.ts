import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

const app = express();
app.use(express.json({ limit: '10mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'AI analysis is unavailable because no Gemini API key is configured in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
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

// ---------------------------------------------------------
// API Routes
// ---------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: MODEL_NAME, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/ai/analyze-issue', async (req, res) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid issue analysis payload.', details: parsed.error.flatten() });
    return;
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
            {
              type: 'image' as const,
              mime_type: imageMimeType,
              data: imageBase64,
            },
            {
              type: 'text' as const,
              text: promptText,
            },
          ]
        : promptText;

    const interaction = await ai.interactions.create({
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
            suggestedCategory: {
              type: 'string',
              enum: [...VALID_CATEGORIES],
            },
            shortSummary: {
              type: 'string',
              description: 'Concise 1-sentence summary of the reported problem.',
            },
            visibleProblem: {
              type: 'string',
              description:
                'Objective description of what is described or visibly observable without overclaiming.',
            },
            suggestedSeverity: {
              type: 'string',
              enum: [...VALID_SEVERITIES],
            },
            severityReasoning: {
              type: 'string',
              description: 'Transparent rule-based explanation for the suggested severity.',
            },
            confidence: {
              type: 'integer',
              description: 'Integer between 25 and 96 reflecting evidence clarity.',
            },
            recommendedAction: {
              type: 'string',
              description: 'Practical next review step for municipal or community teams.',
            },
            uncertaintyNote: {
              type: 'string',
              description: 'Clear caveat on what the AI cannot verify from text/image alone.',
            },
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
      res.status(502).json({ error: 'Gemini returned an empty analysis response.' });
      return;
    }

    const result = JSON.parse(jsonText);
    const boundedConfidence = Math.max(0, Math.min(99, Math.round(Number(result.confidence) || 65)));

    res.json({
      ...result,
      confidence: boundedConfidence,
      analyzedAt: new Date().toISOString(),
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/check-duplicates', async (req, res) => {
  const parsed = duplicateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid duplicate check payload.', details: parsed.error.flatten() });
    return;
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
      res.json({ matches: [], summary: 'No nearby existing reports available for comparison.' });
      return;
    }

    const ai = getGeminiClient();
    const candidatesText = withDistance
      .map(
        (c) =>
          `ID: ${c.id} | Code: ${c.reportCode} | Area: ${c.area} | Distance: ${c.distanceKm} km | Category: ${c.category} | Status: ${c.status} | Title: ${c.title} | Desc: ${(c.description || '').slice(0, 180)}`,
      )
      .join('\n');

    const interaction = await ai.interactions.create({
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
      res.status(502).json({ error: 'Gemini returned an empty duplicate check response.' });
      return;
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

    res.json({
      summary: aiOutput.summary,
      matches: enrichedMatches,
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/admin-summary', async (req, res) => {
  const parsed = summarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid summary payload.', details: parsed.error.flatten() });
    return;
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
    const interaction = await ai.interactions.create({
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
            patterns: {
              type: 'array',
              items: { type: 'string' },
            },
            recommendedActions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['headline', 'overview', 'patterns', 'recommendedActions'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'Gemini returned an empty summary.' });
      return;
    }

    res.json({
      ...JSON.parse(jsonText),
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/ask', async (req, res) => {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid question payload.', details: parsed.error.flatten() });
    return;
  }

  try {
    const { question, issues, history } = parsed.data;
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
      if (item.status === 'Submitted' || item.status === 'Under Review') {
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
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `Exact live dataset (JSON):\n${contextData}\n\n${conversationContext ? `Previous conversation:\n${conversationContext}\n\n` : ''}Administrator Question: ${question}`,
      system_instruction:
        'You are the ECHOS Intelligence Assistant for city administrators. Answer strictly using the exact JSON dataset provided. Never fabricate statistics, percentages, or trends not supported by the data. Keep answers concise (2-5 sentences or a clean bullet list), factual, and transparently mention when data represents demonstration records.',
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'Gemini returned an empty answer.' });
      return;
    }

    res.json({ answer, answeredAt: new Date().toISOString() });
  } catch (err) {
    const { status, message } = extractGeminiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/contact', (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required fields accurately.', details: parsed.error.flatten() });
    return;
  }
  res.json({
    ok: true,
    referenceId: `ECH-MSG-${Math.floor(10000 + Math.random() * 89999)}`,
    receivedAt: new Date().toISOString(),
  });
});

app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// ---------------------------------------------------------
// Vite Dev Middleware / Production Static Serving
// ---------------------------------------------------------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ECHOS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ECHOS server:', err);
  process.exit(1);
});
