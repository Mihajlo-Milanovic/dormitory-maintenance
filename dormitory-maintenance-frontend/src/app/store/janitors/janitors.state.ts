import { JanitorFilters, JanitorListItem } from '@models/user/janitor.model';
import { Report } from '@models/report/report.model';

export interface JanitorsState {
  entities: Record<string, JanitorListItem>;
  ids: string[];
  loading: boolean;
  error: string | null;
  filters: JanitorFilters;
}

export const initialJanitorsState: JanitorsState = {
  entities: {},
  ids: [],
  loading: false,
  error: null,
  filters: {},
};
