import type { BleProtocolProfile, ProfileOperation, ProfileScenario, ProfileScenarioStep } from '../types/profile';

export function findCharacteristicUuid(profile: BleProtocolProfile, characteristicId: string) {
  for (const service of profile.services) {
    const characteristic = service.characteristics.find((item) => item.id === characteristicId);
    if (characteristic) {
      return characteristic.uuid;
    }
  }
  throw new Error(`Characteristic not found in profile: ${characteristicId}`);
}

export function buildOperationPayload(operation: ProfileOperation, params: Record<string, string | number>) {
  if (operation.frame.kind === 'rawHex') {
    return normalizeHex(operation.frame.value);
  }

  const mergedParams = {
    ...operation.frame.defaults,
    ...Object.fromEntries((operation.params ?? []).map((param) => [param.name, param.default ?? ''])),
    ...params,
  };

  return normalizeHex(operation.frame.value.replace(/\$\{([a-zA-Z0-9_]+)(?::([^}]+))?}/g, (_match, name: string, format?: string) => {
    const value = mergedParams[name];
    if (value === undefined || value === '') {
      throw new Error(`Missing operation parameter: ${name}`);
    }
    return formatValue(value, format ?? 'hex');
  }));
}

export function getDefaultParams(operation: ProfileOperation) {
  return Object.fromEntries((operation.params ?? []).map((param) => [param.name, param.default ?? '']));
}

export async function runScenario(
  profile: BleProtocolProfile,
  scenario: ProfileScenario,
  runOperation: (operation: ProfileOperation, params: Record<string, string | number>) => Promise<void>,
) {
  for (const step of scenario.steps) {
    if (isDelayStep(step)) {
      await delay(step.delayMs);
      continue;
    }
    const operation = profile.operations.find((item) => item.id === step.operation);
    if (!operation) {
      throw new Error(`Scenario operation not found: ${step.operation}`);
    }
    await runOperation(operation, step.params ?? {});
  }
}

function isDelayStep(step: ProfileScenarioStep): step is { delayMs: number } {
  return 'delayMs' in step;
}

function formatValue(value: string | number, format: string) {
  if (format === 'uint8') {
    return byteHex(Number(value));
  }
  if (format === 'uint16le') {
    const number = Number(value);
    return `${byteHex(number & 0xff)} ${byteHex((number >> 8) & 0xff)}`;
  }
  if (format === 'uint16be') {
    const number = Number(value);
    return `${byteHex((number >> 8) & 0xff)} ${byteHex(number & 0xff)}`;
  }
  if (format === 'ascii') {
    return Array.from(String(value)).map((char) => byteHex(char.charCodeAt(0))).join(' ');
  }
  return String(value);
}

function byteHex(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 255) {
    throw new Error(`Value is out of uint8 range: ${value}`);
  }
  return value.toString(16).padStart(2, '0').toUpperCase();
}

function normalizeHex(value: string) {
  const compact = value.replace(/[^a-fA-F0-9]/g, '');
  if (compact.length % 2 !== 0) {
    throw new Error('Hex payload has odd digit count');
  }
  return compact.match(/.{1,2}/g)?.join(' ').toUpperCase() ?? '';
}

function delay(delayMs: number) {
  return new Promise((resolve) => window.setTimeout(resolve, delayMs));
}
