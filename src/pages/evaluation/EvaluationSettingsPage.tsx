import { useEffect } from 'react';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Switch,
  Typography,
  message,
} from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import {
  useEvaluationSetting,
  useSaveEvaluationSetting,
} from '@/api/evaluation';
import EvaluationPageHeader from './components/EvaluationPageHeader';
import { FieldHelp } from '@/components/ui';

const { Paragraph, Text } = Typography;

interface SettingCardProps {
  settingKey: string;
  title: string;
  description: string;
  children: React.ReactNode;
  toValues: (values: Record<string, unknown>) => Record<string, unknown>;
  form: ReturnType<typeof Form.useForm>[0];
}

function SettingCard({
  settingKey,
  title,
  description,
  children,
  toValues,
  form,
}: SettingCardProps) {
  const { t } = useTranslation();
  const setting = useEvaluationSetting(settingKey);
  const save = useSaveEvaluationSetting();

  useEffect(() => {
    if (setting.data) form.setFieldsValue(setting.data);
  }, [form, setting.data]);

  const submit = async () => {
    const values = await form.validateFields();
    await save.mutateAsync({ key: settingKey, value: toValues(values as Record<string, unknown>) });
    message.success(t('evaluation.console.settings.saved', { title }));
  };

  return (
    <Card
      className="evals-panel"
      title={title}
      extra={<Button type="primary" icon={<SaveOutlined />} onClick={submit} loading={save.isPending}>{t('evaluation.console.common.save')}</Button>}
    >
      <Paragraph type="secondary">{description}</Paragraph>
      <Form form={form} layout="vertical">{children}</Form>
    </Card>
  );
}

export default function EvaluationSettingsPage() {
  const { t } = useTranslation();
  const [thresholdForm] = Form.useForm();
  const [budgetForm] = Form.useForm();
  const [samplingForm] = Form.useForm();
  const [judgeForm] = Form.useForm();

  return (
    <div className="evals-page">
      <EvaluationPageHeader
        kicker="EVALS / SETTINGS"
        title={t('evaluation.console.settings.title')}
        description={t('evaluation.console.settings.description')}
        status="ROLE-GATED"
      />

      <div className="mb-5 flex items-center gap-2 text-sm text-slate-600">
        <span>{t('evaluation.console.settings.hardGateTitle')}</span>
        <FieldHelp
          mode="popover"
          title={t('evaluation.console.settings.hardGateTitle')}
          content={t('evaluation.console.settings.hardGateDescription')}
        />
      </div>

      <Row gutter={[20, 20]}>
        <Col xs={24} xl={12}>
          <SettingCard
            settingKey="thresholds"
            title={t('evaluation.console.settings.thresholdTitle')}
            description={t('evaluation.console.settings.thresholdDescription')}
            form={thresholdForm}
            toValues={(values) => values}
          >
            <Form.Item name="defaultPassScore" label={t('evaluation.console.settings.defaultPassScore')}>
              <InputNumber min={0} max={100} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="retrievalThreshold" label={t('evaluation.console.settings.retrievalThreshold')}>
              <InputNumber min={0} max={1} step={0.05} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="hardGateStrict" label={t('evaluation.console.settings.hardGateStrict')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="sampleSizeWarning" label={t('evaluation.console.settings.sampleSizeWarning')}>
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
          </SettingCard>
        </Col>

        <Col xs={24} xl={12}>
          <SettingCard
            settingKey="budget"
            title={t('evaluation.console.settings.budgetTitle')}
            description={t('evaluation.console.settings.budgetDescription')}
            form={budgetForm}
            toValues={(values) => values}
          >
            <Form.Item name="defaultLimit" label={t('evaluation.console.settings.defaultLimit')}>
              <InputNumber min={0} precision={4} style={{ width: '100%' }} addonBefore="$" />
            </Form.Item>
            <Form.Item name="currency" label={t('evaluation.console.settings.currency')}>
              <Select options={[{ value: 'USD', label: 'USD' }, { value: 'CNY', label: 'CNY' }]} />
            </Form.Item>
            <Form.Item name="stopOnExhaustion" label={t('evaluation.console.settings.stopOnExhaustion')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="preservePartial" label={t('evaluation.console.settings.preservePartial')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </SettingCard>
        </Col>

        <Col xs={24} xl={12}>
          <SettingCard
            settingKey="sampling"
            title={t('evaluation.console.settings.samplingTitle')}
            description={t('evaluation.console.settings.samplingDescription')}
            form={samplingForm}
            toValues={(values) => values}
          >
            <Form.Item name="enabled" label={t('evaluation.console.settings.enableSampling')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="rate" label={t('evaluation.console.settings.rate')}>
              <InputNumber min={0} max={1} step={0.01} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="failureOnly" label={t('evaluation.console.settings.failureOnly')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </SettingCard>
        </Col>

        <Col xs={24} xl={12}>
          <SettingCard
            settingKey="judges"
            title={t('evaluation.console.settings.judgeTitle')}
            description={t('evaluation.console.settings.judgeDescription')}
            form={judgeForm}
            toValues={(values) => ({
              modelIds: values.modelIds,
              promptVersion: values.promptVersion,
              pairWise: values.pairWise,
              calibrationDatasetVersionId: values.calibrationDatasetVersionId,
              minimumAlignmentRate: Number(values.minimumAlignmentRate || 0),
            })}
          >
            <Form.Item name="modelIds" label={t('evaluation.console.settings.judgeModelIds')}>
              <Input placeholder={t('evaluation.console.settings.judgeModelPlaceholder')} />
            </Form.Item>
            <Form.Item name="promptVersion" label={t('evaluation.console.settings.promptVersion')}>
              <Input placeholder="judge.qa.v1" />
            </Form.Item>
            <Form.Item name="pairWise" label={t('evaluation.console.settings.pairWise')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="calibrationDatasetVersionId" label={t('evaluation.console.settings.calibrationDataset')}>
              <Input placeholder={t('evaluation.console.settings.calibrationPlaceholder')} />
            </Form.Item>
            <Form.Item name="minimumAlignmentRate" label={t('evaluation.console.settings.minimumAlignment')}>
              <InputNumber min={0} max={1} step={0.01} style={{ width: '100%' }} />
            </Form.Item>
          </SettingCard>
        </Col>
      </Row>
      <Text type="secondary">
        {t('evaluation.console.settings.footnote')}
      </Text>
    </div>
  );
}
