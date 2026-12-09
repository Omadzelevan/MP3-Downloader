export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDocument {
  title: string;
  updated: string;
  intro?: string;
  sections: LegalSection[];
}

export interface LegalContent {
  terms: LegalDocument;
  privacy: LegalDocument;
  dmca: LegalDocument;
}
