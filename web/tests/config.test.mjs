import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCalculatorConfig, saveCalculatorConfig, validateCalculatorConfig } from '../src/calculatorConfig.ts';
import { DEFAULT_EDITOR_MAPPINGS, SPEND_BANDS } from '../src/domain.ts';

const storageKey = 'video-collection:calculator-config:v1';
const defaults = {
  editorMappings: DEFAULT_EDITOR_MAPPINGS,
  spendTargets: SPEND_BANDS.map(band => band.target),
};
const config = {
  editorMappings: [
    { id: 'one', name: '拍剪甲', markers: ['<3', '< 3'], titleNames: [] },
    { id: 'two', name: '拍剪乙', markers: [], titleNames: ['姓名乙'] },
  ],
  spendTargets: [0, 1, 2, 3, 4, 5],
};

function memoryStorage(items = []) {
  const values = new Map(items);
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('loads defaults for missing, corrupted, or inaccessible settings', () => {
  assert.equal(validateCalculatorConfig(defaults), null);
  assert.deepEqual(loadCalculatorConfig(defaults, memoryStorage()), defaults);
  for (const stored of ['{', 'null', JSON.stringify({ ...config, spendTargets: [1] })]) {
    assert.deepEqual(loadCalculatorConfig(defaults, memoryStorage([[storageKey, stored]])), defaults);
  }
  assert.deepEqual(loadCalculatorConfig(defaults, { getItem() { throw Error('unavailable'); } }), defaults);
});

test('saves and reloads an independent settings document including zero targets and no editors', () => {
  const storage = memoryStorage([['video-collection-theme', 'dark'], ['unrelated-cache', 'retained']]);
  const padded = structuredClone(config);
  padded.editorMappings[0].name = ' 拍剪甲 ';
  padded.editorMappings[0].markers[0] = ' <3 ';
  saveCalculatorConfig(padded, storage);
  assert.deepEqual(loadCalculatorConfig(defaults, storage), config);
  assert.deepEqual(JSON.parse(storage.getItem(storageKey)), config);
  assert.equal(storage.getItem('video-collection-theme'), 'dark');
  assert.equal(storage.getItem('unrelated-cache'), 'retained');

  const emptyMappings = { ...config, editorMappings: [] };
  saveCalculatorConfig(emptyMappings, storage);
  assert.deepEqual(loadCalculatorConfig(defaults, storage), emptyMappings);
});

test('validates editor identities, aliases, and exactly six nonnegative integer targets', () => {
  assert.equal(validateCalculatorConfig(config), null);
  const [first, second] = config.editorMappings;
  const mappingCases = [
    [[{ ...first, name: ' ' }], 0, 'name'],
    [[{ ...first, titleNames: null }], 0, 'titleNames'],
    [[{ ...first, markers: [' '] }], 0, 'markers'],
    [[{ ...first, markers: [], titleNames: [] }], 0, 'markers'],
    [[{ ...first, id: '未分类' }], 0, 'name'],
    [[{ ...first, markers: ['⁃⩊⁃'] }], 0, 'markers'],
    [[first, { ...second, id: ' one ' }], 1, 'name'],
    [[first, { ...second, name: '拍剪甲' }], 1, 'name'],
    [[first, { ...second, markers: ['<   3'] }], 1, 'markers'],
    [[second, { ...first, titleNames: [' 姓名乙 '] }], 1, 'titleNames'],
  ];
  for (const [editorMappings, index, key] of mappingCases) {
    const issue = validateCalculatorConfig({ ...config, editorMappings });
    assert.ok(issue.message);
    assert.deepEqual(issue.field, { section: 'mappings', index, key });
  }
  for (const invalidTarget of [-1, 1.5, '1', null, undefined, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    const spendTargets = [0, 1, invalidTarget, 3, 4, -1];
    const issue = validateCalculatorConfig({ ...config, spendTargets });
    assert.match(issue.message, /非负整数/);
    assert.deepEqual(issue.field, { section: 'targets', index: 2 });
  }
  const invalidShape = validateCalculatorConfig({ ...config, spendTargets: [0, 1, 2, 3, 4] });
  assert.match(invalidShape.message, /非负整数/);
  assert.equal(invalidShape.field, undefined);
  assert.equal(validateCalculatorConfig({
    ...config, editorMappings: [first, { ...second, titleNames: ['<3'] }],
  }), null);
});

test('rejects invalid updates before writing and surfaces write failures', () => {
  const storage = memoryStorage([[storageKey, JSON.stringify(config)]]);
  assert.throws(() => saveCalculatorConfig({ ...config, spendTargets: [] }, storage), /非负整数/);
  assert.deepEqual(loadCalculatorConfig(defaults, storage), config);
  assert.throws(() => saveCalculatorConfig(config, { setItem() { throw Error('storage quota'); } }), /storage quota/);
});

test('validates and persists strictly increasing spendThresholds', () => {
  const storage = memoryStorage();
  const custom = { ...config, spendThresholds: [500, 1500, 4000, 8000, 15000, 30000] };
  saveCalculatorConfig(custom, storage);
  assert.deepEqual(loadCalculatorConfig(defaults, storage).spendThresholds, custom.spendThresholds);

  const nonIncreasing = validateCalculatorConfig({ ...config, spendThresholds: [1000, 1000, 5000, 10000, 20000, 50000] });
  assert.deepEqual(nonIncreasing?.field, { section: 'targets', index: 1, key: 'threshold' });
  const nonPositive = validateCalculatorConfig({ ...config, spendThresholds: [0, 2000, 5000, 10000, 20000, 50000] });
  assert.deepEqual(nonPositive?.field, { section: 'targets', index: 0, key: 'threshold' });
});
