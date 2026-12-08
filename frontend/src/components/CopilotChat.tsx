"use client";

import { useState } from "react";
import { Code2, Send, Sparkles } from "lucide-react";
import { api, type ChatHistoryItem, type ChatResult } from "@/lib/api";

interface CopilotChatProps {
  token: string;
  history: ChatHistoryItem[];
  onNewMessage: () => void;
}

const SUGGESTIONS = [
  "What is our total revenue by store?",
  "Which products are at or below reorder level?",
  "List all pending or delayed orders.",
  "What are the top 5 highest-value orders?",
];

export function CopilotChat({ token, history, onNewMessage }: CopilotChatProps) {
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

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" /> Ask Business Copilot
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Natural language → SQL guard (tenant-isolated) → summarized answer ($0 API cost).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => ask(s)}
              disabled={loading}
              className="text-xs px-3 py-1.5 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 transition cursor-pointer"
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
            placeholder="Ask a question about sales, orders, or inventory..."
            className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {loading ? "Thinking..." : "Ask"}
          </button>
        </form>

        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {latest && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-800">Q: {latest.question}</span>
              <span>{latest.latency_ms} ms</span>
            </div>
            <p className="text-sm text-slate-800 whitespace-pre-wrap">{latest.answer}</p>
            {latest.sql && (
              <div className="rounded-lg bg-slate-900 text-slate-100 p-3 text-xs font-mono overflow-x-auto">
                <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                  <Code2 className="h-3.5 w-3.5" /> Generated SQL
                </div>
                <code>{latest.sql}</code>
              </div>
            )}
            {latest.rows.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      {Object.keys(latest.rows[0]).map((col) => (
                        <th key={col} className="px-3 py-2 font-medium">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {latest.rows.slice(0, 20).map((row, idx) => (
                      <tr key={idx}>
                        {Object.keys(latest.rows[0]).map((col) => (
                          <td key={col} className="px-3 py-2 text-slate-700">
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

      <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-sm">
        <h4 className="text-sm font-semibold text-slate-900 mb-4">Recent Conversation History</h4>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">No questions asked yet.</p>
        ) : (
          <div className="space-y-3">
            {history.map((item, i) => (
              <div key={i} className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-slate-900">{item.question}</p>
                <p className="text-xs text-slate-700 whitespace-pre-wrap">{item.answer}</p>
                {item.sql && (
                  <p className="text-[11px] font-mono text-slate-500 bg-slate-50 px-2 py-1 rounded">
                    {item.sql}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
