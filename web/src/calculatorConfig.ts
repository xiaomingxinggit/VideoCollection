import { normalizeEditorMarker, SPEND_BANDS, type EditorMapping } from './domain.ts';

export interface CalculatorConfig {
  editorMappings: readonly EditorMapping[];
  spendTargets: readonly number[];
  spendThresholds?: readonly number[];
}

type EditorField = 'name' | 'markers' | 'titleNames';

export interface CalculatorConfigIssue {
  message: string;
  field?:
    | { section: 'mappings'; index: number; key: EditorField }
    | { section: 'targets'; index: number; key?: 'target' | 'threshold' };
}

const storageKey = 'video-collection:calculator-config:v1';
const reservedEditorIds = new Set(['未分类', '合计', '⁃ ⩊ ⁃', '๑>ᴗO๑']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonemptyText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isAliasList(value: unknown): value is string[] {
  return Array.isArray(value) && Array.from(value).every(isNonemptyText);
}

function mappingIssue(index: number, key: EditorField, message: string): CalculatorConfigIssue {
  return { message, field: { section: 'mappings', index, key } };
}

export function validateCalculatorConfig(config: unknown): CalculatorConfigIssue | null {
  if (!isRecord(config) || !Array.isArray(config.editorMappings)) return { message: '拍剪人配置无效。' };
  if (!Array.isArray(config.spendTargets) || config.spendTargets.length !== SPEND_BANDS.length) {
    return { message: `请为 ${SPEND_BANDS.length} 个消耗档位分别填写非负整数。` };
  }
  const targetIndex = config.spendTargets.findIndex(target => !Number.isSafeInteger(target) || target < 0);
  if (targetIndex !== -1) {
    return {
      message: `请为「${SPEND_BANDS[targetIndex].label}」档位填写非负整数。`,
      field: { section: 'targets', index: targetIndex },
    };
  }
  if (config.spendThresholds !== undefined) {
    if (!Array.isArray(config.spendThresholds) || config.spendThresholds.length !== SPEND_BANDS.length) {
      return { message: `请为 ${SPEND_BANDS.length} 个消耗档位分别填写递增的正整数门槛。` };
    }
    for (const [index, threshold] of config.spendThresholds.entries()) {
      if (!Number.isSafeInteger(threshold) || threshold <= 0) {
        return {
          message: `第 ${index + 1} 档消耗门槛请填写大于 0 的整数。`,
          field: { section: 'targets', index, key: 'threshold' },
        };
      }
      if (index > 0 && threshold <= config.spendThresholds[index - 1]) {
        return {
          message: `第 ${index + 1} 档消耗门槛必须大于上一档（>${config.spendThresholds[index - 1]}）。`,
          field: { section: 'targets', index, key: 'threshold' },
        };
      }
    }
  }

  const ids = new Set<string>();
  const names = new Set<string>();
  const markerOwners = new Map<string, string>();
  const titleNameOwners = new Map<string, string>();
  for (const [index, editor] of config.editorMappings.entries()) {
    if (!isRecord(editor) || !isNonemptyText(editor.name)) {
      return mappingIssue(index, 'name', `请填写第 ${index + 1} 位拍剪人的姓名。`);
    }
    const name = editor.name.trim();
    if (!isNonemptyText(editor.id) || ids.has(editor.id.trim()) || reservedEditorIds.has(editor.id.trim())) {
      return mappingIssue(index, 'name', `拍剪人「${name}」的标识无效或重复。`);
    }
    if (names.has(name)) return mappingIssue(index, 'name', `拍剪人「${name}」的姓名重复。`);
    if (!isAliasList(editor.markers)) return mappingIssue(index, 'markers', `请检查「${name}」的颜文字。`);
    if (!isAliasList(editor.titleNames)) return mappingIssue(index, 'titleNames', `请检查「${name}」的标题姓名。`);
    if (!(editor.markers.length || editor.titleNames.length)) {
      return mappingIssue(index, 'markers', `请为「${name}」配置至少一个颜文字或标题姓名。`);
    }

    ids.add(editor.id.trim());
    names.add(name);
    const aliasTypes = [
      { field: 'markers', label: '颜文字', aliases: editor.markers, owners: markerOwners, normalize: normalizeEditorMarker },
      { field: 'titleNames', label: '标题姓名', aliases: editor.titleNames, owners: titleNameOwners, normalize: (alias: string) => alias.trim() },
    ] as const;
    for (const { field, label, aliases, owners, normalize } of aliasTypes) {
      for (const alias of aliases) {
        const key = normalize(alias);
        if (field === 'markers' && /⁃\s*⩊\s*⁃|๑>ᴗO๑/.test(key)) {
          return mappingIssue(index, field, `「${alias.trim()}」属于固定排除的颜文字。`);
        }
        const owner = owners.get(key);
        if (owner && owner !== name) {
          return mappingIssue(index, field, `${label}「${alias.trim()}」同时分配给了「${owner}」和「${name}」。`);
        }
        owners.set(key, name);
      }
    }
  }
  return null;
}

function copyConfig(config: CalculatorConfig): CalculatorConfig {
  return {
    editorMappings: config.editorMappings.map(({ id, name, markers, titleNames }) => ({
      id: id.trim(), name: name.trim(), markers: markers.map(alias => alias.trim()),
      titleNames: titleNames.map(alias => alias.trim()),
    })),
    spendTargets: [...config.spendTargets],
    ...(config.spendThresholds !== undefined ? { spendThresholds: [...config.spendThresholds] } : {}),
  };
}

export function loadCalculatorConfig(defaults: CalculatorConfig, storage?: Pick<Storage, 'getItem'>): CalculatorConfig {
  try {
    const raw = (storage ?? globalThis.localStorage).getItem(storageKey);
    if (raw !== null) {
      const config: CalculatorConfig = JSON.parse(raw);
      if (validateCalculatorConfig(config) === null) return copyConfig(config);
    }
  } catch {
    // Settings remain usable when local storage is unavailable or corrupted.
  }
  return copyConfig(defaults);
}

export function saveCalculatorConfig(config: CalculatorConfig, storage?: Pick<Storage, 'setItem'>): void {
  const issue = validateCalculatorConfig(config);
  if (issue !== null) throw new Error(issue.message);
  (storage ?? globalThis.localStorage).setItem(storageKey, JSON.stringify(copyConfig(config)));
}
