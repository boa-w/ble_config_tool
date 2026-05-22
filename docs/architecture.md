# 架构设计

## 总体架构

BLE Config Tool 分为前端 UI、Tauri IPC、Rust BLE 后端三层。

```text
React UI
  │ invoke / listen
  ▼
Tauri IPC Commands + Events
  │ async Rust calls
  ▼
BleManager / btleplug
  │ OS BLE Stack
  ▼
BLE Peripheral
```

## 前端模块

| 模块 | 职责 |
| --- | --- |
| `DeviceList` | 展示扫描设备、选择设备、连接和断开 |
| `DeviceDetail` | 展示选中设备的 GATT 服务和特征 |
| `CharacteristicReadWrite` | 特征读写、Hex / ASCII 输入、通知订阅 |
| `NotificationPanel` | 展示实时通知数据 |
| `LogPanel` | 展示操作日志 |
| `MenuBar` | 扫描、刷新、日志导出入口 |
| `useBLE` | 封装 Tauri IPC、事件监听和页面状态 |

## 后端模块

| 模块 | 职责 |
| --- | --- |
| `BleManager` | 管理蓝牙适配器、设备缓存、连接、GATT 操作、通知任务 |
| `AppLogger` | 保存操作日志并支持文本/JSON 导出 |
| `models` | 定义 IPC 数据结构 |
| `utils` | Hex / ASCII 编解码 |
| `lib` | 注册 Tauri 命令和插件 |

## BLE 设备生命周期

1. `ble_scan` 初始化 btleplug Manager，选择第一个蓝牙适配器。
2. 后端启动扫描并等待指定时间。
3. 后端读取 peripherals，缓存 `PeripheralId -> Peripheral`。
4. 前端展示 `BLEDevice[]`。
5. `ble_connect` 根据 `deviceId` 取缓存外设，连接并发现 GATT 服务。
6. 特征读写和订阅均通过 `deviceId + characteristicUuid` 定位目标。
7. 订阅任务通过 Tauri `notification_received` 事件向前端推送数据。
8. 断开设备时停止该设备相关通知任务。

## IPC 数据边界

Rust 后端只向前端返回可 JSON 序列化的轻量结构，不暴露 btleplug 原始类型。前端不保存 OS 级句柄，只保存 `deviceId`、服务、特征和展示状态。

## 错误处理

- 后端使用 `anyhow` 汇总底层错误并转换为 Tauri command 的 `String` 错误。
- 前端统一通过 Ant Design `message.error` 展示错误。
- 操作日志记录扫描、连接、断开、读写、订阅等关键行为。
