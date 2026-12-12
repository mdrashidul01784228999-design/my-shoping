import { api, post, getToken } from "./client";

export type GameSummary = {
  balance: number;
  today: { day: string; points: number; rate: number; estimate: number; max_points: number };
  base_rate: number;
  settle_at: string;
  min_transfer: number;
  history: { day: string; points: number; rate: number; amount: number }[];
};

export const loadGame = () => api<GameSummary>("/my/game", { silent: true });
export const sendPoints = (game: string, points: number) => post<{ given: number } & GameSummary>("/my/game/points", { game, points }, { silent: true });
export const transferGame = (amount: number) => post<GameSummary>("/my/game/transfer", { amount });
export const hasToken = () => !!getToken();
export const gtk = (n: number) => "৳" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const bnum = (n: number) => Number(n).toLocaleString("bn-BD");
