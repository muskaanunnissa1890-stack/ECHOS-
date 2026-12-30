import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, RotateCcw, Send, Sparkles } from 'lucide-react';
import { useIssues } from '../context/IssuesContext';
import { useToast } from '../context/ToastContext';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTED_QUESTIONS = [
  'Which corridor has the most open reports?',
  'What is the top issue category right now?',
  'Summarize critical and high-priority items.',
  'Compare resolved vs pending counts.',
];

interface AIIntelligenceAssistantProps {
  id?: string;
  compact?: boolean;
}

export function AIIntelligenceAssistant({ id, compact = false }: AIIntelligenceAssistantProps) {
  const { issues } = useIssues();
  const { notify } = useToast();
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [askError, setAskError] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const demoCount = issues.filter((i) => i.isDemo).length;
  const liveCount = issues.length - demoCount;

  const handleCopy = async (content: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      notify('Copied', 'AI response copied to clipboard.');
      window.setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      notify('Copy unavailable', 'Please select and copy the response text manually.', 'info');
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatHistory, asking]);

  const compactIssues = issues.slice(0, 60).map((i) => ({
    id: i.id,
    reportCode: i.reportCode,
    title: i.title,
    description: i.description,
    category: i.category,
    severity: i.severity,
    status: i.status,
    area: i.area,
    address: i.address,
    latitude: i.latitude,
    longitude: i.longitude,
    createdAt: i.createdAt,
  }));

  const submitQuestion = async (qText: string) => {
    const clean = qText.trim();
    if (!clean || asking) return;
    setAsking(true);
    setAskError(null);
    setQuestion('');

    const nextHistory: ChatMessage[] = [...chatHistory, { role: 'user', content: clean }];
    setChatHistory(nextHistory);

    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          issues: compactIssues,
          history: chatHistory.slice(-6),
        }),
      });
      const raw = await res.text();
      let data: { answer?: string; error?: string } = {};
      try {
        data = raw ? (JSON.parse(raw) as { answer?: string; error?: string }) : {};
      } catch {
        throw new Error(
          `AI endpoint returned HTTP ${res.status} (unexpected non-JSON response). Check /api/health and Vercel Function logs.`,
        );
      }
      if (!res.ok) throw new Error(data.error || `AI query failed (HTTP ${res.status}).`);
      if (!data.answer) throw new Error('AI returned an empty response.');
      setChatHistory([...nextHistory, { role: 'assistant', content: data.answer }]);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Unable to answer question.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <section
      id={id}
      className="flex h-full flex-col rounded-xl border border-slate-400/14 bg-[#0D1525]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-400/12 px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#8872FF]" />
            <h2 className="text-sm font-semibold text-[#F4F7FC]">AI Intelligence Assistant</h2>
          </div>
          <p className="mt-0.5 text-xs text-[#91A0B8]">
            Grounded in {demoCount} sample demo
            {liveCount > 0 ? ` + ${liveCount} live` : ''} record(s)
          </p>
        </div>
        {chatHistory.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setChatHistory([]);
              setAskError(null);
            }}
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      {/* Suggested Prompts */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-400/10 px-5 py-3">
        {SUGGESTED_QUESTIONS.map((sq) => (
          <button
            key={sq}
            type="button"
            onClick={() => void submitQuestion(sq)}
            disabled={asking}
            className="rounded-md border border-slate-400/16 bg-[#080D18] px-2.5 py-1 text-[11px] text-[#91A0B8] transition-colors duration-150 hover:border-[#39D5F2]/60 hover:text-[#F4F7FC] disabled:opacity-50"
          >
            {sq}
          </button>
        ))}
      </div>

      {/* Conversation Transcript */}
      <div
        ref={scrollRef}
        className={`flex-1 space-y-3 overflow-y-auto px-5 py-4 ${
          compact ? 'min-h-[160px] max-h-56' : 'min-h-[190px] max-h-64'
        }`}
      >
        {chatHistory.length === 0 ? (
          <div className="flex h-full min-h-[110px] items-center justify-center text-center">
            <p className="max-w-xs text-xs leading-relaxed text-[#91A0B8]">
              Select a suggested prompt or ask a question about areas, categories, severity,
              or workflow status.
            </p>
          </div>
        ) : (
          chatHistory.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'ml-10 bg-[#438BFF]/16 text-[#F4F7FC]'
                  : 'mr-4 border border-slate-400/12 bg-[#111C2E] text-[#F4F7FC]'
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-medium text-[#91A0B8]">
                <span>{m.role === 'user' ? 'You' : 'ECHOS AI · Gemini'}</span>
                {m.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(m.content, idx)}
                    aria-label="Copy AI response"
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[#91A0B8] transition-colors hover:bg-[#162238] hover:text-[#F4F7FC]"
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="h-3 w-3 text-[#32C98B]" />
                        <span className="text-[#32C98B]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <p className="whitespace-pre-wrap">{m.content}</p>
            </div>
          ))
        )}
        {asking && (
          <p className="flex items-center gap-2 text-xs text-[#91A0B8]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#39D5F2]" />
            Analyzing active records...
          </p>
        )}
      </div>

      {askError && (
        <p className="border-t border-[#F06B75]/20 bg-[#F06B75]/8 px-5 py-2 text-xs text-[#F06B75]">
          {askError}
        </p>
      )}

      {/* Prompt Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex items-center gap-2 border-t border-slate-400/12 px-4 py-3"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about pending reports, areas, categories..."
          aria-label="Ask AI intelligence assistant"
          className="echos-input h-9 min-w-0 flex-1 px-3 text-xs placeholder:text-[#91A0B8]/60"
        />
        <button
          type="submit"
          disabled={asking || !question.trim()}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#438BFF] text-white transition-colors duration-150 hover:bg-[#3577E6] disabled:opacity-45"
          aria-label="Send question"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </section>
  );
}
