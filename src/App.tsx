import { useState } from 'react';
import { ConfigProvider, theme } from 'antd';
import { DeviceDetail } from './components/DeviceDetail';
import { DeviceList } from './components/DeviceList';
import { LogPanel } from './components/LogPanel';
import { MenuBar, type AppPage } from './components/MenuBar';
import { NotificationPanel } from './components/NotificationPanel';
import { useBLE } from './hooks/useBLE';
import { useProtocolProfiles } from './hooks/useProtocolProfiles';
import { ProtocolWorkbenchPage } from './pages/ProtocolWorkbenchPage';

export default function App() {
  const ble = useBLE();
  const profiles = useProtocolProfiles();
  const [activePage, setActivePage] = useState<AppPage>('devices');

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
        <MenuBar
          activePage={activePage}
          scanning={ble.scanning}
          busy={ble.busy}
          onPageChange={setActivePage}
          onScan={ble.scan}
          onExportLogs={ble.exportLogs}
        />
        {activePage === 'devices' ? (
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
              <DeviceDetail
                device={ble.selectedDevice}
                services={ble.selectedServices}
                onRead={ble.readCharacteristic}
                onWrite={ble.writeCharacteristic}
                onSubscribe={ble.subscribe}
                onUnsubscribe={ble.unsubscribe}
              />
              <div className="bottom-grid">
                <NotificationPanel notifications={ble.notifications} />
                <LogPanel logs={ble.logs} />
              </div>
            </div>
          </main>
        ) : (
          <ProtocolWorkbenchPage
            device={ble.selectedDevice}
            profiles={profiles.profiles}
            selectedProfileEntry={profiles.selectedProfileEntry}
            selectedProfileEntryId={profiles.selectedProfileEntryId}
            onSelectProfile={profiles.setSelectedProfileEntryId}
            onImportProfile={profiles.importProfile}
            onExportProfile={profiles.exportSelectedProfile}
            onWrite={ble.writeCharacteristic}
            onSubscribe={ble.subscribe}
          />
        )}
      </div>
    </ConfigProvider>
  );
}
