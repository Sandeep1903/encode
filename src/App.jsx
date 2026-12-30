import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { AppProvider } from './context/AppContext';
import { CampaignHistoryPage } from './pages/CampaignHistoryPage';
import { CampaignIntelligencePage } from './pages/CampaignIntelligencePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { ModelIntelligencePage } from './pages/ModelIntelligencePage';
import { OverviewPage } from './pages/OverviewPage';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppLayout>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/campaign/new" element={<CampaignIntelligencePage />} />
            <Route path="/campaign/:id" element={<CampaignIntelligencePage />} />
            <Route path="/history" element={<CampaignHistoryPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/model-intelligence" element={<ModelIntelligencePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
