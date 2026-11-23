import { SupplyRequest } from '@models/supply.model';

export interface AdminSuppliesState {
  supplyRequests: SupplyRequest[];
  loading: boolean;
  error: string | null;
  savingIds: string[];
  mutationError: string | null;
}

export const initialAdminSuppliesState: AdminSuppliesState = {
  supplyRequests: [],
  loading: false,
  error: null,
  savingIds: [],
  mutationError: null,
};
