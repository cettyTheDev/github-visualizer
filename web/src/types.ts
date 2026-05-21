export type ContributionDay = {
  date: string;
  count: number;
  level: number;
};

export type LanguageShare = {
  name: string;
  color: string;
  share: number;
};

export type BuilderProfile = {
  username: string;
  display_name: string;
  avatar_url: string;
  html_url: string;
  total_contributions: number;
  current_streak: number;
  longest_streak: number;
  active_days: number;
  public_repos: number;
  total_stars: number;
  followers: number;
  calendar: ContributionDay[];
  languages: LanguageShare[];
  score: number;
  rank: string;
  city_seed: string;
  source: "mock" | "github";
  fetched_at: string;
};

export type LeaderboardEntry = {
  username: string;
  display_name: string;
  avatar_url: string;
  score: number;
  rank: string;
  total_contributions: number;
  longest_streak: number;
  renders: number;
  last_rendered_at: string;
};

