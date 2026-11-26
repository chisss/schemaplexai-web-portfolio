// 在已打开构建产物地址的 Playwright 会话中运行：run-code --filename tests/production-login.smoke.js
async (page) => {
  const loginUrl = new URL('/login', page.url()).href;
  const errors = [];
  const onError = (error) => errors.push(error.message);
  page.on('pageerror', onError);
  try {
    await page.goto(loginUrl);
    await page.locator('#login_username').waitFor({ timeout: 10000 });
    await page.locator('#login_password').waitFor({ timeout: 10000 });
    await page.locator('form button[type="submit"]').waitFor({ timeout: 10000 });
  } finally {
    page.off('pageerror', onError);
    if (errors.length) {
      throw new Error(`登录页 JavaScript 错误：${errors.join('，')}`);
    }
  }
}
