// 在独立的 Playwright 会话中运行，所有 API 请求由本地夹具响应。
async (page) => {
  const origin = new URL(page.url()).origin;
  const model = { id: 'fixture-model', name: '服务工单', domain: '售后服务', revision: 0, status: 'active' };
  const draft = { id: 'fixture-version', modelId: model.id, versionNo: 1, status: 'draft', revision: 0 };
  const versions = [];
  const source = { id: 'fixture-source', name: '工单库', databaseType: 'postgresql', database: 'support', schema: 'public' };
  const snapshot = { id: 'fixture-snapshot', sourceId: source.id, status: 'completed', objectCount: 1, fieldCount: 1 };
  const scope = { id: 'fixture-scope', systemName: '客服系统', domainName: '售后服务' };
  const state = { revision: 0, editable: true, configuration: { classes: [], properties: [], relationships: [] } };
  let publishAttempts = 0;
  let suggestionRequests = 0;
  const failures = [];
  const calls = [];
  const go = (path) => page.goto(`${origin}${path}`);
  page.on('pageerror', (error) => failures.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('schemaplexai-auth', JSON.stringify({
      state: { accessToken: 'fixture-token', refreshToken: 'fixture-token', tenantId: 'fixture',
        userInfo: { username: '回归用户', roles: ['SUPER_ADMIN'], permissions: ['*'], tenantId: 'fixture' } },
      version: 0,
    }));
  });
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice(4);
    const verb = route.request().method();
    const body = () => route.request().postDataJSON();
    let data = [];
    calls.push(`${verb} ${path}`);
    if (path === '/i18n/locales') data = [{ code: 'zh-CN', name: '简体中文', nativeName: '简体中文', enabled: true }];
    if (path.startsWith('/i18n/messages')) data = {};
    if (path === '/semantic/scopes') data = [scope];
    if (path === '/semantic/schema-sources') data = { records: [source], total: 1, current: 1, size: 100 };
    if (path === `/database-sources/${source.id}/schema/snapshots`) data = [snapshot];
    if (path === `/database-sources/${source.id}/schema/snapshots/${snapshot.id}`) {
      data = { ...snapshot, schema: { catalog: 'support', schema: 'public', objects: [{
        key: 'public.ticket', name: 'ticket', type: 'TABLE', primaryKey: ['id'], foreignKeys: [],
        fields: [{ name: 'id', dataType: 'uuid', nullable: false }],
      }] } };
    }
    if (path === '/semantic/models') {
      if (verb === 'POST') {
        if (body().scopeId !== scope.id) throw new Error('模型没有绑定所选业务范围');
        data = model;
      } else {
        data = { records: [], total: 0, current: 1, size: 20 };
      }
    }
    if (path === `/semantic/models/${model.id}`) data = model;
    if (path === `/semantic/models/${model.id}/versions`) {
      if (verb === 'POST') {
        if (!body().structured || body().sourceSnapshotId) throw new Error('应创建结构化空白草稿');
        versions.push(draft);
        data = draft;
      } else data = versions;
    }
    if (path === `/semantic/versions/${draft.id}/configuration`) {
      if (verb === 'PUT') {
        if (body().expectedRevision !== state.revision) throw new Error('草稿修订不匹配');
        state.configuration = body().configuration;
        state.revision++;
      }
      data = state;
    }
    if (path.endsWith('/suggestions')) {
      if (body().expectedRevision !== state.revision || body().selectedObjects.length !== 0) throw new Error('候选请求与草稿不符');
      suggestionRequests++;
      data = {
        summary: '补充客户概念',
        configuration: {
          ...state.configuration,
          classes: [...state.configuration.classes, { id: 'customer', name: 'Customer', label: '客户' }],
        },
        assumptions: ['客户定义须由业务负责人确认'],
      };
    }
    if (path.endsWith('/validate')) {
      data = { valid: true, revision: state.revision, issues: [] };
    }
    if (path.endsWith('/publish')) {
      if (body().expectedRevision !== state.revision) throw new Error('发布使用了过期修订');
      publishAttempts++;
      const activated = publishAttempts === 2;
      draft.status = activated ? 'published' : 'invalid';
      state.editable = !activated;
      draft.revision = ++state.revision;
      state.readiness = activated ? { contextReady: true, validationReady: false, queryReady: false } : undefined;
      data = { modelId: model.id, version: draft, activated, readiness: state.readiness };
    }
    await route.fulfill({ json: { code: 200, data } });
  });
  await go('/data-management/semantic-models');
  await page.getByRole('button', { name: /新建语义模型/ }).first().click();
  await page.locator('#name').fill('服务工单');
  await page.locator('#scopeId').click();
  await page.getByText('客服系统 / 售后服务', { exact: true }).last().click();
  await page.getByRole('button', { name: /^创\s*建$/ }).click();
  await page.getByText('从数据源建模', { exact: true }).click();
  await page.getByRole('combobox', { name: '数据库连接' }).click();
  await page.getByText('工单库 · postgresql', { exact: true }).click();
  await page.getByRole('combobox', { name: '选择快照' }).click();
  await page.getByText('fixture-snapshot · 1 个对象', { exact: true }).click();
  await page.getByText('public.ticket', { exact: true }).click();
  await page.getByText('uuid', { exact: true }).waitFor();
  await page.getByText('空白建模', { exact: true }).click();
  await page.getByRole('button', { name: '创建草稿', exact: true }).click();
  await page.getByRole('button', { name: /新\s*增$/ }).click();
  await page.getByLabel('业务标签').fill('服务工单');
  await page.getByLabel('技术名称').fill('ServiceTicket');
  await page.getByRole('button', { name: '保存草稿' }).click();
  await page.getByText('草稿已保存', { exact: true }).waitFor();
  await page.getByLabel('业务目标').fill('补充客户概念');
  await page.getByRole('button', { name: '生成建议' }).click();
  await page.getByText('审阅候选配置', { exact: true }).waitFor();
  if (state.configuration.classes.length !== 1) throw new Error('生成候选时修改了服务端草稿');
  await page.getByRole('button', { name: '应用候选配置' }).click();
  await page.getByRole('button', { name: '应用到编辑器' }).click();
  await page.getByRole('button', { name: '保存草稿' }).click();
  await page.getByText('草稿已保存', { exact: true }).waitFor();
  await page.getByRole('button', { name: '检查本体' }).click();
  await page.getByText('本体结构检查通过', { exact: true }).waitFor();
  await page.getByRole('button', { name: '发布版本' }).click();
  await page.getByRole('button', { name: '确认发布' }).click();
  await page.getByText('发布检查未通过，请重新运行检查并处理发现的问题。', { exact: true }).waitFor();
  await page.getByRole('button', { name: '检查本体' }).click();
  await page.getByText('本体结构检查通过', { exact: true }).waitFor();
  await page.getByRole('button', { name: '发布版本' }).click();
  await page.getByRole('button', { name: '确认发布' }).click();
  await page.getByText('Agent 上下文可用', { exact: true }).waitFor();
  await page.getByText('数据查询待配置', { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText('Agent 上下文可用', { exact: true }).waitFor();
  if (failures.length) throw new Error(failures.join('\n'));
  if (state.configuration.classes[0]?.name !== 'ServiceTicket' || state.configuration.classes[1]?.id !== 'customer'
    || publishAttempts !== 2 || suggestionRequests !== 1) throw new Error('保存、建议或发布状态不一致');
  console.log({ completed: true, calls: calls.filter((call) => call.includes('/semantic/')).length });
}
