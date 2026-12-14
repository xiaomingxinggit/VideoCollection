import React, { Activity, useEffect, useRef, useState } from 'react';
import { ConnectionSettings } from './CollectionPanel';
import { DEFAULT_SPEND_THRESHOLDS, formatSpendThreshold, type EditorMapping } from './domain';
import { saveCalculatorConfig, validateCalculatorConfig, type CalculatorConfig, type CalculatorConfigIssue } from './calculatorConfig';

type MappingDraft = { id: string; name: string; markers: string[]; titleNames: string[] };

const mappingDrafts = (mappings: readonly EditorMapping[]): MappingDraft[] => mappings.map(mapping => ({
  id: mapping.id,
  name: mapping.name,
  markers: [...mapping.markers],
  titleNames: [...mapping.titleNames],
}));

const targetNumber = (value: string) => value.trim() ? Number(value) : NaN;

function TagInput({
  tags,
  label,
  placeholder,
  invalid,
  describedBy,
  onChange,
}: {
  tags: string[];
  label: string;
  placeholder: string;
  invalid?: boolean;
  describedBy?: string;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  function commit(raw: string) {
    const items = raw.split('\n').map(item => item.trim()).filter(Boolean);
    if (items.length) onChange([...tags, ...items]);
    setDraft('');
  }

  return (
    <div
      className="tag-box"
      aria-invalid={invalid || undefined}
      onClick={() => inputRef.current?.focus()}
    >
      {tags.map((tag, idx) => (
        <span className="tag-chip" key={`${tag}-${idx}`}>
          <span>{tag}</span>
          <button
            type="button"
            aria-label={`移除 ${tag}`}
            onClick={event => {
              event.stopPropagation();
              onChange(tags.filter((_, i) => i !== idx));
            }}
          >
            ×
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        type="text"
        className="tag-input"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        spellCheck={false}
        placeholder={tags.length ? '' : placeholder}
        value={draft}
        onChange={event => setDraft(event.target.value)}
        onBlur={() => { if (draft.trim()) commit(draft); }}
        onPaste={event => {
          const text = event.clipboardData.getData('text');
          if (text.includes('\n')) {
            event.preventDefault();
            commit(draft ? `${draft}\n${text}` : text);
          }
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            if (draft.trim()) commit(draft);
          } else if (event.key === 'Backspace' && !draft && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
      />
    </div>
  );
}

export function CalculatorSettings({ config, defaults, onSave, onCancel }: {
  config: CalculatorConfig;
  defaults: CalculatorConfig;
  onSave: (config: CalculatorConfig) => void;
  onCancel: () => void;
}) {
  const [section, setSection] = useState<'mappings' | 'targets' | 'connection'>('mappings');
  const [mappings, setMappings] = useState(() => mappingDrafts(config.editorMappings));
  const [targets, setTargets] = useState(() => config.spendTargets.map(String));
  const [thresholds, setThresholds] = useState(() => (config.spendThresholds ?? DEFAULT_SPEND_THRESHOLDS).map(String));
  const [error, setError] = useState<CalculatorConfigIssue | null>(null);
  const focusNewMapping = useRef<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (error?.field) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error, section]);

  function invalidMappingField(index: number, key: 'name' | 'markers' | 'titleNames') {
    const field = error?.field;
    return field?.section === 'mappings' && field.index === index && field.key === key;
  }

  function editMapping<K extends 'name' | 'markers' | 'titleNames'>(id: string, field: K, value: MappingDraft[K]) {
    setMappings(previous => previous.map(mapping => mapping.id === id ? { ...mapping, [field]: value } : mapping));
    setError(null);
  }

  function addMapping() {
    const id = crypto.randomUUID();
    focusNewMapping.current = id;
    setMappings(previous => [{ id, name: '', markers: [], titleNames: [] }, ...previous]);
    setError(null);
  }

  function removeMapping(id: string) {
    addButton.current?.focus();
    setMappings(previous => previous.filter(mapping => mapping.id !== id));
    setError(null);
  }

  function restoreDefaults() {
    if (section === 'mappings') {
      setMappings(mappingDrafts(defaults.editorMappings));
    } else {
      setTargets(defaults.spendTargets.map(String));
      setThresholds((defaults.spendThresholds ?? DEFAULT_SPEND_THRESHOLDS).map(String));
    }
    setError(null);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const editorMappings = mappings.map(mapping => ({
      id: mapping.id,
      name: mapping.name.trim(),
      markers: mapping.markers.map(item => item.trim()).filter(Boolean),
      titleNames: mapping.titleNames.map(item => item.trim()).filter(Boolean),
    }));
    const next = {
      editorMappings,
      spendTargets: targets.map(targetNumber),
      spendThresholds: thresholds.map(targetNumber),
    };
    const problem = validateCalculatorConfig(next);
    if (problem) {
      if (problem.field) setSection(problem.field.section);
      setError(problem);
      return;
    }
    try {
      saveCalculatorConfig(next);
    } catch {
      setError({ message: '无法保存配置，请检查浏览器存储后重试。' });
      return;
    }
    onSave(next);
  }

  const calculatorForm = section !== 'connection' && (
    <form className="settings-form" ref={form} noValidate onSubmit={submit}>
      <div className="modal-body settings-body">
        {section === 'mappings' ? (
          <>
            <div className="settings-section-header">
              <p id="mapping-help">按回车添加标签。</p>
              <button ref={addButton} type="button" className="button secondary" onClick={addMapping}>+ 添加拍剪</button>
            </div>
            {mappings.length ? (
              <>
                <div className="settings-mapping-grid settings-column-labels" aria-hidden="true">
                  <span>拍剪</span>
                  <span>颜文字</span>
                  <span>标题姓名</span>
                  <span />
                </div>
                <div className="mapping-list">
                  {mappings.map((mapping, index) => (
                    <div className="settings-mapping-grid mapping-card" key={mapping.id}>
                      <label className="settings-field">
                        <span>拍剪</span>
                        <input
                          type="text"
                          placeholder="姓名"
                          aria-label={`第 ${index + 1} 行拍剪`}
                          aria-invalid={invalidMappingField(index, 'name') || undefined}
                          aria-describedby={invalidMappingField(index, 'name') ? 'settings-error' : undefined}
                          value={mapping.name}
                          onChange={event => editMapping(mapping.id, 'name', event.target.value)}
                          ref={node => {
                            if (node && focusNewMapping.current === mapping.id) {
                              focusNewMapping.current = null;
                              node.focus();
                            }
                          }}
                        />
                      </label>
                      <div className="settings-field">
                        <span>颜文字</span>
                        <TagInput
                          tags={mapping.markers}
                          label={`第 ${index + 1} 行颜文字`}
                          placeholder="+ 添加颜文字"
                          invalid={invalidMappingField(index, 'markers')}
                          describedBy={invalidMappingField(index, 'markers') ? 'mapping-help settings-error' : 'mapping-help'}
                          onChange={next => editMapping(mapping.id, 'markers', next)}
                        />
                      </div>
                      <div className="settings-field">
                        <span>标题姓名</span>
                        <TagInput
                          tags={mapping.titleNames}
                          label={`第 ${index + 1} 行标题姓名`}
                          placeholder="+ 添加姓名"
                          invalid={invalidMappingField(index, 'titleNames')}
                          describedBy={invalidMappingField(index, 'titleNames') ? 'mapping-help settings-error' : 'mapping-help'}
                          onChange={next => editMapping(mapping.id, 'titleNames', next)}
                        />
                      </div>
                      <button
                        type="button"
                        className="icon-button destructive"
                        title="删除"
                        aria-label={`删除${mapping.name ? ` ${mapping.name}` : `第 ${index + 1} 行`}的映射`}
                        onClick={() => removeMapping(mapping.id)}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6m4-6v6" />
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="settings-empty">暂无映射关系。</p>
            )}
          </>
        ) : (
          <div className="targets-section">
            <div className="settings-section-header">
              <p>相邻档位的上下限会自动同步。</p>
            </div>
            <div className="target-table-head" aria-hidden="true">
              <span>档位</span>
              <span>消耗区间（元）</span>
              <span>目标条数</span>
            </div>
            <div className="target-rows">
              {thresholds.map((rawThreshold, index) => {
                const invalidTarget = error?.field?.section === 'targets' && error.field.index === index && error.field.key !== 'threshold';
                const invalidMin = error?.field?.section === 'targets' && error.field.index === index && error.field.key === 'threshold';
                const invalidMax = error?.field?.section === 'targets' && error.field.index === index + 1 && error.field.key === 'threshold';
                const isLast = index === thresholds.length - 1;
                const minVal = Number(rawThreshold);
                const nextRaw = !isLast ? thresholds[index + 1] : '';
                const nextVal = !isLast ? Number(nextRaw) : Infinity;
                const bandLabel = Number.isFinite(minVal) && minVal > 0
                  ? (!isLast
                    ? `${formatSpendThreshold(minVal)}–${Number.isFinite(nextVal) && nextVal > 0 ? formatSpendThreshold(nextVal) : '?'}`
                    : `${formatSpendThreshold(minVal)}及以上`)
                  : `第 ${index + 1} 档`;

                const updateThreshold = (targetIndex: number, value: string) => {
                  setThresholds(previous => previous.map((val, position) => position === targetIndex ? value : val));
                  setError(null);
                };

                return (
                  <div className="target-row-card" key={index}>
                    <div className="target-tier-cell">
                      <span className="target-tier-index">第 {index + 1} 档</span>
                      <span className="target-tier-preview">{bandLabel}</span>
                    </div>
                    <div className="target-range-inputs">
                      <input
                        type="number"
                        min="1"
                        step="100"
                        inputMode="numeric"
                        aria-label={`第 ${index + 1} 档下限（元）`}
                        aria-invalid={invalidMin || undefined}
                        aria-describedby={invalidMin ? 'settings-error' : undefined}
                        value={rawThreshold}
                        onChange={event => updateThreshold(index, event.target.value)}
                      />
                      {!isLast ? (
                        <>
                          <span className="range-sep" aria-hidden="true">—</span>
                          <input
                            type="number"
                            min="1"
                            step="100"
                            inputMode="numeric"
                            aria-label={`第 ${index + 1} 档上限（元）`}
                            aria-invalid={invalidMax || undefined}
                            aria-describedby={invalidMax ? 'settings-error' : undefined}
                            value={nextRaw}
                            onChange={event => updateThreshold(index + 1, event.target.value)}
                          />
                          <span className="range-unit">元</span>
                        </>
                      ) : (
                        <span className="range-unit range-unit--open">元及以上</span>
                      )}
                    </div>
                    <label className="target-control" aria-invalid={invalidTarget || undefined}>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        aria-label={`${bandLabel} 目标条数`}
                        aria-invalid={invalidTarget || undefined}
                        aria-describedby={invalidTarget ? 'settings-error' : undefined}
                        value={targets[index]}
                        onChange={event => {
                          const next = event.target.value;
                          setTargets(previous => previous.map((target, position) => position === index ? next : target));
                          setError(null);
                        }}
                      />
                      <span aria-hidden="true">条</span>
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {error && <p id="settings-error" className="settings-error" role="alert">{error.message}</p>}

      <div className="modal-footer settings-footer">
        <button type="button" className="button ghost" onClick={restoreDefaults}>恢复默认</button>
        <div className="settings-actions">
          <button type="button" className="button secondary" onClick={onCancel}>取消</button>
          <button type="submit" className="button primary">保存配置</button>
        </div>
      </div>
    </form>
  );

  return (
    <>
      <div className="settings-nav">
        <div className="segmented" role="group" aria-label="设置类别">
          <button type="button" data-settings-start className={section === 'mappings' ? 'selected' : ''} aria-pressed={section === 'mappings'} onClick={() => setSection('mappings')}>映射关系</button>
          <button type="button" className={section === 'targets' ? 'selected' : ''} aria-pressed={section === 'targets'} onClick={() => setSection('targets')}>考核目标</button>
          <button type="button" className={section === 'connection' ? 'selected' : ''} aria-pressed={section === 'connection'} onClick={() => setSection('connection')}>Chrome 连接</button>
        </div>
      </div>

      <Activity mode={section === 'connection' ? 'visible' : 'hidden'}>
        <ConnectionSettings/>
      </Activity>
      {calculatorForm}
    </>
  );
}
