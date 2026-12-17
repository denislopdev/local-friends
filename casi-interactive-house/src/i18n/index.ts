import { siteConfig } from '../config/site.config';
import { en, type StringKey } from './en';

const packs: Record<string, Partial<Record<StringKey, string>>> = { en };

export function t(key: StringKey): string {
  return packs[siteConfig.seo.language]?.[key] ?? en[key];
}
export type { StringKey };
