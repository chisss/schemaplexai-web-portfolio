// 使用本地响应夹具验证查询口径发布和授权执行。第二个参数为 mysql 时测试 MySQL。
async (page, databaseType = 'postgresql') => {
  const origin = new URL(page.url()).origin;
  const mysql = databaseType === 'mysql';
  const namespace = mysql ? 'support' : 'public';
  const sourceObject = `${namespace}.ticket`;
  const referenceView = `${namespace}.ticket_reference`;
  const model = { id: 'support', name: '工单分析', domain: '客户服务', status: 'active' };
  const version = { id: 'ticket-v1', modelId: model.id, status: 'draft', versionNo: 1, revision: 0 };
  const dataset = { id: 'ticket-analytics', name: '工单统计数据集', sourceId: mysql ? 'mysql' : 'pg', publishedVersionId: version.id,
    policyRevision: 1, canQuery: true, canExplore: mysql, canExport: false,
    allowedFields: mysql ? ['amount', 'region', 'line_count'] : ['amount', 'region', 'event_at'] };
  const paged = (records) => ({ records, total: records.length, current: 1, size: 100 });
  const state = {
    revision: 0, editable: true, sourceId: dataset.sourceId, sourceSnapshotId: 'schema-1',
    configuration: {
      classes: [{ id: 'ticket', name: 'Ticket', label: '工单', sourceObject }],
      properties: [{ id: 'amount', classId: 'ticket', name: 'Amount', label: '工单金额', dataType: 'decimal',
        required: false, sourceField: 'amount' }, {
        id: 'region', classId: 'ticket', name: 'Region', label: '工单区域', dataType: 'string',
        required: false, sourceField: 'region',
      }, {
        id: 'internal-status', classId: 'ticket', name: 'InternalStatus', label: '内部状态', dataType: 'string',
        required: false, sourceField: 'internal_status',
      }, {
        id: 'event-date', classId: 'ticket', name: 'EventDate', label: '工单日期', dataType: 'dateTime',
        required: false, sourceField: 'event_at',
      }],
      relationships: [],
    },
  };
  const interpretation = {
    status: 'READY', clarifications: [], reasons: [], intent: {
      semanticVersionId: version.id, sourceId: dataset.sourceId, dimensions: [], filters: [], limit: 50,
      metrics: [{ iri: 'urn:fixture:amount', alias: '工单金额（求和）', aggregation: 'sum',
        physicalObject: sourceObject, physicalField: 'amount' }],
      output: { view: 'table', reason: '返回汇总值' },
    },
  };
  const plan = { status: 'READY', queryPath: 'PUBLISHED_ONTOLOGY', intent: interpretation.intent,
    routeReason: '命中已发布业务口径', language: 'SQL', databaseType, planHash: 'test-plan-hash',
    statement: mysql ? 'SELECT SUM(`amount`) AS metric_1 FROM `support`.`ticket` LIMIT 50'
      : 'SELECT SUM("amount") AS "metric_1" FROM "public"."ticket" LIMIT 50',
    parameterNames: [], lineage: [], reasons: [], warnings: [], clarifications: [],
    columns: [{ alias: 'metric_1', semanticIri: 'urn:fixture:amount', expression: 'SUM("amount")', role: 'METRIC' }] };
  const explorePlan = {
    ...plan, queryPath: 'NL2SQL', routeReason: '问题未命中已发布口径，当前数据集允许探索。', planHash: 'exploration-fixture',
    statement: undefined, columns: [{ alias: 'metric_1', semanticIri: 'urn:fixture:lines', role: 'metric' }],
    intent: { ...plan.intent, metrics: [{ iri: 'urn:fixture:lines', alias: 'line_count', aggregation: 'sum' }] },
  };
  const calls = [];
  const pageErrors = [];
  let granted = false;
  let creations = 0;
  let reference;
  let releaseSecondExecution;
  const secondExecution = new Promise((resolve) => { releaseSecondExecution = resolve; });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.addInitScript((queryPath) => {
    const queryOnly = location.pathname === queryPath;
    const permissions = queryOnly ? ['semantic:query:interpret', 'semantic:query:execute', 'semantic:query:explore'] : ['*'];
    localStorage.setItem('schemaplexai-auth', JSON.stringify({
      state: { accessToken: 'fixture-token', refreshToken: 'fixture-token', tenantId: 'fixture',
        userInfo: { username: '回归用户', roles: queryOnly ? [] : ['SUPER_ADMIN'], permissions, tenantId: 'fixture' } },
      version: 0,
    }));
  }, '/data-management/database-text2sql');
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname.slice(4);
    const method = route.request().method();
    calls.push(`${method} ${path}`);
    const body = () => route.request().postDataJSON();
    let data = [];
    if (path === '/i18n/locales') data = [{ code: 'zh-CN', name: '简体中文', nativeName: '简体中文', enabled: true }];
    if (path.startsWith('/i18n/messages')) data = {};
    if (path === '/semantic/schema-sources') data = paged([]);
    if (path === '/semantic/models') data = paged([model]);
    if (path === '/semantic/models/support') data = model;
    if (path === '/semantic/models/support/versions') data = [version];
    if (path === '/semantic/versions/ticket-v1') data = version;
    if (path === `/database-sources/${dataset.sourceId}/schema/snapshots/schema-1`) data = {
      id: 'schema-1', sourceId: dataset.sourceId, databaseType, status: 'completed', objectCount: 2, fieldCount: 9,
      schema: { catalog: 'support', schema: namespace, objects: [{
        key: sourceObject, name: 'ticket', type: 'TABLE', primaryKey: [], foreignKeys: [],
        fields: [
          { name: 'amount', dataType: mysql ? 'decimal(18,2)' : 'numeric', nullable: false },
          { name: 'region', dataType: mysql ? 'varchar(255)' : 'varchar', nullable: true },
          { name: 'event_at', dataType: mysql ? 'datetime' : 'timestamptz', nullable: false },
          { name: 'internal_status', dataType: 'text', nullable: true },
          { name: 'line_count', dataType: 'int unsigned', nullable: false },
          { name: 'binary_secret', dataType: 'blob', nullable: true },
        ],
      }, {
        key: referenceView, name: 'ticket_reference', type: 'VIEW', primaryKey: [], foreignKeys: [],
        fields: [
          { name: 'expected_amount', dataType: 'numeric', nullable: false },
          { name: 'reference_region', dataType: 'character varying', nullable: true },
          { name: 'reference_date', dataType: 'timestamp with time zone', nullable: false },
          { name: 'incompatible_region', dataType: 'text', nullable: true },
          { name: 'incompatible_time', dataType: 'timestamp without time zone', nullable: false },
        ],
      }] },
    };
    if (path === '/semantic/versions/ticket-v1/configuration') {
      if (method === 'PUT') {
        const { configuration, expectedRevision } = body();
        const profile = configuration.queryProfile;
        if (expectedRevision !== state.revision || profile?.measures[0]?.aggregation !== 'sum'
          || profile?.measures[0]?.propertyId !== 'amount' || profile?.dimensions[0]?.propertyId !== 'region') {
          throw new Error('查询口径未保存');
        }
        if (mysql) {
          const filter = profile.filters[0];
          if (profile.time || filter?.propertyId !== 'region' || filter.values[0]?.label !== '华南'
            || filter.values[0]?.value !== 'south') throw new Error('MySQL 查询范围或命名筛选配置错误');
        } else if (profile.dimensions[1]?.propertyId !== 'internal-status' || profile.time?.propertyId !== 'event-date') {
          throw new Error('PostgreSQL 查询维度或时间口径配置错误');
        }
        state.configuration = configuration;
        state.revision++;
      }
      data = state;
    }
    if (path.endsWith('/validate') || path.endsWith('/publish')) {
      if (body().purpose !== 'QUERY' || body().expectedRevision !== state.revision) throw new Error('查询发布用途或修订错误');
      if (path.endsWith('/validate')) data = { valid: true, revision: state.revision, issues: [] };
      if (path.endsWith('/publish')) {
        state.editable = false;
        state.readiness = { contextReady: true, validationReady: true, queryReady: true };
        Object.assign(version, { status: 'published', revision: ++state.revision, readiness: state.readiness });
        data = { modelId: model.id, version, activated: true, readiness: state.readiness };
      }
    }
    if (path === '/desktop/data/datasets') {
      if (method === 'POST') {
        const request = body();
        if (request.sourceId !== dataset.sourceId || request.publishedVersionId !== version.id
          || request.physicalObject !== sourceObject || request.allowedFields.join() !== dataset.allowedFields.join()
          || request.allowNl2sql !== mysql || (mysql && request.schemaSnapshotId !== state.sourceSnapshotId)) {
          throw new Error('数据集审批范围未绑定发布血缘');
        }
        creations++;
        data = dataset;
      } else data = paged(creations ? [dataset] : []);
    }
    if (path === '/system/users') data = paged([{ id: 'employee-1', realName: '验收员工', username: 'employee' }]);
    if (path === '/desktop/data/datasets/ticket-analytics/grants' && method === 'PUT') {
      if (body().userId !== 'employee-1' || body().canExport !== false) throw new Error('授权员工或导出设置错误');
      granted = true;
    }
    if (path === '/semantic/query/datasets') data = granted ? [dataset] : [];
    if (path === '/semantic/query/datasets/ticket-analytics/reconciliation') {
      if (mysql) throw new Error('MySQL 数据集调用了 PostgreSQL 对账接口');
      if (method === 'PUT') {
        reference = body();
        if (reference.measurePropertyId !== 'amount' || reference.aggregation !== 'sum'
          || reference.referenceObject !== referenceView || reference.referenceColumn !== 'expected_amount'
          || reference.tolerance !== '0.01'
          || reference.dimensions.length !== 1 || reference.dimensions[0].propertyId !== 'region'
          || reference.dimensions[0].referenceColumn !== 'reference_region'
          || reference.timeReferenceColumn !== 'reference_date') throw new Error('对账配置未绑定发布指标、维度和快照参考列');
      }
      if (method === 'DELETE') reference = undefined;
      data = reference;
    }
    if (method === 'POST' && path.startsWith('/semantic/query/')) {
      const request = body();
      const planning = path.endsWith('/plan-stream');
      const expectedDatasetId = planning ? undefined : dataset.id;
      if (request.datasetId !== expectedDatasetId || request.sourceId || request.semanticVersionId
        || Object.hasOwn(request, 'statement')) throw new Error('查询请求未仅使用服务端授权范围');
      const selectedPlan = request.question === 'line_count求和' ? explorePlan : plan;
      if (path.endsWith('/interpret')) throw new Error('统一入口必须直接生成计划');
      if (planning) {
        const plan = { ...selectedPlan, question: request.question, datasetId: dataset.id, datasetName: dataset.name };
        await route.fulfill({ contentType: 'text/event-stream',
          body: `data: ${JSON.stringify({ type: 'plan', index: 0, plan })}\n\ndata: {"type":"done"}\n\n` });
        return;
      }
      if (path.endsWith('/explain') || path.endsWith('/execute')) {
        if (request.expectedPlanHash !== selectedPlan.planHash) throw new Error('执行未提交确认的计划签名');
        data = selectedPlan;
      }
      if (path.endsWith('/execute')) {
        const attempt = calls.filter((call) => call.endsWith('/execute')).length;
        if (attempt > 2) await secondExecution;
        data = { ...selectedPlan, rows: [{ metric_1: selectedPlan === explorePlan ? 9 : 210 }],
          rowCount: 1, truncated: false, elapsedMs: 10, auditId: 'audit-1',
          validation: mysql ? { technicalStatus: 'PASSED', resultStatus: 'COMPLETE', businessStatus: 'NOT_CHECKED' } :
            { technicalStatus: 'PASSED', resultStatus: 'COMPLETE',
            businessStatus: attempt === 1 ? 'MATCHED' : 'MISMATCH', baselineLabel: reference?.label,
            comparedRows: 1, checkedAt: '2026-11-25T11:00:00Z',
            missingReferenceGroups: attempt === 1 ? 0 : 1,
            extraReferenceGroups: attempt === 1 ? 0 : 2,
            differingGroups: attempt === 1 ? 0 : 3,
            comparedWindow: {from: '2026-11-01', to: '2026-11-25', timeZone: 'Asia/Shanghai'} } };
      }
    }
    await route.fulfill({ json: { code: 200, data } });
  });
  const button = (name) => page.getByRole('button').filter({ hasText: new RegExp(`^${name}$`) });
  const combo = (name) => page.getByRole('combobox', { name, exact: true });
  const label = (value) => page.getByText(value, { exact: true });
  const choose = async (name, value, excluded) => {
    await combo(name).click();
    const dropdown = page.locator('.ant-select-dropdown:visible').last();
    if (excluded && await dropdown.getByText(excluded, { exact: true }).isVisible()) {
      throw new Error(`表单显示了不可用的选项 ${excluded}`);
    }
    await label(value).last().click();
  };
  await page.goto(`${origin}/data-management/semantic-models/support/configuration?version=ticket-v1`);
  await button('配置查询口径').click();
  await button('新增指标').click();
  await choose('指标属性', '工单金额');
  await choose('聚合方式', '求和');
  await choose('分组维度', '工单区域');
  if (!mysql) await label('内部状态').last().click();
  await combo('分组维度').press('Escape');
  if (mysql) {
    await page.getByText(/MySQL 查询口径支持指标/).waitFor();
    await combo('业务时间属性').waitFor();
    await choose('命名筛选', '工单区域');
    await combo('命名筛选').press('Escape');
    await button('新增筛选值').click();
    await page.getByLabel('业务筛选值').fill('华南');
    await page.getByLabel('数据库值').fill('south');
  } else {
    await choose('业务时间属性', '工单日期');
  }
  await button('保存草稿').click();
  await label('草稿已保存').waitFor();
  await choose('发布用途', '业务查询');
  await button('检查本体').click();
  await label('已通过本体和查询口径校验').waitFor();
  await button('发布版本').click();
  await button('确认发布').click();
  await label('数据查询可用').waitFor();
  await button('管理查询数据集').click();
  await page.getByLabel('数据集名称').fill(dataset.name);
  if (mysql) {
    await page.getByRole('switch', { name: '允许探索查询' }).click();
    await choose('允许查询的物理字段', 'internal_status · text', 'binary_secret · blob');
    await combo('允许查询的物理字段').press('Escape');
    await button('创建数据集').click();
    await page.locator('.ant-form-item-explain-error').getByText('请至少选择一个未被本体映射、且可用于探索的字段。').waitFor();
    if (creations) throw new Error('数据集仅包含本体映射字段时不应提交');
    await page.locator('.ant-select-selection-item').filter({ hasText: 'internal_status · text' })
      .getByLabel('close').click();
    await choose('允许查询的物理字段', 'line_count · int unsigned');
    await combo('允许查询的物理字段').press('Escape');
  } else {
    await label('允许探索查询').waitFor();
    await page.locator('.ant-select-selection-item').filter({ hasText: '内部状态 · internal_status' })
      .getByLabel('close').click();
  }
  await button('创建数据集').click();
  await label('数据集已创建').waitFor();
  await combo('按姓名搜索员工').fill('验收员工');
  await label('验收员工').last().click();
  await button('授予所选员工').click();
  await label('员工授权已保存').waitFor();
  if (mysql) {
    await label('源端对账配置').waitFor({ state: 'hidden' });
  } else {
    await choose('对账指标', '工单金额 · 求和');
    await choose('参考视图', referenceView);
    await choose('参考数值列', 'expected_amount · numeric');
    await button('添加分组维度').click();
    await choose('已发布分组维度', '工单区域', '内部状态');
    await choose('对应的参考视图列', 'reference_region · character varying', 'incompatible_region · text');
    await choose('参考日期或时间戳列', 'reference_date · timestamp with time zone', 'incompatible_time · timestamp without time zone');
    await page.getByLabel('参考名称').fill('财务参考');
    await page.getByLabel('允许的绝对误差').fill('0.01');
    await button('保存对账配置').click();
    await label('对账配置已保存').waitFor();
  }
  const beforeQuery = calls.length;
  await page.goto(`${origin}/data-management/database-text2sql`);
  if (await combo('选择已授权数据集').count()) throw new Error('查数入口不应要求选择数据集');
  const question = page.getByPlaceholder(/^描述你想要的分析/);
  await question.fill(mysql ? '工单区域等于华南的工单金额求和' : '工单金额求和');
  await button('生成查询计划').click();
  await label('查询路径 · 已发布业务口径').waitFor();
  await button('查看 EXPLAIN').click();
  await label('EXPLAIN 已完成').waitFor();
  await button('确认并执行').click();
  await page.getByRole('columnheader', { name: '工单金额（求和）' }).waitFor();
  await page.getByRole('cell', { name: '210' }).waitFor();
  await label('结构校验通过').waitFor();
  if (mysql) {
    await label('未执行参考视图对账').waitFor();
    await question.fill('line_count求和');
    await button('生成查询计划').click();
    await label('查询路径 · 探索查询（NL2SQL）').waitFor();
    await label(explorePlan.routeReason).waitFor();
    if (await label('只读计划预览').count()) throw new Error('员工收到不需要的探索 SQL 预览');
    await button('确认并执行').click();
    await page.getByRole('cell', { name: '9', exact: true }).waitFor();
    if (pageErrors.length || calls.some((call) => call.endsWith('/reconciliation'))) {
      throw new Error(pageErrors.join('\n') || 'MySQL 数据集请求了对账接口');
    }
    return { completed: true, databaseType };
  }
  await label('参考视图对账一致').waitFor();
  await label('参考基准 财务参考').waitFor();
  await label('缺少参考分组 0').waitFor();
  await label('额外参考分组 0').waitFor();
  await label('数值差异分组 0').waitFor();
  await label('对账区间 2026-11-01 至 2026-11-25 · Asia/Shanghai').waitFor();
  await button('确认并执行').click();
  await label('参考视图对账有差异').waitFor();
  await label('结果仅供复核，已禁用导出。').waitFor();
  await label('缺少参考分组 1').waitFor();
  await label('额外参考分组 2').waitFor();
  await label('数值差异分组 3').waitFor();
  const requested = page.waitForRequest((request) => request.url().endsWith('/semantic/query/execute'));
  await button('确认并执行').click();
  await requested;
  await question.fill('已经更换问题');
  const response = page.waitForResponse((item) => item.url().endsWith('/semantic/query/execute'));
  releaseSecondExecution();
  await response;
  await page.getByRole('cell', { name: '210' }).waitFor({ state: 'hidden' });
  if (calls.slice(beforeQuery).some((call) => /\/semantic\/(?:models|schema-sources)\b/.test(call))) {
    throw new Error('仅获数据集授权的员工不应加载旧版模型和数据源列表');
  }
  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
  return { completed: true, databaseType, queryCalls: calls.filter((call) => call.includes('/semantic/query/')).length };
}
