/**
 * App 根组件
 * 支持亮色/暗色主题切换 + 国际化
 * Ant Design 与全局 CSS 共用同一套语义 token。
 */
import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider, App as AntApp, theme as antdTheme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import { useAppStore } from './store/useAppStore';
import router from './router';
import { registerGlobalMessageApi } from './utils/antdMessageBridge';
import { queryClient } from './lib/queryClient';
import { BRAND_PRIMARY, BRAND_PRIMARY_DARK, BRAND_PRIMARY_LIGHT } from './theme/tokens';
import './pages/evaluation/evals.css';

export default function App() {
  const { theme, locale } = useAppStore();
  const isDark = theme === 'dark';
  const fontFamily = "'Fira Sans', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  const fontFamilyCode = "'Fira Code', 'JetBrains Mono', 'SFMono-Regular', Consolas, monospace";

  // 切换主题时更新 HTML 的 data-theme 属性
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  // 根据语言选择Ant Design语言包
  const antdLocale = locale === 'zh-CN' ? zhCN : enUS;

  return (
    <ConfigProvider
      locale={antdLocale}
      theme={{
        token: {
          colorPrimary: BRAND_PRIMARY,
          colorInfo: BRAND_PRIMARY,
          colorSuccess: '#15803D',
          colorWarning: '#EA580C',
          colorError: '#DC2626',
          colorLink: BRAND_PRIMARY,
          borderRadius: 8,
          borderRadiusLG: 16,
          borderRadiusSM: 8,
          borderRadiusXS: 4,
          fontFamily,
          fontFamilyCode,
          fontSize: 14,
          controlHeight: 40,
          controlHeightLG: 52,
          lineWidth: 1,
          colorBgBase: isDark ? '#07111F' : '#F4F7FB',
          colorBgContainer: isDark ? '#0E1A2B' : '#FFFFFF',
          colorBgElevated: isDark ? '#122034' : '#FFFFFF',
          colorBgLayout: 'var(--color-bg-layout)',
          colorBgTextHover: 'var(--color-primary-bg)',
          colorBgTextActive: 'var(--color-primary-bg-hover)',
          colorText: 'var(--color-text-primary)',
          colorTextSecondary: 'var(--color-text-secondary)',
          colorTextTertiary: 'var(--color-text-tertiary)',
          colorBorder: isDark ? 'rgba(168, 183, 203, 0.18)' : 'rgba(100, 116, 139, 0.16)',
          colorBorderSecondary: isDark ? 'rgba(168, 183, 203, 0.12)' : 'rgba(148, 163, 184, 0.16)',
          boxShadowSecondary: isDark
            ? '0 24px 64px rgba(2, 6, 23, 0.48)'
            : '0 18px 40px rgba(15, 23, 42, 0.08)',
        },
        algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        components: {
          Layout: {
            headerBg: 'transparent',
            siderBg: 'transparent',
            bodyBg: 'transparent',
          },
          Card: {
            colorBgContainer: isDark ? '#0E1A2B' : '#FFFFFF',
            boxShadow: 'none',
          },
          Menu: {
            itemBg: 'transparent',
            subMenuItemBg: 'transparent',
            itemColor: isDark ? '#9FB0C7' : '#51607B',
            itemSelectedBg: 'var(--color-primary-bg-hover)',
            itemSelectedColor: isDark ? '#F5F7FF' : '#1E1B4B',
            itemHoverBg: 'var(--color-primary-bg)',
            itemHoverColor: isDark ? '#F5F7FF' : '#312E81',
            itemActiveBg: 'var(--color-primary-bg-hover)',
            popupBg: isDark ? '#122034' : '#FFFFFF',
          },
          Button: {
            fontWeight: 600,
            contentFontSize: 14,
            contentFontSizeLG: 15,
            defaultColor: isDark ? '#D5E2F2' : '#23314C',
            defaultBg: isDark ? 'rgba(14, 26, 43, 0.92)' : '#FFFFFF',
            defaultBorderColor: isDark ? 'rgba(168, 183, 203, 0.18)' : 'rgba(100, 116, 139, 0.18)',
            defaultHoverColor: isDark ? '#F5F7FF' : '#1E1B4B',
            defaultHoverBg: 'var(--color-primary-bg)',
            defaultHoverBorderColor: BRAND_PRIMARY,
            defaultActiveBg: 'var(--color-primary-bg-hover)',
            defaultActiveBorderColor: BRAND_PRIMARY_DARK,
            defaultActiveColor: isDark ? '#FFFFFF' : '#1E1B4B',
            primaryShadow: '0 10px 24px rgba(37, 99, 235, 0.24)',
          },
          Dropdown: {
            colorBgElevated: isDark ? '#122034' : '#FFFFFF',
            colorText: isDark ? '#F5F7FF' : '#172033',
            controlItemBgHover: 'var(--color-primary-bg)',
            controlItemBgActive: 'var(--color-primary-bg-hover)',
          },
          Switch: {
            colorPrimary: BRAND_PRIMARY,
            colorPrimaryHover: BRAND_PRIMARY_LIGHT,
            handleBg: '#ffffff',
            trackMinWidth: 44,
          },
          Avatar: {
            colorBgBase: 'var(--color-primary-bg-hover)',
            colorTextPlaceholder: isDark ? '#E5EEF9' : '#312E81',
          },
          Table: {
            headerBg: isDark ? 'rgba(15, 23, 42, 0.88)' : '#F8FAFC',
            headerColor: isDark ? '#D9E3F1' : '#324154',
            rowHoverBg: 'var(--color-primary-bg)',
            colorBgContainer: 'transparent',
            borderColor: isDark ? 'rgba(168, 183, 203, 0.14)' : 'rgba(148, 163, 184, 0.18)',
          },
          Input: {
            activeBorderColor: BRAND_PRIMARY,
            hoverBorderColor: BRAND_PRIMARY,
            activeShadow: '0 0 0 3px var(--color-primary-bg-hover)',
          },
          Select: {
            optionActiveBg: 'var(--color-primary-bg)',
            optionSelectedBg: 'var(--color-primary-bg-hover)',
            activeBorderColor: BRAND_PRIMARY,
            hoverBorderColor: BRAND_PRIMARY,
          },
          Tabs: {
            itemSelectedColor: isDark ? '#FFFFFF' : '#1E1B4B',
            itemColor: isDark ? '#A8B7CB' : '#52607A',
            itemHoverColor: isDark ? '#FFFFFF' : '#312E81',
            inkBarColor: BRAND_PRIMARY,
          },
          Drawer: {
            colorBgElevated: isDark ? '#0E1A2B' : '#FFFFFF',
          },
          Modal: {
            contentBg: isDark ? '#0E1A2B' : '#FFFFFF',
            headerBg: 'transparent',
          },
          Tag: {
            defaultBg: 'var(--color-primary-bg)',
            defaultColor: isDark ? '#D9E3F1' : '#312E81',
          },
          Breadcrumb: {
            itemColor: isDark ? '#7D8CA5' : '#70809B',
            lastItemColor: isDark ? '#E5EEF9' : '#172033',
          },
        },
      }}
    >
      <AntApp>
        <AntdFeedbackRegistrar />
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AntApp>
    </ConfigProvider>
  );
}

function AntdFeedbackRegistrar() {
  const { message } = AntApp.useApp();

  useEffect(() => {
    registerGlobalMessageApi(message);
  }, [message]);

  return null;
}
