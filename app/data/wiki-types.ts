/** Content of a document page: the terms and each track in the wiki. */
export interface WikiMetaItem {
  label: string;
  value: string;
  href?: string;
}

export interface WikiBullet {
  lead?: string;
  text: string;
}

/** A link to the place that says more, shown as "See also". */
export interface WikiRef {
  label: string;
  href: string;
}

export interface WikiTable {
  head: string[];
  rows: string[][];
}

export interface WikiClause {
  id: string;
  number: string;
  title: string;
  paragraphs?: string[];
  bullets?: WikiBullet[];
  callout?: boolean;
  refs?: WikiRef[];
}

export interface WikiSection {
  id: string;
  number?: string;
  /** For the jump row and the side rail, when the title is long. */
  shortTitle?: string;
  title: string;
  paragraphs?: string[];
  bullets?: WikiBullet[];
  tables?: WikiTable[];
  refs?: WikiRef[];
  clauses?: WikiClause[];
}
