import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEMO_CAMPAIGNS, WORKSPACES } from '../data/demoData';

const STORAGE_KEY = 'sir_campaigns_v1';
const AppContext = createContext(null);

function loadInitialCampaigns() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEMO_CAMPAIGNS;
}

export function AppProvider({ children }) {
  const [activeWorkspace, setActiveWorkspace] = useState(WORKSPACES[0]);
  const [dateRange, setDateRange] = useState('Historical Snapshot · Sep 2019');
  const [campaigns, setCampaigns] = useState(loadInitialCampaigns);
  const [utilityModal, setUtilityModal] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(campaigns));
    } catch {
      // ignore quota errors
    }
  }, [campaigns]);

  const addCampaignReport = (report) => {
    setCampaigns((prev) => [report, ...prev]);
  };

  const saveCampaign = (id) => {
    setCampaigns((prev) =>
      prev.map((item) =>
        item.campaign.id === id
          ? { ...item, campaign: { ...item.campaign, status: 'Active' } }
          : item
      )
    );
  };

  const getCampaignById = (id) => campaigns.find((c) => c.campaign.id === id) || null;

  return (
    <AppContext.Provider
      value={{
        workspaces: WORKSPACES,
        activeWorkspace,
        setActiveWorkspace,
        dateRange,
        setDateRange,
        campaigns,
        addCampaignReport,
        saveCampaign,
        getCampaignById,
        utilityModal,
        setUtilityModal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
