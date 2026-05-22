import { DownloadOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Dropdown, Segmented, Space } from 'antd';

export type AppPage = 'devices' | 'protocol';

interface MenuBarProps {
  activePage: AppPage;
  scanning: boolean;
  busy: boolean;
  onPageChange: (page: AppPage) => void;
  onScan: () => void;
  onExportLogs: (format: 'txt' | 'json') => void;
}

export function MenuBar({ activePage, scanning, busy, onPageChange, onScan, onExportLogs }: MenuBarProps) {
  return (
    <div className="menu-bar">
      <div>
        <h1>BLE Config Tool</h1>
        <span>跨平台桌面蓝牙调试工具</span>
      </div>
      <Space wrap>
        <Segmented
          value={activePage}
          options={[
            { label: '设备调试', value: 'devices' },
            { label: '协议调试台', value: 'protocol' },
          ]}
          onChange={(value) => onPageChange(value as AppPage)}
        />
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
