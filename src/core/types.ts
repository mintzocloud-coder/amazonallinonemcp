export type AmazonRegion = 'NA' | 'EU' | 'FE';
export type RiskLevel = 'read' | 'reversible-write' | 'high-risk-write';

export interface AmazonSession {
  sellerId: string;
  refreshToken: string;
  marketplaceIds: string[];
}

export interface OperationDescriptor {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  risk: RiskLevel;
  defaultRatePerSecond: number;
  defaultBurst: number;
}

export interface AuditRecord {
  actionId: string;
  operationId: string;
  sellerId: string;
  marketplaceId?: string;
  risk: RiskLevel;
  status: 'planned' | 'blocked' | 'executed' | 'verified' | 'failed';
  at: string;
  requestDigest?: string;
  responseDigest?: string;
  amazonRequestId?: string;
  httpStatus?: number;
  attempts?: number;
  error?: string;
}
