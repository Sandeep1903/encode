import React, { useState } from 'react';
import { Bell, Building2, Calendar, ChevronDown, Menu, Sparkles, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const DATE_RANGES = [
  'Dec 2024 – Jan 2025',
  'Oct 2024 – Dec 2024',
  'Jul 2024 – Dec 2024',
  'Full Year 2024',
];

export function TopBar({ onOpenMobileMenu }) {
  const { workspaces, activeWorkspace, setActiveWorkspace, dateRange, setDateRange, setUtilityModal } = useApp();
  const [showNotif, setShowNotif] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#EAECE8]/70 bg-white/70 px-4 backdrop-blur-xl shadow-[0_1px_12px_rgba(32,37,34,0.03)] sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="rounded-xl border border-[#EAECE8] bg-white/80 p-2 text-[#202522] hover:bg-[#FAFAF7] lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F47735]/30 bg-[#FFF1E8]/80 px-2.5 py-1 text-[11px] font-semibold text-[#D95D24]">
          <Sparkles className="h-3 w-3" />
          DEMO DATA
        </span>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="relative flex items-center">
          <Building2 className="pointer-events-none absolute left-3 h-4 w-4 text-[#747B76]" />
          <select
            value={activeWorkspace.id}
            onChange={(e) => {
              const found = workspaces.find((w) => w.id === e.target.value);
              if (found) setActiveWorkspace(found);
            }}
            aria-label="Workspace selector"
            className="appearance-none rounded-xl border border-[#EAECE8]/90 bg-white/75 py-1.5 pl-9 pr-8 text-xs sm:text-sm font-medium text-[#202522] outline-none transition hover:border-[#D0D5CE] focus:border-[#F47735]"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#747B76]" />
        </div>

        <div className="relative hidden sm:flex items-center">
          <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-[#747B76]" />
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            aria-label="Date range selector"
            className="appearance-none rounded-xl border border-[#EAECE8]/90 bg-white/75 py-1.5 pl-9 pr-8 text-xs sm:text-sm font-medium text-[#202522] outline-none transition hover:border-[#D0D5CE] focus:border-[#F47735]"
          >
            {DATE_RANGES.map((dr) => (
              <option key={dr} value={dr}>
                {dr}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#747B76]" />
        </div>

        <div className="relative">
          <button
            onClick={() => setShowNotif((prev) => !prev)}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAECE8]/90 bg-white/80 text-[#202522] transition hover:bg-white"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#F47735] text-[10px] font-bold text-white">
              3
            </span>
          </button>

          {showNotif && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#EAECE8] bg-white/95 p-4 shadow-xl backdrop-blur-xl z-50">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#202522]">Notifications</span>
                <button
                  onClick={() => setShowNotif(false)}
                  className="text-xs font-medium text-[#F47735] hover:underline"
                >
                  Close
                </button>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl bg-[#EAF6EF] p-2.5 text-[#202522]">
                  <span className="font-semibold text-[#168B59]">Budget Planner:</span> Optimal allocation ready for Winter Vibes (#CMP-1042).
                </div>
                <div className="rounded-xl bg-[#FFF1E8] p-2.5 text-[#202522]">
                  <span className="font-semibold text-[#D95D24]">Campaign Auditor:</span> 2 creators flagged for view spikes in Fashion cohort.
                </div>
                <div className="rounded-xl bg-[#FAFAF7] p-2.5 text-[#202522]">
                  <span className="font-semibold">Trend Scout:</span> Sustainable Fashion grew +45% this week.
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          onClick={() => setUtilityModal('profile')}
          className="flex items-center gap-2 rounded-xl border border-[#EAECE8]/90 bg-white/80 py-1 pl-1.5 pr-3 text-left transition hover:bg-white"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#202522] text-white">
            <User className="h-4 w-4" />
          </div>
          <div className="hidden md:block">
            <div className="text-xs font-semibold text-[#202522] leading-none">Sandeep Gupta</div>
            <div className="text-[10px] text-[#747B76] mt-0.5">Marketing Lead</div>
          </div>
          <ChevronDown className="hidden md:block h-3.5 w-3.5 text-[#747B76]" />
        </button>
      </div>
    </header>
  );
}
