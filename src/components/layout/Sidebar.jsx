import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutGrid,
  PlusSquare,
  History,
  BookOpen,
  Cpu,
  Building2,
  Settings,
  HelpCircle,
  LogOut,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutGrid },
  { to: '/campaign/new', label: 'Create Campaign', icon: PlusSquare },
  { to: '/history', label: 'Campaign History', icon: History },
  { to: '/how-it-works', label: 'How It Works', icon: BookOpen },
  { to: '/model-intelligence', label: 'Model Intelligence', icon: Cpu },
];

export function Sidebar({ mobileOpen, onClose }) {
  const { setUtilityModal } = useApp();

  const content = (
    <aside className="flex h-full w-64 flex-col justify-between border-r border-[#EAECE8]/80 bg-white/80 backdrop-blur-xl px-4 py-6">
      <div>
        <div className="mb-7 flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F47735] to-[#D95D24] text-white shadow-[0_4px_14px_rgba(244,119,53,0.3)]">
              <TrendingUp className="h-5 w-5" strokeWidth={2.4} />
            </div>
            <div>
              <div className="font-display text-[17px] font-extrabold tracking-tight text-[#202522] leading-none">
                SPEND IT
              </div>
              <div className="font-display text-[17px] font-extrabold tracking-tight text-[#F47735] leading-tight">
                RIGHT
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#747B76] hover:bg-[#FAFAF7] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-5 px-2 text-[11px] font-medium tracking-wide text-[#747B76]">
          Smarter Marketing. Greater Growth.
        </p>

        <nav className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-gradient-to-r from-[#F47735] to-[#D95D24] text-white shadow-[0_6px_16px_rgba(244,119,53,0.28)]'
                      : 'text-[#202522]/85 hover:bg-[#FFF1E8]/70 hover:text-[#D95D24]'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-[#EAECE8]/90 bg-[#FAFAF7]/80 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#747B76]">
              AI Engine
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF6EF] px-2 py-0.5 text-[10px] font-bold text-[#168B59]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#168B59] animate-pulse" />
              3 Agents Ready
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#747B76] leading-relaxed">
            Trend Scout, Influencer Intel &amp; Campaign Auditor active.
          </p>
        </div>

        <div className="border-t border-[#EAECE8]/80 pt-3 space-y-1">
          <button
            onClick={() => setUtilityModal('profile')}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#202522] transition hover:bg-[#FAFAF7]"
          >
            <Building2 className="h-4 w-4 text-[#747B76]" />
            <span>Company Profile</span>
          </button>
          <button
            onClick={() => setUtilityModal('settings')}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#202522] transition hover:bg-[#FAFAF7]"
          >
            <Settings className="h-4 w-4 text-[#747B76]" />
            <span>Settings</span>
          </button>
          <button
            onClick={() => setUtilityModal('help')}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#202522] transition hover:bg-[#FAFAF7]"
          >
            <HelpCircle className="h-4 w-4 text-[#747B76]" />
            <span>Help &amp; Support</span>
          </button>
          <button
            onClick={() => setUtilityModal('logout')}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#D95D24] transition hover:bg-[#FFF1E8]"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:z-40">
        {content}
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onClose} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
