const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });

  try {
    await page.goto('http://localhost:8081', { waitUntil: 'networkidle', timeout: 15000 });
    const title = await page.title();
    console.log('Title at 8081:', title);
    await page.screenshot({ path: './expo-8081.png', fullPage: true });
    console.log('SAVED:expo-8081.png');
  } catch (e) {
    console.log('8081 error:', e.message);
  }

  await browser.close();
})();
