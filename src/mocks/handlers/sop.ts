import { http, HttpResponse } from 'msw';
import {
  mockSopCategories,
  mockSopExecutions,
  mockSops,
  mockSopTemplates,
} from '../data/sop';
import type { Sop, SopChecklistItem, SopCreateDTO, SopDocument, SopExecution } from '@/types/sop';

const ok = (data: unknown, message = 'success') => HttpResponse.json({ code: 200, message, data });

function page<T>(records: T[], current = 1, size = 20) {
  return ok({ records, total: records.length, current, size, pages: Math.ceil(records.length / size) });
}

function findSop(id: string) {
  return mockSops.find((item) => item.id === id);
}

function buildDiff(source: string, target: string) {
  const sourceLines = source.split('\n');
  const targetLines = target.split('\n');
  const lines = [];
  const count = Math.max(sourceLines.length, targetLines.length);
  for (let index = 0; index < count; index += 1) {
    if (sourceLines[index] === targetLines[index]) {
      lines.push({ type: 'unchanged', content: sourceLines[index] || '' });
    } else {
      if (sourceLines[index]) lines.push({ type: 'removed', content: sourceLines[index] });
      if (targetLines[index]) lines.push({ type: 'added', content: targetLines[index] });
    }
  }
  return lines;
}

export const sopHandlers = [
  http.get('/api/sops', ({ request }) => {
    const url = new URL(request.url);
    const keyword = url.searchParams.get('keyword') || '';
    const status = url.searchParams.get('status');
    const industry = url.searchParams.get('industry');
    const category = url.searchParams.get('category');
    const filtered = mockSops.filter((item) =>
      (!keyword || item.name.includes(keyword) || item.code.includes(keyword) || item.description?.includes(keyword))
      && (!status || item.status === status)
      && (!industry || item.industry === industry)
      && (!category || item.category === category));
    return page(filtered, Number(url.searchParams.get('page') || 1), Number(url.searchParams.get('size') || 20));
  }),

  http.post('/api/sops/ai-assist', async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    return ok({
      name: body.name || 'AI 生成标准作业 SOP',
      description: body.description,
      industry: body.industry || 'general',
      category: body.category,
      tags: ['AI生成', '标准化'],
      sections: [
        { key: 'purpose', title: '目的', content: `## 目的\n\n${body.description || '统一作业标准。'}` },
        { key: 'scope', title: '适用范围', content: '## 适用范围\n\n适用于相关执行、检查和管理人员。' },
        { key: 'responsibilities', title: '职责分工', content: '执行人按步骤作业，检查人复核，负责人处理异常。' },
        { key: 'procedure', title: '作业流程', content: '1. 准备\n2. 执行\n3. 检查\n4. 记录与签署' },
        { key: 'quality_standards', title: '质量标准', content: '必检项全部完成且证据可追溯。' },
        { key: 'checklist', title: '检查清单', content: '见检查清单配置。' },
        { key: 'exception_handling', title: '异常处理', content: '停止作业、记录异常、通知负责人并完成纠正。' },
      ],
      checklistItems: [
        { itemContent: '作业前准备已完成', checkType: 'yes_no', required: true, qualifiedStandard: '准备条件全部满足' },
        { itemContent: '关键步骤已执行', checkType: 'yes_no', required: true, qualifiedStandard: '步骤完整无遗漏' },
        { itemContent: '检查人已签署', checkType: 'signature', required: true, qualifiedStandard: '签署完整' },
      ],
      completenessWarnings: ['AI 结果为草稿，发布前必须由业务负责人审核'],
    });
  }),

  http.post('/api/sops', async ({ request }) => {
    const body = await request.json() as SopCreateDTO;
    const created: Sop = {
      id: `sop-${Date.now()}`,
      code: body.code || `SOP-2026-${String(mockSops.length + 1).padStart(4, '0')}`,
      name: body.name,
      industry: body.industry,
      category: body.category,
      departmentIds: body.departmentIds || [],
      positionIds: body.positionIds || [],
      version: body.version || '1.0.0',
      status: 'draft',
      priority: body.priority || 'medium',
      owner: 'admin',
      ownerName: '系统管理员',
      reviewerIds: body.reviewerIds || [],
      effectiveDate: body.effectiveDate,
      expiryDate: body.expiryDate,
      tags: body.tags || [],
      description: body.description,
      profileData: body.profileData,
      documents: [
        { id: 'new-purpose', sectionKey: 'purpose', sectionTitle: '目的', content: body.description || '', sortOrder: 10, version: 1 },
        { id: 'new-scope', sectionKey: 'scope', sectionTitle: '适用范围', content: '请填写适用范围。', sortOrder: 20, version: 1 },
        { id: 'new-resp', sectionKey: 'responsibilities', sectionTitle: '职责分工', content: '请填写职责分工。', sortOrder: 30, version: 1 },
        { id: 'new-proc', sectionKey: 'procedure', sectionTitle: '作业流程', content: '请填写作业流程。', sortOrder: 40, version: 1 },
        { id: 'new-quality', sectionKey: 'quality_standards', sectionTitle: '质量标准', content: '请填写质量标准。', sortOrder: 50, version: 1 },
        { id: 'new-check', sectionKey: 'checklist', sectionTitle: '检查清单', content: '必检项未完成不得提交。', sortOrder: 60, version: 1 },
      ],
      checklistItems: body.checklistItems?.map((item, index) => ({ ...item, id: `new-check-${index}` })) || [
        { id: 'new-check-1', itemContent: '确认已按 SOP 完成全部作业步骤', checkType: 'yes_no', required: true },
      ],
      totalExecutions: 0,
      completedExecutions: 0,
      openExecutions: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockSops.push(created);
    return ok(created, '创建成功');
  }),

  http.get('/api/sops/:id/ai-inspect', ({ params }) => {
    const sop = findSop(String(params.id));
    if (!sop) return HttpResponse.json({ code: 31001, message: 'SOP不存在', data: null }, { status: 404 });
    const missing = ['scope', 'responsibilities', 'procedure', 'quality_standards', 'checklist']
      .filter((key) => !sop.documents?.some((item) => item.sectionKey === key && item.content?.trim()));
    return ok({
      name: sop.name,
      completenessWarnings: [
        ...missing.map((key) => `缺少必需章节：${key}`),
        ...(!sop.checklistItems?.length ? ['尚未配置可执行检查项'] : []),
      ],
    });
  }),

  http.get('/api/sops/:id/versions', ({ params }) => {
    const sop = findSop(String(params.id));
    return ok((sop?.documents || []).map((document, index) => ({
      id: `${document.id}-v${document.version}`,
      sopId: sop?.id,
      sectionKey: document.sectionKey,
      sectionTitle: document.sectionTitle,
      content: document.content,
      versionNumber: document.version,
      changeSummary: index === 0 ? '补充关键控制点' : '保存章节',
      createdAt: '2026-12-05T08:00:00Z',
    })));
  }),

  http.post('/api/sops/:id/versions/diff', async ({ request }) => {
    const body = await request.json() as { sourceVersionId: string; targetVersionId: string };
    const source = `版本 ${body.sourceVersionId}\n关键步骤已执行\n检查人签署`;
    const target = `版本 ${body.targetVersionId}\n关键步骤已执行\n检查人签署\n新增异常复盘`;
    return ok({ sourceContent: source, targetContent: target, lines: buildDiff(source, target) });
  }),

  http.post('/api/sops/:id/versions/:versionId/rollback', ({ params }) => {
    const sop = findSop(String(params.id));
    if (!sop) return HttpResponse.json({ code: 31001, message: 'SOP不存在', data: null }, { status: 404 });
    const version = {
      id: `rollback-${Date.now()}`,
      sopId: sop.id,
      sectionKey: String(params.versionId).split('-')[0] || 'purpose',
      sectionTitle: '回滚章节',
      content: `回滚版本 ${params.versionId}`,
      versionNumber: 99,
      changeSummary: `回滚到 ${params.versionId}`,
      createdAt: new Date().toISOString(),
    };
    return ok(version);
  }),

  http.get('/api/sops/:id', ({ params }) => {
    const sop = findSop(String(params.id));
    return sop
      ? ok(sop)
      : HttpResponse.json({ code: 31001, message: 'SOP不存在', data: null }, { status: 404 });
  }),

  http.put('/api/sops/:id/sections/:sectionKey', async ({ params, request }) => {
    const sop = findSop(String(params.id));
    const body = await request.json() as { sectionTitle?: string; content: string; sortOrder?: number };
    if (!sop) return HttpResponse.json({ code: 31001, message: 'SOP不存在', data: null }, { status: 404 });
    let document = sop.documents?.find((item) => item.sectionKey === params.sectionKey);
    if (!document) {
      document = {
        id: `doc-${Date.now()}`,
        sectionKey: String(params.sectionKey),
        sectionTitle: body.sectionTitle || String(params.sectionKey),
        content: body.content,
        sortOrder: body.sortOrder || 200,
        version: 1,
      } as SopDocument;
      sop.documents = [...(sop.documents || []), document];
    } else {
      document.content = body.content;
      document.sectionTitle = body.sectionTitle || document.sectionTitle;
      document.version += 1;
    }
    sop.updatedAt = new Date().toISOString();
    return ok(document);
  }),

  http.put('/api/sops/:id/checklist', async ({ params, request }) => {
    const sop = findSop(String(params.id));
    const items = await request.json() as SopChecklistItem[];
    if (!sop) return HttpResponse.json({ code: 31001, message: 'SOP不存在', data: null }, { status: 404 });
    sop.checklistItems = items.map((item, index) => ({ ...item, id: item.id || `check-${index}`, sortOrder: (index + 1) * 10 }));
    return ok(sop.checklistItems);
  }),

  ...(['submit', 'approve', 'reject', 'publish', 'archive'] as const).map((action) =>
    http.post(`/api/sops/:id/${action}`, ({ params }) => {
    const sop = findSop(String(params.id));
    if (!sop) return HttpResponse.json({ code: 31001, message: 'SOP不存在', data: null }, { status: 404 });
    if (action === 'submit') sop.status = 'review';
    if (action === 'approve' || action === 'publish') sop.status = 'published';
    if (action === 'reject') sop.status = 'draft';
    if (action === 'archive') sop.status = 'archived';
    sop.updatedAt = new Date().toISOString();
    return ok(null, '操作成功');
    }),
  ),

  http.get('/api/sop-templates', () => page(mockSopTemplates)),
  http.post('/api/sop-templates/:id/copy', ({ params }) => {
    const source = mockSopTemplates.find((item) => item.id === params.id);
    if (!source) return HttpResponse.json({ code: 404, message: '模板不存在', data: null }, { status: 404 });
    const copy: typeof mockSopTemplates[number] = {
      ...source,
      id: `tpl-${Date.now()}`,
      name: `${source.name} - 自定义副本`,
      isBuiltin: false,
    };
    mockSopTemplates.push(copy);
    return ok(copy);
  }),
  http.post('/api/sop-templates', async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    const template = {
      ...body,
      id: `tpl-${Date.now()}`,
      isBuiltin: false,
      usageCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as typeof mockSopTemplates[number];
    mockSopTemplates.push(template);
    return ok(template);
  }),

  http.get('/api/sop-categories', ({ request }) => {
    const url = new URL(request.url);
    const industry = url.searchParams.get('industry');
    return ok(mockSopCategories.filter((item) => !industry || item.industry === industry));
  }),
  http.post('/api/sop-categories', async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    const category = {
      ...body,
      id: `cat-${Date.now()}`,
      enabled: body.enabled !== false,
    } as typeof mockSopCategories[number];
    mockSopCategories.push(category);
    return ok(category);
  }),

  http.get('/api/sop-executions', ({ request }) => {
    const url = new URL(request.url);
    const sopId = url.searchParams.get('sopId');
    const status = url.searchParams.get('status');
    return page(mockSopExecutions.filter((item) => (!sopId || item.sopId === sopId) && (!status || item.status === status)));
  }),
  http.get('/api/sop-executions/:id', ({ params }) => {
    const execution = mockSopExecutions.find((item) => item.id === params.id);
    return execution
      ? ok(execution)
      : HttpResponse.json({ code: 31006, message: '执行记录不存在', data: null }, { status: 404 });
  }),
  http.post('/api/sops/:id/executions', ({ params }) => {
    const sop = findSop(String(params.id));
    if (!sop) return HttpResponse.json({ code: 31001, message: 'SOP不存在', data: null }, { status: 404 });
    const execution: SopExecution = {
      id: `exec-${Date.now()}`,
      sopId: sop.id,
      sopCode: sop.code,
      sopName: sop.name,
      sopVersion: sop.version,
      status: 'in_progress',
      actualStartAt: new Date().toISOString(),
      checklistResult: (sop.checklistItems || []).map((item, index) => ({
        itemId: item.id || `${sop.id}-item-${index}`,
        itemContent: item.itemContent,
        checkType: item.checkType,
        required: item.required,
        completed: false,
        value: null,
        evidence: [],
      })),
      exceptionRecords: [],
      signatures: [],
      stepProgress: Object.fromEntries((sop.documents || []).map((document) => [document.sectionKey, false])),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockSopExecutions.push(execution);
    return ok(execution, '执行已开始');
  }),
  http.put('/api/sop-executions/:id', async ({ params, request }) => {
    const execution = mockSopExecutions.find((item) => item.id === params.id);
    if (!execution) return HttpResponse.json({ code: 31006, message: '执行记录不存在', data: null }, { status: 404 });
    Object.assign(execution, await request.json(), { updatedAt: new Date().toISOString() });
    return ok(execution);
  }),
  http.post('/api/sop-executions/:id/submit', async ({ params, request }) => {
    const execution = mockSopExecutions.find((item) => item.id === params.id);
    if (!execution) return HttpResponse.json({ code: 31006, message: '执行记录不存在', data: null }, { status: 404 });
    Object.assign(execution, await request.json(), {
      status: 'completed',
      actualEndAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return ok(execution);
  }),
];
