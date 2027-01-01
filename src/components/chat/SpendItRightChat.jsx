import React, { useMemo, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { askCampaignChat } from '../../services/api';
import { formatCompact, formatFullINR } from '../../utils/format';

function getQuickPrompts(report) {
  const creators = report?.creators || [];
  const selected = creators.filter((c) => c.selectedInPlan);
  const rejected = creators.filter((c) => !c.selectedInPlan);
  const prompts = [];

  if (rejected.length > 0) {
    prompts.push(`Why was ${rejected[0].id} rejected?`);
  }
  if (selected.length > 0) {
    prompts.push(`Why was ${selected[0].id} allocated ${formatFullINR(selected[0].allocatedBudget)}?`);
  }
  prompts.push('Which topics are growing fastest?');
  prompts.push('What happens if I increase the budget by 20%?');
  prompts.push('Compare selected creators');
  return prompts;
}

function buildLocalFallbackReply(query, report) {
  const q = query.toLowerCase();
  const creators = report?.creators || [];
  const selected = creators.filter((c) => c.selectedInPlan);
  const bp = report?.budgetPlanner || {};

  const mentioned = creators.find((c) => {
    const cid = String(c.id || '').toLowerCase();
    const fullCid = String(c.creatorId || '').toLowerCase();
    return (cid && q.includes(cid)) || (fullCid && q.includes(fullCid));
  });
  if (mentioned) {
    return {
      text: mentioned.selectedInPlan
        ? `${mentioned.name} (${mentioned.id}) was selected for ${formatFullINR(mentioned.allocatedBudget)}. ${mentioned.selectionReason || mentioned.reason}`
        : `${mentioned.name} (${mentioned.id}) was excluded. ${mentioned.rejectionEvidence || mentioned.reason}`,
      creatorCard: mentioned,
      note: `Grounded analysis · Anomaly Risk: ${mentioned.anomalyScore}/100`,
    };
  }
  if (q.includes('20%') || q.includes('increase')) {
    return {
      text: bp?.budgetExplanations?.sensitivity20Percent || 'Sensitivity data unavailable.',
      note: `Allocated: ${formatFullINR(bp.allocatedBudget || 0)} of ${formatFullINR(bp.totalBudget || 0)}`,
    };
  }
  return {
    text: bp?.budgetExplanations?.whyCombination || 'Summary unavailable.',
    tableRows: selected.map((c) => ({
      label: `${c.name} (${c.id})`,
      col1: formatFullINR(c.allocatedBudget),
      col2: c.estimatedCPM != null ? `CPM ₹${c.estimatedCPM}` : `${formatCompact(c.predictedReach)} views`,
    })),
    note: 'Offline grounded report summary',
  };
}

export function SpendItRightChat({ report }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const quickPrompts = useMemo(() => getQuickPrompts(report), [report]);
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: `Ask me about campaign #${report?.campaign?.id || ''} — why specific creators were picked or excluded, CPM, audit risks, topic growth, or the +20% OR-Tools budget sensitivity.`,
      note: 'Grounded Q&A using live model outputs (no LLM key configured)',
    },
  ]);

  const handleSend = async (textToSend) => {
    const query = (textToSend ?? input).trim();
    if (!query || sending) return;
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: query };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setSending(true);

    try {
      const reply = await askCampaignChat(query, report);
      setMessages((prev) => [...prev, { id: `a-${Date.now() + 1}`, role: 'assistant', ...reply }]);
    } catch {
      const fallback = buildLocalFallbackReply(query, report);
      setMessages((prev) => [...prev, { id: `a-${Date.now() + 1}`, role: 'assistant', ...fallback }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open Campaign Q&A Assistant"
          className="fixed bottom-6 right-6 z-40 group flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#F47735] to-[#168B59] p-1 pr-4 text-white shadow-[0_10px_28px_rgba(244,119,53,0.35)] transition hover:scale-105"
        >
          <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#F47735]">
            <Bot className="h-6 w-6" />
            <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-white bg-[#168B59] animate-pulse" />
          </span>
          <span className="font-display text-xs font-bold tracking-tight">Ask Report</span>
        </button>
      )}

      {open && (
        <aside className="fixed bottom-4 right-4 top-20 z-50 flex w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-[#EAECE8] bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#EAECE8] bg-gradient-to-r from-[#FFF1E8] to-[#EAF6EF] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F47735] to-[#D95D24] text-white shadow-xs">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#202522]">Campaign Report Q&amp;A</h3>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#168B59]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#168B59]" />
                  Grounded · #{report?.campaign?.id}
                </div>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-[#747B76] hover:bg-white/70"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3.5 overflow-y-auto bg-[#FAFAF7] p-4">
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#FFF1E8] border border-[#F47735]/20 px-3.5 py-2.5 text-xs font-medium text-[#202522]">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="space-y-2.5">
                  <div className="rounded-2xl rounded-tl-sm border border-[#EAECE8] bg-white p-3.5 text-xs leading-relaxed text-[#202522] shadow-xs">
                    <p>{msg.text}</p>

                    {msg.creatorCard && (
                      <div className="mt-3 rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-display text-xs font-bold text-[#202522]">
                              {msg.creatorCard.name} ({msg.creatorCard.id})
                            </div>
                            <div className="text-[11px] text-[#747B76]">{msg.creatorCard.platform}</div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              msg.creatorCard.riskLevel === 'Low'
                                ? 'bg-[#EAF6EF] text-[#168B59]'
                                : msg.creatorCard.riskLevel === 'Medium'
                                ? 'bg-[#FFF1E8] text-[#D95D24]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {msg.creatorCard.riskLevel} Risk
                          </span>
                        </div>
                        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-lg bg-white p-1.5 border border-[#EAECE8]">
                            <div className="text-[10px] text-[#747B76]">Est. Views</div>
                            <div className="font-bold tabular-nums text-[#202522]">
                              {formatCompact(msg.creatorCard.predictedReach)}
                            </div>
                          </div>
                          <div className="rounded-lg bg-white p-1.5 border border-[#EAECE8]">
                            <div className="text-[10px] text-[#747B76]">Est. CPM</div>
                            <div className="font-bold tabular-nums text-[#202522]">
                              {msg.creatorCard.estimatedCPM != null ? `₹${msg.creatorCard.estimatedCPM}` : 'N/A'}
                            </div>
                          </div>
                          <div className="rounded-lg bg-white p-1.5 border border-[#EAECE8]">
                            <div className="text-[10px] text-[#747B76]">Risk Score</div>
                            <div className="font-bold tabular-nums text-[#D95D24]">
                              {msg.creatorCard.anomalyScore}/100
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {msg.chartData && msg.chartType === 'bar' && (
                      <div className="mt-3 rounded-xl border border-[#EAECE8] bg-white p-2.5">
                        <div className="mb-1.5 text-[11px] font-semibold text-[#747B76]">{msg.chartTitle}</div>
                        <div className="h-28 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={msg.chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                              <YAxis tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                              <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                              <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                                {msg.chartData.map((entry, idx) => (
                                  <Cell key={idx} fill={entry.fill} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {msg.chartData && msg.chartType === 'pie' && (
                      <div className="mt-3 rounded-xl border border-[#EAECE8] bg-white p-2.5">
                        <div className="mb-1 text-[11px] font-semibold text-[#747B76]">{msg.chartTitle}</div>
                        <div className="h-28 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={msg.chartData} dataKey="value" nameKey="name" innerRadius={25} outerRadius={45}>
                                {msg.chartData.map((entry, idx) => (
                                  <Cell key={idx} fill={entry.fill} />
                                ))}
                              </Pie>
                              <Tooltip formatter={(v) => formatFullINR(v)} contentStyle={{ fontSize: '11px' }} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {msg.tableRows && msg.tableRows.length > 0 && (
                      <div className="mt-3 overflow-hidden rounded-xl border border-[#EAECE8]">
                        <table className="w-full text-left text-[11px]">
                          <tbody className="divide-y divide-[#EAECE8]">
                            {msg.tableRows.map((row, idx) => (
                              <tr key={idx} className="bg-[#FAFAF7]/60">
                                <td className="px-2.5 py-1.5 font-medium text-[#202522]">{row.label}</td>
                                <td className="px-2 py-1.5 tabular-nums text-[#747B76]">{row.col1}</td>
                                <td className="px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#168B59]">
                                  {row.col2}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {msg.note && (
                      <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-[#EAF6EF] px-2.5 py-1.5 text-[11px] font-medium text-[#168B59]">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>{msg.note}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-[#EAECE8] bg-white px-3 py-2">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                onClick={() => handleSend(qp)}
                className="shrink-0 rounded-full border border-[#EAECE8] bg-[#FAFAF7] px-2.5 py-1 text-[10px] font-medium text-[#202522] transition hover:border-[#F47735] hover:bg-[#FFF1E8]"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-[#EAECE8] bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about creators, CPM, risks, or +20% budget..."
              className="flex-1 rounded-xl border border-[#EAECE8] bg-[#FAFAF7] px-3 py-2 text-xs text-[#202522] outline-none focus:border-[#F47735]"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Send message"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F47735] text-white transition hover:bg-[#D95D24] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
