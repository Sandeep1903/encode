import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Clock,
  Coins,
  Eye,
  FileText,
  Flame,
  IndianRupee,
  Layers,
  Megaphone,
  Package,
  PieChart as PieChartIcon,
  Plus,
  Rocket,
  Share2,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { analyzeCampaignWithModels, fetchLiveOverview, getOverviewMetrics } from '../services/api';
import { formatCompact, formatFullINR, formatINR } from '../utils/format';

const PLATFORM_OPTIONS = ['Instagram', 'YouTube', 'Facebook', 'Other'];
const CAMPAIGN_COLORS = ['#F47735', '#168B59', '#7C69EF', '#4A7BD0', '#E6A23C'];

const STATUS_BADGE = {
  Active: 'bg-[#EAF6EF] text-[#168B59] border border-[#168B59]/20',
  Planned: 'bg-[#EEF2FF] text-[#4A7BD0] border border-[#4A7BD0]/20',
  Completed: 'bg-[#F3F0FF] text-[#7C69EF] border border-[#7C69EF]/20',
  Paused: 'bg-[#FFF1E8] text-[#D95D24] border border-[#F47735]/20',
  Draft: 'bg-[#FAFAF7] text-[#747B76] border border-[#EAECE8]',
  Analysing: 'bg-[#FFF1E8] text-[#F47735] border border-[#F47735]/20',
};

