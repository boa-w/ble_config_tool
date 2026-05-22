import { PlayCircleOutlined, SendOutlined } from '@ant-design/icons';
import { Button, Card, Collapse, Empty, Form, Input, InputNumber, Select, Space, Tag, Typography, message } from 'antd';
import { useMemo, useState } from 'react';
import type { BLECharacteristic, BLEDevice, BleWriteMode, PayloadEncoding } from '../types/ble';
import type { BleProtocolProfile, ProfileOperation, ProfileParam } from '../types/profile';
import { buildOperationPayload, findCharacteristicUuid, getDefaultParams, runScenario } from '../utils/profileRunner';

interface ProtocolWorkbenchProps {
  device?: BLEDevice;
  profile?: BleProtocolProfile;
  onWrite: (deviceId: string, characteristic: BLECharacteristic, value: string, encoding: PayloadEncoding, mode: BleWriteMode) => Promise<void>;
  onSubscribe: (deviceId: string, characteristic: BLECharacteristic) => Promise<void>;
}

export function ProtocolWorkbench({ device, profile, onWrite, onSubscribe }: ProtocolWorkbenchProps) {
  const [runningOperationId, setRunningOperationId] = useState<string>();
  const [runningScenarioId, setRunningScenarioId] = useState<string>();
  const operationDefaults = useMemo(
    () => Object.fromEntries((profile?.operations ?? []).map((operation) => [operation.id, getDefaultParams(operation)])),
    [profile],
  );

  const executeOperation = async (operation: ProfileOperation, params: Record<string, string | number>) => {
    if (!profile) {
      message.warning('请先选择或导入协议配置');
      return;
    }
    if (!device?.connected) {
      message.warning('请先连接 BLE 设备');
      return;
    }
    setRunningOperationId(operation.id);
    try {
      const characteristicUuid = findCharacteristicUuid(profile, operation.characteristic);
      const payload = buildOperationPayload(operation, params);
      await onWrite(
        device.id,
        { uuid: characteristicUuid, serviceUuid: '', properties: ['writeWithoutResponse'], value: null },
        payload,
        operation.encoding,
        operation.mode,
      );
    } catch (error) {
      message.error(String(error));
    } finally {
      setRunningOperationId(undefined);
    }
  };

  const subscribeProfileNotifications = async () => {
    if (!profile) {
      message.warning('请先选择或导入协议配置');
      return;
    }
    if (!device?.connected) {
      message.warning('请先连接 BLE 设备');
      return;
    }
    const notifyCharacteristics = profile.services.flatMap((service) => service.characteristics.filter((item) => item.properties.includes('notify')));
    for (const characteristic of notifyCharacteristics) {
      await onSubscribe(device.id, {
        uuid: characteristic.uuid,
        serviceUuid: '',
        properties: characteristic.properties,
        value: null,
      });
    }
  };

  return (
    <section className="panel protocol-panel">
      <div className="panel-header">
        <div>
          <h2>协议调试台</h2>
          <Typography.Text type="secondary">{profile ? `${profile.name} / ${profile.version}` : '未选择 Profile'}</Typography.Text>
        </div>
        <Space>
          <Tag color="purple">Profile</Tag>
          <Button onClick={subscribeProfileNotifications}>订阅 Profile 通知</Button>
        </Space>
      </div>
      {!profile ? (
        <Empty description="请选择或导入协议配置后构建调试台" />
      ) : !device ? (
        <Empty description="请选择并连接设备后调用协议操作" />
      ) : (
        <Space direction="vertical" className="protocol-stack">
          <Card size="small" title="GATT 映射">
            {profile.services.map((service) => (
              <div key={service.id} className="profile-service">
                <Typography.Text copyable={{ text: service.uuid }} strong>{service.name}</Typography.Text>
                <div className="profile-characteristics">
                  {service.characteristics.map((characteristic) => (
                    <Tag key={characteristic.id} color="blue">
                      {characteristic.name}: {characteristic.uuid}
                    </Tag>
                  ))}
                </div>
              </div>
            ))}
          </Card>
          <Collapse
            items={profile.operations.map((operation) => ({
              key: operation.id,
              label: (
                <Space wrap>
                  <span>{operation.name}</span>
                  <Tag>{operation.characteristic}</Tag>
                  <Tag>{operation.mode}</Tag>
                </Space>
              ),
              children: (
                <OperationForm
                  operation={operation}
                  initialValues={operationDefaults[operation.id]}
                  loading={runningOperationId === operation.id}
                  onRun={(params) => executeOperation(operation, params)}
                />
              ),
            }))}
          />
          <Card size="small" title="调试场景">
            <Space wrap>
              {profile.scenarios.map((scenario) => (
                <Button
                  key={scenario.id}
                  icon={<PlayCircleOutlined />}
                  loading={runningScenarioId === scenario.id}
                  onClick={async () => {
                    setRunningScenarioId(scenario.id);
                    try {
                      await runScenario(profile, scenario, executeOperation);
                      message.success(`场景完成：${scenario.name}`);
                    } catch (error) {
                      message.error(String(error));
                    } finally {
                      setRunningScenarioId(undefined);
                    }
                  }}
                >
                  {scenario.name}
                </Button>
              ))}
            </Space>
          </Card>
        </Space>
      )}
    </section>
  );
}

interface OperationFormProps {
  operation: ProfileOperation;
  initialValues: Record<string, string | number>;
  loading: boolean;
  onRun: (params: Record<string, string | number>) => void;
}

function OperationForm({ operation, initialValues, loading, onRun }: OperationFormProps) {
  return (
    <Form layout="vertical" initialValues={initialValues} onFinish={onRun}>
      <Typography.Paragraph type="secondary">{operation.description}</Typography.Paragraph>
      {(operation.params ?? []).map((param) => (
        <Form.Item key={param.name} name={param.name} label={param.label} extra={param.description}>
          {renderParamInput(param)}
        </Form.Item>
      ))}
      <Form.Item>
        <Button type="primary" htmlType="submit" icon={<SendOutlined />} loading={loading}>
          生成并写入
        </Button>
      </Form.Item>
      <Typography.Text type="secondary">模板：{operation.frame.value}</Typography.Text>
    </Form>
  );
}

function renderParamInput(param: ProfileParam) {
  if (param.type === 'number') {
    return <InputNumber min={param.min} max={param.max} className="full-width" />;
  }
  if (param.type === 'select') {
    return <Select options={param.options} />;
  }
  return <Input placeholder={param.type === 'hex' ? 'Hex，例如 01 02 FF' : undefined} />;
}
