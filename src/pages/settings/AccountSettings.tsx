import { Button, Descriptions, Select, Space, Switch, Tag, Typography } from 'antd';
import { LogoutOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import { ConfigSection, PersonDisplay } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { logout } from '@/api/auth';

/** 账户设置承接个人身份、外观和语言偏好，不再使用开发中占位页。 */
export default function AccountSettings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userInfo = useAuthStore((state) => state.userInfo);
  const clearAuth = useAuthStore((state) => state.logout);
  const { theme, locale, setTheme, setLocale } = useAppStore();

  const signOut = async () => {
    try {
      await logout();
    } finally {
      clearAuth();
      navigate('/login', { replace: true });
    }
  };

  return (
    <PageContainer
      title={t('accountSettings.title')}
      description={t('accountSettings.description')}
      extra={(
        <Button danger icon={<LogoutOutlined />} onClick={() => void signOut()}>
          {t('user.logout')}
        </Button>
      )}
    >
      <div className="settings-stack">
        <ConfigSection title={t('accountSettings.profileTitle')}>
          <Descriptions column={{ xs: 1, md: 2 }} items={[
            {
              key: 'identity',
              label: t('accountSettings.identity'),
              children: <PersonDisplay person={{
                id: userInfo?.id,
                name: userInfo?.nickname,
                username: userInfo?.username,
                avatarUrl: userInfo?.avatar,
              }} />,
            },
            {
              key: 'tenant',
              label: t('accountSettings.tenant'),
              children: userInfo?.tenantId || '—',
            },
            {
              key: 'roles',
              label: t('accountSettings.roles'),
              children: (
                <Space wrap>
                  {(userInfo?.roles ?? []).map((role) => <Tag key={role}>{role}</Tag>)}
                </Space>
              ),
            },
            {
              key: 'email',
              label: t('accountSettings.email'),
              children: userInfo?.email || '—',
            },
          ]} />
        </ConfigSection>

        <ConfigSection
          title={t('accountSettings.appearanceTitle')}
          description={t('accountSettings.appearanceDescription')}
        >
          <div className="settings-preferences">
            <label className="settings-preferences__row">
              <span>
                <Typography.Text strong>{t('accountSettings.darkMode')}</Typography.Text>
                <Typography.Text type="secondary">{t('accountSettings.darkModeHint')}</Typography.Text>
              </span>
              <Switch
                checked={theme === 'dark'}
                onChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                aria-label={t('accountSettings.darkMode')}
              />
            </label>
            <label className="settings-preferences__row">
              <span>
                <Typography.Text strong>{t('accountSettings.language')}</Typography.Text>
                <Typography.Text type="secondary">{t('accountSettings.languageHint')}</Typography.Text>
              </span>
              <Select
                value={locale}
                onChange={setLocale}
                options={[
                  { value: 'zh-CN', label: '简体中文' },
                  { value: 'en-US', label: 'English' },
                ]}
              />
            </label>
          </div>
        </ConfigSection>
      </div>
    </PageContainer>
  );
}
