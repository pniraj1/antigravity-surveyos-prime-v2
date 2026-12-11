export interface Fact {
  id: string;
  what: string;
  value: string;
  source: string;
}

export interface Doubt {
  n: number;
  text: string;
  factIds: string[];
  done: boolean;
  note: string;
}

export interface Suggestion {
  origin?: 'Domestic' | 'Import';
  loss?: 'Damage' | 'Shortage' | 'Non-delivery';
  outcome?: 'Settled' | 'Withdrawn';
  evidence: string;
}

export interface DraftSentence {
  text: string;
  factIds: string[];
  status: 'ok' | 'dropped' | 'flagged';
  reason?: string;
}

export interface DraftSection {
  key: string;
  sentences: DraftSentence[];
}

export interface ClaimCheckRun {
  id: string;
  createdAt: number;
  facts: Fact[];
  doubts: Doubt[];
  questions: string[];
  suggestion: Suggestion | null;
  drafts: DraftSection[];
}
