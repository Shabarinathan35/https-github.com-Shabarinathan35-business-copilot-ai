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
        <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" /> Business Copilot
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Ask questions in plain English — answered directly from your organization&apos;s uploaded business data.
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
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
                className="text-xs px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 transition cursor-pointer"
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
              className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none"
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
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {latest && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0F172A]">{latest.question}</span>
                <span className="font-mono text-[#475569] shrink-0">{latest.latency_ms} ms</span>
              </div>

              <p className="text-sm text-[#0F172A] leading-relaxed whitespace-pre-wrap max-w-[78ch]">
                {latest.answer}
              </p>

              {latest.rows.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        {Object.keys(latest.rows[0]).map((k) => (
                          <th key={k} className="px-3 py-2 font-semibold">
                            {k}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {latest.rows.map((r, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          {Object.keys(latest.rows[0]).map((k) => (
                            <td key={k} className="px-3 py-2 font-mono tabular-nums text-slate-800">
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
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <History className="h-4 w-4 text-blue-600" /> Recent Questions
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
                  className="w-full text-left rounded-xl border border-slate-200 hover:border-blue-300 bg-slate-50/70 hover:bg-blue-50/40 p-3 transition cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#0F172A] line-clamp-2">{h.question}</p>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{h.answer}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
