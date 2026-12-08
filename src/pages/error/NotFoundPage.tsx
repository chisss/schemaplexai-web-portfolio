import { Button, Result } from 'antd';
import { HomeOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';

export default function NotFoundPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <PageContainer title={t('route.notFoundTitle')}>
      <Result
        status="404"
        title={t('route.notFound')}
        subTitle={t('route.notFoundDescription')}
        extra={(
          <Button type="primary" icon={<HomeOutlined />} onClick={() => navigate('/', { replace: true })}>
            {t('route.backHome')}
          </Button>
        )}
      />
    </PageContainer>
  );
}
