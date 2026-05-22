import { useState } from 'react';
import { Button, Input, Radio, Space, Tag, Typography } from 'antd';
import type { BLECharacteristic, BleWriteMode, PayloadEncoding } from '../types/ble';

interface CharacteristicReadWriteProps {
  deviceId: string;
  characteristic: BLECharacteristic;
  onRead: (characteristic: BLECharacteristic) => Promise<string | undefined>;
  onWrite: (characteristic: BLECharacteristic, value: string, encoding: PayloadEncoding, mode: BleWriteMode) => Promise<void>;
  onSubscribe: (characteristic: BLECharacteristic) => Promise<void>;
  onUnsubscribe: (characteristic: BLECharacteristic) => Promise<void>;
}

export function CharacteristicReadWrite({
  deviceId,
  characteristic,
  onRead,
  onWrite,
  onSubscribe,
  onUnsubscribe,
}: CharacteristicReadWriteProps) {
  const [value, setValue] = useState('');
  const [encoding, setEncoding] = useState<PayloadEncoding>('hex');
  const [mode, setMode] = useState<BleWriteMode>('withResponse');
  const [lastRead, setLastRead] = useState(characteristic.value ?? '');
  const canRead = characteristic.properties.includes('read');
  const canWrite = characteristic.properties.includes('write') || characteristic.properties.includes('writeWithoutResponse');
  const canNotify = characteristic.properties.includes('notify') || characteristic.properties.includes('indicate');

  return (
    <div className="characteristic-card">
      <div className="characteristic-title">
        <Typography.Text copyable={{ text: characteristic.uuid }} strong>
          {characteristic.uuid}
        </Typography.Text>
        <Space wrap>
          {characteristic.properties.map((property) => <Tag key={property}>{property}</Tag>)}
        </Space>
      </div>
      <Typography.Text type="secondary">Service: {characteristic.serviceUuid}</Typography.Text>
      <Space direction="vertical" className="rw-stack">
        <Space wrap>
          <Button disabled={!canRead} onClick={async () => setLastRead((await onRead(characteristic)) ?? lastRead)}>
            读取
          </Button>
          <Input className="read-value" readOnly placeholder="读取结果 Hex" value={lastRead} />
        </Space>
        <Input.TextArea
          rows={2}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={encoding === 'hex' ? '示例：01 02 FF' : '输入 ASCII 文本'}
        />
        <Space wrap>
          <Radio.Group value={encoding} onChange={(event) => setEncoding(event.target.value)}>
            <Radio.Button value="hex">Hex</Radio.Button>
            <Radio.Button value="ascii">ASCII</Radio.Button>
          </Radio.Group>
          <Radio.Group value={mode} onChange={(event) => setMode(event.target.value)}>
            <Radio.Button value="withResponse">有响应</Radio.Button>
            <Radio.Button value="withoutResponse">无响应</Radio.Button>
          </Radio.Group>
          <Button type="primary" disabled={!canWrite || value.length === 0} onClick={() => onWrite(characteristic, value, encoding, mode)}>
            写入
          </Button>
          <Button disabled={!canNotify} onClick={() => onSubscribe(characteristic)}>
            订阅
          </Button>
          <Button disabled={!canNotify} onClick={() => onUnsubscribe(characteristic)}>
            取消订阅
          </Button>
        </Space>
      </Space>
      <span className="hidden-device-id">{deviceId}</span>
    </div>
  );
}
