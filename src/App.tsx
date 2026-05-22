import { ConfigProvider, theme } from 'antd';
import { DeviceDetail } from './components/DeviceDetail';
import { DeviceList } from './components/DeviceList';
import { LogPanel } from './components/LogPanel';
import { MenuBar } from './components/MenuBar';
import { NotificationPanel } from './components/NotificationPanel';
import { ProtocolWorkbench } from './components/ProtocolWorkbench';
import { useBLE } from './hooks/useBLE';

export default function App() {
  const ble = useBLE();

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: '#1677ff',
          borderRadius: 10,
          fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif',
        },
      }}
    >
      <div className="app-shell">
        <MenuBar scanning={ble.scanning} busy={ble.busy} onScan={ble.scan} onExportLogs={ble.exportLogs} />
        <main className="workspace">
          <DeviceList
            devices={ble.devices}
            selectedDeviceId={ble.selectedDeviceId}
            busy={ble.busy}
            onSelect={ble.setSelectedDeviceId}
            onConnect={ble.connect}
            onDisconnect={ble.disconnect}
          />
          <div className="right-column">
            <div className="middle-grid">
              <DeviceDetail
                device={ble.selectedDevice}
                services={ble.selectedServices}
                onRead={ble.readCharacteristic}
                onWrite={ble.writeCharacteristic}
                onSubscribe={ble.subscribe}
                onUnsubscribe={ble.unsubscribe}
              />
              <ProtocolWorkbench
                device={ble.selectedDevice}
                onWrite={ble.writeCharacteristic}
                onSubscribe={ble.subscribe}
              />
            </div>
            <div className="bottom-grid">
              <NotificationPanel notifications={ble.notifications} />
              <LogPanel logs={ble.logs} />
            </div>
          </div>
        </main>
      </div>
    </ConfigProvider>
  );
}
