/** טיפוסים תואמים ל-schema של הצינור (shared/src/index.ts, schemaVersion 1) */
export type Region = "israel" | "regional" | "international";

export interface StorySource {
  sourceId: string;
  name: string;
  lean: string;
  lang: string;
  title: string;
  url: string;
  publishedAt?: string;
}

export interface LensSuggestion {
  lensId: string;
  question: string;
  kind?: "core" | "deep";
}

export interface Story {
  id: string;
  rank: number;
  headline: string;
  summary: string;
  whyItMatters: string;
  tag: string;
  topic: string;
  region: Region;
  singleSource: boolean;
  sources: StorySource[];
  lensSuggestions: LensSuggestion[];
}

export interface DayFile {
  schemaVersion: 1;
  date: string;
  generatedAt: string;
  stories: Story[];
}

export interface DayIndex {
  schemaVersion: 1;
  latest: string;
  days: { date: string; headlines: string[] }[];
}

export interface Lens {
  id: string;
  name: string;
  icon?: string;
  group?: "core" | "deep";
  description: string;
}

export interface Analysis {
  storyId: string;
  lensIds: string[];
  depth: "normal" | "deep";
  title: string;
  body: string;
  label: string;
  model: string;
  cached: boolean;
  createdAt: string;
}
