import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const source = JSON.parse(readFileSync(new URL('../../catalog/labs.json', import.meta.url), 'utf8'));
const approved = source.filter(lab => String(lab.status).trim().toLowerCase() === 'available');
const tracks = new Set(approved.map(lab => String(lab.track ?? '').trim().toLowerCase()).filter(Boolean));
const base = process.env.LABS_PREVIEW_URL || 'http://127.0.0.1:4179/';
const browser = await chromium.launch({headless:true});
function luminance(color) {
  const values = color.match(/[\d.]+/g)?.slice(0,3).map(Number);
  assert.equal(values?.length, 3, 'Expected computed RGB colour');
  return values.map(x => x/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4)
    .reduce((n,v,i) => n + v * [.2126,.7152,.0722][i], 0);
}
function ratio(a,b) {
  const aa = luminance(a), bb = luminance(b);
  return (Math.max(aa,bb)+.05)/(Math.min(aa,bb)+.05);
}
try {
  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage({viewport:{width,height:900}});
    await page.goto(base, {waitUntil:'domcontentloaded'});
    const metrics = page.locator('.catalog-metrics strong');
    await metrics.first().waitFor();
    assert.equal(await metrics.nth(0).innerText(), String(approved.length));
    assert.equal(await metrics.nth(1).innerText(), String(tracks.size));
    const pathway = page.getByRole('navigation',{name:'Academy learning and lab tracks'});
    await pathway.waitFor();
    assert.equal(await pathway.getByRole('link',{name:'Course catalogue'}).getAttribute('href'), 'https://catalog.skunkworksacademy.com/');
    assert.equal(await page.locator('.hero-actions').getByRole('link',{name:'Learner sign in'}).getAttribute('href'), 'https://portal.skunkworksacademy.com/');
    assert.equal(await page.locator('.hero-actions').getByRole('link',{name:'Explore courses'}).getAttribute('href'), 'https://catalog.skunkworksacademy.com/');
    for (const theme of ['light','dark']) {
      // Presentation only: do not persist preference or learner data.
      await page.evaluate(t => document.documentElement.dataset.theme=t, theme);
      const result = await page.evaluate(() => {
        const hero = document.querySelector('.hero-api');
        const h = hero.querySelector('h1');
        const p = hero.querySelector('p:not(.eyebrow)');
        const box = hero.getBoundingClientRect();
        return {viewport:innerWidth, scroll:document.documentElement.scrollWidth, left:box.left,right:box.right,
          background:getComputedStyle(hero).backgroundColor,
          heading:getComputedStyle(h).color, paragraph:getComputedStyle(p).color};
      });
      assert.ok(result.left>=-1 && result.right<=width+1, 'Hero protrudes from viewport: '+JSON.stringify(result));
      assert.ok(result.scroll<=result.viewport+1, 'Page horizontal overflow: '+JSON.stringify(result));
      for (const link of await pathway.getByRole('link').all()) {
        const bounds = await link.boundingBox();
        assert.ok(bounds && bounds.height >= 44 && bounds.x >= -1 && bounds.x+bounds.width <= width+1, 'Pathway link exceeds viewport or is too small');
      }
      assert.ok(ratio(result.heading,result.background)>=4.5, 'Hero heading contrast below 4.5:1');
      assert.ok(ratio(result.paragraph,result.background)>=4.5, 'Hero copy contrast below 4.5:1');
      console.log(`${width}px ${theme}: ${result.scroll}px scroll width; heading ${ratio(result.heading,result.background).toFixed(2)}:1; copy ${ratio(result.paragraph,result.background).toFixed(2)}:1`);
    }
    await page.close();
  }
} finally { await browser.close(); }
