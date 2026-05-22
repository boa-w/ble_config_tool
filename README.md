# BLE Config Tool

BLE Config Tool 是一款基于 Tauri + React + TypeScript + Rust 的跨平台桌面 BLE 调试工具，面向 Windows、macOS、Linux 桌面环境。

## 核心能力

- 扫描附近 BLE 设备并展示名称、地址、RSSI、连接状态
- 连接/断开 BLE 外设
- 浏览 GATT 服务与特征
- 读取特征值，结果以 Hex 展示
- 写入特征值，支持 Hex / ASCII 输入
- 订阅/取消订阅通知或 Indicate 特征
- 实时展示通知数据的 Hex 与 ASCII 内容
- 记录 BLE 操作日志并导出 TXT / JSON
- 通过 Profile 配置抽象设备协议、操作命令和可复用调试场景

## 技术栈

| 层 | 技术 | 用途 |
| --- | --- | --- |
| 桌面框架 | Tauri v2 | 桌面容器、IPC、事件 |
| 前端 | React + TypeScript + Vite | UI 构建与组件管理 |
| UI | Ant Design | 列表、表格、按钮、表单 |
| BLE 后端 | Rust + btleplug | 扫描、连接、GATT 操作、通知订阅 |
| 状态管理 | React Hook | 设备、服务、通知和日志状态 |
| 数据传输 | JSON | Tauri IPC 参数和返回值 |

## 项目结构

```text
ble_config_tool/
├─ src-tauri/                 # Rust / Tauri 后端
│  ├─ src/
│  │  ├─ ble_manager.rs       # BLE 扫描、连接、GATT、通知
│  │  ├─ lib.rs               # Tauri 命令注册
│  │  ├─ logger.rs            # 内存操作日志
│  │  ├─ main.rs              # 桌面入口
│  │  ├─ models.rs            # IPC 数据结构
│  │  └─ utils.rs             # Hex / ASCII 工具
│  ├─ capabilities/default.json
│  ├─ Cargo.toml
│  └─ tauri.conf.json
├─ src/                       # React / TypeScript 前端
│  ├─ components/
│  │  ├─ CharacteristicReadWrite.tsx
│  │  ├─ DeviceDetail.tsx
│  │  ├─ DeviceList.tsx
│  │  ├─ LogPanel.tsx
│  │  ├─ MenuBar.tsx
│  │  ├─ NotificationPanel.tsx
│  │  └─ ProtocolWorkbench.tsx
│  ├─ hooks/useBLE.ts
│  ├─ profiles/d70tProV2.ts
│  ├─ types/ble.ts
│  ├─ types/profile.ts
│  ├─ App.tsx
│  ├─ main.tsx
│  └─ styles.css
├─ docs/
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

## 环境要求

- Node.js 20+
- npm 10+
- Rust 1.80+
- Tauri v2 所需系统依赖
- 本机蓝牙适配器

### 平台注意事项

- Windows：需要系统蓝牙服务可用，部分设备可能需要先在系统设置中允许蓝牙访问。
- macOS：打包应用需要蓝牙权限描述，并在首次访问时授权蓝牙权限。
- Linux：通常依赖 BlueZ 和 D-Bus，当前用户需要具备访问蓝牙设备的权限。

## 开发命令

```bash
npm install
npm run tauri:dev
```

仅启动前端：

```bash
npm run dev
```

构建前端：

```bash
npm run build
```

检查 Rust 后端：

```bash
cd src-tauri
cargo check
```

打包桌面应用：

```bash
npm run tauri:build
```

## IPC 命令

| 命令 | 参数 | 返回 |
| --- | --- | --- |
| `ble_scan` | `{ timeoutMs?: number }` | `BLEDevice[]` |
| `ble_connect` | `{ deviceId: string }` | `BLEService[]` |
| `ble_disconnect` | `{ deviceId: string }` | `void` |
| `ble_get_services` | `{ deviceId: string }` | `BLEService[]` |
| `ble_read` | `{ deviceId, characteristicUuid }` | Hex 字符串 |
| `ble_write` | `{ deviceId, characteristicUuid, value, encoding, mode }` | `void` |
| `ble_subscribe` | `{ deviceId, characteristicUuid }` | `void` |
| `ble_unsubscribe` | `{ deviceId, characteristicUuid }` | `void` |
| `log_entries` | 无 | `LogEntry[]` |
| `export_logs` | `{ format: "txt" | "json" }` | 文件内容字符串 |

## 事件

| 事件 | Payload |
| --- | --- |
| `notification_received` | `{ deviceId, characteristicUuid, valueHex, valueAscii, timestamp }` |

## 数据格式

```ts
interface BLEDevice {
  id: string;
  address: string;
  name: string;
  rssi?: number | null;
  connected: boolean;
}

