import { useEffect, useMemo, useState } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  List,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import {
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import PageContainer from '@/components/PageContainer/PageContainer';
import {
  useCopySopTemplate,
  useCreateSopTemplate,
  useDeleteSopTemplate,
  useSopCategories,
  useSopTemplates,
  useUpdateSopTemplate,
} from '@/api/sop';
import { useAuthStore } from '@/store/useAuthStore';
import type { SopChecklistItem, SopIndustry, SopTemplate } from '@/types/sop';
import { SOP_SECTION_OPTIONS } from '@/types/sop';

const { Text, Title } = Typography;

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

export default function SopTemplateList() {
  const { t } = useTranslation();
  const { message } = AntApp.useApp();
  const { hasPermission } = useAuthStore();
  const canManage = hasPermission('sop:template:manage');
  const [form] = Form.useForm();
  const [industry, setIndustry] = useState<string>();
  const [keyword, setKeyword] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [preview, setPreview] = useState<SopTemplate>();
  const [editing, setEditing] = useState<SopTemplate>();
  const industryValue = Form.useWatch('industry', form) || 'general';
  const { data, isLoading } = useSopTemplates({ industry, keyword, size: 100 });
  const { data: categories = [] } = useSopCategories(industryValue);
  const createTemplate = useCreateSopTemplate();
  const updateTemplate = useUpdateSopTemplate();
  const copyTemplate = useCopySopTemplate();
  const deleteTemplate = useDeleteSopTemplate();
  const templates = data?.records || [];

  const categoryOptions = useMemo(
    () => categories.map((item) => ({ value: item.code, label: item.name })),
    [categories],
  );

  useEffect(() => {
    if (!modalOpen) return;
    if (editing) {
      form.setFieldsValue({
        name: editing.name,
        industry: editing.industry,
        category: editing.category,
        description: editing.description,
        sectionKeys: editing.sectionSchema?.map((item) => item.key).filter(Boolean),
        checklistItems: editing.checklistTemplate?.map((item) => ({
          itemContent: item.itemContent,
          checkType: item.checkType || 'yes_no',
          required: item.required !== false,
        })),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        industry: 'general',
        sectionKeys: SOP_SECTION_OPTIONS.filter((item) => item.required).map((item) => item.key),
        checklistItems: [
          { itemContent: t('sop.ui.defaultChecklistPrepared'), checkType: 'yes_no', required: true },
          { itemContent: t('sop.ui.defaultChecklistExecuted'), checkType: 'yes_no', required: true },
        ],
      });
    }
  }, [editing, form, modalOpen, t]);

  const openCreate = () => {
    setEditing(undefined);
    setModalOpen(true);
  };

  const openEdit = (template: SopTemplate) => {
    setEditing(template);
    setModalOpen(true);
  };

  const save = async () => {
    const values = await form.validateFields();
    const payload = {
      name: values.name,
      industry: values.industry,
      category: values.category,
      description: values.description,
      sectionSchema: (values.sectionKeys || []).map((key: string, index: number) => {
        const meta = SOP_SECTION_OPTIONS.find((item) => item.key === key);
        return {
          key,
          title: meta?.title || key,
          required: meta?.required ?? false,
          sortOrder: (index + 1) * 10,
          content: '',
        };
      }),
      checklistTemplate: (values.checklistItems || []).map((item: Partial<SopChecklistItem>) => ({
        itemContent: item.itemContent,
        checkType: item.checkType,
        required: item.required !== false,
      })),
      defaultWorkflowId: values.defaultWorkflowId,
    };
    if (editing) {
      await updateTemplate.mutateAsync({ id: editing.id, data: payload });
      message.success(t('sop.ui.templateUpdated'));
    } else {
      await createTemplate.mutateAsync(payload);
      message.success(t('sop.ui.templateCreated'));
    }
    setModalOpen(false);
  };

  const copy = async (template: SopTemplate) => {
    await copyTemplate.mutateAsync(template.id);
    message.success(t('sop.ui.templateCopied'));
  };

  const remove = async (template: SopTemplate) => {
    await deleteTemplate.mutateAsync(template.id);
    message.success(t('sop.ui.templateDeleted'));
  };

  const columns: ColumnsType<SopTemplate> = [
    {
      title: t('sop.ui.templateName'),
      dataIndex: 'name',
      width: 260,
      render: (value: string, record) => (
        <div>
          <Button type="link" className="!h-auto !px-0 !text-left font-semibold" onClick={() => setPreview(record)}>
            {value}
          </Button>
          <div className="mt-1 text-xs text-slate-500">{record.description || '-'}</div>
        </div>
      ),
    },
    {
      title: t('sop.industry'),
      dataIndex: 'industry',
      width: 120,
      render: (value: string) => <Tag color="blue">{value}</Tag>,
    },
    { title: t('sop.category'), dataIndex: 'category', width: 140 },
    {
      title: t('sop.ui.sectionStructure'),
      dataIndex: 'sectionSchema',
      width: 130,
      render: (value: Array<Record<string, unknown>>) => <Tag>{value?.length || 0} {t('sop.ui.sections')}</Tag>,
    },
    {
      title: t('sop.ui.checklist'),
      dataIndex: 'checklistTemplate',
      width: 120,
      render: (value: Array<Record<string, unknown>>) => <Tag>{value?.length || 0} {t('sop.ui.items')}</Tag>,
    },
    {
      title: t('sop.ui.source'),
      dataIndex: 'isBuiltin',
      width: 100,
      render: (value: boolean) => value ? <Tag color="gold">{t('sop.ui.builtin')}</Tag> : <Tag>{t('sop.ui.custom')}</Tag>,
    },
    { title: t('sop.ui.usageCount'), dataIndex: 'usageCount', width: 100 },
    {
      title: t('sop.ui.actions'),
      key: 'actions',
      fixed: 'right',
      width: 210,
      render: (_: unknown, record) => (
        <Space>
          <Button type="link" className="!px-0" icon={<EyeOutlined />} onClick={() => setPreview(record)}>{t('sop.ui.preview')}</Button>
          {canManage && (
            <>
              <Button type="link" className="!px-0" icon={<CopyOutlined />} onClick={() => copy(record)}>{t('sop.ui.copy')}</Button>
              {!record.isBuiltin && (
                <>
                  <Button type="link" className="!px-0" icon={<EditOutlined />} onClick={() => openEdit(record)}>{t('sop.edit')}</Button>
                  <Popconfirm title={t('sop.ui.templateDeleteConfirm')} onConfirm={() => remove(record)}>
                    <Button type="link" danger className="!px-0" icon={<DeleteOutlined />} />
                  </Popconfirm>
                </>
              )}
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      title={t('sop.templates')}
      description={t('sop.ui.templateDescription')}
      extra={canManage ? <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{t('sop.ui.newTemplate')}</Button> : null}
    >
      <Row gutter={[20, 20]} className="mb-5">
        <Col xs={24} xl={8}>
          <Card variant="borderless" className="h-full rounded-2xl bg-gradient-to-br from-blue-50 to-white shadow-sm">
            <Title level={4}>{t('sop.ui.templateIntroTitle')}</Title>
            <Text type="secondary">{t('sop.ui.templateIntroDescription')}</Text>
            <div className="mt-4 flex flex-wrap gap-2">
              {INDUSTRIES.slice(0, 6).map((item) => <Tag key={item} color="blue">{item}</Tag>)}
            </div>
          </Card>
        </Col>
        <Col xs={24} xl={16}>
          <Card variant="borderless" className="rounded-2xl shadow-sm">
            <Space wrap>
              <Input.Search
                allowClear
                placeholder={t('sop.ui.searchTemplate')}
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                style={{ width: 300 }}
              />
              <Select
                allowClear
                placeholder={t('sop.ui.filterIndustry')}
                value={industry}
                onChange={setIndustry}
                style={{ width: 180 }}
                options={INDUSTRIES.map((item) => ({ value: item, label: item }))}
              />
            </Space>
          </Card>
        </Col>
      </Row>

      <Card variant="borderless" className="rounded-2xl shadow-sm">
        <Table<SopTemplate>
          rowKey="id"
          loading={isLoading}
          columns={columns}
          dataSource={templates}
          scroll={{ x: 1250 }}
          pagination={{ pageSize: 20 }}
        />
      </Card>

      <Modal
        title={editing ? t('sop.ui.editTemplate') : t('sop.ui.newTemplate')}
        open={modalOpen}
        width={760}
        onCancel={() => setModalOpen(false)}
        onOk={save}
        confirmLoading={createTemplate.isPending || updateTemplate.isPending}
      >
        <Form form={form} layout="vertical" className="pt-3">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="name" label={t('sop.ui.templateName')} rules={[{ required: true, message: t('sop.ui.templateNameRequired') }]}>
                <Input maxLength={200} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="industry" label={t('sop.industry')} rules={[{ required: true }]}>
                <Select options={INDUSTRIES.map((item) => ({ value: item, label: item }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="category" label={t('sop.category')}>
                <Select allowClear options={categoryOptions} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="defaultWorkflowId" label={t('sop.ui.defaultWorkflow')}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="description" label={t('sop.ui.templateDescriptionLabel')}>
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="sectionKeys" label={t('sop.ui.sectionStructure')} rules={[{ required: true, message: t('sop.ui.sectionRequired') }]}>
            <Select
              mode="multiple"
              options={SOP_SECTION_OPTIONS.map((item) => ({ value: item.key, label: item.title }))}
            />
          </Form.Item>
          <Form.List name="checklistItems">
            {(fields, { add, remove: removeField }) => (
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <Text strong>{t('sop.ui.checklistTemplate')}</Text>
                  <Button size="small" icon={<PlusOutlined />} onClick={() => add({ checkType: 'yes_no', required: true })}>
                    {t('sop.ui.addChecklist')}
                  </Button>
                </div>
                <Space direction="vertical" className="w-full">
                  {fields.map((field) => (
                    <div key={field.key} className="flex gap-2">
                      <Form.Item {...field} name={[field.name, 'itemContent']} className="!mb-0 flex-1">
                        <Input placeholder={t('sop.ui.itemContent')} />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'checkType']} className="!mb-0" initialValue="yes_no">
                        <Select
                          style={{ width: 130 }}
                          options={[
                            { value: 'yes_no', label: t('sop.ui.checklistYesNo') },
                            { value: 'number', label: t('sop.ui.checklistNumber') },
                            { value: 'text', label: t('sop.ui.checklistText') },
                            { value: 'photo', label: t('sop.ui.checklistPhoto') },
                            { value: 'scan', label: t('sop.ui.checklistScan') },
                            { value: 'signature', label: t('sop.ui.checklistSignature') },
                          ]}
                        />
                      </Form.Item>
                      <Button danger type="text" icon={<DeleteOutlined />} onClick={() => removeField(field.name)} />
                    </div>
                  ))}
                </Space>
              </div>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Modal title={preview?.name} open={Boolean(preview)} onCancel={() => setPreview(undefined)} footer={null} width={780}>
        {preview && (
          <>
            <Descriptions column={2} bordered size="small" className="mb-5">
              <Descriptions.Item label={t('sop.industry')}>{preview.industry}</Descriptions.Item>
              <Descriptions.Item label={t('sop.category')}>{preview.category || '-'}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.source')}>{preview.isBuiltin ? t('sop.ui.platformBuiltin') : t('sop.ui.custom')}</Descriptions.Item>
              <Descriptions.Item label={t('sop.ui.usageCount')}>{preview.usageCount}</Descriptions.Item>
            </Descriptions>
            <Title level={5}>{t('sop.ui.sectionStructure')}</Title>
            <List
              size="small"
              dataSource={preview.sectionSchema || []}
              renderItem={(item, index) => (
                <List.Item>
                  <Space>
                    <Tag>{index + 1}</Tag>
                    <span>{String(item.title ?? item.key ?? '-')}</span>
                    {item.required === true && <Tag color="red">{t('sop.ui.requiredLabel')}</Tag>}
                  </Space>
                </List.Item>
              )}
            />
            <Title level={5} className="!mt-6">{t('sop.ui.checklist')}</Title>
            <List
              size="small"
              dataSource={preview.checklistTemplate || []}
              renderItem={(item) => (
                <List.Item>
                  <Space>
                    <Tag color="blue">{String(item.checkType || 'yes_no')}</Tag>
                    <span>{String(item.itemContent || '-')}</span>
                  </Space>
                </List.Item>
              )}
            />
          </>
        )}
      </Modal>
    </PageContainer>
  );
}
