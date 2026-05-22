import { ApiOutlined, LinkOutlined, DisconnectOutlined } from '@ant-design/icons';
import { Button, Empty, List, Space, Tag, Typography } from 'antd';
import type { BLEDevice } from '../types/ble';

interface DeviceListProps {
  devices: BLEDevice[];
  selectedDeviceId?: string;
  busy: boolean;
  onSelect: (deviceId: string) => void;
  onConnect: (deviceId: string) => void;
  onDisconnect: (deviceId: string) => void;
}

export function DeviceList({ devices, selectedDeviceId, busy, onSelect, onConnect, onDisconnect }: DeviceListProps) {
  return (
    <section className="panel device-list-panel">
      <div className="panel-header">
        <h2>设备列表</h2>
        <Tag color="blue">{devices.length} 个设备</Tag>
      </div>
      {devices.length === 0 ? (
        <Empty description="点击扫描发现附近 BLE 设备" />
      ) : (
        <List
          dataSource={devices}
          renderItem={(device) => (
            <List.Item
              className={device.id === selectedDeviceId ? 'device-item selected' : 'device-item'}
              onClick={() => onSelect(device.id)}
              actions={[
                device.connected ? (
                  <Button size="small" danger icon={<DisconnectOutlined />} loading={busy} onClick={(event) => { event.stopPropagation(); onDisconnect(device.id); }}>
                    断开
                  </Button>
                ) : (
                  <Button size="small" type="primary" icon={<LinkOutlined />} loading={busy} onClick={(event) => { event.stopPropagation(); onConnect(device.id); }}>
                    连接
                  </Button>
                ),
              ]}
            >
              <List.Item.Meta
                avatar={<ApiOutlined className="device-icon" />}
                title={
                  <Space>
                    <Typography.Text strong>{device.name}</Typography.Text>
                    {device.connected && <Tag color="green">已连接</Tag>}
                  </Space>
                }
                description={
                  <div className="device-meta">
                    <span>{device.address}</span>
                    <span>RSSI: {device.rssi ?? 'N/A'}</span>
                    <Typography.Text copyable={{ text: device.id }} className="device-id">
                      {device.id}
                    </Typography.Text>
                  </div>
                }
              />
            </List.Item>
          )}
        />
      )}
    </section>
  );
}
