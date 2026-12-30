import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Calendar, Filter, Search, SlidersHorizontal, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCompact, formatFullINR } from '../utils/format';

const STATUSES = ['All', 'Active', 'Planned', 'Completed', 'Paused', 'Draft', 'Analysing'];

const STATUS_STYLE = {
  Active: 'bg-[#EAF6EF] text-[#168B59] border-[#168B59]/20',
  Planned: 'bg-[#EEF2FF] text-[#4A7BD0] border-[#4A7BD0]/20',
  Completed: 'bg-[#F3F0FF] text-[#7C69EF] border-[#7C69EF]/20',
  Paused: 'bg-[#FFF1E8] text-[#D95D24] border-[#F47735]/20',
  Draft: 'bg-[#FAFAF7] text-[#747B76] border-[#EAECE8]',
  Analysing: 'bg-[#FFF1E8] text-[#F47735] border-[#F47735]/20',
};

export function CampaignHistoryPage() {
  const { campaigns } = useApp();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [sortBy, setSortBy] = useState('date_desc');

  const industries = useMemo(() => {
    const set = new Set(campaigns.map((c) => c.campaign.industry));
    return ['All', ...Array.from(set)];
  }, [campaigns]);

  const filtered = useMemo(() => {
    return campaigns
      .filter((item) => {
        const c = item.campaign;
        const matchesSearch =
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.id.toLowerCase().includes(search.toLowerCase()) ||
          c.product.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
        const matchesIndustry = industryFilter === 'All' || c.industry === industryFilter;
        return matchesSearch && matchesStatus && matchesIndustry;
      })
      .sort((a, b) => {
        if (sortBy === 'budget_desc') return b.campaign.budget - a.campaign.budget;
        if (sortBy === 'budget_asc') return a.campaign.budget - b.campaign.budget;
        if (sortBy === 'roas_desc') return b.budgetPlanner.estimatedROAS - a.budgetPlanner.estimatedROAS;
        return b.campaign.createdAt.localeCompare(a.campaign.createdAt);
      });
  }, [campaigns, search, statusFilter, industryFilter, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#202522]">Campaign History</h1>
          <p className="mt-1 text-sm text-[#747B76]">
            Inspect preserved campaign briefs, original agent outputs, and predicted vs actual performance.
          </p>
        </div>
        <button
          onClick={() => navigate('/campaign/new')}
          className="rounded-xl bg-[#F47735] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D95D24]"
        >
          + New Campaign
        </button>
      </div>

      {/* Filters Bar */}
      <div className="sir-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#747B76]" />
          <input
            type="text"
            placeholder="Search by campaign name, ID, or product..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-[#EAECE8] bg-[#FAFAF7] py-2 pl-9 pr-3 text-xs text-[#202522] outline-none focus:border-[#F47735] focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#747B76]" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] px-3 py-2 text-xs font-medium text-[#202522] outline-none focus:border-[#F47735]"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                Status: {s}
              </option>
            ))}
          </select>
        </div>

        <select
          value={industryFilter}
          onChange={(e) => setIndustryFilter(e.target.value)}
          className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] px-3 py-2 text-xs font-medium text-[#202522] outline-none focus:border-[#F47735]"
        >
          {industries.map((ind) => (
            <option key={ind} value={ind}>
              Industry: {ind}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#747B76]" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-[#EAECE8] bg-[#FAFAF7] px-3 py-2 text-xs font-medium text-[#202522] outline-none focus:border-[#F47735]"
          >
            <option value="date_desc">Newest First</option>
            <option value="budget_desc">Budget: High to Low</option>
            <option value="budget_asc">Budget: Low to High</option>
            <option value="roas_desc">Performance (ROAS)</option>
          </select>
        </div>
      </div>

      {/* Campaign Cards Grid */}
      {filtered.length === 0 ? (
        <div className="sir-card p-12 text-center">
          <p className="font-display text-base font-bold text-[#202522]">No matching campaigns found</p>
          <p className="mt-1 text-xs text-[#747B76]">Try adjusting your search or filter criteria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const c = item.campaign;
            return (
              <div
                key={c.id}
                onClick={() => navigate(`/campaign/${c.id}`)}
                className="sir-card group cursor-pointer p-5 flex flex-col justify-between transition hover:border-[#F47735]/50"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#FAFAF7] border border-[#EAECE8] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#747B76]">
                      #{c.id}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        STATUS_STYLE[c.status] || STATUS_STYLE.Planned
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>

                  <h2 className="mt-3 font-display text-lg font-bold text-[#202522] group-hover:text-[#F47735] transition">
                    {c.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#747B76] line-clamp-1">{c.product}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#747B76]">
                    <span className="rounded-md bg-[#FAFAF7] px-2 py-0.5 font-medium text-[#202522]">
                      {c.industry}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {c.createdAt}
                    </span>
                  </div>
                </div>

                <div className="mt-5 border-t border-[#EAECE8] pt-4">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="text-[11px] text-[#747B76]">Budget</div>
                      <div className="font-bold tabular-nums text-[#202522]">{formatFullINR(c.budget)}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#747B76]">Pred. Reach</div>
                      <div className="font-bold tabular-nums text-[#202522]">
                        {formatCompact(item.budgetPlanner.predictedTotalReach)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#747B76]">Performance</div>
                      <div className="inline-flex items-center gap-1 font-bold tabular-nums text-[#168B59]">
                        <TrendingUp className="h-3.5 w-3.5" />
                        {item.actualPerformance
                          ? `${item.actualPerformance.actualROAS}x Actual`
                          : `${item.budgetPlanner.estimatedROAS}x Est.`}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs font-semibold text-[#F47735]">
                    <span>Open Intelligence Report</span>
                    <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
