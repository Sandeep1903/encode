import { DEMO_CAMPAIGNS, MODEL_HEALTH_DATA, OVERVIEW_METRICS, WORKSPACES } from '../data/demoData';

/**
 * Frontend-only service layer (Node/React JS).
 * Ready to connect to FastAPI/Node endpoints once backend models are attached.
 */
export const API_CONFIG = {
  useBackend: true,
  baseUrl: 'http://localhost:8000/api',
};

export async function analyzeCampaignWithModels(input) {
  const response = await fetch(`${API_CONFIG.baseUrl}/campaigns/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: input.name,
      product: input.product,
      objective: input.objective,
      description: input.description || '',
      targetAudience: input.targetAudience || '18-35 years',
      industry: input.industry || 'Consumer Tech',
      targetLocation: input.targetLocation || 'India',
      budget: Number(input.budget) || 200000,
      platforms: input.platforms || ['YouTube'],
      durationDays: Number(input.durationDays) || 30,
      riskTolerance: input.riskTolerance ?? 0.3,
    }),
  });

  if (!response.ok) {
    let detail = `Backend error (${response.status})`;
    try {
      const err = await response.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // ignore JSON parse errors
    }
    throw new Error(detail);
  }

  return response.json();
}

export async function fetchLiveOverview() {
  const response = await fetch(`${API_CONFIG.baseUrl}/overview`);
  if (!response.ok) throw new Error(`Overview error (${response.status})`);
  return response.json();
}

export async function fetchLiveModelHealth() {
  const response = await fetch(`${API_CONFIG.baseUrl}/model-health`);
  if (!response.ok) throw new Error(`Model health error (${response.status})`);
  return response.json();
}

export async function askCampaignChat(query, report) {
  const response = await fetch(`${API_CONFIG.baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, report }),
  });
  if (!response.ok) throw new Error(`Chat error (${response.status})`);
  return response.json();
}

export function getWorkspaces() {
  return WORKSPACES;
}

export function getOverviewMetrics() {
  return OVERVIEW_METRICS;
}

export function getModelHealth() {
  return MODEL_HEALTH_DATA;
}

export function buildIntelligenceFromInput(input) {
  const template = DEMO_CAMPAIGNS[0];
  const id = `CMP-${Math.floor(1043 + Math.random() * 890)}`;
  const createdAt = new Date().toISOString().slice(0, 10);
  const budgetRatio = input.budget > 0 ? input.budget / template.campaign.budget : 1;

  const scaledCreators = template.creators.map((c) => {
    const scaledAlloc = Math.round((c.allocatedBudget * budgetRatio) / 500) * 500;
    const scaledCost = Math.round((c.estimatedCost * budgetRatio) / 500) * 500;
    return {
      ...c,
      allocatedBudget: c.selectedInPlan ? scaledAlloc : 0,
      estimatedCost: scaledCost,
      predictedReach: Math.round(c.predictedReach * Math.min(Math.max(budgetRatio, 0.5), 1.8)),
      predictionLower: Math.round(c.predictionLower * Math.min(Math.max(budgetRatio, 0.5), 1.8)),
      predictionUpper: Math.round(c.predictionUpper * Math.min(Math.max(budgetRatio, 0.5), 1.8)),
    };
  });

  const allocatedBudget = scaledCreators.reduce((sum, c) => sum + c.allocatedBudget, 0);
  const remainingBudget = Math.max(0, input.budget - allocatedBudget);
  const predictedTotalReach = scaledCreators
    .filter((c) => c.selectedInPlan)
    .reduce((sum, c) => sum + c.predictedReach, 0);

  return {
    campaign: {
      ...input,
      id,
      createdAt,
      status: 'Planned',
    },
    agentStatus: {
      trendScout: 'Completed',
      influencerIntel: 'Completed',
      campaignAuditor: 'Completed',
      budgetPlanner: 'Completed',
    },
    trendScout: {
      ...template.trendScout,
      summaryExplanation: `Trend Scout analysed "${input.product}" for ${input.industry} (${input.targetLocation}). Sustainable & high-intent category topics show the strongest 4-week growth trajectory.`,
    },
    creators: scaledCreators,
    budgetPlanner: {
      ...template.budgetPlanner,
      totalBudget: input.budget,
      allocatedBudget,
      remainingBudget,
      predictedTotalReach,
      platformAllocation: [
        {
          platform: 'YouTube',
          amount: Math.round(allocatedBudget * 0.51),
          percentage: 51,
          color: '#168B59',
        },
        {
          platform: 'Instagram',
          amount: allocatedBudget - Math.round(allocatedBudget * 0.51),
          percentage: 49,
          color: '#F47735',
        },
      ],
    },
  };
}
