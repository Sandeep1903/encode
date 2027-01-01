import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  FileCode2,
  Flame,
  Hash,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchLiveModelHealth } from '../services/api';

const ICON_MAP = {
  topic: Sparkles,
  trend: Flame,
  intel: Users,
  audit: ShieldAlert,
};

const ACCENT_MAP = {
  topic: 'border-t-[#7C69EF]',
  trend: 'border-t-[#F47735]',
  intel: 'border-t-[#168B59]',
  audit: 'border-t-[#202522]',
};

export function ModelIntelligencePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadHealth = () => {
    setRefreshing(true);
    fetchLiveModelHealth()
      .then((res) => {
        setData(res);
        setError('');
      })
      .catch((err) => {
        setError(err?.message || 'Could not reach ML backend at http://localhost:8000.');
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  };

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
  const trendChart = data?.trendForecastChart || [];
  const poolChart = data?.topicPoolChart || [];
  const artifacts = data?.artifacts || [];
  const constraints = data?.constraints || [];
  const intelFeatures = data?.intelFeatures || [];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF6EF] px-3 py-1 text-xs font-semibold text-[#168B59]">
            <Activity className="h-3.5 w-3.5" />
            Live ML Runtime &amp; Governance
          </span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-[#202522]">
            Model Intelligence
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#747B76]">
            Real-time telemetry from the 4 loaded model artifacts, frozen dataset integrity checks, live 4-week growth forecasts, and OR-Tools optimization guardrails.
          </p>
        </div>

        <button
          onClick={() => loadHealth(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-[#EAECE8] bg-white px-4 py-2 text-xs font-bold text-[#202522] shadow-xs transition hover:bg-[#FAFAF7] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#F47735]' : ''}`} />
          Refresh Diagnostics
        </button>
      </div>

      {loading && (
        <div className="sir-card flex items-center justify-center gap-2 py-20 text-sm text-[#747B76]">
          <Loader2 className="h-5 w-5 animate-spin text-[#F47735]" />
          Loading live telemetry from FastAPI backend...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-[#FEE2E2] bg-[#FEF2F2] p-4 flex items-start gap-3 text-xs text-[#B91C1C]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Backend unavailable:</strong> {error}. Start the backend with{' '}
            <code className="rounded bg-white px-1.5 py-0.5 border border-[#FCA5A5]">.\scripts\start_backend.ps1</code>.
          </div>
        </div>
      )}

      {!loading && data && (
        <>
          {/* KPI Snapshot Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              icon={<Cpu className="h-4 w-4 text-[#168B59]" />}
              label="Loaded Runtime Models"
              value={`${models.length} / 4 Active`}
              sub="All pickles verified"
            />
            <StatTile
              icon={<Database className="h-4 w-4 text-[#F47735]" />}
              label="Indexed Corpus"
              value={data.postsCount?.toLocaleString()}
              sub={`${data.creatorsCount} YouTube creators`}
            />
            <StatTile
              icon={<Users className="h-4 w-4 text-[#7C69EF]" />}
              label="Eligible Creator Pool"
              value={`${data.eligibleCreatorsCount} / ${data.creatorsCount}`}
              sub={`${data.topicClasses} frozen topic labels`}
            />
            <StatTile
              icon={<Lock className="h-4 w-4 text-[#202522]" />}
              label="Frozen Eval Boundary"
              value={data.evalDate}
              sub={`${data.unseenCount || 0} held-out unseen creators`}
            />
          </div>

          {/* Pipeline Architecture Flow */}
          <section className="sir-card p-5 sm:p-6 bg-gradient-to-br from-[#FAFAF7] via-white to-[#F4FBF7]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#202522]">
                  End-to-End Inference Pipeline
                </h2>
                <p className="text-xs text-[#747B76]">
                  How every campaign brief flows through embeddings, parallel ML scoring, and constrained optimization
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF6EF] px-2.5 py-1 text-[11px] font-bold text-[#168B59]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Encoder: {String(data.encoder).split('/')[1] || data.encoder}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-11 md:items-center">
              <PipelineNode
                className="md:col-span-2"
                step="01"
                title="Campaign Brief"
                detail="Text, budget & risk tolerance"
                badge="Input"
              />
              <div className="hidden md:flex justify-center text-[#B2B7B3]">
                <ArrowRight className="h-4 w-4" />
              </div>
              <PipelineNode
                className="md:col-span-2"
                step="02"
                title="E5 + Topic Head"
                detail="topic_classifier.pkl"
                badge="NLP"
                accent="text-[#7C69EF] bg-[#F3F0FF]"
              />
              <div className="hidden md:flex justify-center text-[#B2B7B3]">
                <ArrowRight className="h-4 w-4" />
              </div>
              <PipelineNode
                className="md:col-span-2"
                step="03"
                title="3 Parallel Models"
                detail="trend · intel · audit"
                badge="ML Core"
                accent="text-[#D95D24] bg-[#FFF1E8]"
              />
              <div className="hidden md:flex justify-center text-[#B2B7B3]">
                <ArrowRight className="h-4 w-4" />
              </div>
              <PipelineNode
                className="md:col-span-2"
                step="04"
                title="OR-Tools CP-SAT"
                detail="Optimal creator mix & posts"
                badge="Solver"
                accent="text-[#168B59] bg-[#EAF6EF]"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#EAECE8] pt-3 text-[11px] text-[#747B76]">
              <span><strong className="text-[#202522]">Snapshot Mode:</strong> {data.snapshotMode}</span>
              <span><strong className="text-[#202522]">Collection Dates:</strong> {(data.collectionDates || []).join(', ') || 'N/A'}</span>
              <span><strong className="text-[#202522]">Tuning Window:</strong> {data.tuningStart} → {data.testStart}</span>
              <span><strong className="text-[#202522]">Test Window:</strong> {data.testStart} → {data.testEnd}</span>
            </div>
          </section>

          {/* Two Live Analytical Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="sir-card lg:col-span-7 p-5 sm:p-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#202522]">
                    Trend Scout — Live Top-10 Growth Forecasts
                  </h2>
                  <p className="text-xs text-[#747B76]">
                    Predicted 4-week growth (%) from <code className="text-[11px]">trend.pkl</code> vs historical baseline
                  </p>
                </div>
                <span className="rounded-full bg-[#FFF1E8] px-2.5 py-0.5 text-[10px] font-bold text-[#D95D24]">
                  LIVE · {data.evalDate}
                </span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendChart} margin={{ top: 8, right: 12, left: -12, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                    <XAxis
                      dataKey="topic"
                      tick={{ fontSize: 10, fill: '#747B76' }}
                      angle={-25}
                      textAnchor="end"
                      interval={0}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                    <ReferenceLine y={0} stroke="#CBD0C9" />
                    <Tooltip
                      formatter={(val) => `${val > 0 ? '+' : ''}${val}%`}
                      contentStyle={{ fontSize: '12px', borderRadius: '10px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Bar dataKey="predictedPct" name="Predicted 4w (%)" fill="#F47735" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="baselinePct" name="Historical Baseline (%)" fill="#168B59" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="sir-card lg:col-span-5 p-5 sm:p-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#202522]">
                    Eligible YouTube Creator Pools
                  </h2>
                  <p className="text-xs text-[#747B76]">
                    Top 12 topics by eligible creators (≥10 prior posts, ≥3 in 28d)
                  </p>
                </div>
                <span className="rounded-full bg-[#EAF6EF] px-2.5 py-0.5 text-[10px] font-bold text-[#168B59]">
                  {data.eligibleCreatorsCount} Total
                </span>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={poolChart} layout="vertical" margin={{ top: 4, right: 16, left: 24, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="topic"
                      width={86}
                      tick={{ fontSize: 10, fill: '#202522' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '10px' }} />
                    <Bar dataKey="creators" name="Eligible Creators" radius={[0, 5, 5, 0]}>
                      {poolChart.map((_, idx) => (
                        <Cell key={idx} fill={idx < 3 ? '#168B59' : idx < 7 ? '#F47735' : '#7C69EF'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* 4 Detailed Model Artifact Cards */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {models.map((m) => {
              const Icon = ICON_MAP[m.id] || Cpu;
              const accent = ACCENT_MAP[m.id] || 'border-t-[#202522]';
              return (
                <section
                  key={m.id}
                  className={`sir-card border-t-4 ${accent} p-5 sm:p-6 flex flex-col justify-between space-y-4`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAFAF7] border border-[#EAECE8] text-[#202522]">
                          <Icon className="h-5 w-5 text-[#F47735]" />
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

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#FAFAF7] border border-[#EAECE8] px-2.5 py-1 font-mono text-[#202522]">
                        <FileCode2 className="h-3.5 w-3.5 text-[#747B76]" />
                        {m.artifactFile}
                      </span>
                    </div>

                    <div className="mt-2.5 text-xs text-[#747B76]">
                      <strong className="text-[#202522]">Estimator:</strong> {m.modelType}
                    </div>

                    <div className="mt-4 space-y-2">
                      {m.metrics.map((metric) => (
                        <div
                          key={metric.label}
                          className="flex items-center justify-between rounded-xl border border-[#EAECE8] bg-[#FAFAF7] px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-[#747B76]">{metric.label}</span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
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

                  {m.comparisonSeries && m.comparisonSeries.length > 0 && (
                    <div className="rounded-xl border border-[#EAECE8] bg-white p-3.5">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#202522]">
                          Topic Policy Precision vs 90% Target
                        </span>
                        <span className="text-[10px] font-semibold text-[#168B59]">TOPIC_POLICY.JSON</span>
                      </div>
                      <div className="h-36 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={m.comparisonSeries} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                            <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                            <YAxis domain={[70, 100]} tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                            <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                            <Legend wrapperStyle={{ fontSize: '10px' }} />
                            <Bar dataKey="model" name="Measured (%)" fill="#168B59" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="baseline" name="Target (%)" fill="#D8DBD6" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {m.id === 'intel' && intelFeatures.length > 0 && (
                    <div className="rounded-xl border border-[#EAECE8] bg-white p-3.5">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[#202522]">
                        <Layers className="h-3.5 w-3.5 text-[#168B59]" />
                        Active Feature Vector ({intelFeatures.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {intelFeatures.map((feat) => (
                          <span
                            key={feat}
                            className="rounded-md border border-[#EAECE8] bg-[#FAFAF7] px-2 py-0.5 font-mono text-[10px] text-[#202522]"
                          >
                            {feat}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {/* Governance: Artifact Integrity & Solver Constraints */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="sir-card lg:col-span-7 p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2">
                <Hash className="h-4 w-4 text-[#F47735]" />
                <h2 className="font-display text-base font-bold text-[#202522]">
                  Artifact &amp; Freeze Integrity Registry
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EAECE8] text-[11px] font-semibold uppercase tracking-wider text-[#747B76]">
                      <th className="pb-2 pr-3">Artifact Path</th>
                      <th className="pb-2 pr-3">Role</th>
                      <th className="pb-2 pr-3">Hash</th>
                      <th className="pb-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECE8]">
                    {artifacts.map((art) => (
                      <tr key={art.file}>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-[#202522]">{art.file}</td>
                        <td className="py-2.5 pr-3 text-[#747B76]">{art.role}</td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-[#747B76]">{art.sha256Prefix}…</td>
                        <td className="py-2.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF6EF] px-2 py-0.5 text-[10px] font-bold text-[#168B59]">
                            <CheckCircle2 className="h-3 w-3" />
                            {art.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="sir-card lg:col-span-5 p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#168B59]" />
                <h2 className="font-display text-base font-bold text-[#202522]">
                  Active OR-Tools Solver Guardrails
                </h2>
              </div>
              <ul className="space-y-2.5 text-xs">
                {constraints.map((rule) => (
                  <li
                    key={rule}
                    className="flex items-start gap-2.5 rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3 text-[#202522]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#168B59] mt-0.5" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function StatTile({ icon, label, value, sub }) {
  return (
    <div className="sir-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[#747B76]">{label}</span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAFAF7] border border-[#EAECE8]">
          {icon}
        </div>
      </div>
      <div className="mt-2 font-display text-xl font-extrabold tabular-nums text-[#202522]">
        {value}
      </div>
      <div className="mt-0.5 text-[11px] text-[#747B76]">{sub}</div>
    </div>
  );
}

function PipelineNode({ step, title, detail, badge, accent = 'text-[#202522] bg-[#FAFAF7]', className = '' }) {
  return (
    <div className={`rounded-xl border border-[#EAECE8] bg-white p-3.5 shadow-xs ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold text-[#747B76]">{step}</span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${accent}`}>{badge}</span>
      </div>
      <div className="mt-1.5 font-display text-xs font-bold text-[#202522]">{title}</div>
      <div className="mt-0.5 text-[11px] text-[#747B76]">{detail}</div>
    </div>
  );
}
