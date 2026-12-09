import type { Locale } from '@/navigation';
import { legalContentEn } from './en';
import { legalContentKa } from './ka';
import type { LegalContent } from './types';

export const legalContent: Record<Locale, LegalContent> = {
  en: legalContentEn,
  ka: legalContentKa
};

export type { LegalContent, LegalDocument, LegalSection } from './types';
