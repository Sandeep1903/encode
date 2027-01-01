import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Flame,
  Layers,
  Play,
  ShieldAlert,
  ShieldCheck,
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
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatFullINR } from '../utils/format';

const STEPS = [
  {
    step: '01',
    title: 'Campaign Brief',
    shortLabel: 'Brief',
    artifact: 'User Input',
    icon: ClipboardList,
    accentText: 'text-[#202522]',
    accentBg: 'bg-[#F2F3F0]',
    borderAccent: 'border-[#202522]',
    plainQuestion: 'What are you launching, and how much can you spend?',
    description:
      'You enter a plain-language product description, category, target audience, total budget (₹), and risk preference. The system validates that your budget can support the 4-creator optimization rules.',
    takeaways: [
      'Natural-language product brief — no manual tagging needed',
      'Minimum ₹20,000 budget validated against discrete rate-card tiers',
      'Explicit risk tolerance controls conservative vs aggressive selection',
    ],
  },
  {
    step: '02',
    title: 'Topic Intelligence',
    shortLabel: 'Topics',
    artifact: 'topic_classifier.pkl',
    icon: Sparkles,
    accentText: 'text-[#7C69EF]',
    accentBg: 'bg-[#F3F0FF]',
    borderAccent: 'border-[#7C69EF]',
    plainQuestion: 'Which content categories actually match this product?',
    description:
      'Your brief is embedded using the pinned multilingual-e5-small transformer and scored by a calibrated Logistic Regression head across 51 frozen content topics.',
    takeaways: [
      'Semantic matching understands phrasing beyond exact keywords',
      'Expands automatically if a narrow topic has fewer than 4 affordable creators',
      'Validated at 93.8% precision on the independent policy split',
    ],
  },
  {
    step: '03',
    title: 'Trend Scout',
    shortLabel: 'Trends',
    artifact: 'trend.pkl',
    icon: Flame,
    accentText: 'text-[#D95D24]',
    accentBg: 'bg-[#FFF1E8]',
    borderAccent: 'border-[#F47735]',
    plainQuestion: 'Are these topics gaining momentum or fading out?',
    description:
      'A LightGBM regressor analyzes 8 weeks of historical post velocity and dispersion from the 197K-post corpus to forecast each topic’s 4-week growth ratio relative to its baseline.',
    takeaways: [
      'Rewards rising categories and penalizes declining themes',
      'Runs on full historical snapshots — never future leakage',
      'Feeds growth multipliers directly into the optimization objective',
    ],
  },
  {
    step: '04',
    title: 'Influencer Intel',
    shortLabel: 'Forecast',
    artifact: 'intel.pkl',
    icon: Users,
    accentText: 'text-[#168B59]',
    accentBg: 'bg-[#EAF6EF]',
    borderAccent: 'border-[#168B59]',
    plainQuestion: 'How many views will each creator likely deliver?',
    description:
      'A LightGBM quantile ensemble predicts every eligible YouTube creator’s central views per post plus calibrated 80% lower and upper conformal intervals based on their recent history.',
    takeaways: [
      'Replaces vanity follower counts with expected view delivery',
      '80% conformal intervals separate consistent creators from volatile ones',
      'Computes transparent cost-per-thousand views (CPM) per post',
    ],
  },
  {
    step: '05',
    title: 'Campaign Auditor',
    shortLabel: 'Audit',
    artifact: 'audit.pkl',
    icon: ShieldAlert,
    accentText: 'text-[#B91C1C]',
    accentBg: 'bg-[#FEE2E2]',
    borderAccent: 'border-[#DC2626]',
    plainQuestion: 'Is this creator’s recent history reliable or anomalous?',
    description:
      'A Random Forest anomaly classifier inspects each creator’s recent posts for three signals: sudden view jumps, unusual posting gaps, and E5 semantic topic shifts.',
    takeaways: [
      'Produces an interpretable risk score (0–100) with raw evidence',
      'Flags suspicious spikes or abrupt content pivots automatically',
      'High-risk scores directly discount creator utility in the planner',
    ],
  },
  {
    step: '06',
    title: 'Budget Planner',
    shortLabel: 'Optimize',
    artifact: 'OR-Tools CP-SAT',
    icon: Wallet,
    accentText: 'text-[#168B59]',
    accentBg: 'bg-[#EAF6EF]',
    borderAccent: 'border-[#168B59]',
    plainQuestion: 'Which exact creator mix maximizes risk-adjusted reach?',
    description:
      'Google OR-Tools CP-SAT solves the integer optimization problem across all scored candidates — picking who to book and how many posts (1–3) each receives under hard budget constraints.',
    takeaways: [
      'Guarantees a mathematically optimal feasible plan, not a heuristic',
      'Runs a real second solve at +20% budget for sensitivity analysis',
      'Explains every selected and excluded creator in plain language',
    ],
  },
];

