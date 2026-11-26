// 验证管理员登记探索数据集，以及员工通过同一入口获得路径和澄清反馈。
async (page, databaseType = 'postgresql') => {
  const origin = new URL(page.url()).origin;
  const path = '/data-management/database-text2sql';
  const mysql = databaseType === 'mysql';
  const objectName = mysql ? 'finance.expense' : 'public.expense';
  const fieldType = mysql ? 'decimal(18,2)' : 'numeric';
  const dataset = { id: 'fixture-explore', name: '支出探索', sourceId: 'fixture-source',
    publishedVersionId: null, policyRevision: 1, canQuery: true, canExplore: true, canExport: false };
  const source = { id: dataset.sourceId, name: '财务库', databaseType };
  const snapshot = { id: 'fixture-snapshot', sourceId: source.id, status: 'completed', databaseType };
  const dataPage = (records) => ({ records, total: records.length, current: 1, size: 100 });
  const reasons = { explore: '当前数据集已授权探索查询', clarification: '请明确时段' };
  const plan = { status: 'READY', datasetId: dataset.id, datasetName: dataset.name,
    queryPath: 'NL2SQL', routeReason: reasons.explore, planHash: 'exploration-fixture',
    language: 'SQL', lineage: [],
    columns: [{ alias: 'metric_1', role: 'metric', semanticIri: 'urn:fixture:expense' }],
    reasons: [], warnings: [], clarifications: [],
    intent: { metrics: [{ iri: 'urn:fixture:expense', alias: '支出', aggregation: 'sum' }], dimensions: [], filters: [] } };
  const combinedQuestion = '按月查询放款金额和还款金额';
  const loanQuestion = '按月查询放款金额';
  const repaymentQuestion = '按月查询还款金额';
  const loan = { ...dataset, id: 'fixture-loan', name: '放款明细' };
  const repayment = { ...dataset, id: 'fixture-repayment', name: '还款明细' };
  const monthlyPlan = (dataset, question, alias, queryPath, routeReason) => ({
    ...plan, datasetId: dataset.id, datasetName: dataset.name, question, queryPath, routeReason, databaseType,
    columns: [...plan.columns, { alias: 'dimension_1', role: 'dimension', semanticIri: 'urn:fixture:month' }],
    planHash: question, intent: { ...plan.intent, metrics: [{ ...plan.intent.metrics[0], alias }],
      dimensions: [{ iri: 'urn:fixture:month', alias: '月份', timeGrain: 'month' }] },
  });
  const groupedPlans = {
    [loanQuestion]: monthlyPlan(loan, loanQuestion, '放款金额', 'PUBLISHED_ONTOLOGY', '命中放款业务口径'),
    [repaymentQuestion]: monthlyPlan(repayment, repaymentQuestion, '还款金额', 'NL2SQL', '在授权范围内生成还款查询'),
  };
  const combinedExecutions = [];
  let registered = false;
  let granted = false;
  let executions = 0;
  await page.addInitScript(() => {
    const employee = new URL(location.href).searchParams.has('employee');
    const permissions = employee
      ? ['semantic:query:interpret', 'semantic:query:execute', 'semantic:query:explore'] : ['*'];
    localStorage.setItem('schemaplexai-auth', JSON.stringify({
      state: { accessToken: 'fixture', refreshToken: 'fixture', tenantId: 'tenant',
        userInfo: { tenantId: 'tenant', username: '验收账号', roles: [], permissions } }, version: 0,
    }));
  });
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const url = new URL(route.request().url());
    const api = url.pathname.slice(4);
    const method = route.request().method();
    const body = () => route.request().postDataJSON();
    let data = [];
    if (api === '/i18n/locales') data = [{ code: 'zh-CN', name: '简体中文', nativeName: '简体中文', enabled: true }];
    if (api.startsWith('/i18n/messages')) data = {};
    if (api === '/semantic/schema-sources') data = dataPage([source]);
    if (api === '/semantic/models') data = dataPage([]);
    const snapshots = `/database-sources/${source.id}/schema/snapshots`;
    if (api === snapshots) data = [snapshot];
    if (api === `${snapshots}/${snapshot.id}`) data = {
      ...snapshot, schema: { objects: [{ key: objectName, type: 'TABLE', fields: [{ name: 'expense', dataType: fieldType }] }] },
    };
    if (api === '/desktop/data/datasets') {
      data = dataPage(registered ? [dataset] : []);
      if (method === 'POST') {
        const command = body();
        if (command.publishedVersionId || !command.allowNl2sql || command.sourceId !== source.id
          || command.schemaSnapshotId !== snapshot.id || command.physicalObject !== objectName
          || command.allowedFields.join() !== 'expense') throw new Error('探索数据集未绑定固定快照范围');
        registered = true;
        data = dataset;
      }
    }
    if (api === '/system/users') data = dataPage([{ id: 'fixture-employee', realName: '验收员工' }]);
    if (api === '/desktop/data/datasets/fixture-explore/grants') {
      if (method !== 'PUT' || body().userId !== 'fixture-employee') throw new Error('员工授权异常');
      granted = true;
    }
    if (api === '/semantic/query/datasets') data = granted ? [dataset, loan, repayment] : [];
    if (api === '/semantic/query/interpret') throw new Error('统一查询必须直接生成计划');
    if (api === '/semantic/query/plan-stream' || api === '/semantic/query/execute') {
      const request = body();
      const planning = api.endsWith('/plan-stream');
      const selectedPlan = groupedPlans[request.question] ?? plan;
      const expectedDatasetId = planning ? undefined : selectedPlan.datasetId;
      if (request.datasetId !== expectedDatasetId || request.semanticVersionId || request.sourceId || request.statement
        || request.queryPath) throw new Error('客户端提交了多余的查询路线或来源');
      if (planning) {
        const queryPlans = request.question === combinedQuestion ? Object.values(groupedPlans) : [
          request.question === '时间范围不明确'
            ? { status: 'CLARIFICATION', question: request.question, reasons: [reasons.clarification], clarifications: [], columns: [] }
            : { ...plan, question: request.question },
        ];
        const events = [
          { type: 'progress', message: '检查已授权业务范围' },
          ...queryPlans.flatMap((plan, index) => [
            { type: 'progress', index, question: plan.question, message: '匹配业务口径' },
            { type: 'plan', index, question: plan.question, plan },
          ]),
          { type: 'done', presentation: request.question === combinedQuestion ? 'ALIGN_MONTH' : 'SEPARATE' },
        ];
        await route.fulfill({ contentType: 'text/event-stream', body: events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('') });
        return;
      } else {
        if (request.expectedPlanHash !== selectedPlan.planHash) throw new Error('执行缺少计划确认');
        if (groupedPlans[request.question]) combinedExecutions.push(request.question);
        executions++;
        const metric = request.question === loanQuestion ? 1440 : request.question === repaymentQuestion ? 960 : 852;
        const month = request.question === loanQuestion ? '2026-01-01' : '2026-02-01';
        data = { ...selectedPlan, rows: [{ metric_1: metric,
          ...(groupedPlans[request.question] ? { dimension_1: month } : {}) }], rowCount: 1, elapsedMs: 5, truncated: false,
          validation: { technicalStatus: 'PASSED', resultStatus: 'COMPLETE', businessStatus: 'NOT_CHECKED' } };
      }
    }
    await route.fulfill({ json: { code: 200, data } });
  });
  const exactText = (name) => page.getByText(name, { exact: true });
  const buttons = (name) => page.getByRole('button').filter({ hasText: new RegExp(`^${name}$`) });
  const combo = (name) => page.getByRole('combobox', { name, exact: true });
  const select = async (name, value) => {
    await combo(name).click();
    await exactText(value).last().click();
  };

  await page.goto(`${origin}${path}`);
  await buttons('管理探索数据集').click();
  await select('数据库连接', source.name);
  await select('选择快照', snapshot.id);
  await select('绑定来源对象', objectName);
  await page.getByLabel('数据集名称').fill(dataset.name);
  await select('允许查询的物理字段', `expense · ${fieldType}`);
  await buttons('创建数据集').click();
  await exactText('数据集已创建').waitFor();
  await combo('按姓名搜索员工').fill('验收员工');
  await exactText('验收员工').last().click();
  await buttons('授予所选员工').click();
  await exactText('员工授权已保存').waitFor();

  await page.goto(`${origin}${path}?employee`);
  if (await combo('选择已授权数据集').count()) throw new Error('查数入口不应要求选择数据集');
  const question = page.getByPlaceholder(/^描述你想要的分析/);
  await question.fill('时间范围不明确');
  await buttons('生成查询计划').click();
  await exactText(reasons.clarification).waitFor();
  if (await buttons('确认并执行').count()) throw new Error('澄清状态不应提供执行入口');
  await question.fill('支出求和');
  await buttons('生成查询计划').click();
  await exactText('查询路径 · 探索查询（NL2SQL）').waitFor();
  await exactText(dataset.name).waitFor();
  await exactText(reasons.explore).waitFor();
  await exactText('支出 · sum').waitFor();
  if (await exactText('只读计划预览').count()) throw new Error('员工收到不需要的 SQL 预览');
  await buttons('确认并执行').click();
  await page.getByRole('columnheader', { name: '支出' }).waitFor();
  await page.getByRole('cell', { name: '852' }).waitFor();
  await exactText('未执行参考视图对账').waitFor();
  await question.fill(combinedQuestion);
  await buttons('生成查询计划').click();
  await exactText('检查已授权业务范围').waitFor();
  const loanResult = page.getByRole('region', { name: loanQuestion, exact: true });
  const repaymentResult = page.getByRole('region', { name: repaymentQuestion, exact: true });
  await loanResult.getByRole('log').getByText('匹配业务口径').waitFor();
  await repaymentResult.getByRole('log').getByText('匹配业务口径').waitFor();
  await loanResult.getByText('命中放款业务口径').waitFor();
  await repaymentResult.getByText('在授权范围内生成还款查询').waitFor();
  await loanResult.getByRole('button', { name: '确认并执行' }).click();
  await repaymentResult.getByRole('button', { name: '确认并执行' }).click();
  await loanResult.getByRole('cell', { name: '1440' }).waitFor();
  await repaymentResult.getByRole('cell', { name: '960' }).waitFor();
  const comparison = page.getByRole('region', { name: '按月对照' });
  if (mysql) {
    await comparison.getByRole('cell', { name: '2026-01', exact: true }).waitFor();
    await comparison.getByRole('cell', { name: '2026-02', exact: true }).waitFor();
    if (await comparison.getByRole('cell', { name: '—', exact: true }).count() !== 2) {
      throw new Error('月份缺失时应保留空值');
    }
  } else if (await comparison.count()) {
    throw new Error('未验证的日历类型不应自动对照');
  }
  if (!registered || !granted || executions !== 3 || combinedExecutions.join() !== [loanQuestion, repaymentQuestion].join()) {
    throw new Error('验收前置或执行次数错误');
  }
  return { completed: true, databaseType };
}
