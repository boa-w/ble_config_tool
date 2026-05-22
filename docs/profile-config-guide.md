# BLE Profile 配置文件构建说明

协议调试台通过 JSON Profile 配置文件动态构建 BLE 调试界面。配置文件描述设备匹配规则、GATT 服务和特征、可调用操作、参数表单、响应来源和可复用调试场景。

## 1. 配置文件整体结构

```json
{
  "id": "example-device",
  "name": "Example Device",
  "version": "1.0.0",
  "description": "设备协议说明",
  "deviceMatch": {
    "namePrefixes": ["EXAMPLE"],
    "advertisedServiceUuids": ["0000fee7-0000-1000-8000-00805f9b34fb"]
  },
  "services": [],
  "operations": [],
  "scenarios": []
}
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | Profile 唯一标识，建议使用小写短横线命名。 |
| `name` | 是 | 显示名称。 |
| `version` | 是 | 配置版本，不要求和固件版本一致。 |
| `description` | 否 | 协议说明，会显示在协议调试台。 |
| `deviceMatch` | 否 | 设备匹配提示规则，当前用于说明和后续自动匹配扩展。 |
| `services` | 是 | GATT 服务和特征定义。 |
| `operations` | 是 | 可视化操作命令定义。 |
| `scenarios` | 是 | 调试场景步骤定义，可为空数组。 |

## 2. 设备匹配 deviceMatch

```json
"deviceMatch": {
  "namePrefixes": ["D70T", "NS_BLE"],
  "advertisedServiceUuids": ["0000fee7-0000-1000-8000-00805f9b34fb"]
}
```

| 字段 | 说明 |
| --- | --- |
| `namePrefixes` | 设备广播名称前缀。 |
| `advertisedServiceUuids` | 广播中出现的服务 UUID。 |

当前版本不会强制按这些规则过滤设备，但建议完整填写，便于后续自动推荐 Profile。

## 3. GATT 服务 services

```json
"services": [
  {
    "id": "mainService",
    "name": "Main BLE Service",
    "uuid": "0000fee7-0000-1000-8000-00805f9b34fb",
    "characteristics": []
  }
]
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 服务逻辑 ID，供配置内部引用。 |
| `name` | 是 | UI 显示名称。 |
| `uuid` | 是 | 标准 128-bit UUID。16-bit UUID 需要展开为 Bluetooth Base UUID。 |
| `characteristics` | 是 | 特征列表。 |

16-bit UUID 展开规则：

```text
0xFEE7 -> 0000fee7-0000-1000-8000-00805f9b34fb
0xFEC1 -> 0000fec1-0000-1000-8000-00805f9b34fb
```

## 4. GATT 特征 characteristics

```json
"characteristics": [
  {
    "id": "writeNotify",
    "name": "Write / Notify",
    "uuid": "0000fec1-0000-1000-8000-00805f9b34fb",
    "properties": ["writeWithoutResponse", "notify"],
    "role": "writeNotify"
  }
]
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 特征逻辑 ID，operation 通过它引用特征。 |
| `name` | 是 | UI 显示名称。 |
| `uuid` | 是 | 特征 UUID。 |
| `properties` | 是 | 特征属性。 |
| `role` | 是 | 工具侧角色标记。 |

支持的 `properties` 常用值：

- `read`
- `write`
- `writeWithoutResponse`
- `notify`
- `indicate`

支持的 `role`：

| role | 说明 |
| --- | --- |
| `write` | 主要用于写入。 |
| `read` | 主要用于读取。 |
| `notify` | 主要用于通知。 |
| `writeNotify` | 同一特征既用于写入又用于通知。 |
| `readNotify` | 同一特征既用于读取又用于通知。 |

## 5. 操作 operations

operation 定义协议调试台中的一个可点击/可填写的操作。

```json
"operations": [
  {
    "id": "rawWrite",
    "name": "原始写入",
    "description": "向 writeNotify 特征写入原始 Hex 数据。",
    "characteristic": "writeNotify",
    "mode": "withoutResponse",
    "encoding": "hex",
    "frame": {
      "kind": "template",
      "value": "${payload:hex}"
    },
    "params": [
      {
        "name": "payload",
        "label": "Hex 数据",
        "type": "hex",
        "default": "01 02 FF"
      }
    ],
    "response": {
      "source": "writeNotify",
      "parser": "hex"
    }
  }
]
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 操作唯一 ID，scenario 通过它引用操作。 |
| `name` | 是 | UI 显示名称。 |
| `description` | 否 | 操作说明。 |
| `characteristic` | 是 | 目标特征 ID，必须存在于 `services[].characteristics[].id`。 |
| `mode` | 是 | 写入模式。 |
| `encoding` | 是 | 传给 BLE 后端的编码。 |
| `frame` | 是 | 数据帧模板。 |
| `params` | 否 | 参数表单定义。 |
| `response` | 否 | 响应来源和解析提示。 |

