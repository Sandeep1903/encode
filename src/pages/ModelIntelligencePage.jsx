import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  FileCode2,
  Flame,
  Loader2,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchLiveModelHealth } from '../services/api';

const ICON_MAP = {
  topic: Sparkles,
  trend: Flame,
  intel: Users,
  audit: ShieldAlert,
};

export function ModelIntelligencePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchLiveModelHealth()
      .then((res) => {
        if (active) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.message || 'Could not reach ML backend at http://localhost:8000.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const models = data?.models || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF6EF] px-3 py-1 text-xs font-semibold text-[#168B59]">
            <Cpu className="h-3.5 w-3.5" />
            Live Model Transparency
          </span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-[#202522]">
            Behind the intelligence.
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#747B76]">
            Live inspection of all 4 loaded runtime artifacts (`topic_classifier.pkl`, `trend.pkl`, `intel.pkl`, `audit.pkl`) and the pinned E5 encoder.
          </p>
        </div>
      </div>

      {loading && (
        <div className="sir-card flex items-center justify-center gap-2 py-16 text-sm text-[#747B76]">
          <Loader2 className="h-5 w-5 animate-spin text-[#F47735]" />
          Loading live model metadata from FastAPI...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-[#FEE2E2] bg-[#FEF2F2] p-4 flex items-start gap-3 text-xs text-[#B91C1C]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Backend unavailable:</strong> {error}. Start the backend with{' '}
            <code className="rounded bg-white px-1.5 py-0.5 border border-[#FCA5A5]">./start_backend.ps1</code>.
          </div>
        </div>
      )}

      {!loading && data && (
        <>
          <div className="rounded-2xl border border-[#168B59]/25 bg-[#F4FBF7] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#202522]">
            <div>
              <strong className="text-[#168B59]">Live Backend Connected:</strong>{' '}
              Encoder <code className="rounded bg-white px-1.5 py-0.5 border border-[#EAECE8]">{data.encoder}</code>{' '}
              (rev <code className="rounded bg-white px-1.5 py-0.5 border border-[#EAECE8]">{String(data.encoderRevision).slice(0, 10)}</code>) ·{' '}
              <strong>{data.postsCount?.toLocaleString()}</strong> posts ·{' '}
              <strong>{data.creatorsCount}</strong> YouTube creators ({data.eligibleCreatorsCount} eligible at {data.evalDate}).
            </div>
            <span className="rounded-full bg-[#EAF6EF] px-2.5 py-0.5 font-bold text-[#168B59]">
              4 / 4 Models Active
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF6EF] px-2.5 py-1 text-[11px] font-semibold text-[#168B59]">
                        <CheckCircle2 className="h-3 w-3" />
                        {m.overallStatus}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#FAFAF7] border border-[#EAECE8] px-2.5 py-1 font-mono text-[#202522]">
                        <FileCode2 className="h-3.5 w-3.5 text-[#747B76]" />
                        {m.artifactFile}
                      </span>
                    </div>

                    <div className="mt-3 text-xs text-[#747B76]">
                      <strong className="text-[#202522]">Model Type:</strong> {m.modelType}
                    </div>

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

                  {m.comparisonSeries && m.comparisonSeries.length > 0 ? (
                    <div className="rounded-xl border border-[#EAECE8] bg-white p-3.5">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#202522]">Topic Policy Validation vs 90% Target</span>
                        <span className="text-[10px] font-semibold text-[#168B59]">LIVE POLICY JSON</span>
                      </div>
                      <div className="h-36 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={m.comparisonSeries} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                            <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                            <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                            <Legend wrapperStyle={{ fontSize: '10px' }} />
                            <Bar dataKey="model" name="Measured (%)" fill="#168B59" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="baseline" name="Target (%)" fill="#D8DBD6" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#EAECE8] bg-[#FAFAF7] p-3 text-[11px] text-[#747B76]">
                      No separate holdout <code className="rounded bg-white px-1 border border-[#EAECE8]">evaluation.json</code> is bundled in this runtime package; showing verified runtime artifact metadata only.
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
