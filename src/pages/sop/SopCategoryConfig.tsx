import { useEffect, useState } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import PageContainer from '@/components/PageContainer/PageContainer';
import {
  useCreateSopCategory,
  useDeleteSopCategory,
  useSopCategories,
  useUpdateSopCategory,
} from '@/api/sop';
import { useAuthStore } from '@/store/useAuthStore';
import type { SopCategory, SopIndustry } from '@/types/sop';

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

export default function SopCategoryConfig() {
  const { t } = useTranslation();
  const { message } = AntApp.useApp();
  const { hasPermission } = useAuthStore();
  const canManage = hasPermission('sop:category:manage');
  const [form] = Form.useForm();
  const [industry, setIndustry] = useState<string>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SopCategory>();
  const { data: categories = [], isLoading } = useSopCategories(industry);
  const createCategory = useCreateSopCategory();
  const updateCategory = useUpdateSopCategory();
  const deleteCategory = useDeleteSopCategory();

  useEffect(() => {
    if (!modalOpen) return;
    if (editing) {
      form.setFieldsValue(editing);
    } else {
      form.resetFields();
      form.setFieldsValue({ industry: industry || 'general', enabled: true, sortOrder: 10 });
    }
  }, [editing, form, industry, modalOpen]);

  const openCreate = () => {
    setEditing(undefined);
    setModalOpen(true);
  };

  const openEdit = (category: SopCategory) => {
    setEditing(category);
    setModalOpen(true);
  };

  const save = async () => {
    const values = await form.validateFields();
    if (editing) {
      await updateCategory.mutateAsync({ id: editing.id, data: values });
      message.success(t('sop.ui.categoryUpdated'));
    } else {
      await createCategory.mutateAsync(values);
      message.success(t('sop.ui.categoryCreated'));
    }
    setModalOpen(false);
  };

  const remove = async (category: SopCategory) => {
    await deleteCategory.mutateAsync(category.id);
    message.success(t('sop.ui.categoryDeleted'));
  };

  const columns: ColumnsType<SopCategory> = [
    {
      title: t('sop.industry'),
      dataIndex: 'industry',
      width: 140,
      render: (value: string) => <Tag color="blue">{value}</Tag>,
    },
    { title: t('sop.ui.categoryCode'), dataIndex: 'code', width: 180, render: (value: string) => <Tag className="font-mono">{value}</Tag> },
    { title: t('sop.ui.categoryName'), dataIndex: 'name', width: 220 },
    { title: t('sop.ui.sortOrder'), dataIndex: 'sortOrder', width: 100 },
    {
      title: t('sop.status'),
      dataIndex: 'enabled',
      width: 110,
      render: (value: boolean) => value ? <Tag color="success">{t('sop.ui.enabled')}</Tag> : <Tag>{t('sop.ui.disabled')}</Tag>,
    },
    {
      title: t('sop.ui.actions'),
      key: 'actions',
      width: 170,
      render: (_: unknown, record) => canManage ? (
        <Space>
          <Button type="link" className="!px-0" icon={<EditOutlined />} onClick={() => openEdit(record)}>{t('sop.edit')}</Button>
          <Popconfirm title={t('sop.ui.categoryDeleteConfirm')} onConfirm={() => remove(record)}>
            <Button type="link" danger className="!px-0" icon={<DeleteOutlined />}>{t('sop.delete')}</Button>
          </Popconfirm>
        </Space>
      ) : '-',
    },
  ];

  return (
    <PageContainer
      title={t('sop.categories')}
      description={t('sop.ui.categoryDescription')}
      extra={canManage ? <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{t('sop.ui.newCategory')}</Button> : null}
    >
      <Row gutter={[20, 20]} className="mb-5">
        <Col xs={24} lg={16}>
          <Card variant="borderless" className="rounded-2xl shadow-sm">
            <Space wrap>
              <span className="font-medium">{t('sop.ui.filterIndustryLabel')}</span>
              <Select
                allowClear
                placeholder={t('sop.ui.allIndustries')}
                value={industry}
                onChange={setIndustry}
                style={{ width: 200 }}
                options={INDUSTRIES.map((item) => ({ value: item, label: item }))}
              />
              <Tag color="blue">{t('sop.ui.categoryCount', { count: categories.length })}</Tag>
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card variant="borderless" className="rounded-2xl bg-gradient-to-br from-emerald-50 to-white shadow-sm">
            <div className="font-semibold">{t('sop.ui.categoryConfigTitle')}</div>
            <div className="mt-1 text-sm text-slate-500">{t('sop.ui.categoryConfigHint')}</div>
          </Card>
        </Col>
      </Row>

      <Card variant="borderless" className="rounded-2xl shadow-sm">
        <Table<SopCategory>
          rowKey="id"
          loading={isLoading}
          columns={columns}
          dataSource={categories}
          pagination={{ pageSize: 20 }}
        />
      </Card>

      <Modal
        title={editing ? t('sop.ui.editCategory') : t('sop.ui.newCategory')}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={save}
        confirmLoading={createCategory.isPending || updateCategory.isPending}
      >
        <Form form={form} layout="vertical" className="pt-3">
          <Form.Item name="industry" label={t('sop.industry')} rules={[{ required: true }]}>
            <Select options={INDUSTRIES.map((item) => ({ value: item, label: item }))} />
          </Form.Item>
          <Form.Item name="code" label={t('sop.ui.categoryCode')} rules={[{ required: true, message: t('sop.ui.categoryCodeRequired') }]}>
            <Input placeholder="quality" maxLength={100} />
          </Form.Item>
          <Form.Item name="name" label={t('sop.ui.categoryName')} rules={[{ required: true, message: t('sop.ui.categoryNameRequired') }]}>
            <Input placeholder={t('sop.ui.categoryNamePlaceholder')} maxLength={100} />
          </Form.Item>
          <Form.Item name="sortOrder" label={t('sop.ui.sortOrder')}>
            <InputNumber min={0} max={9999} className="w-full" />
          </Form.Item>
          <Form.Item name="enabled" label={t('sop.ui.enabled')} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
}
