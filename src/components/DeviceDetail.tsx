import { Empty, Collapse, Tag, Typography } from 'antd';
import type { BLECharacteristic, BLEDevice, BLEService, BleWriteMode, PayloadEncoding } from '../types/ble';
import { CharacteristicReadWrite } from './CharacteristicReadWrite';

interface DeviceDetailProps {
  device?: BLEDevice;
  services: BLEService[];
  onRead: (deviceId: string, characteristic: BLECharacteristic) => Promise<string | undefined>;
  onWrite: (deviceId: string, characteristic: BLECharacteristic, value: string, encoding: PayloadEncoding, mode: BleWriteMode) => Promise<void>;
  onSubscribe: (deviceId: string, characteristic: BLECharacteristic) => Promise<void>;
  onUnsubscribe: (deviceId: string, characteristic: BLECharacteristic) => Promise<void>;
}

export function DeviceDetail({ device, services, onRead, onWrite, onSubscribe, onUnsubscribe }: DeviceDetailProps) {
  return (
    <section className="panel detail-panel">
      <div className="panel-header">
        <h2>GATT 服务与特征</h2>
        {device?.connected && <Tag color="green">连接中</Tag>}
      </div>
      {!device ? (
        <Empty description="请选择设备" />
      ) : !device.connected ? (
        <Empty description="连接设备后浏览 GATT 服务" />
      ) : services.length === 0 ? (
        <Empty description="未发现 GATT 服务" />
      ) : (
        <>
          <div className="selected-device-summary">
            <Typography.Title level={4}>{device.name}</Typography.Title>
            <Typography.Text copyable={{ text: device.id }}>{device.id}</Typography.Text>
          </div>
          <Collapse
            defaultActiveKey={services.map((service) => service.uuid)}
            items={services.map((service) => ({
              key: service.uuid,
              label: (
                <span>
                  {service.uuid} <Tag>{service.primary ? 'primary' : 'secondary'}</Tag>
                  <Tag color="blue">{service.characteristics.length} chars</Tag>
                </span>
              ),
              children: (
                <div className="characteristics-stack">
                  {service.characteristics.map((characteristic) => (
                    <CharacteristicReadWrite
                      key={characteristic.uuid}
                      deviceId={device.id}
                      characteristic={characteristic}
                      onRead={(target) => onRead(device.id, target)}
                      onWrite={(target, value, encoding, mode) => onWrite(device.id, target, value, encoding, mode)}
                      onSubscribe={(target) => onSubscribe(device.id, target)}
                      onUnsubscribe={(target) => onUnsubscribe(device.id, target)}
                    />
                  ))}
                </div>
              ),
            }))}
          />
        </>
      )}
    </section>
  );
}