const TOPIC_CONFIDENCE_SAMPLE = [
  { topic: 'PC Hardware', score: 34, fill: '#7C69EF' },
  { topic: 'Gaming', score: 26, fill: '#168B59' },
  { topic: 'Study Tips', score: 15, fill: '#F47735' },
  { topic: 'AI & Tech', score: 12, fill: '#168B59' },
];

const TREND_SAMPLE = [
  { topic: 'Laptops', growth: 18, fill: '#168B59' },
  { topic: 'AI & Tech', growth: 14, fill: '#168B59' },
  { topic: 'PC Hardware', growth: 9, fill: '#F47735' },
  { topic: 'General', growth: -6, fill: '#DC2626' },
];

const AUDIT_CLEAN = [
  { p: 'P-6', views: 140, usual: 145 },
  { p: 'P-5', views: 148, usual: 145 },
  { p: 'P-4', views: 143, usual: 145 },
  { p: 'P-3', views: 152, usual: 145 },
  { p: 'P-2', views: 146, usual: 145 },
  { p: 'P-1', views: 150, usual: 145 },
];

const AUDIT_FLAGGED = [
  { p: 'P-6', views: 110, usual: 115 },
  { p: 'P-5', views: 114, usual: 115 },
  { p: 'P-4', views: 112, usual: 115 },
  { p: 'P-3', views: 420, usual: 115 },
  { p: 'P-2', views: 118, usual: 115 },
  { p: 'P-1', views: 109, usual: 115 },
];

const MODEL_SUMMARY_ROWS = [
  {
    question: 'What topics fit this brief?',
    model: 'E5 + topic_classifier.pkl',
    output: 'Topic confidence scores (51 labels)',
    value: 'Eliminates manual keyword guessing',
  },
  {
    question: 'Is demand rising or falling?',
    model: 'Trend Scout (trend.pkl)',
    output: '4-week growth ratio vs baseline',
    value: 'Times spend toward growing categories',
  },
  {
    question: 'How many views can we expect?',
    model: 'Influencer Intel (intel.pkl)',
    output: 'Central views & 80% interval',
    value: 'Replaces follower vanity with CPM math',
  },
  {
    question: 'Can we trust the creator history?',
    model: 'Campaign Auditor (audit.pkl)',
    output: 'Risk score (jump, gap, E5 shift)',
    value: 'Protects budget from anomalous spikes',
  },
  {
    question: 'How should we split the budget?',
    model: 'OR-Tools CP-SAT Solver',
    output: 'Creator mix, posts & +20% delta',
    value: 'Provably optimal constrained plan',
  },
];

const GUARDRAILS = [
  { value: '≥ 4', label: 'Minimum Creators', detail: 'Prevents single-channel concentration risk' },
  { value: '≤ 35%', label: 'Single-Creator Cap', detail: 'Max share of total campaign budget per creator' },
  { value: '≤ 2', label: 'Mega-Creators', detail: 'Limit on channels with 1M+ followers' },
  { value: '1–3', label: 'Posts per Creator', detail: 'Discrete rate-card tiers by follower band' },
];