### 5.1 写入模式 mode

| mode | 说明 |
| --- | --- |
| `withResponse` | BLE Write Request，有响应。 |
| `withoutResponse` | BLE Write Command，无响应。 |

### 5.2 编码 encoding

| encoding | 说明 |
| --- | --- |
| `hex` | `frame` 生成 Hex 字符串，例如 `01 02 FF`。 |
| `ascii` | 将输入按 ASCII 文本写入。多数二进制协议使用 `hex`。 |

### 5.3 帧 frame

#### rawHex

固定 Hex 帧：

```json
"frame": {
  "kind": "rawHex",
  "value": "AA 55 01 00 FE"
}
```

#### template

带参数模板：

```json
"frame": {
  "kind": "template",
  "value": "AA 55 ${command:uint8} ${value:uint16le} FE"
}
```

模板占位符格式：

```text
${参数名:格式}
```

支持格式：

| 格式 | 说明 | 示例输入 | 输出 |
| --- | --- | --- | --- |
| `hex` | 原样按 Hex 片段插入并规范化 | `01 ff` | `01 FF` |
| `uint8` | 1 字节无符号整数 | `15` | `0F` |
| `uint16le` | 2 字节小端无符号整数 | `4660` | `34 12` |
| `uint16be` | 2 字节大端无符号整数 | `4660` | `12 34` |
| `ascii` | 文本转 ASCII Hex | `OK` | `4F 4B` |

## 6. 参数 params

```json
"params": [
  {
    "name": "speed",
    "label": "速度",
    "type": "number",
    "default": 50,
    "min": 0,
    "max": 100,
    "description": "范围 0-100"
  }
]
```

支持参数类型：

| type | UI 控件 | 说明 |
| --- | --- | --- |
| `number` | 数字输入框 | 支持 `min` / `max`。 |
| `hex` | 文本输入框 | 输入 Hex 片段。 |
| `text` | 文本输入框 | 普通文本。 |
| `select` | 下拉框 | 需要配置 `options`。 |

select 示例：

```json
{
  "name": "enabled",
  "label": "启用",
  "type": "select",
  "default": 1,
  "options": [
    { "label": "关闭", "value": 0 },
    { "label": "开启", "value": 1 }
  ]
}
```

## 7. 响应 response

```json
"response": {
  "source": "writeNotify",
  "parser": "hex",
  "notes": "响应会从通知面板显示。"
}
```

| 字段 | 说明 |
| --- | --- |
| `source` | 响应/通知来源特征 ID。 |
| `parser` | 解析器标识。 |
| `notes` | 响应说明。 |

当前支持 parser：

- `hex`：按 Hex/ASCII 在通知面板显示。
- `d70t-unified-ea-fe`：预留给 D70T 统一协议帧解析说明。

## 8. 场景 scenarios

scenario 是一组顺序执行的操作和延时。

