import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Checkbox,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Progress,
  Radio,
  Row,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  PlayCircleOutlined,
  SaveOutlined,
  SignatureOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import ImageUpload from '@/components/SopExecution/ImageUpload';
import ScanInput from '@/components/SopExecution/ScanInput';
import SignaturePad from '@/components/SopExecution/SignaturePad';
import {
  useCreateSopExecution,
  useExecutionDetail,
  useSopDetail,
  useSubmitSopExecution,
  useUpdateSopExecution,
} from '@/api/sop';
import type { SopExecution, SopExecutionChecklistResult } from '@/types/sop';

const { Paragraph, Text, Title } = Typography;

export default function SopExecute() {
  const { t } = useTranslation();
  const { message } = AntApp.useApp();
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const executionId = searchParams.get('executionId') || '';
  const { data: sop } = useSopDetail(id);
  const { data: fetchedExecution } = useExecutionDetail(executionId);
  const createExecution = useCreateSopExecution();
  const updateExecution = useUpdateSopExecution();
  const submitExecution = useSubmitSopExecution();
  const [createdExecution, setCreatedExecution] = useState<SopExecution>();
  const [checklist, setChecklist] = useState<SopExecutionChecklistResult[]>([]);
  const [stepProgress, setStepProgress] = useState<Record<string, boolean>>({});
  const [exceptions, setExceptions] = useState<Array<Record<string, unknown>>>([]);
  const [signatures, setSignatures] = useState<Array<Record<string, unknown>>>([]);
  const [remark, setRemark] = useState('');
  const [exceptionOpen, setExceptionOpen] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [exceptionForm] = Form.useForm();
  const [signatureForm] = Form.useForm();
  const execution = fetchedExecution || createdExecution;
  const open = Boolean(execution && ['pending', 'in_progress', 'overdue'].includes(execution.status));

  useEffect(() => {
    if (!execution) return;
    queueMicrotask(() => {
      setChecklist((execution.checklistResult || []).map((item) => ({ ...item })));
      setStepProgress(execution.stepProgress || {});
      setExceptions(execution.exceptionRecords || []);
      setSignatures(execution.signatures || []);
      setRemark(execution.remark || '');
    });
  }, [execution]);

  const completedRequired = checklist.filter((item) => item.required && item.completed).length;
  const requiredTotal = checklist.filter((item) => item.required).length;
  const checklistPercent = checklist.length
    ? Math.round((checklist.filter((item) => item.completed).length / checklist.length) * 100)
    : 0;
  const stepPercent = Object.keys(stepProgress).length
    ? Math.round((Object.values(stepProgress).filter(Boolean).length / Object.keys(stepProgress).length) * 100)
    : 0;

  const payload = useMemo(() => ({
    checklistResult: checklist,
    stepProgress,
    exceptionRecords: exceptions,
    signatures,
    remark,
  }), [checklist, exceptions, remark, signatures, stepProgress]);

  const start = async () => {
    const response = await createExecution.mutateAsync(id);
    setCreatedExecution(response.data);
    setSearchParams({ executionId: response.data.id });
    message.success(t('sop.ui.executionStarted'));
  };

  const save = async () => {
    if (!execution) return;
    const response = await updateExecution.mutateAsync({ id: execution.id, data: payload });
    setCreatedExecution(response.data);
    message.success(t('sop.ui.progressSaved'));
  };

  const submit = async () => {
    if (!execution) return;
    if (completedRequired < requiredTotal) {
      message.error(t('sop.ui.requiredIncomplete', { count: requiredTotal - completedRequired }));
      return;
    }
    if (!signatures.length) {
      message.warning(t('sop.ui.signatureRequired'));
      return;
    }
    const response = await submitExecution.mutateAsync({ id: execution.id, data: payload });
    setCreatedExecution(response.data);
    message.success(t('sop.ui.executionSubmitted'));
    navigate(`/sop/executions`);
  };

  const updateChecklist = (index: number, patch: Partial<SopExecutionChecklistResult>) => {
    setChecklist((previous) => previous.map((item, itemIndex) =>
      itemIndex === index ? { ...item, ...patch } : item));
  };

  const addException = async () => {
    const values = await exceptionForm.validateFields();
    setExceptions((previous) => [...previous, {
      ...values,
      reportedAt: new Date().toISOString(),
    }]);
    setExceptionOpen(false);
    exceptionForm.resetFields();
  };

  const addSignature = async () => {
    const values = await signatureForm.validateFields();
    setSignatures((previous) => [...previous, {
      ...values,
      signedAt: new Date().toISOString(),
    }]);
    setSignatureOpen(false);
    signatureForm.resetFields();
  };

  if (!sop) {
    return <PageContainer title={t('sop.ui.executeSop')}><Card loading /></PageContainer>;
  }

  return (
    <PageContainer
      title={execution ? t('sop.ui.executionTitle', { name: sop.name }) : sop.name}
      description={`${sop.code} · ${t('sop.ui.executionVersionLabel', { version: execution?.sopVersion || sop.version })}`}
      extra={
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(`/sop/${id}`)}>{t('sop.ui.back')}</Button>
          {open && <Button icon={<SaveOutlined />} loading={updateExecution.isPending} onClick={save}>{t('sop.ui.saveProgress')}</Button>}
          {open && (
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              loading={submitExecution.isPending}
              onClick={submit}
            >
              {t('sop.ui.submitExecution')}
            </Button>
          )}
        </Space>
      }
    >
      {!execution ? (
        <Card className="mx-auto max-w-3xl rounded-3xl text-center">
          <div className="py-10">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-blue-50 text-4xl text-blue-600">
              <PlayCircleOutlined />
            </div>
            <Title level={2}>{t('sop.ui.readyTitle')}</Title>
            <Paragraph className="mx-auto max-w-xl text-slate-500">{t('sop.ui.readyDescription')}</Paragraph>
            <Button type="primary" size="large" icon={<PlayCircleOutlined />} loading={createExecution.isPending} onClick={start}>
              {t('sop.ui.startExecution')}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Space direction="vertical" size="large" className="min-w-0">
            <Card className="rounded-2xl">
              <Row gutter={[18, 18]}>
                <Col xs={24} md={8}><Progress type="circle" percent={stepPercent} size={100} format={() => `${stepPercent}%`} /><div className="mt-2 text-center text-sm">{t('sop.ui.stepProgress')}</div></Col>
                <Col xs={24} md={8}><Progress type="circle" percent={checklistPercent} size={100} format={() => `${checklistPercent}%`} /><div className="mt-2 text-center text-sm">{t('sop.ui.checklistProgress')}</div></Col>
                <Col xs={24} md={8}>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="text-sm text-slate-500">{t('sop.ui.requiredItems')}</div>
                    <div className="mt-2 text-2xl font-semibold">{completedRequired} / {requiredTotal}</div>
                    <Tag className="mt-2" color={completedRequired === requiredTotal ? 'success' : 'warning'}>
                      {completedRequired === requiredTotal ? t('sop.ui.submitReady') : t('sop.ui.submitNotReady')}
                    </Tag>
                  </div>
                </Col>
              </Row>
            </Card>

            <Card title={t('sop.ui.procedure')} className="rounded-2xl">
              <Space direction="vertical" className="w-full">
                {(sop.documents || []).filter((section) => section.sectionKey !== 'checklist').map((section, index) => (
                  <Card key={section.sectionKey} size="small" className="rounded-xl">
                    <Checkbox
                      checked={Boolean(stepProgress[section.sectionKey])}
                      disabled={!open}
                      onChange={(event) => setStepProgress((previous) => ({
                        ...previous,
                        [section.sectionKey]: event.target.checked,
                      }))}
                    >
                      <span className="font-medium">{index + 1}. {section.sectionTitle}</span>
                    </Checkbox>
                    <div className="mt-2 whitespace-pre-wrap text-sm text-slate-500">
                      {section.content || t('sop.ui.procedureFallback')}
                    </div>
                  </Card>
                ))}
              </Space>
            </Card>

            <Card title={t('sop.ui.checklist')} className="rounded-2xl">
              <Alert
                className="mb-4"
                type="info"
                showIcon
                message={t('sop.ui.requiredHint', { completed: completedRequired, total: requiredTotal })}
              />
              <Space direction="vertical" size="middle" className="w-full">
                {checklist.map((item, index) => (
                  <Card key={item.itemId} size="small" className={item.completed ? 'rounded-xl border-emerald-200 bg-emerald-50/40' : 'rounded-xl'}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Text strong>{item.itemContent}</Text>
                          {item.required && <Tag color="red">{t('sop.ui.required')}</Tag>}
                          <Tag>{item.checkType}</Tag>
                        </div>
                        {item.qualifiedStandard && <div className="mt-2 text-xs text-slate-500">{t('sop.ui.qualifiedStandard')}: {String(item.qualifiedStandard)}</div>}
                      </div>
                      <Checkbox
                        checked={Boolean(item.completed)}
                        disabled={!open}
                        onChange={(event) => updateChecklist(index, { completed: event.target.checked })}
                      >
                        {t('sop.ui.completed')}
                      </Checkbox>
                    </div>
                    <div className="mt-3">
                      {item.checkType === 'yes_no' && (
                        <Radio.Group
                          disabled={!open}
                          value={item.value}
                          onChange={(event) => updateChecklist(index, { value: event.target.value, completed: true })}
                        >
                          <Radio value={true}>{t('sop.ui.conforming')}</Radio>
                          <Radio value={false}>{t('sop.ui.nonConforming')}</Radio>
                        </Radio.Group>
                      )}
                      {item.checkType === 'number' && (
                        <InputNumber
                          disabled={!open}
                          value={item.value as number}
                          onChange={(value) => updateChecklist(index, { value, completed: value !== null && value !== undefined })}
                          placeholder={t('sop.ui.numberPlaceholder')}
                          className="w-full"
                        />
                      )}
                      {item.checkType === 'text' && (
                        <Input
                          disabled={!open}
                          value={String(item.value || '')}
                          onChange={(event) => updateChecklist(index, {
                            value: event.target.value,
                            completed: Boolean(event.target.value.trim()),
                          })}
                          placeholder={t('sop.ui.resultPlaceholder')}
                        />
                      )}
                      {item.checkType === 'photo' && (
                        <ImageUpload
                          disabled={!open}
                          value={String(item.value || '')}
                          onChange={(value) => updateChecklist(index, {
                            value,
                            completed: Boolean(value),
                          })}
                        />
                      )}
                      {item.checkType === 'scan' && (
                        <ScanInput
                          disabled={!open}
                          value={String(item.value || '')}
                          onChange={(value) => updateChecklist(index, {
                            value,
                            completed: Boolean(value.trim()),
                          })}
                        />
                      )}
                      {item.checkType === 'signature' && (
                        <SignaturePad
                          disabled={!open}
                          value={String(item.value || '')}
                          onChange={(value) => updateChecklist(index, {
                            value,
                            completed: Boolean(value),
                          })}
                        />
                      )}
                      <Input
                        className="mt-2"
                        disabled={!open}
                        value={String(item.remark || '')}
                        onChange={(event) => updateChecklist(index, { remark: event.target.value })}
                        placeholder={t('sop.ui.remarkPlaceholder')}
                      />
                    </div>
                  </Card>
                ))}
              </Space>
            </Card>
          </Space>

          <Space direction="vertical" size="large">
            <Card title={t('sop.ui.exceptionReport')} className="rounded-2xl" extra={open ? <Button type="link" className="!px-0" onClick={() => setExceptionOpen(true)}>{t('sop.ui.report')}</Button> : null}>
              {exceptions.length === 0 ? (
                <Text type="secondary">{t('sop.ui.exceptionHint')}</Text>
              ) : (
                <Space direction="vertical" className="w-full">
                  {exceptions.map((item, index) => (
                    <Card key={index} size="small" className="border-red-100 bg-red-50/50">
                      <Space><ExclamationCircleOutlined className="text-red-500" /><Text strong>{String(item.type || t('sop.ui.exceptionDefault'))}</Text></Space>
                      <div className="mt-2 text-sm">{String(item.description || '-')}</div>
                    </Card>
                  ))}
                </Space>
              )}
            </Card>

            <Card title={t('sop.ui.signatures')} className="rounded-2xl" extra={open ? <Button type="link" className="!px-0" onClick={() => setSignatureOpen(true)}>{t('sop.ui.sign')}</Button> : null}>
              {signatures.length === 0 ? (
                <Text type="secondary">{t('sop.ui.signatureHint')}</Text>
              ) : (
                <Space direction="vertical" className="w-full">
                  {signatures.map((item, index) => (
                    <div key={index} className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
                      <Space><SignatureOutlined className="text-emerald-600" /><Text strong>{String(item.name || '-')}</Text><Tag>{String(item.role || t('sop.ui.executorRole'))}</Tag></Space>
                    </div>
                  ))}
                </Space>
              )}
            </Card>

            <Card title={t('sop.ui.executionRemark')} className="rounded-2xl">
              <Input.TextArea
                rows={5}
                disabled={!open}
                value={remark}
                onChange={(event) => setRemark(event.target.value)}
                placeholder={t('sop.ui.executionRemarkPlaceholder')}
              />
            </Card>
          </Space>
        </div>
      )}

      <Modal title={t('sop.ui.exceptionReport')} open={exceptionOpen} onCancel={() => setExceptionOpen(false)} onOk={addException}>
        <Form form={exceptionForm} layout="vertical" className="pt-3">
          <Form.Item name="type" label={t('sop.ui.exceptionType')} rules={[{ required: true }]}>
            <Select options={[
              { value: 'equipment', label: t('sop.ui.exceptionEquipment') },
              { value: 'material', label: t('sop.ui.exceptionMaterial') },
              { value: 'environment', label: t('sop.ui.exceptionEnvironment') },
              { value: 'personnel', label: t('sop.ui.exceptionPersonnel') },
              { value: 'quality', label: t('sop.ui.exceptionQuality') },
              { value: 'other', label: t('sop.ui.exceptionOther') },
            ]} />
          </Form.Item>
          <Form.Item name="description" label={t('sop.ui.exceptionDescription')} rules={[{ required: true }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
          <Form.Item name="evidence" label={t('sop.ui.evidence')}>
            <Input placeholder={t('sop.ui.evidencePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title={t('sop.ui.signatures')} open={signatureOpen} onCancel={() => setSignatureOpen(false)} onOk={addSignature}>
        <Form form={signatureForm} layout="vertical" className="pt-3" initialValues={{ role: t('sop.ui.executorRole') }}>
          <Form.Item name="name" label={t('sop.ui.signer')} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label={t('sop.ui.signerRole')} rules={[{ required: true }]}>
            <Select options={[
              { value: t('sop.ui.executorRole'), label: t('sop.ui.executorRole') },
              { value: t('sop.ui.inspectorRole'), label: t('sop.ui.inspectorRole') },
              { value: t('sop.ui.ownerRole'), label: t('sop.ui.ownerRole') },
            ]} />
          </Form.Item>
          <Form.Item name="confirmation" label={t('sop.ui.signatures')} valuePropName="checked" rules={[{ validator: (_, value) => value ? Promise.resolve() : Promise.reject(new Error(t('sop.ui.signerValidation'))) }]}>
            <Checkbox>{t('sop.ui.signerConfirmation')}</Checkbox>
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
}
