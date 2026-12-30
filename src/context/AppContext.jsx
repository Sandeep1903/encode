import React, { createContext, useContext, useState } from 'react';
import { DEMO_CAMPAIGNS, WORKSPACES } from '../data/demoData';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [activeWorkspace, setActiveWorkspace] = useState(WORKSPACES[0]);
  const [dateRange, setDateRange] = useState('Dec 2024 – Jan 2025');
  const [campaigns, setCampaigns] = useState(DEMO_CAMPAIGNS);
  const [utilityModal, setUtilityModal] = useState(null);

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

  const getCampaignById = (id) => campaigns.find((c) => c.campaign.id === id);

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
