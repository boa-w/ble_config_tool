import type { BleProtocolProfile, ProfileOperation, ProfileParam, ProfileScenarioStep } from '../types/profile';

const writeModes = new Set(['withResponse', 'withoutResponse']);
const encodings = new Set(['hex', 'ascii']);
const frameKinds = new Set(['rawHex', 'template']);
const paramTypes = new Set(['number', 'hex', 'text', 'select']);
const characteristicRoles = new Set(['write', 'read', 'notify', 'writeNotify', 'readNotify']);

export function parseProtocolProfileConfig(text: string): BleProtocolProfile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`配置文件不是有效 JSON：${error instanceof Error ? error.message : String(error)}`);
  }
  return validateProtocolProfile(parsed);
}

export function serializeProtocolProfile(profile: BleProtocolProfile): string {
  return `${JSON.stringify(profile, null, 2)}\n`;
}

export function validateProtocolProfile(value: unknown): BleProtocolProfile {
  const profile = expectObject(value, 'profile');
  const id = expectString(profile.id, 'profile.id');
  const name = expectString(profile.name, 'profile.name');
  const version = expectString(profile.version, 'profile.version');
  const description = optionalString(profile.description, 'profile.description');
  const deviceMatch = validateDeviceMatch(profile.deviceMatch);
  const services = expectArray(profile.services, 'profile.services').map((service, serviceIndex) => validateService(service, serviceIndex));
  const characteristics = new Set(services.flatMap((service) => service.characteristics.map((characteristic) => characteristic.id)));
  const operations = expectArray(profile.operations, 'profile.operations').map((operation, operationIndex) => validateOperation(operation, operationIndex, characteristics));
  const operationIds = new Set(operations.map((operation) => operation.id));
  const scenarios = expectArray(profile.scenarios, 'profile.scenarios').map((scenario, scenarioIndex) => validateScenario(scenario, scenarioIndex, operationIds));

  return {
    id,
    name,
    version,
    ...(description ? { description } : {}),
    ...(deviceMatch ? { deviceMatch } : {}),
    services,
    operations,
    scenarios,
  };
}

function validateDeviceMatch(value: unknown): BleProtocolProfile['deviceMatch'] {
  if (value === undefined) {
    return undefined;
  }
  const deviceMatch = expectObject(value, 'profile.deviceMatch');
  return {
    ...(deviceMatch.namePrefixes === undefined ? {} : { namePrefixes: expectStringArray(deviceMatch.namePrefixes, 'profile.deviceMatch.namePrefixes') }),
    ...(deviceMatch.advertisedServiceUuids === undefined ? {} : { advertisedServiceUuids: expectStringArray(deviceMatch.advertisedServiceUuids, 'profile.deviceMatch.advertisedServiceUuids') }),
  };
}

function validateService(value: unknown, index: number): BleProtocolProfile['services'][number] {
  const path = `profile.services[${index}]`;
  const service = expectObject(value, path);
  return {
    id: expectString(service.id, `${path}.id`),
    name: expectString(service.name, `${path}.name`),
    uuid: expectString(service.uuid, `${path}.uuid`),
    characteristics: expectArray(service.characteristics, `${path}.characteristics`).map((characteristic, characteristicIndex) => validateCharacteristic(characteristic, `${path}.characteristics[${characteristicIndex}]`)),
  };
}

function validateCharacteristic(value: unknown, path: string): BleProtocolProfile['services'][number]['characteristics'][number] {
  const characteristic = expectObject(value, path);
  const role = expectString(characteristic.role, `${path}.role`);
  if (!characteristicRoles.has(role)) {
    throw new Error(`${path}.role 不支持：${role}`);
  }
  return {
    id: expectString(characteristic.id, `${path}.id`),
    name: expectString(characteristic.name, `${path}.name`),
    uuid: expectString(characteristic.uuid, `${path}.uuid`),
    properties: expectStringArray(characteristic.properties, `${path}.properties`),
    role: role as BleProtocolProfile['services'][number]['characteristics'][number]['role'],
  };
}

function validateOperation(value: unknown, index: number, characteristics: Set<string>): ProfileOperation {
  const path = `profile.operations[${index}]`;
  const operation = expectObject(value, path);
  const id = expectString(operation.id, `${path}.id`);
  const characteristic = expectString(operation.characteristic, `${path}.characteristic`);
  const mode = expectString(operation.mode, `${path}.mode`);
  const encoding = expectString(operation.encoding, `${path}.encoding`);
  const frame = expectObject(operation.frame, `${path}.frame`);
  const frameKind = expectString(frame.kind, `${path}.frame.kind`);

  if (!characteristics.has(characteristic)) {
    throw new Error(`${path}.characteristic 引用了不存在的特征：${characteristic}`);
  }
  if (!writeModes.has(mode)) {
    throw new Error(`${path}.mode 不支持：${mode}`);
  }
  if (!encodings.has(encoding)) {
    throw new Error(`${path}.encoding 不支持：${encoding}`);
  }
  if (!frameKinds.has(frameKind)) {
    throw new Error(`${path}.frame.kind 不支持：${frameKind}`);
  }

  return {
    id,
    name: expectString(operation.name, `${path}.name`),
    ...(optionalString(operation.description, `${path}.description`) ? { description: optionalString(operation.description, `${path}.description`) } : {}),
    characteristic,
    mode: mode as ProfileOperation['mode'],
    encoding: encoding as ProfileOperation['encoding'],
    frame: {
      kind: frameKind as ProfileOperation['frame']['kind'],
      value: expectString(frame.value, `${path}.frame.value`),
      ...(optionalString(frame.protocol, `${path}.frame.protocol`) ? { protocol: optionalString(frame.protocol, `${path}.frame.protocol`) as ProfileOperation['frame']['protocol'] } : {}),
      ...(frame.defaults === undefined ? {} : { defaults: validateStringNumberRecord(frame.defaults, `${path}.frame.defaults`) }),
    },
    ...(operation.params === undefined ? {} : { params: expectArray(operation.params, `${path}.params`).map((param, paramIndex) => validateParam(param, `${path}.params[${paramIndex}]`)) }),
    ...(operation.response === undefined ? {} : { response: validateResponse(operation.response, `${path}.response`) }),
  };
}

