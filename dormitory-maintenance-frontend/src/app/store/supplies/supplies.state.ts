import { SupplyRequest } from '@models/supply.model';
import { CallStatus } from '@store/reports/reports.state';

export interface SuppliesState {
  entities: Record<string, SupplyRequest>;
  ids: string[];

  listStatus: CallStatus;
  listError: string | null;

  requestingReportIds: string[];
  savingIds: string[];
  mutationError: string | null;
}

export const initialSuppliesState: SuppliesState = {
  entities: {},
  ids: [],

  listStatus: 'idle',
  listError: null,

  requestingReportIds: [],
  savingIds: [],
  mutationError: null,
};
