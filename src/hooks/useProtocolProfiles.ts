import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { message } from 'antd';
import { useMemo, useState } from 'react';
import { d70tProV2Profile } from '../profiles/d70tProV2';
import type { BleProtocolProfile } from '../types/profile';
import { parseProtocolProfileConfig, serializeProtocolProfile, validateProtocolProfile } from '../utils/profileConfig';

export interface ProfileEntry {
  entryId: string;
  source: 'builtIn' | 'imported';
  fileName?: string;
  importedAt?: string;
  profile: BleProtocolProfile;
}

const builtInProfiles: ProfileEntry[] = [
  {
    entryId: `builtIn:${d70tProV2Profile.id}`,
    source: 'builtIn',
    profile: validateProtocolProfile(d70tProV2Profile),
  },
];

export function useProtocolProfiles() {
  const [profiles, setProfiles] = useState<ProfileEntry[]>(builtInProfiles);
  const [selectedProfileEntryId, setSelectedProfileEntryId] = useState(builtInProfiles[0]?.entryId);

  const selectedProfileEntry = useMemo(
    () => profiles.find((entry) => entry.entryId === selectedProfileEntryId) ?? profiles[0],
    [profiles, selectedProfileEntryId],
  );

  const importProfile = async () => {
    try {
      const path = await open({
        multiple: false,
        filters: [{ name: 'BLE Profile JSON', extensions: ['json'] }],
      });
      if (!path || Array.isArray(path)) {
        return;
      }
      const content = await readTextFile(path);
      const profile = parseProtocolProfileConfig(content);
      const entry: ProfileEntry = {
        entryId: `imported:${profile.id}:${Date.now()}`,
        source: 'imported',
        fileName: fileNameFromPath(path),
        importedAt: new Date().toISOString(),
        profile,
      };
      setProfiles((current) => [...current, entry]);
      setSelectedProfileEntryId(entry.entryId);
      message.success(`已导入配置：${profile.name}`);
    } catch (error) {
      message.error(String(error));
    }
  };

  const exportSelectedProfile = async () => {
    if (!selectedProfileEntry) {
      message.warning('没有可导出的协议配置');
      return;
    }
    try {
      const profile = selectedProfileEntry.profile;
      const path = await save({
        defaultPath: `${sanitizeFileName(profile.id)}-${sanitizeFileName(profile.version)}.json`,
        filters: [{ name: 'BLE Profile JSON', extensions: ['json'] }],
      });
      if (!path) {
        return;
      }
      await writeTextFile(path, serializeProtocolProfile(profile));
      message.success(`已导出配置：${profile.name}`);
    } catch (error) {
      message.error(String(error));
    }
  };

  return {
    profiles,
    selectedProfileEntryId,
    selectedProfileEntry,
    selectedProfile: selectedProfileEntry?.profile,
    setSelectedProfileEntryId,
    importProfile,
    exportSelectedProfile,
  };
}

function fileNameFromPath(path: string) {
  return path.split(/[\\/]/).pop() || path;
}

function sanitizeFileName(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'profile';
}
