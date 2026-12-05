import { SupplyRequest } from '@models/supply.model';
import { CallStatus } from '@models/call-status.model';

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

  listStatus: 'init',
  listError: null,

  requestingReportIds: [],
  savingIds: [],
  mutationError: null,
};
