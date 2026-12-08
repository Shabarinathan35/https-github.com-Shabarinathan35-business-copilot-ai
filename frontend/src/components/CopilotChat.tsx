"use client";

import { useEffect, useState } from "react";
import { Check, Code2, Copy, History, Send, Terminal } from "lucide-react";
import { api, type ChatHistoryItem, type ChatResult } from "@/lib/api";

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
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<(ChatResult & { question: string }) | null>(null);
  const [copied, setCopied] = useState(false);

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

  function copySql(sql: string) {
    navigator.clipboard.writeText(sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 space-y-5">
        <div className="rounded-xl bg-white border border-[#DBEAFE] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A] flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[#1E40AF]" /> SQL Copilot Console
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Natural language translated to tenant-scoped read-only SQL ($0 API cost).
              </p>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 rounded bg-[#E9EEF6] text-[#1E3A8A]">
              LIMIT 200 • SELECT ONLY
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => ask(s)}
                disabled={loading}
                className="text-xs px-3 py-1.5 rounded-lg border border-[#DBEAFE] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#3B82F6] text-[#1E3A8A] transition cursor-pointer"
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
              placeholder="Ask about store revenue, delayed orders, or stock levels..."
              className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#1E40AF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="px-4 py-2.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition"
            >
              <Send className="h-4 w-4" />
              {loading ? "Running..." : "Run Query"}
            </button>
          </form>

          {error && (
            <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {latest && (
            <div className="rounded-xl border border-[#DBEAFE] bg-[#F8FAFC] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0F172A]">{latest.question}</span>
                <span className="font-mono text-[#475569] shrink-0">{latest.latency_ms} ms</span>
              </div>

              <p className="text-sm text-[#0F172A] leading-relaxed whitespace-pre-wrap max-w-[78ch]">
                {latest.answer}
              </p>

              {latest.sql && (
                <div className="rounded-lg bg-[#0F172A] text-slate-100 p-3.5 text-xs font-mono">
                  <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Code2 className="h-3.5 w-3.5 text-blue-400" /> Executed SQL
                    </span>
                    <button
                      type="button"
                      onClick={() => copySql(latest.sql!)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="overflow-x-auto">
                    <code>{latest.sql}</code>
                  </pre>
                </div>
              )}

              {latest.rows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-[#DBEAFE] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#E9EEF6] border-b border-[#DBEAFE] text-[#1E3A8A]">
                      <tr>
                        {Object.keys(latest.rows[0]).map((col) => (
                          <th key={col} className="px-3 py-2 font-medium font-mono">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {latest.rows.slice(0, 25).map((row, idx) => (
                        <tr key={idx} className="hover:bg-[#F8FAFC]">
                          {Object.keys(latest.rows[0]).map((col) => (
                            <td key={col} className="px-3 py-2 text-[#0F172A] font-mono tabular-nums">
                              {String(row[col] ?? "")}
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

      <aside className="lg:col-span-4 rounded-xl bg-white border border-[#DBEAFE] p-5 h-fit">
        <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2 mb-4">
          <History className="h-4 w-4 text-[#1E40AF]" /> Query History
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-[#475569] py-6 text-center">No questions asked yet.</p>
        ) : (
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {history.map((item, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setQuestion(item.question)}
                className="w-full text-left rounded-lg border border-slate-200 hover:border-[#3B82F6] hover:bg-[#F8FAFC] p-3 space-y-1.5 transition cursor-pointer"
              >
                <p className="text-xs font-medium text-[#0F172A] line-clamp-2">{item.question}</p>
                <p className="text-[11px] text-[#475569] line-clamp-2">{item.answer}</p>
                {item.sql && (
                  <p className="text-[10px] font-mono text-[#1E3A8A] bg-[#E9EEF6] px-2 py-1 rounded truncate">
                    {item.sql}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
