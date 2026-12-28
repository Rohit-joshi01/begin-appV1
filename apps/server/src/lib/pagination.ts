export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

/**
 * Most rows one search compares in memory. Rows that contain the search as typed are read first,
 * so past this size only looser matches can be missed.
 */
export const MAX_SEARCH_CANDIDATES = 2000;

export function pageOffset(page: number, pageSize: number): number {
  return (page - 1) * pageSize;
}

export function buildPageMeta(page: number, pageSize: number, total: number): PageMeta {
  return { page, pageSize, total, totalPages: total === 0 ? 0 : Math.ceil(total / pageSize) };
}
