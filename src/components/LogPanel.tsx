import { Empty, List, Tag } from 'antd';
import type { LogEntry } from '../types/ble';

interface LogPanelProps {
  logs: LogEntry[];
}

const colors: Record<string, string> = {
  info: 'blue',
  warn: 'orange',
  error: 'red',
};

export function LogPanel({ logs }: LogPanelProps) {
  return (
    <section className="panel log-panel">
      <div className="panel-header">
        <h2>操作日志</h2>
        <span>{logs.length} 条</span>
      </div>
      {logs.length === 0 ? (
        <Empty description="暂无日志" />
      ) : (
        <List
          size="small"
          dataSource={[...logs].reverse().slice(0, 200)}
          renderItem={(entry) => (
            <List.Item>
              <Tag color={colors[entry.level] ?? 'default'}>{entry.level}</Tag>
              <span className="log-time">{entry.timestamp}</span>
              <span>{entry.message}</span>
            </List.Item>
          )}
        />
      )}
    </section>
  );
}
