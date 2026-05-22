import { Empty, Table, Typography } from 'antd';
import type { BLENotification } from '../types/ble';

interface NotificationPanelProps {
  notifications: BLENotification[];
}

export function NotificationPanel({ notifications }: NotificationPanelProps) {
  return (
    <section className="panel notification-panel">
      <div className="panel-header">
        <h2>实时通知</h2>
        <span>{notifications.length} 条</span>
      </div>
      {notifications.length === 0 ? (
        <Empty description="订阅特征后显示通知数据" />
      ) : (
        <Table
          size="small"
          rowKey={(row) => `${row.timestamp}-${row.characteristicUuid}-${row.valueHex}`}
          pagination={{ pageSize: 6 }}
          dataSource={notifications}
          columns={[
            { title: '时间', dataIndex: 'timestamp', width: 190 },
            { title: '特征 UUID', dataIndex: 'characteristicUuid', ellipsis: true },
            { title: 'Hex', dataIndex: 'valueHex', render: (value) => <Typography.Text code>{value}</Typography.Text> },
            { title: 'ASCII', dataIndex: 'valueAscii', render: (value) => <Typography.Text code>{value}</Typography.Text> },
          ]}
        />
      )}
    </section>
  );
}
