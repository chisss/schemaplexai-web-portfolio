import { Button, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import type { OntologyConfiguration, OntologySuggestion } from '@/types/semantic';

const sections = ['classes', 'properties', 'relationships'] as const;
type Item = OntologyConfiguration[typeof sections[number]][number];

interface Props {
  current: OntologyConfiguration;
  suggestion: OntologySuggestion;
  disabled: boolean;
  onApply: () => void;
}

function details(item: Item, configuration: OntologyConfiguration) {
  const className = (id: string) => configuration.classes.find((entry) => entry.id === id)?.label ?? id;
  if ('fromClassId' in item) return `${className(item.fromClassId)} → ${className(item.toClassId)} · ${item.kind}`;
  if ('classId' in item) return [className(item.classId), item.dataType, item.sourceField].filter(Boolean).join(' · ');
  return 'sourceObject' in item ? item.sourceObject : item.name;
}

export default function OntologySuggestionReview({ current, suggestion, disabled, onApply }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'semantic.configuration' });
  const proposed = suggestion.configuration;
  const groups = sections.map((section) => {
    const before = new Map<string, Item>(current[section].map((item) => [item.id, item]));
    const after = new Map<string, Item>(proposed[section].map((item) => [item.id, item]));
    const changes = [...new Set([...before.keys(), ...after.keys()])].flatMap((id) => {
      const old = before.get(id);
      const next = after.get(id);
      if (old && next && JSON.stringify(old) === JSON.stringify(next)) return [];
      const item = next ?? old;
      return item ? [{
        item,
        detail: details(item, next ? proposed : current),
        label: next ? (old ? 'changeUpdated' : 'changeAdded') : 'changeRemoved',
      }] : [];
    });
    return { section, changes };
  }).filter((group) => group.changes.length > 0);

  return (
    <div className="ontology-proposal">
      <h3>{t('reviewSuggestion')}</h3>
      <p>{suggestion.summary}</p>
      {groups.length === 0 && <p>{t('noChanges')}</p>}
      {groups.map(({ section, changes }) => (
        <details key={section} open>
          <summary>{t(section)} <Tag>{changes.length}</Tag></summary>
          <ul>
            {changes.map(({ item, detail, label }) => (
              <li key={item.id}>
                <Tag color={label === 'changeRemoved' ? 'volcano' : label === 'changeUpdated' ? 'blue' : 'green'}>
                  {t(label)}
                </Tag>
                {item.label || item.name}
                <code>{detail}</code>
              </li>
            ))}
          </ul>
        </details>
      ))}
      {suggestion.assumptions.length > 0 && (
        <>
          <h4>{t('assumptions')}</h4>
          <ul>{suggestion.assumptions.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </>
      )}
      <Button disabled={disabled || groups.length === 0} onClick={onApply}>{t('applySuggestion')}</Button>
    </div>
  );
}
