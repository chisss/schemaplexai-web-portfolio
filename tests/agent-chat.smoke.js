// 在独立 Playwright 页面中打开生产构建后运行本用例，所有接口请求在浏览器内模拟。
async (page, agentType = 'team', approvalDecision) => {
  const baseUrl = new URL(page.url()).origin;
  const agent = { id: 'chat-smoke', name: '回归对话助手', agentType, status: 'active' };
  const conversationId = 'chat-smoke-conversation';
  const executionId = 'chat-smoke-execution';
  const prompt = '请核对测试订单金额';
  const reply = '核对完成，测试订单金额为 12 元。';
  const supplementalInput = '请按未税金额核对';
  const requiresInput = agentType === 'team';
  const approvalId = 'mock-child-approval';
  const toolCode = 'mock-price-check';
  let historyCalls = 0;
  let streamCalls = 0;
  let resumedInput;
  let archived = false;

  await page.addInitScript(() => {
    localStorage.setItem('locale', 'zh-CN');
    localStorage.setItem('schemaplexai-auth', JSON.stringify({
      state: {
        accessToken: 'chat-smoke-test',
        tenantId: 'chat-smoke-tenant',
        userInfo: { id: 'chat-smoke-user', username: '对话回归', roles: [], permissions: ['*'] },
      },
      version: 0,
    }));
  });

  const handleApi = async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, '');
    let data = [];
    if (path === '/agents/all') {
      data = [agent];
    } else if (path === '/agents/system/default') {
      data = agent;
    } else if (path === `/agents/${agent.id}/execute`) {
      data = { executionId, conversationId, status: 'queued' };
    } else if (path === `/agents/${agent.id}/executions/${executionId}/input`) {
      if (streamCalls !== 2) throw new Error('恢复执行前应重新订阅执行事件');
      resumedInput = route.request().postDataJSON();
      data = null;
    } else if (path === `/agents/conversations/${conversationId}/history`) {
      historyCalls += 1;
      data = archived ? [
        { messageType: 'USER', textContent: prompt, messageIndex: 0 },
        { messageType: 'AI', textContent: reply, messageIndex: 1 },
      ] : [];
    } else if (path === `/agents/${agent.id}/executions/${executionId}/events`) {
      streamCalls += 1;
      // 模拟服务端先入队，稍后才归档消息并推送终态。
      await new Promise((resolve) => setTimeout(resolve, 150));
      const waitingInput = requiresInput && streamCalls === 1;
      archived = !waitingInput;
      let event = { eventType: 'COMPLETED', payload: agentType === 'team' ? { finalOutput: reply } : { content: reply } };
      if (waitingInput) {
        event = approvalDecision
          ? {
              eventType: 'APPROVAL_REQUIRED',
              executionId,
              message: 'Team 成员工具等待审批',
              payload: { approvalId, toolCode, args: { order: 'mock-order' }, actions: ['approve', 'deny'] },
            }
          : { eventType: 'REQUIRE_INPUT', executionId, message: 'Team Agent 等待人工输入', payload: { graphThreadId: 'test' } };
      }
      await route.fulfill({ contentType: 'text/event-stream', body: `data: ${JSON.stringify(event)}\n\n` });
      return;
    } else if (route.request().method() !== 'GET') {
      throw new Error(`未模拟的写入请求 ${path}`);
    }
    await route.fulfill({ json: { code: 200, data } });
  };

  await page.route(`${baseUrl}/api/**`, handleApi);
  try {
    await page.goto(baseUrl);
    await page.getByText(agentType === 'team' ? agent.name + ' · Team' : agent.name, { exact: true })
      .waitFor({ timeout: 10000 });
    await page.getByPlaceholder(/描述你的任务目标/).fill(prompt);
    await page.getByRole('button', { name: '发送消息', exact: true }).click();
    if (approvalDecision) {
      await page.getByText(toolCode, { exact: true }).waitFor({ timeout: 10000 });
      if (await page.getByRole('button', { name: /始终批准/ }).count()) {
        throw new Error('审批卡片显示了事件未授权的操作');
      }
      await page.getByRole('button', { name: approvalDecision === 'approve' ? /批准$/ : /拒绝$/ }).click();
    } else if (requiresInput) {
      await page.locator('.ai-chat-message-markdown').getByText('Team Agent 等待人工输入').waitFor({ timeout: 10000 });
      await page.getByPlaceholder(/请输入补充信息/).fill(supplementalInput);
      await page.getByRole('button', { name: '发送消息', exact: true }).click();
    }
    await page.locator('.ai-chat-message-markdown').getByText(reply, { exact: true }).waitFor({ timeout: 10000 });
    if (approvalDecision) {
      if (resumedInput?.approvalDecision !== approvalDecision || resumedInput.approvalId !== approvalId
        || resumedInput.toolCode !== toolCode || resumedInput.toolCommand !== JSON.stringify({ order: 'mock-order' })) {
        throw new Error('Team 审批请求未包含父执行和子任务审批记录');
      }
      await page.getByText(toolCode, { exact: true }).waitFor({ state: 'hidden', timeout: 10000 });
    } else if (requiresInput && (resumedInput?.message !== supplementalInput || resumedInput.approvalDecision)) {
      throw new Error('Team 补充输入未提交到原执行');
    }
    await page.getByText(prompt, { exact: true }).waitFor({ timeout: 10000 });
    if (historyCalls !== 0) throw new Error('首次发送期间请求历史覆盖了正在执行的对话');

    await page.reload();
    await page.locator('.ai-chat-message-markdown').getByText(reply, { exact: true }).waitFor({ timeout: 10000 });
    await page.getByText(prompt, { exact: true }).waitFor({ timeout: 10000 });
    if (historyCalls !== 1) throw new Error('重开会话时应加载一次已归档的历史');
  } finally {
    await page.unroute(`${baseUrl}/api/**`, handleApi);
  }
}
