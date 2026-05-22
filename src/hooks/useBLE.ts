import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { message } from 'antd';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BLECharacteristic, BLEDevice, BLENotification, BLEService, BleWriteMode, LogEntry, PayloadEncoding } from '../types/ble';

export function useBLE() {
  const [devices, setDevices] = useState<BLEDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>();
  const [servicesByDevice, setServicesByDevice] = useState<Record<string, BLEService[]>>({});
  const [notifications, setNotifications] = useState<BLENotification[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);

  const selectedDevice = useMemo(
    () => devices.find((device) => device.id === selectedDeviceId),
    [devices, selectedDeviceId],
  );

  const selectedServices = selectedDeviceId ? servicesByDevice[selectedDeviceId] ?? [] : [];

  const refreshLogs = useCallback(async () => {
    setLogs(await invoke<LogEntry[]>('log_entries'));
  }, []);

  useEffect(() => {
    const unlistenPromise = listen<BLENotification>('notification_received', (event) => {
      setNotifications((current) => [event.payload, ...current].slice(0, 500));
    });
    void refreshLogs();
    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [refreshLogs]);

  const scan = useCallback(async () => {
    setScanning(true);
    try {
      const nextDevices = await invoke<BLEDevice[]>('ble_scan', { timeoutMs: 5000 });
      setDevices(nextDevices);
      if (!selectedDeviceId && nextDevices.length > 0) {
        setSelectedDeviceId(nextDevices[0].id);
      }
      await refreshLogs();
    } catch (error) {
      message.error(String(error));
    } finally {
      setScanning(false);
    }
  }, [refreshLogs, selectedDeviceId]);

  const connect = useCallback(async (deviceId: string) => {
    setBusy(true);
    try {
      const services = await invoke<BLEService[]>('ble_connect', { deviceId });
      setServicesByDevice((current) => ({ ...current, [deviceId]: services }));
      setDevices((current) => current.map((device) => (device.id === deviceId ? { ...device, connected: true } : device)));
      setSelectedDeviceId(deviceId);
      await refreshLogs();
    } catch (error) {
      message.error(String(error));
    } finally {
      setBusy(false);
    }
  }, [refreshLogs]);

  const disconnect = useCallback(async (deviceId: string) => {
    setBusy(true);
    try {
      await invoke('ble_disconnect', { deviceId });
      setDevices((current) => current.map((device) => (device.id === deviceId ? { ...device, connected: false } : device)));
      await refreshLogs();
    } catch (error) {
      message.error(String(error));
    } finally {
      setBusy(false);
    }
  }, [refreshLogs]);

  const readCharacteristic = useCallback(async (deviceId: string, characteristic: BLECharacteristic) => {
    try {
      const value = await invoke<string>('ble_read', { deviceId, characteristicUuid: characteristic.uuid });
      setServicesByDevice((current) => updateCharacteristicValue(current, deviceId, characteristic.uuid, value));
      await refreshLogs();
      return value;
    } catch (error) {
      message.error(String(error));
      return undefined;
    }
  }, [refreshLogs]);

  const writeCharacteristic = useCallback(async (
    deviceId: string,
    characteristic: BLECharacteristic,
    value: string,
    encoding: PayloadEncoding,
    mode: BleWriteMode,
  ) => {
    try {
      await invoke('ble_write', {
        deviceId,
        characteristicUuid: characteristic.uuid,
        value,
        encoding,
        mode,
      });
      await refreshLogs();
      message.success('写入完成');
    } catch (error) {
      message.error(String(error));
    }
  }, [refreshLogs]);

  const subscribe = useCallback(async (deviceId: string, characteristic: BLECharacteristic) => {
    try {
      await invoke('ble_subscribe', { deviceId, characteristicUuid: characteristic.uuid });
      await refreshLogs();
      message.success('已订阅通知');
    } catch (error) {
      message.error(String(error));
    }
  }, [refreshLogs]);

  const unsubscribe = useCallback(async (deviceId: string, characteristic: BLECharacteristic) => {
    try {
      await invoke('ble_unsubscribe', { deviceId, characteristicUuid: characteristic.uuid });
      await refreshLogs();
      message.success('已取消订阅');
    } catch (error) {
      message.error(String(error));
    }
  }, [refreshLogs]);

  const exportLogs = useCallback(async (format: 'txt' | 'json') => {
    try {
      const content = await invoke<string>('export_logs', { format });
      const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ble-log.${format}`;
      link.click();
      URL.revokeObjectURL(url);
      message.success('日志已导出');
    } catch (error) {
      message.error(String(error));
    }
  }, []);

  return {
    devices,
    selectedDevice,
    selectedDeviceId,
    selectedServices,
    notifications,
    logs,
    scanning,
    busy,
    setSelectedDeviceId,
    scan,
    connect,
    disconnect,
    readCharacteristic,
    writeCharacteristic,
    subscribe,
    unsubscribe,
    exportLogs,
  };
}

function updateCharacteristicValue(
  servicesByDevice: Record<string, BLEService[]>,
  deviceId: string,
  characteristicUuid: string,
  value: string,
) {
  return {
    ...servicesByDevice,
    [deviceId]: (servicesByDevice[deviceId] ?? []).map((service) => ({
      ...service,
      characteristics: service.characteristics.map((characteristic) => (
        characteristic.uuid === characteristicUuid ? { ...characteristic, value } : characteristic
      )),
    })),
  };
}
