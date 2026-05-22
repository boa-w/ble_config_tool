use crate::logger::AppLogger;
use crate::models::{BleCharacteristic, BleDevice, BleNotification, BleService, BleWriteMode, PayloadEncoding};
use crate::utils::{bytes_to_ascii, bytes_to_hex, decode_payload};
use anyhow::{anyhow, Context, Result};
use btleplug::api::{Central, CharPropFlags, Characteristic, Manager as _, Peripheral as _, ScanFilter, WriteType};
use btleplug::platform::{Adapter, Manager, Peripheral};
use chrono::Utc;
use futures::StreamExt;
use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tokio::sync::Mutex;

pub struct BleManager {
    adapter: Mutex<Option<Adapter>>,
    peripherals: Mutex<HashMap<String, Peripheral>>,
    notification_tasks: Mutex<HashMap<String, tokio::task::JoinHandle<()>>>,
}

impl Default for BleManager {
    fn default() -> Self {
        Self {
            adapter: Mutex::new(None),
            peripherals: Mutex::new(HashMap::new()),
            notification_tasks: Mutex::new(HashMap::new()),
        }
    }
}

impl BleManager {
    async fn adapter(&self) -> Result<Adapter> {
        if let Some(adapter) = self.adapter.lock().await.clone() {
            return Ok(adapter);
        }

        let manager = Manager::new().await.context("Failed to initialize Bluetooth manager")?;
        let adapters = manager.adapters().await.context("Failed to list Bluetooth adapters")?;
        let adapter = adapters.into_iter().next().ok_or_else(|| anyhow!("No Bluetooth adapter found"))?;
        *self.adapter.lock().await = Some(adapter.clone());
        Ok(adapter)
    }

    pub async fn scan(&self, timeout_ms: u64, logger: &AppLogger) -> Result<Vec<BleDevice>> {
        let adapter = self.adapter().await?;
        logger.log("info", format!("Starting BLE scan for {} ms", timeout_ms));
        adapter.start_scan(ScanFilter::default()).await.context("Failed to start BLE scan")?;
        tokio::time::sleep(Duration::from_millis(timeout_ms)).await;

        let peripherals = adapter.peripherals().await.context("Failed to list BLE peripherals")?;
        let mut devices = Vec::new();
        let mut cache = self.peripherals.lock().await;

        for peripheral in peripherals {
            let id = peripheral.id().to_string();
            let device = device_from_peripheral(&peripheral).await?;
            cache.insert(id, peripheral);
            devices.push(device);
        }

        devices.sort_by(|left, right| right.rssi.cmp(&left.rssi).then_with(|| left.name.cmp(&right.name)));
        logger.log("info", format!("BLE scan found {} devices", devices.len()));
        Ok(devices)
    }

    pub async fn connect(&self, device_id: &str, logger: &AppLogger) -> Result<Vec<BleService>> {
        let peripheral = self.get_peripheral(device_id).await?;
        if !peripheral.is_connected().await? {
            logger.log("info", format!("Connecting to {}", device_id));
            peripheral.connect().await.context("Failed to connect BLE device")?;
        }
        peripheral.discover_services().await.context("Failed to discover GATT services")?;
        let services = services_from_peripheral(&peripheral);
        logger.log("info", format!("Connected to {} with {} services", device_id, services.len()));
        Ok(services)
    }

    pub async fn disconnect(&self, device_id: &str, logger: &AppLogger) -> Result<()> {
        let peripheral = self.get_peripheral(device_id).await?;
        self.stop_notifications_for_device(device_id).await;
        if peripheral.is_connected().await? {
            peripheral.disconnect().await.context("Failed to disconnect BLE device")?;
        }
        logger.log("info", format!("Disconnected {}", device_id));
        Ok(())
    }

    pub async fn services(&self, device_id: &str) -> Result<Vec<BleService>> {
        let peripheral = self.get_peripheral(device_id).await?;
        peripheral.discover_services().await.context("Failed to discover GATT services")?;
        Ok(services_from_peripheral(&peripheral))
    }

    pub async fn read_characteristic(&self, device_id: &str, characteristic_uuid: &str, logger: &AppLogger) -> Result<String> {
        let peripheral = self.get_peripheral(device_id).await?;
        let characteristic = find_characteristic(&peripheral, characteristic_uuid)?;
        let value = peripheral.read(&characteristic).await.context("Failed to read characteristic")?;
        let hex = bytes_to_hex(&value);
        logger.log("info", format!("Read {} from {}", characteristic_uuid, device_id));
        Ok(hex)
    }

    pub async fn write_characteristic(
        &self,
        device_id: &str,
        characteristic_uuid: &str,
        value: &str,
        encoding: PayloadEncoding,
        mode: BleWriteMode,
        logger: &AppLogger,
    ) -> Result<()> {
        let peripheral = self.get_peripheral(device_id).await?;
        let characteristic = find_characteristic(&peripheral, characteristic_uuid)?;
        let payload = decode_payload(value, encoding)?;
        let write_type = match mode {
            BleWriteMode::WithResponse => WriteType::WithResponse,
            BleWriteMode::WithoutResponse => WriteType::WithoutResponse,
        };
        peripheral.write(&characteristic, &payload, write_type).await.context("Failed to write characteristic")?;
        logger.log("info", format!("Wrote {} bytes to {} on {}", payload.len(), characteristic_uuid, device_id));
        Ok(())
    }

