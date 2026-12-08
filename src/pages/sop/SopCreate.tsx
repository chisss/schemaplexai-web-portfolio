import { useEffect, useMemo, useState } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  Radio,
  Row,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import {
  ArrowLeftOutlined,
  CopyOutlined,
  FileTextOutlined,
  RobotOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import { FieldHelp } from '@/components/ui';
import { useAssistSop, useCreateSop, useSopCategories, useSopTemplates } from '@/api/sop';
import { useWorkflowTemplates } from '@/api/workflow';
import { useDepartments, useOrganizationMembers, usePositions } from '@/api/organization';
import type { SopCreateDTO, SopIndustry, SopTemplate } from '@/types/sop';

const { Paragraph, Text, Title } = Typography;

type CreateMode = 'manual' | 'template' | 'ai';
type SopCreateFormValues = SopCreateDTO & {
  jiraTicket?: string;
  targetBranch?: string;
  workspaceIds?: string[];
};

const INDUSTRIES: SopIndustry[] = [
  'general',
  'rd',
  'manufacturing',
  'medical',
  'catering',
  'retail',
  'logistics',
  'customer_service',
  'finance',
  'hr',
];

export default function SopCreate() {
  const { t } = useTranslation();
  const { message } = AntApp.useApp();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [createMode, setCreateMode] = useState<CreateMode>('manual');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>();
  const [aiPrompt, setAiPrompt] = useState('');
  const industry = Form.useWatch('industry', form) || 'general';
  const createSop = useCreateSop();
  const assistSop = useAssistSop();
  const { data: categories = [] } = useSopCategories(industry);
  const { data: templatePage } = useSopTemplates({ size: 100 });
  const { data: workflowPage } = useWorkflowTemplates({ page: 1, size: 100 });
  const { data: departments = [] } = useDepartments();
  const { data: positions = [] } = usePositions();
  const { data: members = [] } = useOrganizationMembers();
  const templates = useMemo(() => templatePage?.records ?? [], [templatePage?.records]);
  const workflowOptions = (workflowPage?.records || []).map((item) => ({
    label: item.name,
    value: item.id,
  }));

  const industryOptions = INDUSTRIES.map((value) => {
    const key = `sop.industry${value
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('')}`;
    return { value, label: t(key, { defaultValue: value }) };
  });

  const selectedTemplate = useMemo(
    () => templates.find((item) => item.id === selectedTemplateId),
    [selectedTemplateId, templates],
  );

  useEffect(() => {
    if (createMode !== 'template' || !selectedTemplate) {
      return;
    }
    form.setFieldsValue({
      industry: selectedTemplate.industry,
      category: selectedTemplate.category,
      workflowId: selectedTemplate.defaultWorkflowId,
      name: form.getFieldValue('name') || selectedTemplate.name,
      description: form.getFieldValue('description') || selectedTemplate.description,
    });
  }, [createMode, form, selectedTemplate]);

  const generateWithAi = async () => {
    if (!aiPrompt.trim()) {
      message.warning(t('sop.ui.aiPromptRequired'));
      return;
    }
    const response = await assistSop.mutateAsync({
      mode: 'draft',
      description: aiPrompt,
      industry: form.getFieldValue('industry') || 'general',
    });
    const generated = response.data;
    form.setFieldsValue({
      name: generated.name,
      description: generated.description,
      industry: generated.industry,
      category: generated.category,
      tags: generated.tags,
    });
    message.success(t('sop.ui.aiGenerated'));
  };

  const submit = async (values: SopCreateFormValues) => {
    if (createMode === 'template' && !selectedTemplateId) {
      message.warning(t('sop.ui.templateRequired'));
      return;
    }
    const profileData = values.industry === 'rd'
      ? {
          rd_extension: {
            jiraTicket: values.jiraTicket,
            targetBranch: values.targetBranch,
            workspaceIds: values.workspaceIds || [],
          },
        }
      : {};
    const result = await createSop.mutateAsync({
      code: values.code,
      name: values.name,
      industry: values.industry,
      category: values.category,
      departmentIds: values.departmentIds || [],
      positionIds: values.positionIds || [],
      version: values.version || '1.0.0',
      priority: values.priority || 'medium',
      owner: values.owner,
      reviewerIds: values.reviewerIds || [],
      effectiveDate: values.effectiveDate ? dayjs(values.effectiveDate).toISOString() : undefined,
      expiryDate: values.expiryDate ? dayjs(values.expiryDate).toISOString() : undefined,
      tags: values.tags || [],
      description: values.description,
      workflowId: values.workflowId,
      profileData,
      templateId: createMode === 'template' ? selectedTemplateId : undefined,
    });
    message.success(t('sop.ui.createSuccess'));
    navigate(`/sop/${result.data.id}/edit`);
  };

  return (
    <PageContainer
      title={t('sop.create')}
      description={t('sop.ui.createDescription')}
      extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>{t('sop.ui.back')}</Button>}
    >
      <div className="mx-auto max-w-5xl">
        <Card variant="borderless" className="mb-5 rounded-2xl shadow-sm">
          <Title level={5} className="!mb-4">{t('sop.ui.createMode')}</Title>
          <Radio.Group
            value={createMode}
            optionType="button"
            buttonStyle="solid"
            size="large"
            onChange={(event) => {
              setCreateMode(event.target.value);
              setSelectedTemplateId(undefined);
            }}
          >
            <Radio.Button value="manual"><FileTextOutlined /> {t('sop.ui.manualCreate')}</Radio.Button>
            <Radio.Button value="template"><CopyOutlined /> {t('sop.ui.templateCreate')}</Radio.Button>
            <Radio.Button value="ai"><RobotOutlined /> {t('sop.ui.aiCreate')}</Radio.Button>
          </Radio.Group>

          {createMode === 'template' && (
            <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
              <div className="mb-2 font-medium">{t('sop.ui.selectTemplate')}</div>
              <Select
                showSearch
                allowClear
                className="w-full"
                placeholder={t('sop.ui.templatePlaceholder')}
                value={selectedTemplateId}
                onChange={setSelectedTemplateId}
                options={templates.map((template: SopTemplate) => ({
                  value: template.id,
                  label: `${template.industry} · ${template.name}${template.isBuiltin ? ` (${t('sop.ui.builtin')})` : ''}`,
                }))}
                optionFilterProp="label"
              />
              {selectedTemplate && (
                <div className="mt-3">
                  <Paragraph className="!mb-2 !text-sm !text-slate-600">{selectedTemplate.description}</Paragraph>
                  <Space wrap>
                    <Tag color="blue">{selectedTemplate.industry}</Tag>
                    <Tag>{t('sop.ui.chapters', { count: selectedTemplate.sectionSchema?.length || 0 })}</Tag>
                    <Tag>{t('sop.ui.checklistItems', { count: selectedTemplate.checklistTemplate?.length || 0 })}</Tag>
                  </Space>
                </div>
              )}
            </div>
          )}

          {createMode === 'ai' && (
            <div className="mt-5 rounded-2xl border border-violet-100 bg-violet-50/60 p-4">
              <div className="mb-2 font-medium">{t('sop.ui.businessProcess')}</div>
              <Input.TextArea
                rows={4}
                value={aiPrompt}
                onChange={(event) => setAiPrompt(event.target.value)}
                placeholder={t('sop.ui.businessProcessPlaceholder')}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <Text type="secondary">{t('sop.ui.aiGenerateHint')}</Text>
                <Button type="primary" icon={<RobotOutlined />} loading={assistSop.isPending} onClick={generateWithAi}>
                  {t('sop.ui.generateDraft')}
                </Button>
              </div>
            </div>
          )}
        </Card>

        <Form
          form={form}
          layout="vertical"
          initialValues={{
            industry: 'general',
            version: '1.0.0',
            priority: 'medium',
            effectiveDate: dayjs(),
          }}
          onFinish={submit}
        >
          <Card variant="borderless" className="rounded-2xl shadow-sm">
            <Title level={5}>{t('sop.ui.basicInfo')}</Title>
            <Row gutter={20}>
              <Col xs={24} md={12}>
                <Form.Item name="name" label={t('sop.name')} rules={[{ required: true, message: t('sop.ui.nameRequired') }]}>
                  <Input maxLength={200} placeholder={t('sop.ui.namePlaceholder')} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="code"
                  label={t('sop.ui.codeLabel')}
                  extra={t('sop.ui.codeHelp')}
                >
                  <Input maxLength={100} placeholder="SOP-2026-0001" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="industry" label={t('sop.industry')} rules={[{ required: true }]}>
                  <Select
                    options={industryOptions}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="category" label={t('sop.category')}>
                  <Select
                    allowClear
                    options={categories.map((item) => ({ label: item.name, value: item.code }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="departmentIds" label={t('sop.department')}>
                  <Select
                    mode="multiple"
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('sop.ui.departmentPlaceholder')}
                    options={departments.map((item) => ({
                      value: item.id,
                      label: `${item.name}${item.systemDefault ? ` · ${t('sop.ui.systemDefault')}` : ''}`,
                    }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="positionIds" label={t('sop.ui.applicablePosition')}>
                  <Select
                    mode="multiple"
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('sop.ui.positionPlaceholder')}
                    options={positions.map((item) => ({
                      value: item.id,
                      label: `${item.name}${item.systemDefault ? ` · ${t('sop.ui.systemDefault')}` : ''}`,
                    }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item name="description" label={t('sop.ui.businessBackground')}>
                  <Input.TextArea rows={4} maxLength={2000} showCount placeholder={t('sop.ui.businessBackgroundPlaceholder')} />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item name="tags" label={t('sop.tags')}>
                  <Select mode="tags" placeholder={t('sop.ui.tagsPlaceholder')} />
                </Form.Item>
              </Col>
            </Row>

            <Divider />
            <Title level={5}>{t('sop.ui.versionFlow')}</Title>
            <Row gutter={20}>
              <Col xs={24} md={8}>
                <Form.Item name="version" label={t('sop.ui.versionLabel')}>
                  <Input placeholder="1.0.0" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="priority" label={t('sop.ui.priorityLabel')}>
                  <Select
                    options={[
                      { label: t('sop.ui.priorityLow'), value: 'low' },
                      { label: t('sop.ui.priorityMedium'), value: 'medium' },
                      { label: t('sop.ui.priorityHigh'), value: 'high' },
                      { label: t('sop.ui.priorityCritical'), value: 'critical' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="workflowId" label={t('sop.ui.workflowLabel')}>
                  <Select allowClear showSearch options={workflowOptions} optionFilterProp="label" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="effectiveDate" label={t('sop.ui.effectiveLabel')}>
                  <DatePicker showTime className="w-full" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="expiryDate" label={t('sop.ui.expiryLabel')}>
                  <DatePicker showTime className="w-full" />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item name="owner" label={t('sop.ui.ownerLabel')}>
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('sop.ui.ownerPlaceholder')}
                    options={members.map((member) => ({
                      value: member.id,
                      label: `${member.realName} (${member.username})`,
                    }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item name="reviewerIds" label={t('sop.ui.reviewerLabel')}>
                  <Select
                    mode="multiple"
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('sop.ui.reviewerPlaceholder')}
                    options={members.map((member) => ({
                      value: member.id,
                      label: `${member.realName} (${member.username})`,
                    }))}
                  />
                </Form.Item>
              </Col>
            </Row>

            {industry === 'rd' && (
              <>
                <Divider />
                <Title level={5}>
                  {t('sop.ui.rdExtension')}
                  <FieldHelp title={t('sop.ui.rdExtension')} content={t('sop.ui.rdHint')} />
                </Title>
                <Row gutter={20}>
                  <Col xs={24} md={8}>
                    <Form.Item name="jiraTicket" label={t('sop.ui.jira')}>
                      <Input placeholder={t('sop.ui.jiraPlaceholder')} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="targetBranch" label={t('sop.ui.branch')}>
                      <Input placeholder="feature/SPAI-100" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="workspaceIds" label={t('sop.ui.workspace')}>
                      <Select mode="tags" placeholder={t('sop.ui.workspacePlaceholder')} />
                    </Form.Item>
                  </Col>
                </Row>
              </>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
              <Text type="secondary">{t('sop.ui.createFooter')}</Text>
              <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={createSop.isPending}>
                {t('sop.ui.createAndEdit')}
              </Button>
            </div>
          </Card>
        </Form>
      </div>
    </PageContainer>
  );
}