interface BLECharacteristic {
  uuid: string;
  serviceUuid: string;
  properties: string[];
  value?: string | null;
}
```

## 使用流程

1. 启动应用。
2. 点击“扫描 BLE 设备”。
3. 在设备列表中选择目标设备并点击“连接”。
4. 在 GATT 面板展开服务，查看特征属性。
5. 对支持 `read` 的特征执行读取。
6. 对支持 `write` / `writeWithoutResponse` 的特征写入 Hex 或 ASCII 数据。
7. 对支持 `notify` / `indicate` 的特征订阅实时数据。
8. 在“协议调试台”中选择 Profile 操作、填写参数并调用，或一键执行调试场景。
9. 在日志面板查看操作记录，按需导出 TXT / JSON。

## 配置化协议 Profile

协议调试台是独立页面，可从 Profile 配置动态构建设备协议、操作表单和调试场景。用户可通过页面右上角导入/导出 JSON 配置文件，导入时会校验 UUID、特征引用、操作引用、参数类型和场景步骤。

协议 Profile 使用 JSON/TypeScript 对象描述设备匹配规则、GATT 服务/特征、操作命令和调试场景。当前内置 `src/profiles/d70tProV2.ts`，从 D70T MCU 工程抽取：

- 服务 UUID：`0000fee7-0000-1000-8000-00805f9b34fb`
- 写/通知特征：`0000fec1-0000-1000-8000-00805f9b34fb`
- 读/通知特征：`0000fec2-0000-1000-8000-00805f9b34fb`
- 应用层帧：源码中存在 `0xEA` 起始、`0xFE` 结束、CRC16-CCITT-FALSE 和 AES128 可选加密的统一协议封装
- 示例操作：FEC1 原始写入、远程升级准备命令 `0x1901/0x01`、B2C CAN 帧透传、售后模式 `0x2002` 模板

后续新增设备时，可从协议调试台导出当前 Profile，编辑 JSON 后重新导入；也可以复制 `d70tProV2.ts` 作为内置模板。

最小 Profile JSON 示例：

```json
{
  "id": "example-device",
  "name": "Example Device",
  "version": "1.0",
  "services": [
    {
      "id": "main",
      "name": "Main Service",
      "uuid": "0000fee7-0000-1000-8000-00805f9b34fb",
      "characteristics": [
        {
          "id": "writeNotify",
          "name": "Write / Notify",
          "uuid": "0000fec1-0000-1000-8000-00805f9b34fb",
          "properties": ["writeWithoutResponse", "notify"],
          "role": "writeNotify"
        }
      ]
    }
  ],
  "operations": [
    {
      "id": "rawWrite",
      "name": "原始写入",
      "characteristic": "writeNotify",
      "mode": "withoutResponse",
      "encoding": "hex",
      "frame": { "kind": "template", "value": "${payload:hex}" },
      "params": [{ "name": "payload", "label": "Hex 数据", "type": "hex", "default": "00" }]
    }
  ],
  "scenarios": []
}
```

## 版本管理

项目使用 Git 管理源代码。建议提交规范：

- `feat: add ble scan command`
- `fix: handle missing bluetooth adapter`
- `docs: update setup guide`
- `chore: update dependencies`

## 参考来源

本项目后端 BLE 设计参考了 `../ble_config_tool_reference/btleplug` 中的扫描、服务发现、通知订阅示例，以及 `../ble_config_tool_reference/tauri-plugin-blec` 的 Tauri BLE 插件组织思路。