export function OverviewPage() {
  const navigate = useNavigate();
  const { activeWorkspace, dateRange, campaigns, addCampaignReport } = useApp();
  const metrics = getOverviewMetrics();

  const [timeframe, setTimeframe] = useState('6M');
  const [chartTab, setChartTab] = useState('reach_engagement');
  const [selectedTopicRank, setSelectedTopicRank] = useState(1);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [liveOverview, setLiveOverview] = useState(null);
  const [form, setForm] = useState({
    name: '',
    product: '',
    objective: 'Brand Awareness & Conversions',
    description: '',
    targetAudience: 'Students and gamers, 18-30',
    industry: 'Consumer Tech',
    budget: '500000',
    platforms: ['YouTube'],
    durationDays: '30',
  });

  React.useEffect(() => {
    let active = true;
    fetchLiveOverview()
      .then((res) => {
        if (active) setLiveOverview(res);
      })
      .catch(() => {
        // fallback cleanly to static metrics if backend is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const topGrowingTopics = liveOverview?.topGrowingTopics || metrics.topGrowingTopics;

  const monthlySlice =
    timeframe === '3M'
      ? metrics.monthlyPerformance.slice(-3)
      : metrics.monthlyPerformance;

  const activeTopic =
    topGrowingTopics.find((t) => t.rank === selectedTopicRank) ||
    topGrowingTopics[0];

  // Budget allocation by Campaign ID + Remaining Pool
  const budgetByCampaign = useMemo(() => {
    const totalPool = Math.max(
      metrics.totalAllocatedBudget,
      campaigns.reduce((sum, item) => sum + item.campaign.budget, 0)
    );
    const slices = campaigns.slice(0, 4).map((item, idx) => {
      const amt = item.campaign.budget;
      return {
        id: item.campaign.id,
        label: `#${item.campaign.id} · ${item.campaign.name}`,
        amount: amt,
        percentage: Math.round((amt / totalPool) * 100),
        color: CAMPAIGN_COLORS[idx % CAMPAIGN_COLORS.length],
        isRemaining: false,
      };
    });

    const used = slices.reduce((sum, s) => sum + s.amount, 0);
    const remaining = Math.max(0, totalPool - used);
    if (remaining > 0) {
      slices.push({
        id: 'REMAINING',
        label: 'Remaining Budget',
        amount: remaining,
        percentage: Math.max(0, 100 - slices.reduce((s, x) => s + x.percentage, 0)),
        color: '#E5E7EB',
        isRemaining: true,
      });
    }
    return { totalPool, used, remaining, slices };
  }, [campaigns, metrics.totalAllocatedBudget]);

  const togglePlatform = (p) => {
    if (p !== 'YouTube') return;
    setForm((prev) => ({ ...prev, platforms: ['YouTube'] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.product.trim()) {
      setFormError('Please enter a campaign name and product or service.');
      return;
    }
    const parsedBudget = Number(form.budget);
    const parsedDuration = Number(form.durationDays);
    if (!parsedBudget || parsedBudget < 20000) {
      setFormError('Please enter a valid campaign budget (minimum ₹20,000 for 4-creator optimization).');
      return;
    }
    setFormError('');
    setIsSubmitting(true);

    try {
      const report = await analyzeCampaignWithModels({
        name: form.name.trim(),
        product: form.product.trim(),
        objective: form.objective,
        description:
          form.description.trim() ||
          `${form.product.trim()} campaign targeting ${form.targetAudience} across ${form.platforms.join(', ')}.`,
        targetAudience: form.targetAudience,
        industry: form.industry,
        targetLocation: 'Workspace Default',
        budget: parsedBudget,
        platforms: form.platforms,
        durationDays: parsedDuration || 30,
      });

      addCampaignReport(report);
      navigate(`/campaign/${report.campaign.id}?analyzing=1`);
    } catch (err) {
      setFormError(err?.message || 'Failed to reach ML backend on http://localhost:8000.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Workspace Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFF1E8] to-[#EAF6EF] border border-[#F47735]/20 px-3 py-0.5 text-[11px] font-bold text-[#202522]">
              <Activity className="h-3 w-3 text-[#168B59]" />
              {activeWorkspace.name} · {activeWorkspace.industry}
            </span>
            <span className="text-xs text-[#747B76] hidden sm:inline">{dateRange}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold text-[#202522]">
            Marketing Intelligence Overview
          </h1>
        </div>

        <button
          onClick={() => navigate('/campaign/new')}
          className="inline-flex items-center gap-2 rounded-xl border border-[#EAECE8] bg-white px-4 py-2 text-xs font-bold text-[#202522] shadow-xs transition hover:border-[#F47735]/40 hover:bg-[#FFF8F4]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#F47735]" />
          Open Full Campaign Builder
        </button>
      </div>

      {/* Top Grid: Balanced Campaign Creation Box + Right KPI & Main Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* A. Campaign Creation Panel */}
        <section className="sir-card xl:col-span-5 p-6 flex flex-col justify-between bg-gradient-to-br from-[#FFF8F3] via-white to-[#F7FBF9]">
          <div>
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F47735] to-[#D95D24] text-white shadow-[0_6px_16px_rgba(244,119,53,0.28)]">
                  <Rocket className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#202522] leading-snug">
                    Launch a smarter campaign
                  </h2>
                  <p className="mt-0.5 text-xs text-[#747B76] leading-relaxed">
                    Tell us what you want to promote. Our AI agents will analyse the opportunity.
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-flex rounded-full bg-[#EAF6EF] px-2.5 py-0.5 text-[10px] font-bold text-[#168B59]">
                Quick Launch
              </span>
            </div>

            <form id="quick-campaign-form" onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Megaphone className="h-3.5 w-3.5 text-[#F47735]" />
                    Campaign Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Summer Sale"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-xs text-[#202522] outline-none transition focus:border-[#F47735] focus:ring-2 focus:ring-[#F47735]/10"
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Package className="h-3.5 w-3.5 text-[#168B59]" />
                    Product / Service *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Polarised Sunglasses"
                    value={form.product}
                    onChange={(e) => setForm({ ...form, product: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2.5 text-xs text-[#202522] outline-none transition focus:border-[#F47735] focus:ring-2 focus:ring-[#F47735]/10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Target className="h-3.5 w-3.5 text-[#F47735]" />
                    Campaign Objective
                  </label>
                  <select
                    value={form.objective}
                    onChange={(e) => setForm({ ...form, objective: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3 py-2.5 text-xs text-[#202522] outline-none focus:border-[#F47735]"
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
                    Industry / Category
                  </label>
                  <select
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3 py-2.5 text-xs text-[#202522] outline-none focus:border-[#F47735]"
                  >
                    <option>Fashion &amp; Lifestyle</option>
                    <option>Health &amp; Beauty</option>
                    <option>Consumer Tech</option>
                    <option>Accessories &amp; Luxury</option>
                    <option>Food &amp; Beverage</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Users className="h-3.5 w-3.5 text-[#168B59]" />
                    Audience
                  </label>
                  <input
                    type="text"
                    value={form.targetAudience}
                    onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3 py-2.5 text-xs text-[#202522] outline-none focus:border-[#F47735]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <IndianRupee className="h-3.5 w-3.5 text-[#F47735]" />
                    Budget (₹)
                  </label>
                  <input
                    type="number"
                    min={10000}
                    step={5000}
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3 py-2.5 text-xs font-semibold tabular-nums text-[#202522] outline-none focus:border-[#F47735]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                    <Clock className="h-3.5 w-3.5 text-[#747B76]" />
                    Days
                  </label>
                  <input
                    type="number"
                    min={7}
                    max={180}
                    value={form.durationDays}
                    onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
                    className="w-full rounded-xl border border-[#EAECE8] bg-white px-3 py-2.5 text-xs font-semibold tabular-nums text-[#202522] outline-none focus:border-[#F47735]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                  <FileText className="h-3.5 w-3.5 text-[#747B76]" />
                  Product Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Key USPs, price point, or campaign angle..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full resize-none rounded-xl border border-[#EAECE8] bg-white px-3.5 py-2 text-xs text-[#202522] outline-none focus:border-[#F47735]"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202522]">
                  <Share2 className="h-3.5 w-3.5 text-[#168B59]" />
                  Preferred Platforms
                </label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORM_OPTIONS.map((p) => {
                    const isYT = p === 'YouTube';
                    const selected = form.platforms.includes(p);
                    return (
                      <button
                        type="button"
                        key={p}
                        disabled={!isYT}
                        title={isYT ? 'Supported by frozen creator dataset' : 'Not available in frozen dataset (YouTube-only)'}
                        onClick={() => togglePlatform(p)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'bg-gradient-to-r from-[#202522] to-[#363D39] text-white shadow-xs'
                            : isYT
                            ? 'border border-[#EAECE8] bg-white text-[#747B76] hover:border-[#D0D5CE]'
                            : 'border border-dashed border-[#EAECE8] bg-[#FAFAF7] text-[#B2B7B3] cursor-not-allowed'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[10px] text-[#747B76]">
                  Frozen dataset contains YouTube creators only.
                </p>
              </div>

              {formError && (
                <p className="rounded-xl bg-[#FFF1E8] px-3 py-2 text-xs font-medium text-[#D95D24]">
                  {formError}
                </p>
              )}
            </form>
          </div>

          <button
            type="submit"
            form="quick-campaign-form"
            disabled={isSubmitting}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F47735] via-[#F26B29] to-[#D95D24] px-4 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(244,119,53,0.32)] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
          >
            <Plus className="h-4 w-4" strokeWidth={2.6} />
            {isSubmitting ? 'Running E5 + 3 ML Models...' : 'Add Campaign'}
          </button>
        </section>

        {/* B. Right Column: KPIs + Gradient Area Performance Chart */}
        <div className="xl:col-span-7 flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              icon={<Coins className="h-4 w-4 text-white" />}
              iconBg="bg-gradient-to-br from-[#F47735] to-[#D95D24]"
              label="Total Planned Budget"
              value={formatINR(budgetByCampaign.used)}
              trend={liveOverview ? 'LIVE' : metrics.trends.spend}
            />
            <KpiCard
              icon={<Eye className="h-4 w-4 text-white" />}
              iconBg="bg-gradient-to-br from-[#168B59] to-[#1FA46B]"
              label={liveOverview ? 'Posts Indexed' : 'Total Est. Reach'}
              value={liveOverview ? formatCompact(liveOverview.postsCount) : formatCompact(metrics.totalEstimatedReach)}
              trend={liveOverview ? 'LIVE' : metrics.trends.reach}
            />
            <KpiCard
              icon={<Users className="h-4 w-4 text-white" />}
              iconBg="bg-gradient-to-br from-[#7C69EF] to-[#5E4BD8]"
              label={liveOverview ? 'Eligible Creators' : 'Avg. Engagement'}
              value={liveOverview ? `${liveOverview.eligibleCreatorsCount} / ${liveOverview.creatorsCount}` : `${metrics.averageEngagement}%`}
              trend={liveOverview ? 'YT ONLY' : metrics.trends.engagement}
            />
            <KpiCard
              icon={<Target className="h-4 w-4 text-white" />}
              iconBg="bg-gradient-to-br from-[#202522] to-[#3E4742]"
              label={liveOverview ? 'Active Campaigns' : 'Predicted ROAS'}
              value={liveOverview ? String(campaigns.length) : `${metrics.predictedROAS}x`}
              trend={liveOverview ? 'SAVED' : metrics.trends.roas}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MiniMetric label="Total Budget Pool" value={formatINR(budgetByCampaign.totalPool)} />
            <MiniMetric label="Budget Remaining" value={formatINR(budgetByCampaign.remaining)} accent="text-[#168B59]" />
            <MiniMetric label="Active Campaigns" value={`${campaigns.filter((c) => c.campaign.status === 'Active').length || metrics.activeCampaigns}`} />
            <MiniMetric label="Success Rate (Sample)" value={`${metrics.campaignSuccessRate}%`} accent="text-[#747B76]" />
          </div>

          <section className="sir-card flex-1 p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base font-bold text-[#202522]">
                    Monthly Performance Overview
                  </h2>
                  <span className="rounded-full bg-[#FFF1E8] px-2 py-0.5 text-[10px] font-bold text-[#D95D24]">
                    Sample data
                  </span>
                </div>
                <p className="text-xs text-[#747B76]">
                  Actual versus predicted campaign performance index
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-3 text-xs font-medium text-[#747B76]">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F47735]" />
                    Actual
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#168B59]" />
                    Predicted
                  </span>
                </div>
                <div className="flex rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-0.5 text-xs font-semibold">
                  {['3M', '6M', '1Y'].map((tf) => (
                    <button
                      key={tf}
                      onClick={() => setTimeframe(tf)}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        timeframe === tf
                          ? 'bg-gradient-to-r from-[#F47735] to-[#D95D24] text-white shadow-xs'
                          : 'text-[#747B76] hover:text-[#202522]'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlySlice} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F47735" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#F47735" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="predGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#168B59" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#168B59" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#747B76', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#747B76', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #EAECE8',
                      boxShadow: '0 10px 28px rgba(0,0,0,0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name="Actual Index"
                    stroke="#F47735"
                    strokeWidth={2.8}
                    fill="url(#actualGrad)"
                    dot={{ r: 4, fill: '#F47735', strokeWidth: 2, stroke: '#fff' }}
                    activeDot={{ r: 6 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="predicted"
                    name="Predicted Index"
                    stroke="#168B59"
                    strokeWidth={2.8}
                    fill="url(#predGrad)"
                    dot={{ r: 4, fill: '#168B59', strokeWidth: 2, stroke: '#fff' }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      </div>

      {/* Middle Row: Budget by Campaign ID Donut + Campaign Performance + Interactive Trend Scout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Budget Distribution BY CAMPAIGN ID */}
        <section className="sir-card lg:col-span-4 p-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#202522]">
                  Budget by Campaign
                </h2>
                <span className="rounded-full bg-[#FFF1E8] px-2 py-0.5 text-[10px] font-bold text-[#D95D24]">
                  By ID
                </span>
              </div>
              <p className="text-xs text-[#747B76]">
                Click a slice or row to inspect allocation
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF1E8] text-[#F47735]">
              <PieChartIcon className="h-4 w-4" />
            </div>
          </div>

          <div className="relative h-[205px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={budgetByCampaign.slices}
                  dataKey="amount"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={84}
                  paddingAngle={3}
                  onClick={(entry) => {
                    if (entry && !entry.isRemaining) {
                      navigate(`/campaign/${entry.id}`);
                    }
                  }}
                >
                  {budgetByCampaign.slices.map((entry) => (
                    <Cell
                      key={entry.id}
                      fill={entry.color}
                      stroke="none"
                      className={!entry.isRemaining ? 'cursor-pointer' : ''}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatFullINR(value)}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #EAECE8', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-xl font-extrabold tabular-nums text-[#202522]">
                {formatINR(budgetByCampaign.used)}
              </span>
              <span className="text-[11px] font-medium text-[#747B76]">
                of {formatINR(budgetByCampaign.totalPool)} used
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            {budgetByCampaign.slices.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={item.isRemaining}
                onClick={() => !item.isRemaining && navigate(`/campaign/${item.id}`)}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                  item.isRemaining ? 'cursor-default' : 'hover:bg-[#FAFAF7]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className={`truncate font-medium ${item.isRemaining ? 'text-[#747B76]' : 'text-[#202522]'}`}>
                    {item.label}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="text-[#747B76]">{formatFullINR(item.amount)}</span>
                  <span className="w-8 text-right font-bold text-[#202522]">{item.percentage}%</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Campaign Performance Interactive Chart */}
        <section className="sir-card lg:col-span-5 p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#202522]">
                  Campaign Performance
                </h2>
                <BarChart3 className="h-4 w-4 text-[#168B59]" />
              </div>
              <p className="text-xs text-[#747B76]">Reach, engagement, growth &amp; monthly spend</p>
            </div>
            <div className="flex rounded-xl border border-[#EAECE8] bg-[#FAFAF7] p-0.5 text-[11px] font-semibold">
              {[
                { id: 'reach_engagement', label: 'Reach & Growth' },
                { id: 'spending', label: 'Monthly Spend' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setChartTab(t.id)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    chartTab === t.id ? 'bg-[#202522] text-white' : 'text-[#747B76] hover:text-[#202522]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[270px] w-full">
            {chartTab === 'reach_engagement' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.monthlyPerformance} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#747B76', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#747B76', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #EAECE8', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="reach" name="Reach (M)" fill="#F47735" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="engagement" name="Engagement (%)" fill="#168B59" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="growth" name="Growth (%)" fill="#7C69EF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.monthlyPerformance} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F47735" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#F47735" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAECE8" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#747B76', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}K`}
                    tick={{ fill: '#747B76', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(v) => formatFullINR(v)}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #EAECE8', fontSize: '12px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="spend"
                    name="Monthly Spend"
                    stroke="#F47735"
                    strokeWidth={2.5}
                    fill="url(#spendGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Interactive Trend Scout Overview */}
        <section className="sir-card lg:col-span-3 p-6 flex flex-col justify-between">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#202522]">
                  Trend Scout
                </h2>
                <p className="text-xs text-[#747B76]">Topic velocity &amp; 4w outlook</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF6EF] px-2.5 py-0.5 text-[11px] font-bold text-[#168B59]">
                <Flame className="h-3 w-3" />
                +45%
              </span>
            </div>

            <div className="space-y-2">
              {topGrowingTopics.map((topic) => {
                const isNeg = topic.growth < 0;
                const isSelected = selectedTopicRank === topic.rank;
                const barWidth = Math.min(100, Math.max(15, Math.abs(topic.growth) * 2));
                return (
                  <button
                    key={topic.rank}
                    type="button"
                    onClick={() => setSelectedTopicRank(topic.rank)}
                    className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                      isSelected
                        ? 'border-[#F47735] bg-gradient-to-r from-[#FFF8F4] to-white shadow-xs'
                        : 'border-[#EAECE8] bg-[#FAFAF7] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate text-xs font-semibold text-[#202522]">
                        {topic.rank}. {topic.topic}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 text-xs font-bold tabular-nums ${
                          isNeg ? 'text-[#DC2626]' : 'text-[#168B59]'
                        }`}
                      >
                        {isNeg ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
                        {topic.growth > 0 ? `+${topic.growth}%` : `${topic.growth}%`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#EAECE8] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isNeg ? 'bg-[#DC2626]' : 'bg-gradient-to-r from-[#168B59] to-[#23B574]'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-[#EAECE8] bg-[#FAFAF7] px-3 py-2 text-[11px] text-[#747B76]">
            <span className="font-bold text-[#202522]">{activeTopic.topic}:</span>{' '}
            4-week forecast{' '}
            <strong className={activeTopic.predicted4w >= 0 ? 'text-[#168B59]' : 'text-[#DC2626]'}>
              {activeTopic.predicted4w > 0 ? `+${activeTopic.predicted4w}%` : `${activeTopic.predicted4w}%`}
            </strong>{' '}
            ({activeTopic.status})
          </div>
        </section>
      </div>

      {/* Bottom Row: Clean Full-Width Recent Campaigns Table */}
      <section className="sir-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAFAF7] border border-[#EAECE8] text-[#202522]">
              <Wallet className="h-4 w-4 text-[#F47735]" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#202522]">Recent Campaigns</h2>
              <p className="text-xs text-[#747B76]">
                Click any campaign row to inspect its full AI agent intelligence &amp; budget split
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/history')}
            className="inline-flex items-center gap-1 rounded-xl border border-[#EAECE8] bg-white px-3 py-1.5 text-xs font-semibold text-[#F47735] transition hover:bg-[#FFF8F4]"
          >
            View All <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EAECE8] text-[11px] font-semibold uppercase tracking-wider text-[#747B76]">
                <th className="pb-3 pr-4">Campaign ID</th>
                <th className="pb-3 pr-4">Campaign Name</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 pr-4">Allocated Budget</th>
                <th className="pb-3 pr-4">Predicted Reach</th>
                <th className="pb-3 pr-4">Performance</th>
                <th className="pb-3">Date Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECE8]">
              {campaigns.slice(0, 5).map((item) => {
                const c = item.campaign;
                return (
                  <tr
                    key={c.id}
                    onClick={() => navigate(`/campaign/${c.id}`)}
                    className="group cursor-pointer transition hover:bg-[#FAFAF7]"
                  >
                    <td className="py-3.5 pr-4 font-mono-code text-xs font-semibold text-[#747B76] group-hover:text-[#F47735]">
                      #{c.id}
                    </td>
                    <td className="py-3.5 pr-4 font-semibold text-[#202522]">{c.name}</td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE[c.status] || STATUS_BADGE.Planned
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-medium tabular-nums text-[#202522]">
                      {formatFullINR(c.budget)}
                    </td>
                    <td className="py-3.5 pr-4 tabular-nums text-[#202522]">
                      {formatCompact(item.budgetPlanner.predictedTotalReach)}
                    </td>
                    <td className="py-3.5 pr-4 font-semibold tabular-nums text-[#168B59]">
                      {item.budgetPlanner.blendedCPM != null
                        ? `₹${item.budgetPlanner.blendedCPM} CPM`
                        : item.budgetPlanner.estimatedROAS != null
                        ? `${item.budgetPlanner.estimatedROAS}x ROAS`
                        : 'N/A'}
                    </td>
                    <td className="py-3.5 text-[#747B76] tabular-nums">{c.createdAt}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function KpiCard({ icon, iconBg, label, value, trend }) {
  return (
    <div className="sir-card p-4">
      <div className="flex items-center justify-between">
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-xs ${iconBg}`}>{icon}</div>
        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EAF6EF] px-2 py-0.5 text-[11px] font-bold text-[#168B59]">
          <TrendingUp className="h-3 w-3" />
          {trend}
        </span>
      </div>
      <div className="mt-3 font-display text-2xl font-extrabold tabular-nums text-[#202522]">
        {value}
      </div>
      <div className="mt-0.5 flex items-center justify-between text-[11px] font-medium text-[#747B76]">
        <span>{label}</span>
        <span>vs last mo</span>
      </div>
    </div>
  );
}

function MiniMetric({ label, value, accent = 'text-[#202522]' }) {
  return (
    <div className="rounded-xl border border-[#EAECE8] bg-white/90 px-4 py-3 flex items-center justify-between shadow-2xs">
      <span className="text-xs font-medium text-[#747B76]">{label}</span>
      <span className={`font-display text-sm font-bold tabular-nums ${accent}`}>{value}</span>
    </div>
  );
}
