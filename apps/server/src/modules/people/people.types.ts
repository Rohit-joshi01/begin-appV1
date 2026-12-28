export interface PersonSummary {
  userId: string;
  username: string;
  name: string;
  image: string | null;
  headline: string | null;
  location: string | null;
  /** False when they turned intro requests off. */
  allowsIntros: boolean;
  skills: string[];
  interests: string[];
}

export interface PeopleFilters {
  skills: string[];
  interests: string[];
  page: number;
  pageSize: number;
}
