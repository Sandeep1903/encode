import React from 'react';
import { X, Building2, Settings, HelpCircle, LogOut, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function UtilityModals() {
  const { utilityModal, setUtilityModal, activeWorkspace } = useApp();

  if (!utilityModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-[#EAECE8] bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {utilityModal === 'profile' && <Building2 className="h-5 w-5 text-[#F47735]" />}
            {utilityModal === 'settings' && <Settings className="h-5 w-5 text-[#F47735]" />}
            {utilityModal === 'help' && <HelpCircle className="h-5 w-5 text-[#168B59]" />}
            {utilityModal === 'logout' && <LogOut className="h-5 w-5 text-[#D95D24]" />}
            <h3 className="font-display text-lg font-bold text-[#202522]">
              {utilityModal === 'profile' && 'Company Profile'}
              {utilityModal === 'settings' && 'Workspace Settings'}
              {utilityModal === 'help' && 'Help & Support'}
              {utilityModal === 'logout' && 'Sign Out'}
            </h3>
          </div>
          <button
            onClick={() => setUtilityModal(null)}
            className="rounded-lg p-1 text-[#747B76] hover:bg-[#FAFAF7]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {utilityModal === 'profile' && (
          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-[#FAFAF7] p-3.5 border border-[#EAECE8]">
              <div className="text-xs text-[#747B76]">Active Workspace</div>
              <div className="font-semibold text-[#202522] mt-0.5">{activeWorkspace.name}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#FAFAF7] p-3 border border-[#EAECE8]">
                <div className="text-xs text-[#747B76]">Industry</div>
                <div className="font-medium text-[#202522] mt-0.5">{activeWorkspace.industry}</div>
              </div>
              <div className="rounded-xl bg-[#FAFAF7] p-3 border border-[#EAECE8]">
                <div className="text-xs text-[#747B76]">Plan</div>
                <div className="font-medium text-[#168B59] mt-0.5">{activeWorkspace.plan}</div>
              </div>
            </div>
            <p className="text-xs text-[#747B76]">
              Workspace data is isolated per company account. Backend authentication will connect here.
            </p>
          </div>
        )}

        {utilityModal === 'settings' && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-[#EAECE8] p-3">
              <div>
                <div className="font-medium text-[#202522]">Backend API Mode</div>
                <div className="text-xs text-[#747B76]">Currently running on frontend DEMO DATA</div>
              </div>
              <span className="rounded-full bg-[#FFF1E8] px-2.5 py-1 text-xs font-semibold text-[#D95D24]">
                Demo Mode
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#EAECE8] p-3">
              <div>
                <div className="font-medium text-[#202522]">Risk Threshold Guardrail</div>
                <div className="text-xs text-[#747B76]">Exclude creators with anomaly score &gt; 65</div>
              </div>
              <CheckCircle2 className="h-5 w-5 text-[#168B59]" />
            </div>
          </div>
        )}

        {utilityModal === 'help' && (
          <div className="space-y-3 text-sm text-[#747B76]">
            <p>
              <strong className="text-[#202522]">Spend It Right</strong> combines Trend Scout, Influencer Intel, and
              Campaign Auditor to allocate marketing budgets with explainable ML evidence.
            </p>
            <div className="rounded-xl bg-[#EAF6EF] p-3 text-xs text-[#168B59]">
              Tip: Open any campaign in Overview or Campaign History and click the floating AI assistant on the right
              to inspect creator decisions.
            </div>
          </div>
        )}

        {utilityModal === 'logout' && (
          <div className="space-y-3 text-sm">
            <p className="text-[#747B76]">
              You are currently viewing the frontend preview session for <strong className="text-[#202522]">{activeWorkspace.name}</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setUtilityModal(null)}
                className="rounded-xl border border-[#EAECE8] px-4 py-2 text-xs font-semibold text-[#202522] hover:bg-[#FAFAF7]"
              >
                Stay Signed In
              </button>
              <button
                onClick={() => setUtilityModal(null)}
                className="rounded-xl bg-[#F47735] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D95D24]"
              >
                Reset Demo Session
              </button>
            </div>
          </div>
        )}

        {utilityModal !== 'logout' && (
          <div className="mt-5 flex justify-end">
            <button
              onClick={() => setUtilityModal(null)}
              className="rounded-xl bg-[#202522] px-4 py-2 text-xs font-semibold text-white hover:bg-[#353C38]"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
