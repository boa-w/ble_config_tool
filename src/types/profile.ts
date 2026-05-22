export interface BleProtocolProfile {
  id: string;
  name: string;
  version: string;
  description?: string;
  deviceMatch?: {
    namePrefixes?: string[];
    advertisedServiceUuids?: string[];
  };
  services: ProfileService[];
  operations: ProfileOperation[];
  scenarios: ProfileScenario[];
}

export interface ProfileService {
  id: string;
  name: string;
  uuid: string;
  characteristics: ProfileCharacteristic[];
}

export interface ProfileCharacteristic {
  id: string;
  name: string;
  uuid: string;
  properties: string[];
  role: 'write' | 'read' | 'notify' | 'writeNotify' | 'readNotify';
}

export interface ProfileOperation {
  id: string;
  name: string;
  description?: string;
  characteristic: string;
  mode: 'withResponse' | 'withoutResponse';
  encoding: 'hex' | 'ascii';
  frame: ProfileFrame;
  params?: ProfileParam[];
  response?: ProfileResponse;
}

export interface ProfileFrame {
  kind: 'rawHex' | 'template';
  value: string;
  protocol?: 'd70t-unified-ea-fe';
  defaults?: Record<string, string | number>;
}

export interface ProfileParam {
  name: string;
  label: string;
  type: 'number' | 'hex' | 'text' | 'select';
  default?: string | number;
  min?: number;
  max?: number;
  options?: Array<{ label: string; value: string | number }>;
  description?: string;
}

export interface ProfileResponse {
  source: string;
  parser: 'hex' | 'd70t-unified-ea-fe';
  notes?: string;
}

export interface ProfileScenario {
  id: string;
  name: string;
  description?: string;
  steps: ProfileScenarioStep[];
}

export type ProfileScenarioStep =
  | { operation: string; params?: Record<string, string | number> }
  | { delayMs: number };
