import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Flame,
  IndianRupee,
  Layers,
  Loader2,
  Megaphone,
  Package,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { SpendItRightChat } from '../components/chat/SpendItRightChat';
import { useApp } from '../context/AppContext';
import { analyzeCampaignWithModels } from '../services/api';
import { formatCompact, formatFullINR, formatINR } from '../utils/format';

export function CampaignIntelligencePage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { campaigns, getCampaignById, addCampaignReport, saveCampaign } = useApp();

  const isNewMode = id === 'new' || !id;
  const report = !isNewMode ? getCampaignById(id) : null;

  const [analyzingStep, setAnalyzingStep] = useState(
    searchParams.get('analyzing') === '1' ? 0 : 4
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [brief, setBrief] = useState({
    name: 'Budget Gaming Headset Launch',
    product: 'Wireless RGB Gaming Headset',
    objective: 'Product Launch',
    description: 'Affordable wireless gaming headset for PC gamers and students on YouTube.',
    targetAudience: 'Students and gamers, 18-30',
    industry: 'Consumer Tech',
    budget: '500000',
    platforms: ['YouTube'],
    durationDays: '30',
  });

  useEffect(() => {
    if (searchParams.get('analyzing') === '1') {
      const t0 = setTimeout(() => setAnalyzingStep(0), 0);
      const t1 = setTimeout(() => setAnalyzingStep(1), 350);
      const t2 = setTimeout(() => setAnalyzingStep(2), 700);
      const t3 = setTimeout(() => setAnalyzingStep(3), 1050);
      const t4 = setTimeout(() => setAnalyzingStep(4), 1400);
      return () => {
        clearTimeout(t0);
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
        clearTimeout(t4);
      };
    }
    const tDone = setTimeout(() => setAnalyzingStep(4), 0);
    return () => clearTimeout(tDone);
  }, [id, searchParams]);

  const riskDistribution = useMemo(() => {
    const list = report?.creators || [];
    const counts = { Low: 0, Medium: 0, High: 0 };
    list.forEach((c) => {
      counts[c.riskLevel] = (counts[c.riskLevel] || 0) + 1;
    });
    return [
      { name: 'Low Risk', value: counts.Low, color: '#168B59' },
      { name: 'Medium Risk', value: counts.Medium, color: '#F47735' },
      { name: 'High Risk', value: counts.High, color: '#DC2626' },
    ].filter((r) => r.value > 0);
  }, [report]);

  const handleLaunchNew = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setIsSubmitting(true);
    try {
      const created = await analyzeCampaignWithModels({
        ...brief,
        targetLocation: 'Workspace Default',
        budget: Number(brief.budget) || 200000,
        durationDays: Number(brief.durationDays) || 30,
      });
      addCampaignReport(created);
      navigate(`/campaign/${created.campaign.id}?analyzing=1`);
    } catch (err) {
      setSubmitError(
        err?.message ||
          'Failed to reach ML backend on http://localhost:8000. Ensure the FastAPI server is running.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isNewMode) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 pb-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="sir-card lg:col-span-7 p-6 sm:p-8 bg-gradient-to-br from-[#FFF9F5] via-white to-white">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFF1E8] to-[#EAF6EF] border border-[#F47735]/20 px-3 py-1 text-xs font-bold text-[#D95D24]">
                  <Sparkles className="h-3.5 w-3.5 text-[#F47735]" />
                  AI Campaign Builder
                </span>
                <h1 className="mt-2 font-display text-2xl font-extrabold text-[#202522]">
                  Create a New Campaign Brief
                </h1>
                <p className="mt-1 text-xs text-[#747B76]">
                  Configure your brief below or discuss strategy with Spend It Right AI before running the agents.
                </p>
              </div>
            </div>

            <form onSubmit={handleLaunchNew} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Megaphone className="h-3.5 w-3.5 text-[#F47735]" />
                    Campaign Name
                  </label>
                  <input
                    required
                    value={brief.name}
                    onChange={(e) => setBrief({ ...brief, name: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#F47735] focus:ring-2 focus:ring-[#F47735]/10"
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Package className="h-3.5 w-3.5 text-[#168B59]" />
                    Product / Service
                  </label>
                  <input
                    required
                    value={brief.product}
                    onChange={(e) => setBrief({ ...brief, product: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#F47735] focus:ring-2 focus:ring-[#F47735]/10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Target className="h-3.5 w-3.5 text-[#F47735]" />
                    Objective
                  </label>
                  <select
                    value={brief.objective}
                    onChange={(e) => setBrief({ ...brief, objective: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#F47735]"
                  >
                    <option>Brand Awareness &amp; Conversions</option>
                    <option>Direct Conversions &amp; Traffic</option>
                    <option>Product Launch</option>
                    <option>Engagement &amp; Community</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Layers className="h-3.5 w-3.5 text-[#7C69EF]" />
                    Industry
                  </label>
                  <select
                    value={brief.industry}
                    onChange={(e) => setBrief({ ...brief, industry: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#F47735]"
                  >
                    <option>Fashion &amp; Lifestyle</option>
                    <option>Health &amp; Beauty</option>
                    <option>Consumer Tech</option>
                    <option>Accessories &amp; Luxury</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <IndianRupee className="h-3.5 w-3.5 text-[#168B59]" />
                    Total Budget (₹)
                  </label>
                  <input
                    type="number"
                    min={10000}
                    step={5000}
                    value={brief.budget}
                    onChange={(e) => setBrief({ ...brief, budget: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-sm font-semibold tabular-nums outline-none focus:border-[#F47735]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                  <FileText className="h-3.5 w-3.5 text-[#747B76]" />
                  Product Description
                </label>
                <textarea
                  rows={3}
                  value={brief.description}
                  onChange={(e) => setBrief({ ...brief, description: e.target.value })}
                  className="w-full rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#F47735]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Users className="h-3.5 w-3.5 text-[#168B59]" />
                    Target Audience
                  </label>
                  <input
                    value={brief.targetAudience}
                    onChange={(e) => setBrief({ ...brief, targetAudience: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#F47735]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Clock className="h-3.5 w-3.5 text-[#747B76]" />
                    Duration (Days)
                  </label>
                  <input
                    type="number"
                    value={brief.durationDays}
                    onChange={(e) => setBrief({ ...brief, durationDays: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-sm tabular-nums outline-none focus:border-[#F47735]"
                  />
                </div>
              </div>

              {submitError && (
                <div className="rounded-xl border border-[#FEE2E2] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                  {submitError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => navigate(`/campaign/${campaigns[0].campaign.id}`)}
                  className="text-xs font-semibold text-[#747B76] hover:text-[#202522]"
                >
                  Inspect existing demo campaign (#{campaigns[0].campaign.id}) →
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F47735] via-[#F26B29] to-[#D95D24] px-6 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(244,119,53,0.3)] transition hover:brightness-105 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Running E5 + 3 ML Models...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Run AI Campaign Intelligence
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right: Honest Pre-Flight Scope (no fake demo numbers) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="sir-card p-6 bg-gradient-to-br from-[#F4FBF7] via-white to-[#FFF9F5]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#168B59]">
                  Model Pipeline Pre-Flight
                </span>
                <span className="rounded-full bg-[#EAF6EF] px-2.5 py-0.5 text-[10px] font-bold text-[#168B59]">
                  YouTube Dataset
                </span>
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-[#202522]">
                {brief.name || 'Untitled Campaign'}
              </h2>
              <p className="text-xs text-[#747B76]">{brief.industry} · {brief.durationDays} Days · YouTube Only</p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#EAECE8] bg-white p-3.5">
                  <div className="text-[11px] text-[#747B76]">Target Budget</div>
                  <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-[#F47735]">
                    {formatFullINR(Number(brief.budget) || 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#EAECE8] bg-white p-3.5">
                  <div className="text-[11px] text-[#747B76]">Max / Creator (35%)</div>
                  <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-[#168B59]">
                    {formatFullINR(Math.floor(((Number(brief.budget) || 0) * 35) / 100))}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5">
                  <span className="flex items-center gap-2 font-medium text-[#202522]">
                    <Flame className="h-4 w-4 text-[#F47735]" />
                    1. E5 + topic_classifier.pkl
                  </span>
                  <span className="font-bold text-[#747B76]">Maps brief → topics</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5">
                  <span className="flex items-center gap-2 font-medium text-[#202522]">
                    <Users className="h-4 w-4 text-[#168B59]" />
                    2. trend.pkl + intel.pkl
                  </span>
                  <span className="font-bold text-[#747B76]">Growth &amp; 80% intervals</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5">
                  <span className="flex items-center gap-2 font-medium text-[#202522]">
                    <ShieldCheck className="h-4 w-4 text-[#168B59]" />
                    3. audit.pkl + OR-Tools
                  </span>
                  <span className="font-bold text-[#168B59]">Optimal ≥4 creators</span>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-[#FFF1E8]/80 border border-[#F47735]/20 p-3 text-[11px] text-[#202522]">
                <strong className="text-[#D95D24]">Honest Data Note:</strong> Predictions are computed live when you submit. No placeholder ROAS, engagement rate, or reach numbers are shown before the models run.
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center space-y-4">
        <div className="sir-card p-8 space-y-3">
          <h1 className="font-display text-2xl font-extrabold text-[#202522]">
            Campaign not found
          </h1>
          <p className="text-sm text-[#747B76]">
            No saved campaign matches ID <code className="rounded bg-[#FAFAF7] px-1.5 py-0.5 border border-[#EAECE8]">#{id}</code>. It may have been created in another browser or cleared from storage.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={() => navigate('/campaign/new')}
              className="rounded-xl bg-[#F47735] px-4 py-2 text-xs font-bold text-white hover:bg-[#D95D24]"
            >
              Create New Campaign
            </button>
            <button
              onClick={() => navigate('/history')}
              className="rounded-xl border border-[#EAECE8] bg-white px-4 py-2 text-xs font-bold text-[#202522] hover:bg-[#FAFAF7]"
            >
              View Campaign History
            </button>
          </div>
        </div>
      </div>
    );
  }

  const creators = report.creators || [];
  const recommendedCreators = creators.filter((c) => c.recommended);
  const rejectedCreators = creators.filter((c) => !c.recommended);
  const selectedPlanCreators = creators.filter((c) => c.selectedInPlan);
  const rejectedPlanCreators = creators.filter((c) => !c.selectedInPlan);

  const flaggedCreator = creators.find((c) => c.suspiciousGrowthSpikes) || creators[0];

  const handleDownloadReport = () => {
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${report.campaign.name} — Spend It Right Report</title>
<style>body{font-family:Inter,Arial,sans-serif;padding:32px;color:#202522;max-width:900px;margin:auto}h1,h2{color:#202522}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #EAECE8;padding:8px 12px;text-align:left;font-size:13px}th{background:#FAFAF7}</style>
</head><body>
<h1>Spend It Right — Campaign Intelligence Report</h1>
<p><strong>Campaign:</strong> ${report.campaign.name} (#${report.campaign.id}) · <strong>Industry:</strong> ${report.campaign.industry}</p>
<p><strong>Total Budget:</strong> ${formatFullINR(report.budgetPlanner.totalBudget)} · <strong>Allocated:</strong> ${formatFullINR(report.budgetPlanner.allocatedBudget)} · <strong>Predicted Reach:</strong> ${formatCompact(report.budgetPlanner.predictedTotalReach)}</p>
<h2>Selected Creators</h2>
<table><tr><th>Creator</th><th>Platform</th><th>Allocation</th><th>Pred. Reach</th><th>Risk</th></tr>
${selectedPlanCreators.map((c) => `<tr><td>${c.name} (${c.id})</td><td>${c.platform}</td><td>${formatFullINR(c.allocatedBudget)}</td><td>${formatCompact(c.predictedReach)}</td><td>${c.riskLevel}</td></tr>`).join('')}
</table>
<h2>Budget Explanation</h2>
<p>${report.budgetPlanner.budgetExplanations.whyCombination}</p>
<p>${report.budgetPlanner.budgetExplanations.whyDivision}</p>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.campaign.id}-${report.campaign.name.toLowerCase().replace(/\s+/g, '-')}-report.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = () => {
    saveCampaign(report.campaign.id);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const pipelineStages = [
    { name: 'Trend Scout', done: analyzingStep >= 1, color: 'text-[#F47735]', bg: 'bg-[#FFF1E8]' },
    { name: 'Influencer Intel', done: analyzingStep >= 2, color: 'text-[#168B59]', bg: 'bg-[#EAF6EF]' },
    { name: 'Campaign Auditor', done: analyzingStep >= 3, color: 'text-[#D95D24]', bg: 'bg-[#FFF1E8]' },
    { name: 'Budget Planner', done: analyzingStep >= 4, color: 'text-[#168B59]', bg: 'bg-[#EAF6EF]' },
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* A. Compact Campaign Summary Header */}
      <section className="sir-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#202522] px-2.5 py-0.5 text-xs font-bold tabular-nums text-white">
                #{report.campaign.id}
              </span>
              <span className="rounded-full bg-[#EAF6EF] px-2.5 py-0.5 text-xs font-semibold text-[#168B59]">
                {report.campaign.status}
              </span>
              <span className="text-xs font-medium text-[#747B76]">{report.campaign.industry}</span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-[#202522]">
              {report.campaign.name}
            </h1>
            <p className="mt-0.5 text-sm text-[#747B76]">{report.campaign.product}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2 text-xs font-semibold text-[#202522] hover:bg-[#FAFAF7]"
            >
              <Download className="h-3.5 w-3.5" />
              Download Report
            </button>
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F47735] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#D95D24]"
            >
              <Save className="h-3.5 w-3.5" />
              {savedNotice ? 'Saved!' : 'Save Campaign'}
            </button>
          </div>
        </div>

        {/* Horizontal Metadata Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#EAECE8] pt-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <MetaItem label="Objective" value={report.campaign.objective} />
          <MetaItem label="Audience" value={report.campaign.targetAudience} />
          <MetaItem label="Location" value={report.campaign.targetLocation} />
          <MetaItem label="Duration" value={`${report.campaign.durationDays} Days`} />
          <MetaItem label="Total Budget" value={formatFullINR(report.campaign.budget)} strong />
          <MetaItem label="Platforms" value={report.campaign.platforms.join(', ')} />
        </div>

        {/* 4-Agent Analysis Pipeline Status */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {pipelineStages.map((st, idx) => (
            <div
              key={st.name}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                st.done ? 'border-[#EAECE8] bg-[#FAFAF7]' : 'border-[#F47735]/30 bg-[#FFF1E8]/50'
              }`}
            >
              <span className="font-semibold text-[#202522]">
                {idx + 1}. {st.name}
              </span>
              {st.done ? (
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${st.bg} ${st.color}`}>
                  <CheckCircle2 className="h-3 w-3" />
                  Completed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F47735]">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Running
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {analyzingStep < 4 ? (
        <div className="sir-card flex flex-col items-center justify-center py-20 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#F47735]" />
          <h2 className="mt-4 font-display text-lg font-bold text-[#202522]">
            Running Multi-Agent Campaign Intelligence...
          </h2>
          <p className="mt-1 text-xs text-[#747B76]">
            Evaluating market momentum, creator prediction intervals, and anomaly risk profiles.
          </p>
        </div>
      ) : (
        <>
          {/* B1. AGENT 1 — TREND SCOUT (Orange-Accented) */}
          <section className="sir-card border-t-4 border-t-[#F47735] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF1E8] text-[#F47735]">
                  <Flame className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#D95D24]">
                    Agent 1 · Market Intelligence
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#202522]">Trend Scout</h2>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {report.trendScout.identifiedTopics.map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-[#F47735]/25 bg-[#FFF1E8] px-2.5 py-1 text-[11px] font-semibold text-[#D95D24]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#F47735]/20 bg-[#FFF8F4] p-4 text-xs leading-relaxed text-[#202522]">
              <strong className="text-[#D95D24]">Why did Trend Scout recommend these topics? </strong>
              {report.trendScout.summaryExplanation}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Historical vs Predicted Line Chart */}
              <div className="lg:col-span-6 rounded-xl border border-[#EAECE8] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#202522]">
                  Historical vs Predicted Topic Momentum
                </h3>
                <p className="mb-3 text-[11px] text-[#747B76]">Weekly index across matched campaign topics</p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={report.trendScout.historicalVsPredictedSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                      <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line type="monotone" dataKey="historical" name="Historical" stroke="#202522" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                      <Line type="monotone" dataKey="predicted" name="4-Week Forecast" stroke="#F47735" strokeWidth={2.5} strokeDasharray="5 5" dot={{ r: 4 }} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Topic Growth & Relevance Bar Chart */}
              <div className="lg:col-span-6 rounded-xl border border-[#EAECE8] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#202522]">
                  Topic Growth vs Relevance Score
                </h3>
                <p className="mb-3 text-[11px] text-[#747B76]">4-week predicted growth (%) &amp; campaign relevance</p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.trendScout.topics}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                      <XAxis dataKey="topic" tick={{ fontSize: 10, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="predicted4WeekGrowth" name="4w Growth (%)" fill="#F47735" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="relevanceScore" name="Relevance (/100)" fill="#168B59" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {report.trendScout.topics.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EAECE8] text-[11px] font-semibold uppercase tracking-wider text-[#747B76]">
                      <th className="pb-2 pr-3">Topic</th>
                      <th className="pb-2 pr-3">Hist. Volume</th>
                      <th className="pb-2 pr-3">Weekly Growth</th>
                      <th className="pb-2 pr-3">4w Forecast</th>
                      <th className="pb-2 pr-3">Relevance</th>
                      <th className="pb-2 pr-3">Decision</th>
                      <th className="pb-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECE8]">
                    {report.trendScout.topics.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 pr-3 font-semibold text-[#202522]">{t.topic}</td>
                        <td className="py-2.5 pr-3 tabular-nums text-[#747B76]">{formatCompact(t.historicalVolume)}</td>
                        <td className={`py-2.5 pr-3 font-bold tabular-nums ${t.weeklyGrowthRate >= 0 ? 'text-[#168B59]' : 'text-[#DC2626]'}`}>
                          {t.weeklyGrowthRate > 0 ? `+${t.weeklyGrowthRate}%` : `${t.weeklyGrowthRate}%`}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold tabular-nums text-[#202522]">
                          {t.predicted4WeekGrowth > 0 ? `+${t.predicted4WeekGrowth}%` : `${t.predicted4WeekGrowth}%`}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums text-[#202522]">{t.relevanceScore}/100</td>
                        <td className="py-2.5 pr-3">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${t.recommended ? 'bg-[#EAF6EF] text-[#168B59]' : 'bg-[#FEE2E2] text-[#B91C1C]'}`}>
                            {t.recommended ? 'Recommended' : 'Rejected'}
                          </span>
                        </td>
                        <td className="py-2.5 text-[#747B76]">{t.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* B2. AGENT 2 — INFLUENCER INTEL (Green-Accented) */}
          <section className="sir-card border-t-4 border-t-[#168B59] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF6EF] text-[#168B59]">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#168B59]">
                    Agent 2 · Creator Performance &amp; Uncertainty
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#202522]">Influencer Intel</h2>
                </div>
              </div>
              <div className="flex gap-2 text-xs font-semibold">
                <span className="rounded-full bg-[#EAF6EF] px-3 py-1 text-[#168B59]">
                  {recommendedCreators.length} Recommended
                </span>
                <span className="rounded-full bg-[#FFF1E8] px-3 py-1 text-[#D95D24]">
                  {rejectedCreators.length} Low-Priority / Rejected
                </span>
              </div>
            </div>

            {creators.length > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Creator Performance Ranking Bar Chart */}
                  <div className="lg:col-span-6 rounded-xl border border-[#EAECE8] bg-white p-4">
                    <h3 className="font-display text-sm font-bold text-[#202522]">
                      Creator Performance &amp; Topic Relevance
                    </h3>
                    <p className="mb-3 text-[11px] text-[#747B76]">Predicted score (/100) vs topic alignment</p>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={creators}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                          <XAxis dataKey="id" tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="predictedPerformance" name="Predicted Score" fill="#168B59" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="topicRelevance" name="Topic Relevance" fill="#F47735" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Cost vs Expected Reach Scatter Plot */}
                  <div className="lg:col-span-6 rounded-xl border border-[#EAECE8] bg-white p-4">
                    <h3 className="font-display text-sm font-bold text-[#202522]">
                      Estimated Cost vs Predicted Reach
                    </h3>
                    <p className="mb-3 text-[11px] text-[#747B76]">Higher top-left efficiency indicates stronger ROI</p>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" />
                          <XAxis
                            type="number"
                            dataKey="estimatedCost"
                            name="Cost"
                            tickFormatter={(v) => `₹${Math.round(v / 1000)}K`}
                            tick={{ fontSize: 11, fill: '#747B76' }}
                          />
                          <YAxis
                            type="number"
                            dataKey="predictedReach"
                            name="Reach"
                            tickFormatter={(v) => formatCompact(v)}
                            tick={{ fontSize: 11, fill: '#747B76' }}
                          />
                          <ZAxis type="number" dataKey="predictedPerformance" range={[80, 260]} />
                          <Tooltip
                            formatter={(val, name) =>
                              name === 'Cost' ? formatFullINR(val) : formatCompact(val)
                            }
                            contentStyle={{ borderRadius: '10px', fontSize: '12px' }}
                          />
                          <Scatter name="Recommended" data={recommendedCreators} fill="#168B59" />
                          <Scatter name="Rejected" data={rejectedCreators} fill="#F47735" />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Recommended & Rejected Creator Cards */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="space-y-3">
                    <h3 className="font-display text-sm font-bold text-[#168B59]">
                      Recommended Creators
                    </h3>
                    {recommendedCreators.map((c) => (
                      <CreatorIntelCard key={c.id} creator={c} />
                    ))}
                  </div>
                  <div className="space-y-3">
                    <h3 className="font-display text-sm font-bold text-[#D95D24]">
                      Rejected or Low-Priority Creators
                    </h3>
                    {rejectedCreators.length > 0 ? (
                      rejectedCreators.map((c) => <CreatorIntelCard key={c.id} creator={c} />)
                    ) : (
                      <div className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-4 text-xs text-[#747B76]">
                        All evaluated creators in this campaign cohort met performance thresholds.
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-[#747B76]">Creator-level predictions are unavailable for this campaign.</p>
            )}
          </section>

          {/* B3. AGENT 3 — CAMPAIGN AUDITOR */}
          <section className="sir-card border-t-4 border-t-[#202522] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAFAF7] border border-[#EAECE8] text-[#202522]">
                  <ShieldAlert className="h-5 w-5 text-[#D95D24]" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#747B76]">
                    Agent 3 · Risk &amp; Anomaly Detection
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#202522]">Campaign Auditor</h2>
                </div>
              </div>
              <span className="rounded-xl bg-[#FAFAF7] border border-[#EAECE8] px-3 py-1.5 text-xs font-medium text-[#747B76]">
                High &amp; Medium anomaly risks automatically penalised in Budget Planner
              </span>
            </div>

            {creators.length > 0 && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Risk Distribution Donut */}
                <div className="lg:col-span-4 rounded-xl border border-[#EAECE8] bg-white p-4">
                  <h3 className="font-display text-sm font-bold text-[#202522]">
                    Creator Risk Distribution
                  </h3>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={riskDistribution} dataKey="value" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={3}>
                          {riskDistribution.map((r) => (
                            <Cell key={r.name} fill={r.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Historical Anomaly Graph */}
                <div className="lg:col-span-8 rounded-xl border border-[#EAECE8] bg-white p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#202522]">
                        Historical Performance Anomaly Trace ({flaggedCreator?.name} · {flaggedCreator?.id})
                      </h3>
                      <p className="text-[11px] text-[#747B76]">
                        Observed views vs expected baseline (K) — flags sudden inorganic spikes
                      </p>
                    </div>
                    <span className="rounded-full bg-[#FFF1E8] px-2.5 py-0.5 text-[11px] font-bold text-[#D95D24]">
                      Anomaly Score: {flaggedCreator?.anomalyScore}/100
                    </span>
                  </div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={flaggedCreator?.anomalySeries || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                        <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Line type="monotone" dataKey="views" name="Observed Views (K)" stroke="#D95D24" strokeWidth={2.5} dot={{ r: 4 }} />
                        <Line type="monotone" dataKey="expected" name="Expected Baseline (K)" stroke="#168B59" strokeWidth={2} strokeDasharray="4 4" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* Audit Findings Table */}
            {creators.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EAECE8] text-[11px] font-semibold uppercase tracking-wider text-[#747B76]">
                      <th className="pb-2 pr-3">Creator</th>
                      <th className="pb-2 pr-3">Anomaly Score</th>
                      <th className="pb-2 pr-3">Content Relevance</th>
                      <th className="pb-2 pr-3">Hist. Consistency</th>
                      <th className="pb-2 pr-3">Risk Level</th>
                      <th className="pb-2">Audit Findings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECE8]">
                    {creators.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-3 font-semibold text-[#202522]">
                          {c.name} <span className="text-[#747B76]">({c.id})</span>
                        </td>
                        <td className="py-2.5 pr-3 font-bold tabular-nums text-[#202522]">{c.anomalyScore}/100</td>
                        <td className="py-2.5 pr-3 tabular-nums text-[#202522]">{c.contentRelevance}%</td>
                        <td className="py-2.5 pr-3 tabular-nums text-[#202522]">{c.historicalConsistency}%</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              c.riskLevel === 'Low'
                                ? 'bg-[#EAF6EF] text-[#168B59]'
                                : c.riskLevel === 'Medium'
                                ? 'bg-[#FFF1E8] text-[#D95D24]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {c.riskLevel} Risk
                          </span>
                        </td>
                        <td className="py-2.5 text-[#747B76]">{c.auditFindings.join(' · ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* C. INTEGRATED BUDGET PLANNER */}
          <section className="sir-card p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F47735] to-[#168B59] text-white">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#168B59]">
                    Integrated Optimisation Engine
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#202522]">Integrated Budget Planner</h2>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF6EF] px-3 py-1 text-xs font-bold text-[#168B59]">
                <ShieldCheck className="h-4 w-4" />
                Status: {report.budgetPlanner.optimizationStatus}
              </span>
            </div>

            {/* Planner KPI Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              <PlannerStat label="Total Budget" value={formatINR(report.budgetPlanner.totalBudget)} />
              <PlannerStat label="Allocated" value={formatINR(report.budgetPlanner.allocatedBudget)} accent="text-[#F47735]" />
              <PlannerStat label="Remaining" value={formatINR(report.budgetPlanner.remainingBudget)} />
              <PlannerStat label="Selected Creators" value={String(report.budgetPlanner.selectedCreatorCount)} />
              <PlannerStat label="Pred. Views" value={formatCompact(report.budgetPlanner.predictedTotalReach)} accent="text-[#168B59]" />
              <PlannerStat
                label="Blended CPM"
                value={report.budgetPlanner.blendedCPM != null ? `₹${report.budgetPlanner.blendedCPM}` : 'N/A'}
              />
              <PlannerStat
                label="Est. ROAS"
                value={report.budgetPlanner.estimatedROAS != null ? `${report.budgetPlanner.estimatedROAS}x` : 'N/A'}
              />
              <PlannerStat label="Risk-Adj. Score" value={`${report.budgetPlanner.riskAdjustedScore}`} />
            </div>

            {report.warnings && report.warnings.length > 0 && (
              <div className="rounded-xl border border-[#F47735]/25 bg-[#FFF8F4] px-4 py-3 text-xs text-[#202522] space-y-1">
                {report.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}

            {/* Charts: Elevated 3D-style Donut + Creator Allocation Bar + Reach Contribution */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-4 rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-4">
                <h3 className="font-display text-sm font-bold text-[#202522]">
                  Platform Allocation (3D-Style View)
                </h3>
                <div className="relative h-56 w-full" style={{ perspective: '600px' }}>
                  <div className="h-full w-full" style={{ transform: 'rotateX(22deg)' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={report.budgetPlanner.platformAllocation}
                          dataKey="amount"
                          nameKey="platform"
                          innerRadius={45}
                          outerRadius={78}
                          paddingAngle={4}
                        >
                          {report.budgetPlanner.platformAllocation.map((p) => (
                            <Cell key={p.platform} fill={p.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => formatFullINR(v)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="space-y-1.5 text-xs">
                  {report.budgetPlanner.platformAllocation.map((p) => (
                    <div key={p.platform} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium text-[#202522]">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                        {p.platform}
                      </span>
                      <span className="font-bold tabular-nums text-[#202522]">
                        {formatFullINR(p.amount)} ({p.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-8 rounded-xl border border-[#EAECE8] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#202522]">
                  Creator-wise Budget Allocation &amp; Expected Reach
                </h3>
                <p className="mb-3 text-[11px] text-[#747B76]">Allocated spend (₹K) vs predicted reach (K)</p>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={selectedPlanCreators.map((c) => ({
                        name: c.name.split(' ')[0],
                        budgetK: Math.round(c.allocatedBudget / 1000),
                        reachK: Math.round(c.predictedReach / 1000),
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#747B76' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="budgetK" name="Budget (₹K)" fill="#F47735" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="reachK" name="Est. Reach (K)" fill="#168B59" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Selected Creators vs Rejected Creators */}
            {selectedPlanCreators.length > 0 && (
              <div className="space-y-4">
                <h3 className="font-display text-sm font-bold text-[#168B59]">
                  Selected Creators in Final Plan
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[#EAECE8]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAF7]">
                      <tr className="border-b border-[#EAECE8] text-[11px] font-semibold uppercase tracking-wider text-[#747B76]">
                        <th className="p-3">Creator</th>
                        <th className="p-3">Pred. Score</th>
                        <th className="p-3">Allocation</th>
                        <th className="p-3">Expected Reach</th>
                        <th className="p-3">Risk</th>
                        <th className="p-3">Reason for Selection</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAECE8]">
                      {selectedPlanCreators.map((c) => (
                        <tr key={c.id}>
                          <td className="p-3 font-semibold text-[#202522]">
                            {c.name} <span className="text-[#747B76]">({c.id} · {c.platform})</span>
                          </td>
                          <td className="p-3 font-bold tabular-nums text-[#168B59]">{c.predictedPerformance}/100</td>
                          <td className="p-3 font-bold tabular-nums text-[#202522]">{formatFullINR(c.allocatedBudget)}</td>
                          <td className="p-3 tabular-nums text-[#202522]">{formatCompact(c.predictedReach)}</td>
                          <td className="p-3">
                            <span className="rounded-full bg-[#EAF6EF] px-2 py-0.5 text-[10px] font-bold text-[#168B59]">
                              {c.riskLevel}
                            </span>
                          </td>
                          <td className="p-3 text-[#747B76]">{c.selectionReason || c.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {rejectedPlanCreators.length > 0 && (
                  <>
                    <h3 className="font-display text-sm font-bold text-[#D95D24] pt-2">
                      Rejected Creators &amp; Model Evidence
                    </h3>
                    <div className="overflow-x-auto rounded-xl border border-[#EAECE8]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FFF8F4]">
                          <tr className="border-b border-[#EAECE8] text-[11px] font-semibold uppercase tracking-wider text-[#747B76]">
                            <th className="p-3">Creator</th>
                            <th className="p-3">Model Responsible</th>
                            <th className="p-3">Supporting Evidence</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAECE8]">
                          {rejectedPlanCreators.map((c) => (
                            <tr key={c.id}>
                              <td className="p-3 font-semibold text-[#202522]">
                                {c.name} <span className="text-[#747B76]">({c.id} · {c.platform})</span>
                              </td>
                              <td className="p-3 font-semibold text-[#D95D24]">
                                {c.rejectionAgent || 'Influencer Intel'}
                              </td>
                              <td className="p-3 text-[#747B76]">{c.rejectionEvidence || c.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Budget Explanation & Constraint Validation */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-8 rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-4 space-y-2.5 text-xs">
                <h3 className="font-display text-sm font-bold text-[#202522]">
                  Budget &amp; Allocation Explanation
                </h3>
                <p><strong className="text-[#202522]">Combination:</strong> {report.budgetPlanner.budgetExplanations.whyCombination}</p>
                <p><strong className="text-[#202522]">Platform Split:</strong> {report.budgetPlanner.budgetExplanations.whyDivision}</p>
                <p><strong className="text-[#202522]">Higher Allocations:</strong> {report.budgetPlanner.budgetExplanations.whyMoreBudget}</p>
                <p><strong className="text-[#202522]">Risk Influence:</strong> {report.budgetPlanner.budgetExplanations.riskInfluence}</p>
                <p className="rounded-lg bg-[#EAF6EF] p-2.5 text-[#168B59]">
                  <strong>+20% Budget Sensitivity:</strong> {report.budgetPlanner.budgetExplanations.sensitivity20Percent}
                </p>
              </div>
              <div className="lg:col-span-4 rounded-xl border border-[#EAECE8] bg-white p-4 space-y-2.5 text-xs">
                <h3 className="font-display text-sm font-bold text-[#202522]">Constraints Validated</h3>
                <ul className="space-y-2">
                  {report.budgetPlanner.constraintsSatisfied.map((con) => (
                    <li key={con} className="flex items-start gap-2 text-[#202522]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#168B59]" />
                      <span>{con}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* D. FINAL CAMPAIGN SUMMARY */}
          <section className="sir-card bg-gradient-to-br from-[#FFF8F4] via-white to-[#F4FBF7] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#F47735]">
                  Final Campaign Summary
                </span>
                <h2 className="mt-1 font-display text-2xl font-extrabold text-[#202522]">
                  Your campaign, intelligently planned.
                </h2>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={handleDownloadReport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAECE8] bg-white px-4 py-2.5 text-xs font-bold text-[#202522] hover:bg-[#FAFAF7]"
                >
                  <Download className="h-4 w-4" />
                  Download Campaign Report
                </button>
                <button
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#168B59] px-4 py-2.5 text-xs font-bold text-white hover:brightness-105"
                >
                  <Save className="h-4 w-4" />
                  {savedNotice ? 'Campaign Saved' : 'Save Campaign'}
                </button>
                <button
                  onClick={() => navigate('/')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#202522] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#353C38]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Return to Overview
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
              <div className="rounded-xl border border-[#EAECE8] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#168B59] mb-2">Main Opportunities</h3>
                <ul className="space-y-1.5 text-[#747B76]">
                  {report.budgetPlanner.opportunities.map((o, i) => (
                    <li key={i}>• {o}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-[#EAECE8] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#D95D24] mb-2">Key Risks to Monitor</h3>
                <ul className="space-y-1.5 text-[#747B76]">
                  {report.budgetPlanner.risks.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-[#EAECE8] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#202522] mb-2">AI Action Plan</h3>
                <ul className="space-y-1.5 text-[#747B76]">
                  {report.budgetPlanner.aiRecommendations.map((rec, i) => (
                    <li key={i}>• {rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Floating Spend It Right AI Chat Assistant */}
          <SpendItRightChat report={report} />
        </>
      )}
    </div>
  );
}

function MetaItem({ label, value, strong = false }) {
  return (
    <div>
      <div className="text-[11px] font-medium text-[#747B76]">{label}</div>
      <div className={`mt-0.5 truncate ${strong ? 'font-bold tabular-nums text-[#F47735]' : 'font-semibold text-[#202522]'}`}>
        {value}
      </div>
    </div>
  );
}

function PlannerStat({ label, value, accent = 'text-[#202522]' }) {
  return (
    <div className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-3">
      <div className="text-[11px] font-medium text-[#747B76]">{label}</div>
      <div className={`mt-1 font-display text-lg font-extrabold tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}

function CreatorIntelCard({ creator }) {
  return (
    <div className="rounded-xl border border-[#EAECE8] bg-white p-4 transition hover:border-[#D0D5CE] hover:shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-bold text-[#202522]">{creator.name}</span>
            <span className="font-mono-code rounded bg-[#FAFAF7] border border-[#EAECE8] px-1.5 py-0.5 text-[10px] font-bold text-[#747B76]">
              {creator.id}
            </span>
          </div>
          <div className="text-[11px] text-[#747B76]">
            {creator.handle} · {creator.platform} · {formatCompact(creator.followers)} followers
          </div>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            creator.recommended ? 'bg-[#EAF6EF] text-[#168B59]' : 'bg-[#FFF1E8] text-[#D95D24]'
          }`}
        >
          Score: {creator.predictedPerformance}/100
        </span>
      </div>

      {/* Gradient Performance Progress */}
      <div className="mt-3 h-1.5 w-full rounded-full bg-[#EAECE8] overflow-hidden">
        <div
          className={`h-full rounded-full ${
            creator.recommended
              ? 'bg-gradient-to-r from-[#168B59] to-[#23B574]'
              : 'bg-gradient-to-r from-[#F47735] to-[#D95D24]'
          }`}
          style={{ width: `${creator.predictedPerformance}%` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2 rounded-lg bg-[#FAFAF7] p-2.5 text-center text-[11px]">
        <div>
          <div className="text-[#747B76]">Pred. Reach</div>
          <div className="font-bold tabular-nums text-[#202522]">{formatCompact(creator.predictedReach)}</div>
        </div>
        <div>
          <div className="text-[#747B76]">Est. CPM</div>
          <div className="font-bold tabular-nums text-[#202522]">
            {creator.estimatedCPM != null
              ? `₹${creator.estimatedCPM}`
              : creator.predictedEngagement != null
              ? `${creator.predictedEngagement}%`
              : 'N/A'}
          </div>
        </div>
        <div>
          <div className="text-[#747B76]">80% Interval</div>
          <div className="font-bold tabular-nums text-[#202522]">
            {formatCompact(creator.predictionLower)}–{formatCompact(creator.predictionUpper)}
          </div>
        </div>
        <div>
          <div className="text-[#747B76]">Est. Cost</div>
          <div className="font-bold tabular-nums text-[#202522]">{formatFullINR(creator.estimatedCost)}</div>
        </div>
      </div>

      <p className="mt-2.5 text-xs text-[#747B76] leading-relaxed">{creator.reason}</p>
    </div>
  );
}
