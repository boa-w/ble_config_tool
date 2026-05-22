import type { BleProtocolProfile } from '../types/profile';

export const d70tProV2Profile: BleProtocolProfile = {
  id: 'd70t-pro-mcu-v2',
  name: 'D70T-2-Pro MCU',
  version: '2.1',
  description: '从 D70T-2-Pro MCU 工程抽取的 BLE GATT 与应用层协议草案。服务 UUID 0xFEE7，写/通知特征 0xFEC1，读/通知特征 0xFEC2。',
  deviceMatch: {
    namePrefixes: ['D70T', 'NZ_BLE', 'NS_BLE', 'NZ DEVICE'],
    advertisedServiceUuids: ['0000fee7-0000-1000-8000-00805f9b34fb'],
  },
  services: [
    {
      id: 'ukeyService',
      name: 'UKey BLE Service',
      uuid: '0000fee7-0000-1000-8000-00805f9b34fb',
      characteristics: [
        {
          id: 'writeNotify',
          name: 'App Write / Device Notify',
          uuid: '0000fec1-0000-1000-8000-00805f9b34fb',
          properties: ['writeWithoutResponse', 'notify'],
          role: 'writeNotify',
        },
        {
          id: 'readNotify',
          name: 'App Read / Device Notify',
          uuid: '0000fec2-0000-1000-8000-00805f9b34fb',
          properties: ['read', 'notify'],
          role: 'readNotify',
        },
      ],
    },
  ],
  operations: [
    {
      id: 'rawWriteFec1',
      name: 'FEC1 原始 Hex 写入',
      description: '直接向 FEC1 写入 Hex 数据，适合验证底层 GATT 通道。',
      characteristic: 'writeNotify',
      mode: 'withoutResponse',
      encoding: 'hex',
      params: [
        {
          name: 'payload',
          label: 'Hex 数据',
          type: 'hex',
          default: '00',
          description: '支持空格分隔，例如 01 02 FF。',
        },
      ],
      frame: {
        kind: 'template',
        value: '${payload:hex}',
      },
      response: {
        source: 'writeNotify',
        parser: 'hex',
      },
    },
    {
      id: 'b2cEnterUpgradeMode',
      name: '进入远程升级准备命令 0x1901/0x01',
      description: '对应 Application_RemoteBurn 的 ProtocolUpdate_01_UpdateDown 结构，字段按 MCU 小端结构体布局。',
      characteristic: 'writeNotify',
      mode: 'withoutResponse',
      encoding: 'hex',
      params: [
        { name: 'updateDeviceId', label: '升级设备 ID', type: 'number', default: 0, min: 0, max: 65535 },
        { name: 'orderVersion', label: '协议版本', type: 'number', default: 1, min: 0, max: 65535 },
        { name: 'totalLength', label: '固件总长度低 16 位', type: 'number', default: 0, min: 0, max: 65535 },
        { name: 'version', label: '目标版本', type: 'number', default: 0, min: 0, max: 65535 },
      ],
      frame: {
        kind: 'template',
        value: '01 19 01 ${updateDeviceId:uint16le} ${orderVersion:uint16le} ${totalLength:uint16le} 00 00 ${version:uint16le}',
      },
      response: {
        source: 'writeNotify',
        parser: 'hex',
        notes: '设备响应 ProtocolUpdate_01_UpdateUp：response, funcodecmd=0x1901, order, currentStatic, updateDeviceID, currentVersion, breakpoint。',
      },
    },
    {
      id: 'b2cCanFrameWrite',
      name: 'B2C CAN 帧透传写入',
      description: '向 BLE 写入 14 字节 B2C 帧；MCU 侧会按 Application_B2C_RevDeviceDataHandle 解析。',
      characteristic: 'writeNotify',
      mode: 'withoutResponse',
      encoding: 'hex',
      params: [
        { name: 'frame', label: '14 字节帧', type: 'hex', default: '00 00 00 00 00 00 00 00 00 00 00 00 00 00' },
      ],
      frame: {
        kind: 'template',
        value: '${frame:hex}',
      },
      response: {
        source: 'writeNotify',
        parser: 'hex',
      },
    },
    {
      id: 'enableAfterSaleMode',
      name: '售后模式开关 0x2002',
      description: '构造 Application_B2C 中识别的 0x640 / 0x2F / 0x2002 / index=99 帧模板，最后 1 字节异或需按实际帧补齐。',
      characteristic: 'writeNotify',
      mode: 'withoutResponse',
      encoding: 'hex',
      params: [
        {
          name: 'enabled',
          label: '售后模式',
          type: 'select',
          default: 1,
          options: [
            { label: '关闭', value: 0 },
            { label: '开启', value: 1 },
          ],
        },
        { name: 'xor', label: '末尾 XOR', type: 'hex', default: '00' },
      ],
      frame: {
        kind: 'template',
        value: '00 00 00 06 40 2F 02 20 63 ${enabled:uint8} 55 AA 00 ${xor:hex}',
      },
      response: {
        source: 'writeNotify',
        parser: 'hex',
      },
    },
  ],
  scenarios: [
    {
      id: 'basicGattSmokeTest',
      name: 'GATT 通道冒烟测试',
      description: '订阅通知后发送一条原始数据，用于确认 App 与设备 BLE 通道连通。',
      steps: [
        { operation: 'rawWriteFec1', params: { payload: '00' } },
        { delayMs: 300 },
      ],
    },
    {
      id: 'afterSaleModeOnOff',
      name: '售后模式开关流程',
      description: '按模板打开再关闭售后模式；XOR 字节需要按实际帧校验规则填写。',
      steps: [
        { operation: 'enableAfterSaleMode', params: { enabled: 1, xor: '00' } },
        { delayMs: 1000 },
        { operation: 'enableAfterSaleMode', params: { enabled: 0, xor: '00' } },
      ],
    },
  ],
};
