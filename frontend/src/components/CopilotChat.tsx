"use client";

import { useEffect, useState } from "react";
import { History, Send, Sparkles } from "lucide-react";
import { api, type ChatHistoryItem, type ChatResult } from "@/lib/api";
import { useBrandTheme } from "@/lib/theme";

interface CopilotChatProps {
  token: string;
  history: ChatHistoryItem[];
  initialQuestion?: string | null;
  onConsumedInitial?: () => void;
  onNewMessage: () => void;
}

const SUGGESTIONS = [
  "What is our total revenue by store?",
  "Which products are at or below reorder level?",
  "List all pending or delayed orders.",
  "What are the top 5 highest-value orders?",
];

export function CopilotChat({
  token,
  history,
  initialQuestion,
  onConsumedInitial,
  onNewMessage,
}: CopilotChatProps) {
  const { brandTheme } = useBrandTheme();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<(ChatResult & { question: string }) | null>(null);

  async function ask(q: string) {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await api.chat(token, trimmed);
      setLatest({ ...res, question: trimmed });
      setQuestion("");
      onNewMessage();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get AI response");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialQuestion) {
      ask(initialQuestion);
      onConsumedInitial?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 space-y-5">
        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-300" /> Business Copilot
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Ask questions in plain English — answered directly from your organization&apos;s uploaded business data.
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-purple-500/20 border border-purple-400/30 text-purple-200">
              Live Business Data
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => ask(s)}
                disabled={loading}
                className="text-xs px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-purple-500/20 hover:border-purple-400/40 text-slate-200 transition cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about store sales, delayed orders, inventory stock, or products..."
              className="flex-1 px-4 py-2.5 text-sm border border-white/15 rounded-xl bg-white/5 text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className={`px-4 py-2.5 rounded-xl ${brandTheme.gradientBtn} hover:brightness-110 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition shadow-md`}
            >
              <Send className="h-4 w-4" />
              {loading ? "Thinking..." : "Ask Copilot"}
            </button>
          </form>

          {error && (
            <div role="alert" className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {latest && (
            <div className="rounded-2xl border border-purple-400/25 bg-black/40 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">{latest.question}</span>
                <span className="font-mono text-amber-300 shrink-0">{latest.latency_ms} ms</span>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap max-w-[78ch]">
                {latest.answer}
              </p>

              {latest.rows.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/40">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-white/5 border-b border-white/10 text-slate-300">
                      <tr>
                        {Object.keys(latest.rows[0]).map((k) => (
                          <th key={k} className="px-3 py-2 font-semibold">
                            {k}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {latest.rows.map((r, idx) => (
                        <tr key={idx} className="hover:bg-white/5">
                          {Object.keys(latest.rows[0]).map((k) => (
                            <td key={k} className="px-3 py-2 font-mono tabular-nums text-slate-200">
                              {String(r[k] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <aside className="lg:col-span-4">
        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-5 shadow-xl space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="h-4 w-4 text-purple-300" /> Recent Questions
          </h3>
          {history.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No questions asked yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
              {history.map((h, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => ask(h.question)}
                  className="w-full text-left rounded-xl border border-white/10 hover:border-purple-400/40 bg-white/5 hover:bg-purple-500/15 p-3 transition cursor-pointer"
                >
                  <p className="text-xs font-semibold text-white line-clamp-2">{h.question}</p>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{h.answer}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
