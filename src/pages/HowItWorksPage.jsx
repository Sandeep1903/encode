import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Flame,
  Layers,
  Play,
  ShieldAlert,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompact, formatFullINR } from '../utils/format';

const STEPS = [
  {
    step: 1,
    title: 'Campaign Brief',
    subtitle: 'Product, audience, objective & budget',
    icon: ClipboardList,
    accent: 'text-[#202522]',
    bg: 'bg-[#FAFAF7]',
    description:
      'Your marketing team defines the product USPs, target audience, preferred platforms, campaign duration, and total budget envelope.',
    highlights: ['Validates budget & duration constraints', 'Extracts semantic product keywords'],
  },
  {
    step: 2,
    title: 'Trend Scout',
    subtitle: 'Topic momentum & 4-week forecast',
    icon: Flame,
    accent: 'text-[#F47735]',
    bg: 'bg-[#FFF1E8]',
    description:
      'Trend Scout evaluates historical topic velocity and projects 4-week demand growth, filtering out declining categories before creator discovery.',
    highlights: ['Measures weekly & 4-week predicted growth', 'Scores topic-to-product relevance (/100)'],
  },
  {
    step: 3,
    title: 'Influencer Intel',
    subtitle: 'Performance & 80% prediction intervals',
    icon: Users,
    accent: 'text-[#168B59]',
    bg: 'bg-[#EAF6EF]',
    description:
      'Influencer Intel forecasts reach, engagement rate, and 80% lower/upper prediction intervals for every candidate creator using rate-card economics.',
    highlights: ['Predicts expected reach & engagement', 'Quantifies uncertainty via 80% intervals'],
  },
  {
    step: 4,
    title: 'Campaign Auditor',
    subtitle: 'Anomaly & risk verification',
    icon: ShieldAlert,
    accent: 'text-[#D95D24]',
    bg: 'bg-[#FFF1E8]',
    description:
      'Campaign Auditor inspects creator view histories for inorganic growth spikes, bot-like comment ratios, and audience-content mismatches.',
    highlights: ['Flags anomalous spikes (>70 risk score)', 'Protects budget from low-quality reach'],
  },
  {
    step: 5,
    title: 'Budget Planner',
    subtitle: 'Constraint-aware optimisation',
    icon: Wallet,
    accent: 'text-[#168B59]',
    bg: 'bg-[#EAF6EF]',
    description:
      'The integrated solver combines all three agent outputs under your budget cap and risk guardrails to select the highest-efficiency creator mix.',
    highlights: ['Maximises risk-adjusted reach per rupee', 'Models +20% budget sensitivity'],
  },
  {
    step: 6,
    title: 'Final Strategy',
    subtitle: 'Explainable plan & AI Q&A',
    icon: Layers,
    accent: 'text-[#202522]',
    bg: 'bg-[#FAFAF7]',
    description:
      'Deliver a transparent, exportable campaign blueprint with creator-level rationale and an interactive AI assistant to challenge any decision.',
    highlights: ['Exportable HTML intelligence report', 'Evidence-backed AI Q&A assistant'],
  },
];

const TREND_PREVIEW = [
  { topic: 'Sustainable', growth: 52, fill: '#168B59' },
  { topic: 'Lifestyle', growth: 39, fill: '#F47735' },
  { topic: 'Winter Wear', growth: 31, fill: '#168B59' },
  { topic: 'Fast Fashion', growth: -12, fill: '#DC2626' },
];

const ANOMALY_CLEAN = [
  { w: 'W-5', actual: 175, expected: 172 },
  { w: 'W-4', actual: 182, expected: 178 },
  { w: 'W-3', actual: 188, expected: 183 },
  { w: 'W-2', actual: 192, expected: 186 },
  { w: 'W-1', actual: 195, expected: 190 },
];

const ANOMALY_SPIKE = [
  { w: 'W-5', actual: 98, expected: 102 },
  { w: 'W-4', actual: 102, expected: 104 },
  { w: 'W-3', actual: 105, expected: 106 },
  { w: 'W-2', actual: 390, expected: 108 },
  { w: 'W-1', actual: 112, expected: 110 },
];

const WHY_POINTS = [
  { title: 'Data-Driven Decisions', desc: 'Every topic and creator recommendation is backed by historical time-series and rate-card math.' },
  { title: 'Transparent Creator Selection', desc: 'See exact reasons why each creator was shortlisted or rejected—never a black box.' },
  { title: 'Risk-Aware Allocation', desc: 'Anomalous view spikes and topic mismatches are penalised before budget is committed.' },
  { title: 'Explainable AI', desc: 'Ask Spend It Right AI about any creator, constraint, or +20% budget scenario.' },
  { title: 'Budget Optimisation', desc: 'Maximises risk-adjusted reach within your exact budget ceiling and platform mix.' },
  { title: 'Performance Prediction', desc: 'Provides realistic 80% prediction intervals alongside expected reach and engagement.' },
];

