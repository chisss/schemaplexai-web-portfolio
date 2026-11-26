// 在独立 Playwright 页面中打开生产构建后运行本用例，所有接口请求在浏览器内模拟。
async (page) => {
  const baseUrl = new URL(page.url()).origin;
  const agent = { id: 'wizard-agent', name: '向导回归 Agent', agentType: 'solo', aiModel: '向导回归模型', status: 'inactive' };
  const context = { id: 'wizard-context', name: '向导回归上下文', contextLevel: 'agent', status: 'active' };
  const errors = [];
  const onError = (error) => errors.push(error.message);
  let binding;

  await page.addInitScript(() => {
    localStorage.setItem('locale', 'zh-CN');
    localStorage.setItem('schemaplexai-auth', JSON.stringify({
      state: {
        accessToken: 'wizard-test',
        tenantId: 'wizard-tenant',
        userInfo: { userId: 'wizard-user', username: '向导测试', roles: [], permissions: ['*'] },
      },
      version: 0,
    }));
    localStorage.removeItem('schemaplexai-agent-draft');
  });

  const handleApi = async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, '');
    const method = route.request().method();
    let data = [];
    if (path === '/system/models') {
      data = [{ id: 'wizard-model', name: agent.aiModel, useCase: 'chat', status: 'active' }];
    } else if (path === '/contexts') {
      data = { records: [context], total: 1 };
    } else if (path === '/agents' && method === 'POST') {
      data = agent;
    } else if (path === `/agents/${agent.id}`) {
      data = agent;
    } else if (path === `/agents/${agent.id}/context-bindings` && method === 'POST') {
      binding = route.request().postDataJSON();
      data = { id: 'wizard-binding', ...binding };
    } else if (method !== 'GET' && !path.endsWith('/team-members') && !path.endsWith('/tools')) {
      throw new Error(`未模拟的写入请求 ${method} ${path}`);
    }
    await route.fulfill({ json: { code: 200, data } });
  };

  await page.route(`${baseUrl}/api/**`, handleApi);
  page.on('pageerror', onError);
  try {
    await page.goto(`${baseUrl}/agent/create`);
    await page.getByPlaceholder('请输入 Agent 名称').fill(agent.name);
    await page.locator('input#agentType').click();
    await page.getByText('独立 Agent - 独立运行，执行单一功能任务', { exact: true }).click();
    await page.locator('input#aiModel').click();
    await page.getByText(/^向导回归模型（/).click();
    await page.getByRole('button', { name: '下一步', exact: true }).click();

    const summary = page.locator('.ant-card').filter({ has: page.getByText('当前配置概览', { exact: true }) });
    await summary.getByText(agent.name, { exact: true }).waitFor();
    await summary.getByText(agent.aiModel, { exact: true }).waitFor();

    await page.getByRole('button', { name: '下一步', exact: true }).click();
    await page.getByText('从上下文模块选择', { exact: true }).click();
    await summary.getByText(agent.name, { exact: true }).waitFor();
    await summary.getByText(agent.aiModel, { exact: true }).waitFor();
    await page.locator('input#agent-create-context').fill('向导回归');
    await page.getByText(context.name, { exact: true }).click();
    await page.getByRole('button', { name: /添加绑定/ }).click();
    await page.locator('.ant-tag').filter({ hasText: context.name }).waitFor();
    if (binding?.sourceType !== 'context_module' || binding.contextId !== context.id || binding.title !== context.name) {
      throw new Error('上下文绑定请求与选择不一致');
    }

    await page.getByRole('button', { name: '完成配置', exact: true }).click();
    await page.waitForURL(`${baseUrl}/agent/${agent.id}`);
    if (await page.getByText('离开当前创建向导？', { exact: true }).isVisible()) {
      throw new Error('完成配置触发了未保存草稿提示');
    }
    if (errors.length) throw new Error(`向导运行错误 ${errors.join('，')}`);
  } finally {
    page.off('pageerror', onError);
    await page.unroute(`${baseUrl}/api/**`, handleApi);
  }
}
