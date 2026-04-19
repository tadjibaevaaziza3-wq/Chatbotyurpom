import type { InferSelectModel } from "drizzle-orm";
import type { schema } from "@/db/client";

export type PlatformKey =
  | "telegram"
  | "instagram"
  | "facebook"
  | "twitter"
  | "linkedin";

export type SocialAccount = InferSelectModel<typeof schema.socialAccounts>;

export interface PreparedPost {
  text: string;
  imageUrl: string | null;
  language: string;
}

export interface PublishResult {
  platformPostId: string;
}

export interface PlatformAdapter {
  key: PlatformKey;
  oauthStart?(state: string): string;
  oauthCallback?(code: string): Promise<{
    platformAccountId: string;
    accessToken: string;
    refreshToken?: string;
    expiresAt?: Date;
    accountLabel?: string;
    platformMetadata?: Record<string, unknown>;
  }>;
  refreshToken?(account: SocialAccount): Promise<SocialAccount>;
  publish(
    account: SocialAccount,
    post: PreparedPost,
  ): Promise<PublishResult>;
}

const registry = new Map<PlatformKey, PlatformAdapter>();

export function registerAdapter(adapter: PlatformAdapter): void {
  registry.set(adapter.key, adapter);
}

export function getAdapter(key: PlatformKey): PlatformAdapter {
  const a = registry.get(key);
  if (!a) throw new Error(`no adapter registered for platform "${key}"`);
  return a;
}

export function listAdapters(): PlatformAdapter[] {
  return [...registry.values()];
}
