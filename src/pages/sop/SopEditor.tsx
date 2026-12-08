import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Col,
  Drawer,
  Form,
  Grid,
  Input,
  List,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  HistoryOutlined,
  PlusOutlined,
  RobotOutlined,
  SaveOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import MonacoEditor from '@/components/MonacoEditor/MonacoEditor';
import MarkdownPreview from '@/components/MarkdownPreview/MarkdownPreview';
import StatusTag from '@/components/StatusTag/StatusTag';
import { ActionButtons, PersonDisplay } from '@/components/ui';
import {
  useApproveSop,
  useAssistSop,
  useInspectSop,
  useRejectSop,
  useRollbackSopVersion,
  useSaveSopChecklist,
  useSaveSopSection,
  useSopDetail,
  useSopCategories,
  useSopVersions,
  useSubmitSop,
} from '@/api/sop';
import { useOrganizationMembers } from '@/api/organization';
import { useAuthStore } from '@/store/useAuthStore';
import { formatDateTime } from '@/utils/date';

const { Text } = Typography;

export default function SopEditor() {
  const { t } = useTranslation();
  const { message, modal } = AntApp.useApp();
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const screens = Grid.useBreakpoint();
  const { hasPermission } = useAuthStore();
  const { data: sop, isLoading } = useSopDetail(id);
  const { data: versions = [] } = useSopVersions(id);
  const { data: members = [] } = useOrganizationMembers();
  const { data: categories = [] } = useSopCategories(sop?.industry);
  const saveSection = useSaveSopSection();
  const saveChecklist = useSaveSopChecklist();
  const assistSop = useAssistSop();
  const inspectSop = useInspectSop();
  const submitSop = useSubmitSop();
  const approveSop = useApproveSop();
  const rejectSop = useRejectSop();
  const rollbackVersion = useRollbackSopVersion();
  const [activeSection, setActiveSection] = useState('purpose');
  const [content, setContent] = useState('');
  const [isPreview, setIsPreview] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [checklistModalOpen, setChecklistModalOpen] = useState(false);
  const [sectionForm] = Form.useForm();
  const [checklistForm] = Form.useForm();

  const documents = useMemo(() => sop?.documents ?? [], [sop?.documents]);
  const currentDocument = useMemo(
    () => documents.find((item) => item.sectionKey === activeSection),
    [activeSection, documents],
  );
  const editable = Boolean(sop && ['draft', 'review'].includes(sop.status) && hasPermission('sop:update'));
  const ownerMember = members.find((member) => member.id === sop?.owner);
  const categoryLabel = categories.find((item) => item.code === sop?.category)?.name || sop?.category;
  const industryLabel = sop?.industry
    ? t(`sop.industry${sop.industry.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('')}`)
    : '-';

  useEffect(() => {
    if (!documents.length) return;
    if (!documents.some((item) => item.sectionKey === activeSection)) {
      queueMicrotask(() => setActiveSection(documents[0].sectionKey));
    }
  }, [activeSection, documents]);

  useEffect(() => {
    queueMicrotask(() => setContent(currentDocument?.content || ''));
  }, [currentDocument?.id, currentDocument?.content]);

  const save = async () => {
    if (!currentDocument) return;
    await saveSection.mutateAsync({
      sopId: id,
      sectionKey: currentDocument.sectionKey,
      data: {
        content,
        sectionTitle: currentDocument.sectionTitle,
        sortOrder: currentDocument.sortOrder,
        changeSummary: t('sop.ui.editorSaveSummary'),
      },
    });
    message.success(t('sop.ui.chapterSaved'));
  };

  const addSection = async () => {
    const values = await sectionForm.validateFields();
    await saveSection.mutateAsync({
      sopId: id,
      sectionKey: values.sectionKey,
      data: {
        content: values.content || t('sop.ui.chapterContentFallback'),
        sectionTitle: values.sectionTitle,
        sortOrder: values.sortOrder,
        changeSummary: t('sop.ui.newSectionSummary'),
      },
    });
    setSectionModalOpen(false);
    setActiveSection(values.sectionKey);
    message.success(t('sop.ui.sectionAdded'));
  };

  const openChecklist = () => {
    checklistForm.setFieldsValue({
      items: (sop?.checklistItems || []).map((item) => ({ ...item })),
    });
    setChecklistModalOpen(true);
  };

  const saveChecklistItems = async () => {
    const values = await checklistForm.validateFields();
    await saveChecklist.mutateAsync({ sopId: id, items: values.items || [] });
    setChecklistModalOpen(false);
    message.success(t('sop.ui.checklistSaved'));
  };

  const improveCurrentSection = async () => {
    const response = await assistSop.mutateAsync({
      mode: 'improve',
      name: sop?.name,
      description: sop?.description,
      industry: sop?.industry,
      category: sop?.category,
      sectionKey: activeSection,
      currentContent: content,
    });
    const sections = (response.data.sections || []) as Array<{ key?: string; content?: string }>;
    const generated = sections.find((item) => item.key === activeSection) || sections[0];
    if (!generated?.content) {
      message.warning(t('sop.ui.aiNoContent'));
      return;
    }
    setContent(generated.content);
    message.success(t('sop.ui.aiFilled'));
  };

  const inspectCompleteness = async () => {
    const response = await inspectSop.mutateAsync(id);
    const warnings = (response.data.completenessWarnings || []) as string[];
    modal.info({
      title: warnings.length ? t('sop.ui.inspectWarnings') : t('sop.ui.inspectPassed'),
      content: warnings.length ? (
        <ul className="mt-3 space-y-2 pl-5">
          {warnings.map((item: string) => <li key={item}>{item}</li>)}
        </ul>
      ) : t('sop.ui.inspectPassedDescription'),
    });
  };

  const generateChecklist = async () => {
    const response = await assistSop.mutateAsync({
      mode: 'checklist',
      name: sop?.name,
      description: sop?.description,
      industry: sop?.industry,
      category: sop?.category,
    });
    checklistForm.setFieldValue('items', response.data.checklistItems || []);
    message.success(t('sop.ui.aiChecklistGenerated'));
  };

  const submitReview = async () => {
    await submitSop.mutateAsync(id);
    message.success(t('sop.ui.submitted'));
  };

  const approve = async () => {
    await approveSop.mutateAsync(id);
    message.success(t('sop.ui.approvedSuccess'));
  };

  const reject = async () => {
    await rejectSop.mutateAsync(id);
    message.success(t('sop.ui.rejected'));
  };

  if (isLoading || !sop) {
    return <PageContainer title={t('sop.editor')}><Card loading /></PageContainer>;
  }

  const sectionNavigation = (
    <Space direction="vertical" className="w-full" size={4}>
      {documents.map((section, index) => (
        <Button
          key={section.sectionKey}
          type={activeSection === section.sectionKey ? 'primary' : 'text'}
          className="!h-auto w-full !justify-start !py-3 !text-left"
          onClick={() => setActiveSection(section.sectionKey)}
        >
          <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-xs">
            {index + 1}
          </span>
          {section.sectionTitle}
        </Button>
      ))}
      {editable && (
        <Button type="dashed" block icon={<PlusOutlined />} className="mt-2" onClick={() => setSectionModalOpen(true)}>
          {t('sop.ui.addSection')}
        </Button>
      )}
    </Space>
  );

  const checklistPanel = (
    <Card
      size="small"
      title={`${t('sop.ui.checklist')} (${sop.checklistItems?.length || 0})`}
      extra={editable ? <Button type="link" className="!px-0" onClick={openChecklist}>{t('sop.ui.checklistConfig')}</Button> : null}
      className="rounded-2xl"
    >
      <Space direction="vertical" className="w-full">
        {(sop.checklistItems || []).map((item) => (
          <div key={item.id || item.itemContent} className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-2">
              <Text strong>{item.itemContent}</Text>
              {item.required && <Tag color="red">{t('sop.ui.required')}</Tag>}
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              <Tag>{item.checkType}</Tag>
              {item.responsibleRole && <Tag color="blue">{item.responsibleRole}</Tag>}
            </div>
            {item.qualifiedStandard && <div className="mt-2 text-xs text-slate-500">{t('sop.ui.qualifiedStandard')}: {item.qualifiedStandard}</div>}
          </div>
        ))}
      </Space>
    </Card>
  );

  return (
    <PageContainer
      title={sop.name}
      description={`${sop.code} · v${sop.version} · ${industryLabel}`}
      extra={
        <ActionButtons
          items={[
            {
              key: 'back',
              label: t('sop.ui.backToDetail'),
              icon: <ArrowLeftOutlined />,
              size: 'middle',
              onClick: () => navigate(`/sop/${id}`),
            },
            {
              key: 'history',
              label: t('sop.ui.versionHistory'),
              icon: <HistoryOutlined />,
              size: 'middle',
              onClick: () => setHistoryOpen(true),
            },
            {
              key: 'save',
              label: t('sop.ui.saveChapter'),
              icon: <SaveOutlined />,
              type: 'primary',
              size: 'middle',
              disabled: !editable,
              loading: saveSection.isPending,
              onClick: save,
            },
            {
              key: 'submit',
              label: t('sop.submit'),
              icon: <SendOutlined />,
              size: 'middle',
              permission: 'sop:submit',
              disabled: sop.status !== 'draft',
              loading: submitSop.isPending,
              confirmTitle: t('sop.ui.submitBeforeCheck'),
              onClick: submitReview,
            },
            {
              key: 'approve',
              label: sop.workflowInstanceId ? t('sop.ui.approveWorkflow') : t('sop.ui.approveDirect'),
              icon: <CheckCircleOutlined />,
              type: 'primary',
              size: 'middle',
              permission: 'sop:approve',
              disabled: sop.status !== 'review',
              loading: approveSop.isPending,
              confirmTitle: t('sop.ui.approveConfirm'),
              onClick: approve,
            },
            {
              key: 'reject',
              label: t('sop.reject'),
              icon: <CloseCircleOutlined />,
              danger: true,
              size: 'middle',
              permission: 'sop:approve',
              disabled: sop.status !== 'review',
              loading: rejectSop.isPending,
              onClick: reject,
            },
          ]}
        />
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <StatusTag status={sop.status} type="sop" />
        <Tag color="blue">{categoryLabel || t('sop.ui.unclassified')}</Tag>
        <PersonDisplay
          compact
          person={{
            id: sop.owner,
            name: sop.ownerName || ownerMember?.realName,
            username: ownerMember?.username,
          }}
        />
        <Text type="secondary">{t('sop.ui.effectiveLabelShort')}: {sop.effectiveDate ? formatDateTime(sop.effectiveDate) : '-'}</Text>
        {!editable && <Alert className="ml-auto" type="warning" showIcon message={t('sop.ui.readonly')} />}
      </div>

      <div className={`grid gap-4 ${screens.xl ? 'grid-cols-[220px_minmax(0,1fr)_340px]' : 'grid-cols-1'}`}>
        <Card title={t('sop.ui.sectionNav')} className="h-fit rounded-2xl xl:sticky xl:top-4">
          {!screens.xl ? (
            <Select
              className="w-full"
              value={activeSection}
              onChange={setActiveSection}
              options={documents.map((item) => ({ label: item.sectionTitle, value: item.sectionKey }))}
            />
          ) : sectionNavigation}
        </Card>

        <Card
          className="min-w-0 rounded-2xl"
          title={currentDocument?.sectionTitle || t('sop.ui.sectionDefault')}
          extra={
            <Space>
              <Tag>v{currentDocument?.version || 1}</Tag>
              <Button type="link" className="!px-0" onClick={() => setIsPreview((value) => !value)}>
                {isPreview ? t('sop.ui.editMode') : t('sop.ui.livePreview')}
              </Button>
            </Space>
          }
        >
          {isPreview ? (
            <div className="min-h-[520px] rounded-xl bg-slate-50 p-5">
              <MarkdownPreview content={content || t('sop.ui.noContent')} />
            </div>
          ) : (
            <MonacoEditor
              value={content}
              onChange={(value) => setContent(value || '')}
              height={screens.xl ? 'calc(100vh - 330px)' : 520}
              readOnly={!editable}
              options={{
                minimap: { enabled: false },
                lineNumbers: 'on',
                wordWrap: 'on',
                glyphMargin: true,
              }}
            />
          )}
        </Card>

        <div className="space-y-4">
          <Card title={t('sop.ui.aiAssist')} size="small" className="rounded-2xl">
            <Text type="secondary">{t('sop.ui.aiModelHint')}</Text>
            <Button
              block
              icon={<RobotOutlined />}
              className="mt-3"
              disabled={!editable}
              loading={assistSop.isPending}
              onClick={improveCurrentSection}
            >
              {t('sop.ui.improveSection')}
            </Button>
            <Button block className="mt-2" loading={inspectSop.isPending} onClick={inspectCompleteness}>
              {t('sop.ui.inspectCompleteness')}
            </Button>
          </Card>
          <Card title={t('sop.ui.sectionProperties')} size="small" className="rounded-2xl">
            <div className="space-y-2 text-sm">
              <div><Text type="secondary">{t('sop.ui.sectionKey')}: </Text><Text className="font-mono">{currentDocument?.sectionKey}</Text></div>
              <div><Text type="secondary">{t('sop.ui.sortOrder')}: </Text>{currentDocument?.sortOrder}</div>
              <div><Text type="secondary">{t('sop.ui.characterCount')}: </Text>{content.length}</div>
              <div><Text type="secondary">{t('sop.ui.updatedAtLabel')}: </Text>{currentDocument?.updatedAt ? formatDateTime(currentDocument.updatedAt) : '-'}</div>
            </div>
          </Card>
          {checklistPanel}
        </div>
      </div>

      <Drawer title={t('sop.ui.versionHistory')} open={historyOpen} width={620} onClose={() => setHistoryOpen(false)}>
        <List
          dataSource={versions}
          renderItem={(version) => (
            <List.Item>
              <List.Item.Meta
                title={<Space><Tag>v{version.versionNumber}</Tag>{version.sectionTitle || version.sectionKey}</Space>}
                description={
                  <div>
                    <div>{version.changeSummary || t('sop.ui.sectionSaveSummary')}</div>
                    <Text type="secondary" className="text-xs">{formatDateTime(version.createdAt)}</Text>
                  </div>
                }
              />
              <Tag>{version.sectionKey}</Tag>
              {editable && (
                <Popconfirm
                  title={t('sop.ui.rollbackConfirm', { section: version.sectionTitle || version.sectionKey, version: version.versionNumber })}
                  onConfirm={async () => {
                    await rollbackVersion.mutateAsync({ sopId: id, versionId: version.id });
                    message.success(t('sop.ui.rollbackSuccess'));
                  }}
                >
                  <Button type="link" danger>{t('sop.ui.rollback')}</Button>
                </Popconfirm>
              )}
            </List.Item>
          )}
        />
      </Drawer>

      <Modal
        title={t('sop.ui.addSection')}
        open={sectionModalOpen}
        onCancel={() => setSectionModalOpen(false)}
        onOk={addSection}
        confirmLoading={saveSection.isPending}
      >
        <Form form={sectionForm} layout="vertical" className="pt-3">
          <Form.Item
            name="sectionKey"
            label={t('sop.ui.sectionKey')}
            rules={[
              { required: true, message: t('sop.ui.sectionKeyRequired') },
              { pattern: /^[a-zA-Z0-9_]{1,64}$/, message: t('sop.ui.sectionKeyPattern') },
            ]}
          >
            <Input placeholder="industry_specific" />
          </Form.Item>
          <Form.Item name="sectionTitle" label={t('sop.ui.sectionTitle')} rules={[{ required: true, message: t('sop.ui.sectionTitleRequired') }]}>
            <Input placeholder={t('sop.ui.sectionTitlePlaceholder')} />
          </Form.Item>
          <Form.Item name="sortOrder" label={t('sop.ui.sortOrder')} initialValue={200}>
            <Input type="number" />
          </Form.Item>
          <Form.Item name="content" label={t('sop.ui.initialContent')}>
            <Input.TextArea rows={5} placeholder={t('sop.ui.initialContentPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('sop.ui.checklistDialog')}
        open={checklistModalOpen}
        width={800}
        onCancel={() => setChecklistModalOpen(false)}
        onOk={saveChecklistItems}
        confirmLoading={saveChecklist.isPending}
      >
        <Form form={checklistForm} layout="vertical" className="pt-3">
          <div className="mb-3 flex justify-end">
            <Button icon={<RobotOutlined />} loading={assistSop.isPending} onClick={generateChecklist}>
              {t('sop.ui.aiChecklist')}
            </Button>
          </div>
          <Form.List name="items">
            {(fields, { add, remove }) => (
              <Space direction="vertical" className="w-full">
                {fields.map((field) => (
                  <Card key={field.key} size="small" className="rounded-xl">
                    <Row gutter={12}>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name={[field.name, 'itemContent']}
                          label={t('sop.ui.itemContent')}
                          rules={[{ required: true, message: t('sop.ui.itemContentRequired') }]}
                        >
                          <Input />
                        </Form.Item>
                      </Col>
                      <Col xs={12} md={6}>
                        <Form.Item name={[field.name, 'checkType']} label={t('sop.ui.checkType')}>
                          <Select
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
                      </Col>
                      <Col xs={12} md={6}>
                        <Form.Item name={[field.name, 'required']} label={t('sop.ui.required')}>
                          <Select options={[{ value: true, label: t('sop.ui.yes') }, { value: false, label: t('sop.ui.no') }]} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item name={[field.name, 'qualifiedStandard']} label={t('sop.ui.qualifiedStandard')}>
                          <Input />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item name={[field.name, 'responsibleRole']} label={t('sop.ui.responsibleRole')}>
                          <Input />
                        </Form.Item>
                      </Col>
                      <Col span={24}>
                        <Button danger type="link" icon={<DeleteOutlined />} onClick={() => remove(field.name)}>
                          {t('sop.ui.deleteChecklist')}
                        </Button>
                      </Col>
                    </Row>
                  </Card>
                ))}
                <Button block type="dashed" icon={<PlusOutlined />} onClick={() => add({ checkType: 'yes_no', required: true })}>
                  {t('sop.ui.addChecklist')}
                </Button>
              </Space>
            )}
          </Form.List>
        </Form>
      </Modal>
    </PageContainer>
  );
}