function validateParam(value: unknown, path: string): ProfileParam {
  const param = expectObject(value, path);
  const type = expectString(param.type, `${path}.type`);
  if (!paramTypes.has(type)) {
    throw new Error(`${path}.type 不支持：${type}`);
  }
  return {
    name: expectString(param.name, `${path}.name`),
    label: expectString(param.label, `${path}.label`),
    type: type as ProfileParam['type'],
    ...(param.default === undefined ? {} : { default: expectStringOrNumber(param.default, `${path}.default`) }),
    ...(param.min === undefined ? {} : { min: expectNumber(param.min, `${path}.min`) }),
    ...(param.max === undefined ? {} : { max: expectNumber(param.max, `${path}.max`) }),
    ...(param.options === undefined ? {} : { options: expectArray(param.options, `${path}.options`).map((option, optionIndex) => validateOption(option, `${path}.options[${optionIndex}]`)) }),
    ...(optionalString(param.description, `${path}.description`) ? { description: optionalString(param.description, `${path}.description`) } : {}),
  };
}

function validateOption(value: unknown, path: string) {
  const option = expectObject(value, path);
  return {
    label: expectString(option.label, `${path}.label`),
    value: expectStringOrNumber(option.value, `${path}.value`),
  };
}

function validateResponse(value: unknown, path: string): ProfileOperation['response'] {
  const response = expectObject(value, path);
  const parser = expectString(response.parser, `${path}.parser`);
  if (parser !== 'hex' && parser !== 'd70t-unified-ea-fe') {
    throw new Error(`${path}.parser 不支持：${parser}`);
  }
  return {
    source: expectString(response.source, `${path}.source`),
    parser,
    ...(optionalString(response.notes, `${path}.notes`) ? { notes: optionalString(response.notes, `${path}.notes`) } : {}),
  };
}

function validateScenario(value: unknown, index: number, operations: Set<string>): BleProtocolProfile['scenarios'][number] {
  const path = `profile.scenarios[${index}]`;
  const scenario = expectObject(value, path);
  return {
    id: expectString(scenario.id, `${path}.id`),
    name: expectString(scenario.name, `${path}.name`),
    ...(optionalString(scenario.description, `${path}.description`) ? { description: optionalString(scenario.description, `${path}.description`) } : {}),
    steps: expectArray(scenario.steps, `${path}.steps`).map((step, stepIndex) => validateScenarioStep(step, `${path}.steps[${stepIndex}]`, operations)),
  };
}

function validateScenarioStep(value: unknown, path: string, operations: Set<string>): ProfileScenarioStep {
  const step = expectObject(value, path);
  if ('delayMs' in step) {
    const delayMs = expectNumber(step.delayMs, `${path}.delayMs`);
    if (delayMs < 0) {
      throw new Error(`${path}.delayMs 不能为负数`);
    }
    return { delayMs };
  }
  const operation = expectString(step.operation, `${path}.operation`);
  if (!operations.has(operation)) {
    throw new Error(`${path}.operation 引用了不存在的操作：${operation}`);
  }
  return {
    operation,
    ...(step.params === undefined ? {} : { params: validateStringNumberRecord(step.params, `${path}.params`) }),
  };
}

function expectObject(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${path} 必须是对象`);
  }
  return value as Record<string, unknown>;
}

function expectArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`${path} 必须是数组`);
  }
  return value;
}

function expectString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${path} 必须是非空字符串`);
  }
  return value;
}

function optionalString(value: unknown, path: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error(`${path} 必须是字符串`);
  }
  return value;
}

function expectNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${path} 必须是数字`);
  }
  return value;
}

function expectStringOrNumber(value: unknown, path: string): string | number {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new Error(`${path} 必须是字符串或数字`);
  }
  return value;
}

function expectStringArray(value: unknown, path: string): string[] {
  return expectArray(value, path).map((item, index) => expectString(item, `${path}[${index}]`));
}

function validateStringNumberRecord(value: unknown, path: string): Record<string, string | number> {
  const record = expectObject(value, path);
  return Object.fromEntries(Object.entries(record).map(([key, item]) => [key, expectStringOrNumber(item, `${path}.${key}`)]));
}
