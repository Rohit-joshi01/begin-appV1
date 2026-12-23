export interface PersonSummary {
  userId: string;
  username: string;
  name: string;
  image: string | null;
  headline: string | null;
  location: string | null;
  skills: string[];
  interests: string[];
}

export interface PeopleFilters {
  q?: string | undefined;
  skills: string[];
  interests: string[];
  page: number;
  pageSize: number;
}
