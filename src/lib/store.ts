import { useSyncExternalStore } from "react";
import type { Campaign, DailyMetric, PlatformId } from "./types";
import { seedData } from "./seed";

interface AppData {
  campaigns: Campaign[];
  metrics: DailyMetric[];
}

const STORAGE_KEY = "adpilot.data.v1";

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AppData;
  } catch {
    // corrupted storage — fall through to a fresh seed
  }
  const data = seedData();
  persist(data);
  return data;
}

function persist(data: AppData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

let state: AppData = load();
const listeners = new Set<() => void>();

function setState(next: AppData) {
  state = next;
  persist(state);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAppData(): AppData {
  return useSyncExternalStore(subscribe, () => state);
}

export function getCampaign(id: string): Campaign | undefined {
  return state.campaigns.find((c) => c.id === id);
}

export function addCampaign(campaign: Campaign) {
  setState({ ...state, campaigns: [campaign, ...state.campaigns] });
}

export function updateCampaign(id: string, patch: Partial<Campaign>) {
  setState({
    ...state,
    campaigns: state.campaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
  });
}

export function deleteCampaign(id: string) {
  setState({
    ...state,
    campaigns: state.campaigns.filter((c) => c.id !== id),
    metrics: state.metrics.filter((m) => m.campaignId !== id),
  });
}

export function metricsFor(filter: { campaignId?: string; platform?: PlatformId }): DailyMetric[] {
  return state.metrics.filter(
    (m) =>
      (filter.campaignId === undefined || m.campaignId === filter.campaignId) &&
      (filter.platform === undefined || m.platform === filter.platform),
  );
}

export function resetDemoData() {
  setState(seedData());
}

export function uid(): string {
  return crypto.randomUUID();
}
