import { JanitorFilters, JanitorListItem } from '@models/user/janitor.model';

export interface JanitorsState {
  janitors: JanitorListItem[];
  loading: boolean;
  error: string | null;
  filters: JanitorFilters;
}

export const initialJanitorsState: JanitorsState = {
  janitors: [],
  loading: false,
  error: null,
  filters: {},
};
