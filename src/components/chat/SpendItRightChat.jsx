import React, { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCompact, formatFullINR } from '../../utils/format';

const QUICK_PROMPTS = [
  'Why was Creator C102 rejected?',
  'Why did you allocate ₹70,000 to Diya Kapoor?',
  'Which topics are growing fastest?',
  'What happens if I increase the budget by 20%?',
  'Compare selected creators',
];

function buildEvidenceReply(query, report) {
  const q = query.toLowerCase();
  const creators = report.creators || [];
  const selected = creators.filter((c) => c.selectedInPlan);
  const rejected = creators.filter((c) => !c.selectedInPlan);

  // Check if user asks about a specific creator ID or name
  const mentionedCreator = creators.find(
    (c) => q.includes(c.id.toLowerCase()) || q.includes(c.name.toLowerCase().split(' ')[0])
  );

  if (mentionedCreator) {
    if (!mentionedCreator.selectedInPlan) {
      const avgSelectedScore =
        selected.length > 0
          ? Math.round(selected.reduce((s, c) => s + c.predictedPerformance, 0) / selected.length)
          : 85;
      return {
        text: `${mentionedCreator.name} (${mentionedCreator.id}) was not selected. ${mentionedCreator.rejectionEvidence || mentionedCreator.reason}`,
        creatorCard: mentionedCreator,
        chartType: 'bar',
        chartTitle: 'Performance & Risk Comparison',
        chartData: [
          { name: mentionedCreator.id, score: mentionedCreator.predictedPerformance, fill: '#F47735' },
          { name: 'Selected Avg', score: avgSelectedScore, fill: '#168B59' },
        ],
        note: `Flagged by ${mentionedCreator.rejectionAgent || 'Campaign Auditor'} · Anomaly Score: ${mentionedCreator.anomalyScore}/100`,
      };
    }

    return {
      text: `${mentionedCreator.name} (${mentionedCreator.id}) was selected with an allocation of ${formatFullINR(mentionedCreator.allocatedBudget)}. ${mentionedCreator.selectionReason || mentionedCreator.reason}`,
      creatorCard: mentionedCreator,
      chartType: 'bar',
      chartTitle: 'Prediction Interval (Est. Reach)',
      chartData: [
        { name: 'Lower (80%)', score: Math.round(mentionedCreator.predictionLower / 1000), fill: '#747B76' },
        { name: 'Predicted', score: Math.round(mentionedCreator.predictedReach / 1000), fill: '#168B59' },
        { name: 'Upper (80%)', score: Math.round(mentionedCreator.predictionUpper / 1000), fill: '#F47735' },
      ],
      note: `Values in thousands (K) · Engagement: ${mentionedCreator.predictedEngagement}% · Risk: ${mentionedCreator.riskLevel}`,
    };
  }

  if (q.includes('20%') || q.includes('increase') || q.includes('budget')) {
    return {
      text: report.budgetPlanner.budgetExplanations.sensitivity20Percent,
      chartType: 'pie',
      chartTitle: 'Current Platform Allocation',
      chartData: report.budgetPlanner.platformAllocation.map((p) => ({
        name: p.platform,
        value: p.amount,
        fill: p.color,
      })),
      tableRows: selected.map((c) => ({
        label: `${c.name} (${c.id})`,
        col1: formatFullINR(c.allocatedBudget),
        col2: `${formatCompact(c.predictedReach)} reach`,
      })),
      note: `Allocated: ${formatFullINR(report.budgetPlanner.allocatedBudget)} of ${formatFullINR(report.budgetPlanner.totalBudget)}`,
    };
  }

  if (q.includes('topic') || q.includes('trend') || q.includes('growing')) {
    const topics = report.trendScout.topics || [];
    if (topics.length === 0) {
      return {
        text: 'Topic-level breakdown data is unavailable for this campaign.',
      };
    }
    return {
      text: report.trendScout.summaryExplanation,
      chartType: 'bar',
      chartTitle: 'Predicted 4-Week Topic Growth (%)',
      chartData: topics.map((t) => ({
        name: t.topic.split(' ')[0],
        score: t.predicted4WeekGrowth,
        fill: t.recommended ? '#168B59' : '#D95D24',
      })),
      tableRows: topics.map((t) => ({
        label: t.topic,
        col1: `${t.weeklyGrowthRate > 0 ? '+' : ''}${t.weeklyGrowthRate}% wk`,
        col2: `${t.relevanceScore}/100 rel.`,
      })),
    };
  }

  if (q.includes('risk') || q.includes('flag') || q.includes('audit')) {
    return {
      text: `Campaign Auditor evaluated ${creators.length} creators. ${rejected.filter((c) => c.riskLevel !== 'Low').length} creators were excluded due to elevated anomaly scores or content mismatch.`,
      tableRows: creators.map((c) => ({
        label: `${c.name} (${c.id})`,
        col1: `Risk: ${c.riskLevel} (${c.anomalyScore})`,
        col2: c.selectedInPlan ? 'Selected' : 'Excluded',
      })),
      note: 'Our models prioritise lower anomaly risk and higher topic relevance for stable ROAS.',
    };
  }

  // Default: compare selected creators
  if (selected.length === 0) {
    return {
      text: 'Detailed creator comparison data is unavailable for this campaign.',
    };
  }

  return {
    text: report.budgetPlanner.budgetExplanations.whyCombination,
    chartType: 'bar',
    chartTitle: 'Selected Creators — Predicted Performance',
    chartData: selected.map((c) => ({
      name: c.id,
      score: c.predictedPerformance,
      fill: c.platform === 'YouTube' ? '#168B59' : '#F47735',
    })),
    tableRows: selected.map((c) => ({
      label: `${c.name} (${c.platform})`,
      col1: formatFullINR(c.allocatedBudget),
      col2: `${c.predictedPerformance}/100`,
    })),
    note: `Total Est. Reach: ${formatCompact(report.budgetPlanner.predictedTotalReach)} · Est. ROAS: ${report.budgetPlanner.estimatedROAS}x`,
  };
}