export function HowItWorksPage() {
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState(0);
  const [auditMode, setAuditMode] = useState('spike');
  const [simBudget, setSimBudget] = useState(200000);

  const current = STEPS[activeStep];

  const simCreators = simBudget >= 240000 ? 5 : simBudget >= 180000 ? 4 : 3;
  const simReach = Math.round((simBudget / 200000) * 2300000);

  return (
    <div className="space-y-8">
      {/* Executive Hero */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1E8] px-3 py-1 text-xs font-semibold text-[#D95D24]">
            <Sparkles className="h-3.5 w-3.5" />
            Architecture &amp; Decision Pipeline
          </span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-[#202522]">
            Understand the intelligence behind every campaign.
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#747B76]">
            Explore each stage of our multi-agent workflow interactively—from raw campaign brief to risk-adjusted budget allocation.
          </p>
        </div>

        <button
          onClick={() => navigate('/campaign/new')}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F47735] to-[#D95D24] px-5 py-2.5 text-xs font-bold text-white shadow-[0_6px_16px_rgba(244,119,53,0.28)] transition hover:brightness-105"
        >
          <Play className="h-3.5 w-3.5" />
          Try With Your Campaign
        </button>
      </div>

      {/* Interactive Flow Diagram */}
      <section className="sir-card p-6 space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#747B76]">
            Interactive 6-Stage Pipeline
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveStep((prev) => (prev === 0 ? STEPS.length - 1 : prev - 1))}
              className="rounded-lg border border-[#EAECE8] px-2.5 py-1 text-xs font-semibold text-[#202522] hover:bg-[#FAFAF7]"
            >
              Previous
            </button>
            <button
              onClick={() => setActiveStep((prev) => (prev + 1) % STEPS.length)}
              className="rounded-lg bg-[#202522] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#353C38]"
            >
              Next Stage →
            </button>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-[780px] items-center justify-between gap-2">
            {STEPS.map((s, idx) => {
              const Icon = s.icon;
              const isActive = activeStep === idx;
              return (
                <React.Fragment key={s.step}>
                  <button
                    onClick={() => setActiveStep(idx)}
                    className={`flex flex-1 flex-col items-center rounded-2xl border p-3.5 text-center transition-all ${
                      isActive
                        ? 'border-[#F47735] bg-[#FFF8F4] shadow-sm ring-2 ring-[#F47735]/15'
                        : 'border-[#EAECE8] bg-white hover:bg-[#FAFAF7]'
                    }`}
                  >
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.bg} ${s.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="mt-2 text-[10px] font-bold uppercase text-[#747B76]">Step {s.step}</span>
                    <span className="mt-0.5 font-display text-xs font-bold text-[#202522] leading-tight">
                      {s.title}
                    </span>
                  </button>
                  {idx < STEPS.length - 1 && (
                    <motion.div
                      animate={{ x: [0, 3, 0] }}
                      transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
                      className="text-[#F47735]"
                    >
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </motion.div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Interactive Stage Inspector: Left Explanation + Right Live Visual */}
        <div className="grid grid-cols-1 gap-6 rounded-2xl border border-[#EAECE8] bg-[#FAFAF7] p-5 lg:grid-cols-12">
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${current.bg} ${current.accent}`}>
                  <current.icon className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#F47735]">
                    Stage {current.step} of {STEPS.length}
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#202522]">{current.title}</h2>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#202522]">{current.description}</p>
            </div>

            <div className="space-y-2">
              {current.highlights.map((h) => (
                <div key={h} className="flex items-center gap-2 rounded-xl border border-[#EAECE8] bg-white px-3 py-2 text-xs font-medium text-[#202522]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#168B59]" />
                  <span>{h}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Live Interactive Preview per Step */}
          <div className="lg:col-span-7 rounded-xl border border-[#EAECE8] bg-white p-5">
            {current.step === 1 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#202522]">Sample Campaign Brief Input</span>
                  <span className="rounded-full bg-[#FFF1E8] px-2.5 py-0.5 text-[11px] font-bold text-[#D95D24]">
                    Validated
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[#FAFAF7] p-3 border border-[#EAECE8]">
                    <div className="text-[#747B76]">Product</div>
                    <div className="mt-0.5 font-bold text-[#202522]">Polarised UV Sunglasses</div>
                  </div>
                  <div className="rounded-xl bg-[#FAFAF7] p-3 border border-[#EAECE8]">
                    <div className="text-[#747B76]">Budget Envelope</div>
                    <div className="mt-0.5 font-bold tabular-nums text-[#F47735]">₹2,00,000</div>
                  </div>
                  <div className="rounded-xl bg-[#FAFAF7] p-3 border border-[#EAECE8]">
                    <div className="text-[#747B76]">Target Audience</div>
                    <div className="mt-0.5 font-bold text-[#202522]">18–35 Urban Metro</div>
                  </div>
                  <div className="rounded-xl bg-[#FAFAF7] p-3 border border-[#EAECE8]">
                    <div className="text-[#747B76]">Platforms</div>
                    <div className="mt-0.5 font-bold text-[#168B59]">Instagram, YouTube</div>
                  </div>
                </div>
              </div>
            )}

            {current.step === 2 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#202522]">
                    Trend Scout — 4-Week Growth Forecast (%)
                  </span>
                  <span className="text-[11px] font-semibold text-[#168B59]">+52% Top Opportunity</span>
                </div>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={TREND_PREVIEW} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                      <XAxis dataKey="topic" tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Bar dataKey="growth" name="4w Growth (%)" radius={[6, 6, 0, 0]}>
                        {TREND_PREVIEW.map((entry, idx) => (
                          <Cell key={idx} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {current.step === 3 && (
              <div className="space-y-3">
                <div className="font-display text-sm font-bold text-[#202522]">
                  Influencer Intel — 80% Prediction Interval Comparison
                </div>
                {[
                  { id: 'C104', name: 'Diya Kapoor', score: 88, low: '710K', mid: '820K', high: '940K', widthPct: '78%', ok: true },
                  { id: 'C101', name: 'Aarav Mehta', score: 91, low: '560K', mid: '640K', high: '730K', widthPct: '65%', ok: true },
                  { id: 'C102', name: 'Tara Verma', score: 58, low: '145K', mid: '245K', high: '350K', widthPct: '35%', ok: false },
                ].map((c) => (
                  <div key={c.id} className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#202522]">
                        {c.name} ({c.id})
                      </span>
                      <span className={`font-bold ${c.ok ? 'text-[#168B59]' : 'text-[#D95D24]'}`}>
                        Score: {c.score}/100
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-[#EAECE8] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${c.ok ? 'bg-[#168B59]' : 'bg-[#F47735]'}`}
                        style={{ width: c.widthPct }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-[#747B76] tabular-nums">
                      <span>Lower: {c.low}</span>
                      <span className="font-semibold text-[#202522]">Expected: {c.mid}</span>
                      <span>Upper: {c.high}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {current.step === 4 && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#202522]">
                    Campaign Auditor — Anomaly Spike Trace
                  </span>
                  <div className="flex rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-0.5 text-[11px] font-semibold">
                    <button
                      onClick={() => setAuditMode('spike')}
                      className={`rounded-lg px-2.5 py-1 ${
                        auditMode === 'spike' ? 'bg-[#D95D24] text-white' : 'text-[#747B76]'
                      }`}
                    >
                      Flagged Spike (C102)
                    </button>
                    <button
                      onClick={() => setAuditMode('clean')}
                      className={`rounded-lg px-2.5 py-1 ${
                        auditMode === 'clean' ? 'bg-[#168B59] text-white' : 'text-[#747B76]'
                      }`}
                    >
                      Clean Profile (C101)
                    </button>
                  </div>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={auditMode === 'spike' ? ANOMALY_SPIKE : ANOMALY_CLEAN}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                      <XAxis dataKey="w" tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Line
                        type="monotone"
                        dataKey="actual"
                        name="Observed Views (K)"
                        stroke={auditMode === 'spike' ? '#D95D24' : '#168B59'}
                        strokeWidth={2.5}
                      />
                      <Line
                        type="monotone"
                        dataKey="expected"
                        name="Expected Baseline (K)"
                        stroke="#747B76"
                        strokeDasharray="4 4"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {current.step === 5 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#202522]">
                    Interactive Budget Sensitivity Simulator
                  </span>
                  <span className="font-bold tabular-nums text-[#F47735]">{formatFullINR(simBudget)}</span>
                </div>
                <input
                  type="range"
                  min={120000}
                  max={280000}
                  step={20000}
                  value={simBudget}
                  onChange={(e) => setSimBudget(Number(e.target.value))}
                  className="w-full accent-[#F47735]"
                />
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3">
                    <div className="text-[11px] text-[#747B76]">Creators Selected</div>
                    <div className="mt-1 font-display text-xl font-extrabold text-[#202522]">{simCreators}</div>
                  </div>
                  <div className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3">
                    <div className="text-[11px] text-[#747B76]">Est. Total Reach</div>
                    <div className="mt-1 font-display text-xl font-extrabold text-[#168B59]">
                      {formatCompact(simReach)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3">
                    <div className="text-[11px] text-[#747B76]">High-Risk Creators</div>
                    <div className="mt-1 font-display text-xl font-extrabold text-[#202522]">0</div>
                  </div>
                </div>
              </div>
            )}

            {current.step === 6 && (
              <div className="space-y-3">
                <div className="font-display text-sm font-bold text-[#202522]">
                  Final Output: Explainable Campaign Blueprint
                </div>
                <p className="text-xs text-[#747B76] leading-relaxed">
                  Every campaign plan includes creator-by-creator allocation, rejected creator evidence, platform split, risk-adjusted ROAS, downloadable HTML report, and live Q&amp;A with Spend It Right AI.
                </p>
                <button
                  onClick={() => navigate('/campaign/CMP-1042')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#168B59] px-4 py-2 text-xs font-bold text-white hover:brightness-105"
                >
                  Inspect Live Demo Plan (#CMP-1042) <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Why Spend It Right? */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#202522]">Why Spend It Right?</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_POINTS.map((pt) => (
            <div key={pt.title} className="sir-card p-5">
              <div className="flex items-center gap-2 text-[#168B59]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <h3 className="font-display text-sm font-bold text-[#202522]">{pt.title}</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#747B76]">{pt.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