```json
"scenarios": [
  {
    "id": "smokeTest",
    "name": "冒烟测试",
    "description": "发送两条命令并等待响应。",
    "steps": [
      { "operation": "rawWrite", "params": { "payload": "01" } },
      { "delayMs": 300 },
      { "operation": "rawWrite", "params": { "payload": "02" } }
    ]
  }
]
```

step 类型：

| step | 说明 |
| --- | --- |
| `{ "operation": "rawWrite", "params": {...} }` | 执行某个 operation。 |
| `{ "delayMs": 300 }` | 等待指定毫秒。 |

导入时会校验 scenario 引用的 operation 是否存在。

## 9. 完整示例

```json
{
  "id": "simple-uart-device",
  "name": "Simple UART Device",
  "version": "1.0.0",
  "description": "一个基于 Write/Notify 特征的 UART 风格 BLE 设备。",
  "deviceMatch": {
    "namePrefixes": ["UART"],
    "advertisedServiceUuids": ["0000fff0-0000-1000-8000-00805f9b34fb"]
  },
  "services": [
    {
      "id": "uartService",
      "name": "UART Service",
      "uuid": "0000fff0-0000-1000-8000-00805f9b34fb",
      "characteristics": [
        {
          "id": "tx",
          "name": "TX Write",
          "uuid": "0000fff1-0000-1000-8000-00805f9b34fb",
          "properties": ["writeWithoutResponse"],
          "role": "write"
        },
        {
          "id": "rx",
          "name": "RX Notify",
          "uuid": "0000fff2-0000-1000-8000-00805f9b34fb",
          "properties": ["notify"],
          "role": "notify"
        }
      ]
    }
  ],
  "operations": [
    {
      "id": "sendCommand",
      "name": "发送命令",
      "description": "构造 AA55 帧并发送命令字和参数。",
      "characteristic": "tx",
      "mode": "withoutResponse",
      "encoding": "hex",
      "frame": {
        "kind": "template",
        "value": "AA 55 ${command:uint8} ${payload:hex}"
      },
      "params": [
        { "name": "command", "label": "命令字", "type": "number", "default": 1, "min": 0, "max": 255 },
        { "name": "payload", "label": "Payload", "type": "hex", "default": "00" }
      ],
      "response": {
        "source": "rx",
        "parser": "hex"
      }
    }
  ],
  "scenarios": [
    {
      "id": "basicFlow",
      "name": "基础流程",
      "steps": [
        { "operation": "sendCommand", "params": { "command": 1, "payload": "00" } },
        { "delayMs": 500 },
        { "operation": "sendCommand", "params": { "command": 2, "payload": "01 02" } }
      ]
    }
  ]
}
```

## 10. 从嵌入式源码抽取配置的步骤

1. 找 BLE 服务 UUID 和特征 UUID。
2. 确认每个特征的属性：read/write/writeWithoutResponse/notify/indicate。
3. 找 App 下发数据入口，确认写入特征。
4. 找设备上报入口，确认 notify/indicate 特征。
5. 找应用层协议帧：帧头、长度、命令字、payload、校验、帧尾。
6. 把每个常用命令抽象成 operation。
7. 把命令参数抽象成 params。
8. 把常用调试流程抽象成 scenarios。
9. 导入配置，先用 raw write 验证通道，再逐步完善参数化 operation。

## 11. 常见导入错误

| 错误 | 处理 |
| --- | --- |
| `profile.id 必须是非空字符串` | 补齐顶层 `id`。 |
| `operation.characteristic 引用了不存在的特征` | 检查 operation 的 `characteristic` 是否等于某个 characteristic 的 `id`。 |
| `scenario.operation 引用了不存在的操作` | 检查 scenario step 中的 operation ID。 |
| `frame.kind 不支持` | 只能使用 `rawHex` 或 `template`。 |
| `params[].type 不支持` | 只能使用 `number`、`hex`、`text`、`select`。 |