export function SpendItRightChat({ report }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      role: 'assistant',
      ...buildEvidenceReply('Why was Creator C102 rejected?', report),
      promptEcho: null,
    },
  ]);

  const handleSend = (textToSend) => {
    const query = (textToSend ?? input).trim();
    if (!query) return;
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: query };
    const reply = buildEvidenceReply(query, report);
    const botMsg = { id: `a-${Date.now() + 1}`, role: 'assistant', ...reply };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (!textToSend) setInput('');
  };

  return (
    <>
      {/* Floating Button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open Spend It Right AI Assistant"
          className="fixed bottom-6 right-6 z-40 group flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#F47735] to-[#168B59] p-1 pr-4 text-white shadow-[0_10px_28px_rgba(244,119,53,0.35)] transition hover:scale-105"
        >
          <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#F47735]">
            <Bot className="h-6 w-6" />
            <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-white bg-[#168B59] animate-pulse" />
          </span>
          <span className="font-display text-xs font-bold tracking-tight">Ask AI</span>
        </button>
      )}

      {/* Slide-over Chat Panel */}
      {open && (
        <aside className="fixed bottom-4 right-4 top-20 z-50 flex w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-[#EAECE8] bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#EAECE8] bg-gradient-to-r from-[#FFF1E8] to-[#EAF6EF] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F47735] to-[#D95D24] text-white shadow-xs">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#202522]">Spend It Right AI</h3>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#168B59]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#168B59]" />
                  Online · Context: #{report.campaign.id}
                </div>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-[#747B76] hover:bg-white/70"
              aria-label="Close AI assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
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
                            <div className="text-[10px] text-[#747B76]">Pred. Reach</div>
                            <div className="font-bold tabular-nums text-[#202522]">
                              {formatCompact(msg.creatorCard.predictedReach)}
                            </div>
                          </div>
                          <div className="rounded-lg bg-white p-1.5 border border-[#EAECE8]">
                            <div className="text-[10px] text-[#747B76]">Engagement</div>
                            <div className="font-bold tabular-nums text-[#202522]">
                              {msg.creatorCard.predictedEngagement}%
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

          {/* Suggested Prompts */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-[#EAECE8] bg-white px-3 py-2">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                onClick={() => handleSend(qp)}
                className="shrink-0 rounded-full border border-[#EAECE8] bg-[#FAFAF7] px-2.5 py-1 text-[10px] font-medium text-[#202522] transition hover:border-[#F47735] hover:bg-[#FFF1E8]"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input Bar */}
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
              placeholder="Ask anything about your campaign..."
              className="flex-1 rounded-xl border border-[#EAECE8] bg-[#FAFAF7] px-3 py-2 text-xs text-[#202522] outline-none focus:border-[#F47735]"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F47735] text-white transition hover:bg-[#D95D24]"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
