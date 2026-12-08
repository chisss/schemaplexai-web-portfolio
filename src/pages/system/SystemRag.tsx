import { Space, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import { FieldHelp } from '@/components/ui';
import { useAllAiModels } from '@/api/system';
import RagConfigWorkbench from './rag/RagConfigWorkbench';

/**
 * RAG 管理页。
 *
 * 页面只负责取模型列表与布局，配置逻辑全在 {@link RagConfigWorkbench}：
 * 这样以后要嵌到"项目设置"里复用工作台时，不必再复制一遍表单。
 */
export default function SystemRag() {
  const { t } = useTranslation();
  const { data: allModels = [] } = useAllAiModels();

  return (
    <PageContainer title={t('menu.systemRag', { defaultValue: 'RAG 管理' })}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="ui-help-strip">
          <Space size={6}>
            <Typography.Text strong>
              {t('system.rag.v2.pageIntro', {
                defaultValue:
                  '私有化混合检索：Tika/POI/多模态 OCR 统一摄入 → 路由切分 → BM25 + 向量双索引 → RRF 融合 → 按需精排 → 引用块装配。',
              })}
            </Typography.Text>
            <FieldHelp
              mode="popover"
              title={t('system.rag.v2.helpTitle', { defaultValue: '检索链路与隔离说明' })}
              content={t('system.rag.v2.pageIntroDesc', {
                defaultValue:
                  '租户与项目在任何召回路径上都是前置过滤条件，不会出现“召回后再筛”的泄露窗口。修改配置后，检索版本指纹会变化，旧缓存自动失效。',
              })}
            />
          </Space>
        </div>
        <RagConfigWorkbench models={allModels} />
      </div>
    </PageContainer>
  );
}
