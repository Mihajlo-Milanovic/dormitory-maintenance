export type SupplyStatus = 'Requested' | 'Ordered' | 'Delivered';

export interface SupplyRequestItem {
  id: string;
  item: string;
  quantity: number;
  unit?: string;
}

export interface SupplyRequest {
  id: string;
  reportId: string;
  jobId?: string;
  janitorId: string;
  janitorName?: string;
  items: SupplyRequestItem[];
  justification?: string;
  status: SupplyStatus;
  arrivalAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateSupplyRequestDto {
  reportId: string;
  items: { item: string; quantity: number; unit?: string }[];
  justification?: string;
}
