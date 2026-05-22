import { Request } from "express";

export const currentWallet = (req: Request) =>
  String(req.query.wallet || req.body?.walletAddress || req.body?.wallet || "").trim();

export const routeTokenId = (req: Request) => String(req.params.tokenId || "");

export const queryString = (path: string, walletAddress: string, params: Record<string, string> = {}) => {
  const search = new URLSearchParams({ wallet: walletAddress, ...params });
  return `${path}?${search.toString()}`;
};

export const safeClientPath = (path: string, fallback: string) => (path.startsWith("/client/") ? path : fallback);
