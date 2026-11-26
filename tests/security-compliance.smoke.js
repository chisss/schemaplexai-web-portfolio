// 在已登录的 Playwright CLI 会话中运行：run-code --filename tests/security-compliance.smoke.js
// 仅拦截读取接口，不创建或修改真实策略；覆盖非空绑定、空绑定和跨域切换。
async (page) => {
  const baseUrl = new URL(page.url()).origin;
  const scopes = { tenant: '租户级', agent: 'Agent', workflow: '工作流', project: '工作空间' };
  const policies = ['runtime', 'data', 'risk'].map((domainCode) => ({
    id: `regression-${domainCode}`, policyCode: `regression-${domainCode}`,
    policyName: `回归策略-${domainCode}`, domainCode, policyType: 'tool_guard',
    policyScope: 'tenant', status: 'active', enforcementMode: 'warn', riskLevel: 'high', version: 1,
  }));
  const pack = {
    id: 'regression-pack', packCode: 'regression-pack', packName: '回归规则包',
    industryCode: 'finance', status: 'active', defaultAction: 'warn', packVersion: 1, items: [],
  };
  let emptyBindings = false;
  const errors = [];
  const onError = (error) => errors.push(error.message);
  const handler = async (route) => {
    if (route.request().resourceType() === 'document') {
      await route.continue();
      return;
    }
    const url = new URL(route.request().url());
    const path = url.pathname.split('/security-compliance/')[1];
    let data;
    if (path === 'overview') data = { domainStats: [], recentIncidents: [], recentAuditEvents: [] };
    else if (path === 'targets/options') data = { tenant: [], agent: [], workflow: [], project: [] };
    else if (path.endsWith('/bindings')) {
      data = emptyBindings ? [] : Object.keys(scopes).map((bindingType) => ({
        id: `binding-${bindingType}`, bindingType, targetName: `回归绑定-${bindingType}`,
      }));
    } else if (path.endsWith('/versions')) data = [];
    else if (path === 'policies') {
      const records = policies.filter((policy) => policy.domainCode === url.searchParams.get('domainCode'));
      data = { records, total: records.length };
    } else if (path.startsWith('policies/')) data = policies.find((policy) => path.endsWith(policy.id));
    else if (path === 'rule-packs') data = { records: [pack], total: 1 };
    else if (path.startsWith('rule-packs/')) data = pack;
    else if (path === 'incidents' || path === 'audit-events') data = { records: [], total: 0 };
    else throw new Error(`未覆盖的安全合规读取接口：${path}`);
    if (route.request().method() !== 'GET') throw new Error('回归测试禁止修改真实数据');
    await route.fulfill({ json: { code: 200, data } });
  };
  const assertPage = async (tab) => {
    await page.getByRole('tab', { name: tab, exact: true }).waitFor();
    if (await page.getByText('页面暂时无法渲染', { exact: true }).count()) {
      throw new Error(`${tab} 页面崩溃`);
    }
  };
  const assertBindings = async () => {
    for (const [scope, label] of Object.entries(scopes)) {
      const target = page.getByText(`回归绑定-${scope}`, { exact: true });
      await target.waitFor();
      await target.locator('../..').getByText(label, { exact: true }).waitFor();
    }
  };
  page.on('pageerror', onError);
  await page.route('**/security-compliance/**', handler);
  try {
    for (const [path, tab] of Object.entries({
      overview: '总览', runtime: '运行时防护', data: '数据与会话', risk: '风控与审计', industry: '行业合规',
    })) {
      await page.goto(`${baseUrl}/security-compliance/${path}`);
      await assertPage(tab);
      if (['runtime', 'data', 'industry'].includes(path)) await assertBindings();
    }
    await page.getByRole('tab', { name: '运行时防护', exact: true }).click();
    await page.locator('.ant-descriptions-item-content').filter({ hasText: /^regression-runtime$/ }).waitFor();
    await page.getByRole('tab', { name: '数据与会话', exact: true }).click();
    await page.locator('.ant-descriptions-item-content').filter({ hasText: /^regression-data$/ }).waitFor();
    if (await page.getByText('regression-runtime', { exact: true }).count()) {
      throw new Error('切换安全域后仍显示上一域策略详情');
    }
    emptyBindings = true;
    for (const [path, tab] of [['runtime', '运行时防护'], ['industry', '行业合规']]) {
      await page.goto(`${baseUrl}/security-compliance/${path}`);
      await assertPage(tab);
      await page.getByText(path === 'runtime' ? '暂无绑定，默认按 targetSelector 生效' : '暂无绑定', { exact: true }).waitFor();
    }
    if (errors.length) throw new Error(errors.join('\n'));
    console.log('通过：五个子页面、四类绑定、空绑定、跨域策略详情切换。');
  } finally {
    page.off('pageerror', onError);
    await page.unroute('**/security-compliance/**', handler);
    await page.goto(`${baseUrl}/security-compliance/overview`);
  }
}
