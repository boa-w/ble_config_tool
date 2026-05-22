export interface BLEDevice {
  id: string;
  address: string;
  name: string;
  rssi?: number | null;
  connected: boolean;
}

export interface BLEService {
  uuid: string;
  primary: boolean;
  characteristics: BLECharacteristic[];
}

export interface BLECharacteristic {
  uuid: string;
  serviceUuid: string;
  properties: string[];
  value?: string | null;
}

export interface BLENotification {
  deviceId: string;
  characteristicUuid: string;
  valueHex: string;
  valueAscii: string;
  timestamp: string;
}

export interface LogEntry {
  level: string;
  message: string;
  timestamp: string;
}

export type PayloadEncoding = 'hex' | 'ascii';
export type BleWriteMode = 'withResponse' | 'withoutResponse';
