import { ExportOutlined, ImportOutlined } from '@ant-design/icons';
import { Button, Card, Select, Space, Tag, Typography } from 'antd';
import { ProtocolWorkbench } from '../components/ProtocolWorkbench';
import type { ProfileEntry } from '../hooks/useProtocolProfiles';
import type { BLECharacteristic, BLEDevice, BleWriteMode, PayloadEncoding } from '../types/ble';

interface ProtocolWorkbenchPageProps {
  device?: BLEDevice;
  profiles: ProfileEntry[];
  selectedProfileEntry?: ProfileEntry;
  selectedProfileEntryId?: string;
  onSelectProfile: (entryId: string) => void;
  onImportProfile: () => Promise<void>;
  onExportProfile: () => Promise<void>;
  onWrite: (deviceId: string, characteristic: BLECharacteristic, value: string, encoding: PayloadEncoding, mode: BleWriteMode) => Promise<void>;
  onSubscribe: (deviceId: string, characteristic: BLECharacteristic) => Promise<void>;
}

export function ProtocolWorkbenchPage({
  device,
  profiles,
  selectedProfileEntry,
  selectedProfileEntryId,
  onSelectProfile,
  onImportProfile,
  onExportProfile,
  onWrite,
  onSubscribe,
}: ProtocolWorkbenchPageProps) {
  const selectedProfile = selectedProfileEntry?.profile;

  return (
    <main className="protocol-page">
      <Card className="protocol-toolbar" size="small">
        <div className="protocol-toolbar-content">
          <div>
            <Typography.Title level={3}>协议调试台</Typography.Title>
            <Typography.Text type="secondary">从配置文件动态构建 BLE 操作、参数表单和调试场景。</Typography.Text>
          </div>
          <Space wrap>
            <Select
              className="profile-select"
              value={selectedProfileEntryId}
              placeholder="选择协议配置"
              options={profiles.map((entry) => ({
                value: entry.entryId,
                label: `${entry.profile.name} / ${entry.profile.version}${entry.source === 'imported' ? '（导入）' : '（内置）'}`,
              }))}
              onChange={onSelectProfile}
            />
            <Button icon={<ImportOutlined />} onClick={onImportProfile}>导入配置</Button>
            <Button icon={<ExportOutlined />} onClick={onExportProfile} disabled={!selectedProfile}>导出配置</Button>
          </Space>
        </div>
      </Card>

      <div className="protocol-page-grid">
        <Card size="small" title="当前上下文" className="protocol-context-card">
          <Space direction="vertical">
            <div>
              <Typography.Text strong>设备：</Typography.Text>
              {device ? <Typography.Text>{device.name}</Typography.Text> : <Typography.Text type="secondary">未选择</Typography.Text>}
            </div>
            <div>
              <Typography.Text strong>连接：</Typography.Text>
              {device?.connected ? <Tag color="green">已连接</Tag> : <Tag>未连接</Tag>}
            </div>
            <div>
              <Typography.Text strong>Profile：</Typography.Text>
              {selectedProfileEntry ? <Tag color={selectedProfileEntry.source === 'builtIn' ? 'purple' : 'blue'}>{selectedProfileEntry.source === 'builtIn' ? '内置' : '导入'}</Tag> : <Tag>无</Tag>}
            </div>
            {selectedProfileEntry?.fileName && (
              <div>
                <Typography.Text strong>文件：</Typography.Text>
                <Typography.Text>{selectedProfileEntry.fileName}</Typography.Text>
              </div>
            )}
            {selectedProfile?.description && <Typography.Paragraph type="secondary">{selectedProfile.description}</Typography.Paragraph>}
          </Space>
        </Card>
        <ProtocolWorkbench
          device={device}
          profile={selectedProfile}
          onWrite={onWrite}
          onSubscribe={onSubscribe}
        />
      </div>
    </main>
  );
}