export function HowItWorksPage() {
  const navigate = useNavigate();
  const [activeIdx, setActiveIdx] = useState(0);
  const [auditView, setAuditView] = useState('flagged');
  const [budgetCap, setBudgetCap] = useState(500000);

  const current = STEPS[activeIdx];
  const maxPerCreator = Math.floor((budgetCap * 35) / 100);
  const maxTierLabel =
    maxPerCreator >= 300000
      ? 'Up to 1M+ Mega Tier'
      : maxPerCreator >= 120000
      ? 'Up to 250K–1M Macro Tier'
      : maxPerCreator >= 40000
      ? 'Up to 50K–250K Mid Tier'
      : 'Micro Tier (≤ 50K)';

  return (
    <div className="mx-auto max-w-6xl space-y-10 pb-16">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#EAECE8] bg-gradient-to-br from-[#FFF9F5] via-white to-[#F2FAF5] p-8 sm:p-10 shadow-[0_8px_30px_rgba(32,37,34,0.04)]">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F47735]/20 bg-white/90 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D95D24]">
              <Layers className="h-3.5 w-3.5 text-[#F47735]" />
              How Spend It Right Works
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#202522] leading-[1.15]">
              From a single campaign brief to an optimal, auditable media plan.
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[#5C635E]">
              Four specialized machine learning models and a mathematical optimizer work together — turning historical creator data into clear, defensible budget decisions in seconds.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/campaign/new')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F47735] to-[#D95D24] px-5 py-3 text-xs font-bold text-white shadow-[0_8px_20px_rgba(244,119,53,0.28)] transition hover:brightness-105"
            >
              <Play className="h-3.5 w-3.5" />
              Run Live Campaign
            </button>
            <button
              onClick={() => navigate('/models')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#EAECE8] bg-white px-5 py-3 text-xs font-bold text-[#202522] transition hover:bg-[#FAFAF7]"
            >
              <Cpu className="h-3.5 w-3.5 text-[#168B59]" />
              Inspect Model Telemetry
            </button>
          </div>
        </div>
      </section>

      {/* Interactive 6-Stage Stepper */}
      <section className="sir-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#747B76]">
              Interactive Walkthrough
            </span>
            <h2 className="mt-0.5 font-display text-xl font-bold text-[#202522]">
              Six transparent stages from brief to blueprint
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveIdx((i) => (i === 0 ? STEPS.length - 1 : i - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#EAECE8] bg-white px-3 py-1.5 text-xs font-semibold text-[#202522] transition hover:bg-[#FAFAF7]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              onClick={() => setActiveIdx((i) => (i + 1) % STEPS.length)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#202522] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#353C38]"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Horizontal Step Tabs */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const active = idx === activeIdx;
            return (
              <button
                key={s.step}
                onClick={() => setActiveIdx(idx)}
                className={`group rounded-2xl border p-3.5 text-left transition-all ${
                  active
                    ? `${s.borderAccent} bg-white shadow-sm ring-2 ring-black/5`
                    : 'border-[#EAECE8] bg-[#FAFAF7] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${s.accentBg} ${s.accentText}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#9AA09C]">{s.step}</span>
                </div>
                <div className="mt-2.5 font-display text-xs font-bold text-[#202522]">{s.shortLabel}</div>
                <div className="mt-0.5 truncate font-mono text-[10px] text-[#747B76]">{s.artifact}</div>
              </button>
            );
          })}
        </div>

        {/* Stage Detail Split View */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.step}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="grid grid-cols-1 gap-6 rounded-2xl border border-[#EAECE8] bg-[#FAFAF7] p-6 lg:grid-cols-12"
          >
            {/* Left: Plain-English Narrative */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${current.accentBg} ${current.accentText}`}>
                    Stage {current.step}
                  </span>
                  <code className="rounded-md border border-[#EAECE8] bg-white px-2 py-0.5 font-mono text-[10px] text-[#5C635E]">
                    {current.artifact}
                  </code>
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[#202522]">
                  {current.title}
                </h3>
                <p className="text-xs font-semibold italic text-[#D95D24]">
                  “{current.plainQuestion}”
                </p>
                <p className="text-sm leading-relaxed text-[#4C534E]">
                  {current.description}
                </p>
              </div>

              <div className="space-y-2">
                {current.takeaways.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-2.5 rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-xs text-[#202522]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#168B59] mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Clean Interactive Visual */}
            <div className="lg:col-span-7 flex flex-col justify-center rounded-2xl border border-[#EAECE8] bg-white p-5 sm:p-6">
              {activeIdx === 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#202522]">Example Brief Input</span>
                    <span className="rounded-full bg-[#EAF6EF] px-2.5 py-0.5 text-[10px] font-bold text-[#168B59]">
                      Ready for Pipeline
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                    <InfoBox label="Campaign Name" value="Budget Gaming Headset Launch" />
                    <InfoBox label="Category" value="Consumer Tech" />
                    <InfoBox label="Total Budget" value="₹5,00,000" highlight />
                    <InfoBox label="Platform Corpus" value="YouTube (461 Creators)" />
                  </div>
                  <div className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3.5 text-xs text-[#5C635E]">
                    <span className="font-semibold text-[#202522]">Brief description: </span>
                    “Affordable wireless gaming headset for PC gamers and students on YouTube.”
                  </div>
                </div>
              )}

              {activeIdx === 1 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#202522]">
                      Illustrative Topic Confidence Scores
                    </span>
                    <span className="font-mono text-[10px] text-[#747B76]">E5 → Logistic Head</span>
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={TOPIC_CONFIDENCE_SAMPLE} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                        <XAxis dataKey="topic" tick={{ fontSize: 11, fill: '#5C635E' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#5C635E' }} axisLine={false} tickLine={false} />
                        <Tooltip formatter={(v) => `${v}%`} contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                        <Bar dataKey="score" name="Match Score (%)" radius={[6, 6, 0, 0]}>
                          {TOPIC_CONFIDENCE_SAMPLE.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-[11px] text-[#747B76]">
                    Your live campaign submits directly to <code className="text-[#202522]">intfloat/multilingual-e5-small</code> and <code className="text-[#202522]">topic_classifier.pkl</code>.
                  </p>
                </div>
              )}

              {activeIdx === 2 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#202522]">
                      Illustrative 4-Week Growth Momentum (%)
                    </span>
                    <span className="font-mono text-[10px] text-[#D95D24]">trend.pkl</span>
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={TREND_SAMPLE} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                        <XAxis dataKey="topic" tick={{ fontSize: 11, fill: '#5C635E' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#5C635E' }} axisLine={false} tickLine={false} />
                        <ReferenceLine y={0} stroke="#CBD0C9" />
                        <Tooltip formatter={(v) => `${v > 0 ? '+' : ''}${v}%`} contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                        <Bar dataKey="growth" name="4w Growth (%)" radius={[6, 6, 0, 0]}>
                          {TREND_SAMPLE.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-[11px] text-[#747B76]">
                    Positive growth ratios lift a topic’s creators in optimization; declining ratios reduce priority.
                  </p>
                </div>
              )}

              {activeIdx === 3 && (
                <div className="space-y-3.5">
                  <div className="font-display text-sm font-bold text-[#202522]">
                    How 80% Conformal Intervals Protect Your Spend
                  </div>
                  {[
                    {
                      label: 'Consistent Creator',
                      interval: '72K – 98K views / post',
                      central: '85K',
                      cpm: '₹470 CPM',
                      barLeft: '26%',
                      barWidth: '40%',
                      color: 'bg-[#168B59]',
                      badge: 'Tight Range',
                    },
                    {
                      label: 'Volatile Creator',
                      interval: '24K – 145K views / post',
                      central: '82K',
                      cpm: '₹487 CPM',
                      barLeft: '8%',
                      barWidth: '78%',
                      color: 'bg-[#F47735]',
                      badge: 'Wide Uncertainty',
                    },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#202522]">{item.label}</span>
                        <span className="rounded-full bg-white border border-[#EAECE8] px-2 py-0.5 text-[10px] font-semibold text-[#5C635E]">
                          {item.badge}
                        </span>
                      </div>
                      <div className="relative h-2.5 w-full rounded-full bg-[#E5E8E3]">
                        <div className={`absolute top-0 h-2.5 rounded-full ${item.color}`} style={{ left: item.barLeft, width: item.barWidth }} />
                      </div>
                      <div className="flex justify-between text-[11px] text-[#747B76] tabular-nums">
                        <span>{item.interval}</span>
                        <span className="font-semibold text-[#202522]">Est. {item.central} · {item.cpm}</span>
                      </div>
                    </div>
                  ))}
                  <p className="text-[11px] text-[#747B76]">
                    Even with similar central averages, a risk-averse budget prefers the creator with the tighter lower bound.
                  </p>
                </div>
              )}

              {activeIdx === 4 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#202522]">
                      Recent View Trace (Conceptual Example)
                    </span>
                    <div className="flex rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-0.5 text-[11px] font-semibold">
                      <button
                        onClick={() => setAuditView('flagged')}
                        className={`rounded-lg px-2.5 py-1 transition ${
                          auditView === 'flagged' ? 'bg-[#DC2626] text-white' : 'text-[#747B76]'
                        }`}
                      >
                        Spike Anomaly
                      </button>
                      <button
                        onClick={() => setAuditView('clean')}
                        className={`rounded-lg px-2.5 py-1 transition ${
                          auditView === 'clean' ? 'bg-[#168B59] text-white' : 'text-[#747B76]'
                        }`}
                      >
                        Organic Baseline
                      </button>
                    </div>
                  </div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={auditView === 'flagged' ? AUDIT_FLAGGED : AUDIT_CLEAN}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                        <XAxis dataKey="p" tick={{ fontSize: 11, fill: '#5C635E' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#5C635E' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                        <Line
                          type="monotone"
                          dataKey="views"
                          name="Observed Views (K)"
                          stroke={auditView === 'flagged' ? '#DC2626' : '#168B59'}
                          strokeWidth={2.5}
                          dot={{ r: 3.5 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="usual"
                          name="Median Baseline (K)"
                          stroke="#9AA09C"
                          strokeDasharray="4 4"
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-[11px] text-[#747B76]">
                    Live reports compute real jump, posting-gap, and E5 semantic-shift features for every candidate creator.
                  </p>
                </div>
              )}

              {activeIdx === 5 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#202522]">
                      Single-Creator Cap Explorer (35% Rule)
                    </span>
                    <span className="font-display text-base font-extrabold tabular-nums text-[#F47735]">
                      {formatFullINR(budgetCap)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={100000}
                    max={1000000}
                    step={50000}
                    value={budgetCap}
                    onChange={(e) => setBudgetCap(Number(e.target.value))}
                    className="w-full accent-[#F47735]"
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                    <InfoBox label="Max Spend per Creator (35%)" value={formatFullINR(maxPerCreator)} highlight />
                    <InfoBox label="Highest Unlocked Rate Tier" value={maxTierLabel} />
                  </div>
                  <p className="text-[11px] text-[#747B76]">
                    When you submit a campaign, the backend solves the full integer program with Google OR-Tools CP-SAT and runs a second solve at <strong>{formatFullINR(Math.round(budgetCap * 1.2))}</strong> (+20%).
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* Hard Constraints Grid */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#168B59]" />
          <h2 className="font-display text-xl font-bold text-[#202522]">
            Hard Guardrails Enforced on Every Plan
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {GUARDRAILS.map((g) => (
            <div key={g.label} className="sir-card p-5 space-y-1.5">
              <div className="font-display text-2xl font-extrabold text-[#202522]">{g.value}</div>
              <div className="text-xs font-bold text-[#168B59]">{g.label}</div>
              <p className="text-[11px] leading-relaxed text-[#747B76]">{g.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Plain-English Architecture Table */}
      <section className="sir-card p-6 sm:p-8 space-y-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#747B76]">
            At a Glance
          </span>
          <h2 className="mt-0.5 font-display text-xl font-bold text-[#202522]">
            Every question answered by a dedicated component
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EAECE8] text-[11px] font-semibold uppercase tracking-wider text-[#747B76]">
                <th className="pb-3 pr-4">Business Question</th>
                <th className="pb-3 pr-4">Component / Artifact</th>
                <th className="pb-3 pr-4">Model Output</th>
                <th className="pb-3">Why It Matters</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECE8]">
              {MODEL_SUMMARY_ROWS.map((row) => (
                <tr key={row.question} className="transition hover:bg-[#FAFAF7]">
                  <td className="py-3.5 pr-4 font-semibold text-[#202522]">{row.question}</td>
                  <td className="py-3.5 pr-4 font-mono text-[11px] text-[#D95D24]">{row.model}</td>
                  <td className="py-3.5 pr-4 text-[#4C534E]">{row.output}</td>
                  <td className="py-3.5 text-[#747B76]">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#202522] p-7 sm:p-8 text-white">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold">Ready to see the pipeline on your own brief?</h2>
          <p className="text-xs text-[#C6CBC7]">
            Create a campaign to generate live predictions, audit traces, and an OR-Tools budget plan.
          </p>
        </div>
        <button
          onClick={() => navigate('/campaign/new')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#F47735] px-5 py-3 text-xs font-bold text-white transition hover:brightness-110"
        >
          Start a Campaign
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}

function InfoBox({ label, value, highlight = false }) {
  return (
    <div className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3.5">
      <div className="text-[11px] text-[#747B76]">{label}</div>
      <div className={`mt-1 font-display text-sm font-bold ${highlight ? 'text-[#F47735] tabular-nums' : 'text-[#202522]'}`}>
        {value}
      </div>
    </div>
  );
}
