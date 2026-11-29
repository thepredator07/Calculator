import { get, set, del } from "idb-keyval";
import type { RawContent } from "@/types/content";
import type { UserState } from "@/types/progress";

/**
 * Persistence seam. v1 is local-first: user state in localStorage (small, synchronous,
 * survives offline), imported content + version history in IndexedDB (can be large).
 * A future SupabaseAdapter only needs to implement this interface.
 */
export interface ContentVersion {
  version: string;
  updatedAt: string;
  importedAt: string;
  source: string;
  topics: number;
  newTopics: string[];
  updatedTopics: string[];
  removedTopics: string[];
}

export interface StorageAdapter {
  loadUser(): UserState | null;
  saveUser(s: UserState): void;
  loadContent(): Promise<RawContent | null>;
  saveContent(c: RawContent | null): Promise<void>;
  loadHistory(): Promise<ContentVersion[]>;
  saveHistory(h: ContentVersion[]): Promise<void>;
  getFlag(k: string): string | null;
  setFlag(k: string, v: string): void;
}

const USER_KEY = "interview-os.user.v1";

export const localAdapter: StorageAdapter = {
  loadUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as UserState) : null;
    } catch {
      return null;
    }
  },
  saveUser(s) {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(s));
    } catch (e) {
      console.warn("Could not persist progress", e);
    }
  },
  async loadContent() {
    try {
      return ((await get("interview-os.content")) as RawContent) ?? null;
    } catch {
      return null;
    }
  },
  async saveContent(c) {
    try {
      if (c) await set("interview-os.content", c);
      else await del("interview-os.content");
    } catch (e) {
      console.warn("Could not persist content", e);
    }
  },
  async loadHistory() {
    try {
      return ((await get("interview-os.history")) as ContentVersion[]) ?? [];
    } catch {
      return [];
    }
  },
  async saveHistory(h) {
    try {
      await set("interview-os.history", h);
    } catch {
      /* ignore */
    }
  },
  getFlag: (k) => {
    try {
      return localStorage.getItem("interview-os.flag." + k);
    } catch {
      return null;
    }
  },
  setFlag: (k, v) => {
    try {
      localStorage.setItem("interview-os.flag." + k, v);
    } catch {
      /* ignore */
    }
  },
};

export const storage: StorageAdapter = localAdapter;
