import React from 'react';
import { AlertCircle, CheckCircle2, Clock, Cpu, FileCode2, Flame, ShieldAlert, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getModelHealth } from '../services/api';

const ICON_MAP = {
  trend: Flame,
  intel: Users,
  audit: ShieldAlert,
};

export function ModelIntelligencePage() {
  const models = getModelHealth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF6EF] px-3 py-1 text-xs font-semibold text-[#168B59]">
            <Cpu className="h-3.5 w-3.5" />
            Model Transparency &amp; Evaluation
          </span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-[#202522]">
            Behind the intelligence.
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#747B76]">
            Live inspection of Trend Scout, Influencer Intel, and Campaign Auditor artifacts. Metrics remain unpopulated until real training &amp; evaluation files are connected.
          </p>
        </div>
      </div>

      {/* Honest Notice Banner */}
      <div className="rounded-2xl border border-[#F47735]/30 bg-[#FFF8F4] p-4 flex items-start gap-3 text-xs text-[#202522]">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#F47735] mt-0.5" />
        <div>
          <strong className="text-[#D95D24]">Awaiting Backend Model Artifacts:</strong>{' '}
          Frontend is running in preview mode. Real evaluation metrics from <code className="rounded bg-white px-1.5 py-0.5 border border-[#EAECE8]">evaluation.json</code> and trained{' '}
          <code className="rounded bg-white px-1.5 py-0.5 border border-[#EAECE8]">.pkl</code> files will populate automatically once the backend is connected. No synthetic 100% accuracy scores are shown.
        </div>
      </div>

      {/* Three Model Health Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {models.map((m) => {
          const Icon = ICON_MAP[m.id] || Cpu;
          return (
            <section key={m.id} className="sir-card p-5 sm:p-6 flex flex-col justify-between space-y-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAFAF7] border border-[#EAECE8] text-[#F47735]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#202522]">{m.name}</h2>
                      <p className="text-[11px] text-[#747B76]">{m.subtitle}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#FAFAF7] border border-[#EAECE8] px-2.5 py-1 font-mono text-[#202522]">
                    <FileCode2 className="h-3.5 w-3.5 text-[#747B76]" />
                    {m.artifactFile}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1E8] px-2.5 py-1 font-semibold text-[#D95D24]">
                    <Clock className="h-3 w-3" />
                    {m.overallStatus}
                  </span>
                </div>

                <div className="mt-3 text-xs text-[#747B76]">
                  <strong className="text-[#202522]">Model Type:</strong> {m.modelType}
                </div>

                {/* Metrics List */}
                <div className="mt-4 space-y-2">
                  {m.metrics.map((metric) => (
                    <div
                      key={metric.label}
                      className="flex items-center justify-between rounded-xl border border-[#EAECE8] bg-[#FAFAF7] px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-[#747B76]">{metric.label}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          metric.status === 'pass'
                            ? 'text-[#168B59]'
                            : metric.status === 'warning'
                            ? 'text-[#D95D24]'
                            : 'text-[#747B76]'
                        }`}
                      >
                        {metric.status === 'pass' && <CheckCircle2 className="h-3.5 w-3.5" />}
                        {metric.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Demo Baseline Comparison Chart */}
              <div className="rounded-xl border border-[#EAECE8] bg-white p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#202522]">Demo Baseline Comparison</span>
                  <span className="text-[10px] font-semibold text-[#747B76]">DEMO DATA</span>
                </div>
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={m.comparisonSeries} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                      <Legend wrapperStyle={{ fontSize: '10px' }} />
                      <Bar dataKey="model" name="Agent Score" fill="#168B59" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="baseline" name="Baseline" fill="#D8DBD6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
