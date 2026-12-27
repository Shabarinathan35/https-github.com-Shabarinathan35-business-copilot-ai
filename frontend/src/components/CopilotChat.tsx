"use client";

import { useEffect, useState } from "react";
import { History, Send } from "lucide-react";
import { api, type ChatHistoryItem, type ChatResult } from "@/lib/api";

interface CopilotChatProps {
  token: string;
  history: ChatHistoryItem[];
  initialQuestion?: string | null;
  onConsumedInitial?: () => void;
  onNewMessage: () => void;
}

const SUGGESTIONS = [
  "Total revenue by store",
  "Products at or below reorder level",
  "Pending or delayed orders",
  "Top 5 highest-value orders",
];

export function CopilotChat({
  token,
  history,
  initialQuestion,
  onConsumedInitial,
  onNewMessage,
}: CopilotChatProps) {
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
      setError(err instanceof Error ? err.message : "Failed to get response");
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
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">Copilot answer</h1>
        <p className="text-[13px] text-[#85858b] mt-1">
          Ask questions in plain English using your uploaded orders, inventory, and store records
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  disabled={loading}
                  className="h-8 px-3 rounded-lg border border-white/[0.08] bg-[#141415] hover:bg-[#232325] text-[12px] text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer"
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
                placeholder="Ask about sales, orders, or stock"
                className="flex-1 h-10 px-3.5 text-[14px] border border-white/[0.08] rounded-lg bg-[#141415] text-[#ededed] placeholder:text-[#85858b] focus:border-[#e5a93c]/60 focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="h-10 px-4 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white disabled:opacity-45 text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors active:scale-[0.98]"
              >
                <Send className="h-4 w-4" strokeWidth={1.5} />
                {loading ? "Running" : "Ask"}
              </button>
            </form>

            {error && (
              <div role="alert" className="rounded-lg bg-[#e5484d]/10 border border-[#e5484d]/25 px-3 py-2 text-[12px] text-[#f59c9f]">
                {error}
              </div>
            )}

            {latest && (
              <div className="rounded-xl border border-white/[0.08] bg-[#141415] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-[#ededed]">{latest.question}</span>
                  <span className="font-mono text-[#85858b] tabular-nums shrink-0">{latest.latency_ms} ms</span>
                </div>

                <p className="text-[14px] text-[#a1a1a6] leading-relaxed whitespace-pre-wrap max-w-[74ch]">
                  {latest.answer}
                </p>

                {latest.rows.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#19191b]">
                    <table className="w-full text-[13px] text-left">
                      <thead className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                        <tr>
                          {Object.keys(latest.rows[0]).map((k) => (
                            <th key={k} className="px-3 py-2 font-normal">
                              {k}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {latest.rows.map((r, idx) => (
                          <tr key={idx} className="hover:bg-[#232325]/60 transition-colors">
                            {Object.keys(latest.rows[0]).map((k) => (
                              <td key={k} className="px-3 py-2 font-mono text-[12px] tabular-nums text-[#ededed]">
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
          <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-3">
            <h2 className="text-[14px] font-medium text-[#ededed] flex items-center gap-2">
              <History className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
              Recent questions
            </h2>
            {history.length === 0 ? (
              <p className="text-[13px] text-[#85858b] py-6 text-center">No questions asked yet</p>
            ) : (
              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#141415] max-h-[420px] overflow-y-auto">
                {history.map((h, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => ask(h.question)}
                    className="w-full text-left p-3.5 hover:bg-[#232325] transition-colors cursor-pointer"
                  >
                    <p className="text-[13px] font-medium text-[#ededed] line-clamp-2">{h.question}</p>
                    <p className="text-[12px] text-[#85858b] mt-1 line-clamp-2">{h.answer}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
