export type Campaign = Readonly<{
  source: string;
  medium: string;
  name: string;
}>;

// Add exact tuples only after the campaign owner approves them for reporting.
export const approvedCampaigns: readonly Campaign[] = [];

export function matchCampaign(search: string, registry = approvedCampaigns) {
  const params = new URLSearchParams(search);
  const source = params.getAll("utm_source");
  const medium = params.getAll("utm_medium");
  const name = params.getAll("utm_campaign");
  if (source.length !== 1 || medium.length !== 1 || name.length !== 1) return;
  return registry.find((campaign) =>
    campaign.source === source[0] && campaign.medium === medium[0] && campaign.name === name[0],
  );
}
