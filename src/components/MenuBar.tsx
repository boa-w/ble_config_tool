import { DownloadOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Dropdown, Space } from 'antd';

interface MenuBarProps {
  scanning: boolean;
  busy: boolean;
  onScan: () => void;
  onExportLogs: (format: 'txt' | 'json') => void;
}

export function MenuBar({ scanning, busy, onScan, onExportLogs }: MenuBarProps) {
  return (
    <div className="menu-bar">
      <div>
        <h1>BLE Config Tool</h1>
        <span>跨平台桌面蓝牙调试工具</span>
      </div>
      <Space>
        <Button icon={<ReloadOutlined />} onClick={onScan} disabled={scanning || busy}>
          刷新
        </Button>
        <Button type="primary" icon={<SearchOutlined />} loading={scanning} onClick={onScan}>
          扫描 BLE 设备
        </Button>
        <Dropdown
          menu={{
            items: [
              { key: 'txt', label: '导出 TXT' },
              { key: 'json', label: '导出 JSON' },
            ],
            onClick: ({ key }) => onExportLogs(key as 'txt' | 'json'),
          }}
        >
          <Button icon={<DownloadOutlined />}>导出日志</Button>
        </Dropdown>
      </Space>
    </div>
  );
}