    pub async fn subscribe(
        self: Arc<Self>,
        app: AppHandle,
        device_id: String,
        characteristic_uuid: String,
        logger: Arc<AppLogger>,
    ) -> Result<()> {
        let peripheral = self.get_peripheral(&device_id).await?;
        let characteristic = find_characteristic(&peripheral, &characteristic_uuid)?;
        peripheral.subscribe(&characteristic).await.context("Failed to subscribe characteristic")?;

        let key = notification_key(&device_id, &characteristic_uuid);
        if let Some(task) = self.notification_tasks.lock().await.remove(&key) {
            task.abort();
        }

        let device_id_for_task = device_id.clone();
        let characteristic_uuid_for_task = characteristic_uuid.clone();
        let peripheral_for_task = peripheral.clone();
        let logger_for_task = logger.clone();
        let task = tokio::spawn(async move {
            match peripheral_for_task.notifications().await {
                Ok(mut stream) => {
                    while let Some(data) = stream.next().await {
                        if data.uuid.to_string() != characteristic_uuid_for_task {
                            continue;
                        }
                        let notification = BleNotification {
                            device_id: device_id_for_task.clone(),
                            characteristic_uuid: characteristic_uuid_for_task.clone(),
                            value_hex: bytes_to_hex(&data.value),
                            value_ascii: bytes_to_ascii(&data.value),
                            timestamp: Utc::now().to_rfc3339(),
                        };
                        let _ = app.emit("notification_received", notification);
                    }
                }
                Err(error) => logger_for_task.log("error", format!("Notification stream failed: {error}")),
            }
        });

        self.notification_tasks.lock().await.insert(key, task);
        logger.log("info", format!("Subscribed {} on {}", characteristic_uuid, device_id));
        Ok(())
    }

    pub async fn unsubscribe(&self, device_id: &str, characteristic_uuid: &str, logger: &AppLogger) -> Result<()> {
        let peripheral = self.get_peripheral(device_id).await?;
        let characteristic = find_characteristic(&peripheral, characteristic_uuid)?;
        peripheral.unsubscribe(&characteristic).await.context("Failed to unsubscribe characteristic")?;
        let key = notification_key(device_id, characteristic_uuid);
        if let Some(task) = self.notification_tasks.lock().await.remove(&key) {
            task.abort();
        }
        logger.log("info", format!("Unsubscribed {} on {}", characteristic_uuid, device_id));
        Ok(())
    }

    async fn get_peripheral(&self, device_id: &str) -> Result<Peripheral> {
        if let Some(peripheral) = self.peripherals.lock().await.get(device_id).cloned() {
            return Ok(peripheral);
        }

        let adapter = self.adapter().await?;
        let peripherals = adapter.peripherals().await.context("Failed to refresh BLE peripherals")?;
        let mut cache = self.peripherals.lock().await;
        for peripheral in peripherals {
            let id = peripheral.id().to_string();
            cache.insert(id, peripheral);
        }
        cache.get(device_id).cloned().ok_or_else(|| anyhow!("Device not found: {}", device_id))
    }

    async fn stop_notifications_for_device(&self, device_id: &str) {
        let mut tasks = self.notification_tasks.lock().await;
        let keys: Vec<String> = tasks.keys().filter(|key| key.starts_with(device_id)).cloned().collect();
        for key in keys {
            if let Some(task) = tasks.remove(&key) {
                task.abort();
            }
        }
    }
}

async fn device_from_peripheral(peripheral: &Peripheral) -> Result<BleDevice> {
    let properties = peripheral.properties().await?;
    let connected = peripheral.is_connected().await.unwrap_or(false);
    let id = peripheral.id().to_string();
    let address = peripheral.address().to_string();
    let name = properties
        .as_ref()
        .and_then(|props| props.local_name.clone())
        .unwrap_or_else(|| "Unknown BLE Device".to_string());
    let rssi = properties.and_then(|props| props.rssi);

    Ok(BleDevice {
        id,
        address,
        name,
        rssi,
        connected,
    })
}

fn services_from_peripheral(peripheral: &Peripheral) -> Vec<BleService> {
    peripheral
        .services()
        .into_iter()
        .map(|service| BleService {
            uuid: service.uuid.to_string(),
            primary: service.primary,
            characteristics: service
                .characteristics
                .into_iter()
                .map(characteristic_from_btleplug)
                .collect(),
        })
        .collect()
}

fn characteristic_from_btleplug(characteristic: Characteristic) -> BleCharacteristic {
    BleCharacteristic {
        uuid: characteristic.uuid.to_string(),
        service_uuid: characteristic.service_uuid.to_string(),
        properties: property_names(characteristic.properties),
        value: None,
    }
}

fn find_characteristic(peripheral: &Peripheral, characteristic_uuid: &str) -> Result<Characteristic> {
    peripheral
        .characteristics()
        .into_iter()
        .find(|characteristic| characteristic.uuid.to_string().eq_ignore_ascii_case(characteristic_uuid))
        .ok_or_else(|| anyhow!("Characteristic not found: {}", characteristic_uuid))
}

fn property_names(properties: CharPropFlags) -> Vec<String> {
    let mut names = Vec::new();
    if properties.contains(CharPropFlags::BROADCAST) {
        names.push("broadcast".to_string());
    }
    if properties.contains(CharPropFlags::READ) {
        names.push("read".to_string());
    }
    if properties.contains(CharPropFlags::WRITE_WITHOUT_RESPONSE) {
        names.push("writeWithoutResponse".to_string());
    }
    if properties.contains(CharPropFlags::WRITE) {
        names.push("write".to_string());
    }
    if properties.contains(CharPropFlags::NOTIFY) {
        names.push("notify".to_string());
    }
    if properties.contains(CharPropFlags::INDICATE) {
        names.push("indicate".to_string());
    }
    names
}

fn notification_key(device_id: &str, characteristic_uuid: &str) -> String {
    format!("{}::{}", device_id, characteristic_uuid.to_ascii_lowercase())
}
