/**
 * 成员工具配置弹窗
 * 用于为 Team Agent 的团队成员配置工具
 */
import { useEffect, useState } from 'react';
import {
  Modal, Tabs, Checkbox, Input, Tag, Spin, Empty, message,
} from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useBuiltinTools, useSaveMemberToolBindings } from '@/api/agent';
import type { BuiltinTool, AgentToolBinding, MemberToolBindingDTO } from '@/types/agent';

const { TabPane } = Tabs;

interface MemberToolConfigModalProps {
  open: boolean;
  memberId: string;
  memberName: string;
  existingBindings: AgentToolBinding[];
  onCancel: () => void;
  /** 保存成功后回调 */
  onSuccess: () => void;
}

export default function MemberToolConfigModal({
  open, memberId, memberName, existingBindings = [], onCancel, onSuccess,
}: MemberToolConfigModalProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [selectedTools, setSelectedTools] = useState<Record<string, MemberToolBindingDTO>>({});
  const saveMutation = useSaveMemberToolBindings();

  const { data: builtinTools = [], isLoading } = useBuiltinTools();

  const bindingKey = (binding: Pick<MemberToolBindingDTO, 'sourceType' | 'sourceRefId' | 'toolCode'>) =>
    `${binding.sourceType}::${binding.sourceRefId ?? ''}::${binding.toolCode}`;

  useEffect(() => {
    if (!open) return;
    const nextTools = Object.fromEntries(existingBindings.map((binding) => [
      bindingKey(binding),
      {
        toolCode: binding.toolCode,
        sourceType: binding.sourceType,
        sourceRefId: binding.sourceRefId,
        enabled: binding.enabled ?? true,
        priority: binding.priority,
        configOverride: binding.configOverride,
      },
    ]));
    queueMicrotask(() => setSelectedTools(nextTools));
    queueMicrotask(() => setSearch(''));
  }, [existingBindings, open]);

  const handleCheck = (tool: BuiltinTool, checked: boolean) => {
    const binding: MemberToolBindingDTO = { toolCode: tool.code, sourceType: 'builtin', enabled: true };
    const key = bindingKey(binding);
    const next = { ...selectedTools };
    if (checked) {
      next[key] = binding;
    } else {
      delete next[key];
    }
    setSelectedTools(next);
  };

  const isSelected = (key: string) => Boolean(selectedTools[key]);

  const handleSave = async () => {
    const tools = Object.values(selectedTools);

    try {
      await saveMutation.mutateAsync({ memberId, data: { tools } });
      message.success(t('agent.memberTools.saveSuccess'));
      setSelectedTools({});
      onSuccess();
    } catch {
      message.error(t('agent.memberTools.saveFailed'));
    }
  };

  const handleClose = () => {
    setSelectedTools({});
    setSearch('');
    onCancel();
  };

  // 搜索过滤
  const filterBySearch = (list: BuiltinTool[]) => {
    if (!search.trim()) return list;
    const kw = search.toLowerCase();
    return list.filter(
      (t) =>
        t.code.toLowerCase().includes(kw) ||
        t.name?.toLowerCase().includes(kw) ||
        t.description?.toLowerCase().includes(kw),
    );
  };

  const builtinFiltered = filterBySearch(builtinTools);

  return (
    <Modal
      open={open}
      title={t('agent.memberTools.configToolsFor', { roleName: memberName })}
      onCancel={handleClose}
      onOk={handleSave}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saveMutation.isPending}
      width={560}
      destroyOnHidden
    >
      <div style={{ marginBottom: 12, color: '#595959', fontSize: 13 }}>
        {t('agent.memberTools.selectedCount', {
          count: Object.keys(selectedTools).length,
        })}
      </div>

      <Input
        prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
        placeholder={t('agent.toolSelector.searchPlaceholder')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ marginBottom: 12 }}
        allowClear
      />

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 32 }}>
          <Spin />
        </div>
      ) : (
        <Tabs defaultActiveKey="builtin" size="small">
          <TabPane tab={`${t('agent.toolSelector.sectionBuiltin')} (${builtinFiltered.length})`} key="builtin">
            <div style={{ maxHeight: 360, overflowY: 'auto' }}>
              {builtinFiltered.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('common.noData')} style={{ margin: '24px 0' }} />
              ) : (
                builtinFiltered.map((tool) => {
                  const key = `builtin::::${tool.code}`;
                  return (
                    <div
                      key={tool.code}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        padding: '8px 4px',
                        borderBottom: '1px solid #f0f0f0',
                        gap: 8,
                      }}
                    >
                      <Checkbox
                        checked={isSelected(key)}
                        onChange={(e) => handleCheck(tool, e.target.checked)}
                        style={{ marginTop: 2, flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <code style={{ fontSize: 13 }}>{tool.code}</code>
                          <span style={{ fontSize: 13, color: '#595959' }}>{tool.name}</span>
                          {tool.osSupport && tool.osSupport !== 'all' && (
                            <Tag color="blue">{tool.osSupport}</Tag>
                          )}
                        </div>
                        {tool.description && (
                          <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 2 }}>{tool.description}</div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </TabPane>
          {Object.values(selectedTools).some((binding) => binding.sourceType !== 'builtin') && (
            <TabPane tab={`${t('agent.memberTools.otherSources', '其他来源')} (${Object.values(selectedTools).filter((binding) => binding.sourceType !== 'builtin').length})`} key="other">
              <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                {Object.entries(selectedTools)
                  .filter(([, binding]) => binding.sourceType !== 'builtin')
                  .map(([key, binding]) => (
                    <Tag
                      key={key}
                      color="blue"
                      closable
                      onClose={() => {
                        const next = { ...selectedTools };
                        delete next[key];
                        setSelectedTools(next);
                      }}
                      style={{ marginBottom: 8 }}
                    >
                      {binding.sourceType}:{binding.toolCode}
                      {binding.sourceRefId ? ` · ${binding.sourceRefId}` : ''}
                    </Tag>
                  ))}
              </div>
            </TabPane>
          )}
        </Tabs>
      )}
    </Modal>
  );
}
