import "server-only";

/**
 * Server-only settings, read at request time; they never reach the browser.
 * `DEFINDEX_API_KEY` is a regular (non-admin) DeFindex API key: the proxy adds it as
 * `Authorization: Bearer ...` on every upstream call.
 */
export const API_BASE_URL = "https://api.defindex.io";

export function serverConfig() {
  const apiKey = process.env.DEFINDEX_API_KEY?.trim() ?? "";
  return { apiKey, apiKeyConfigured: apiKey !== "" };
}
