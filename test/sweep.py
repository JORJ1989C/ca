import asyncio, json, re
from playwright.async_api import async_playwright
ids = re.findall(r"C\('([^']+)',.*?, \d+, '[a-z0-9]+'\)", open('js/catalog.js').read())
FUZZ = """(seed) => new Promise(async (done) => {
  const errs = []; const onErr = (e) => errs.push(String((e.error && e.error.stack) ? e.error.stack.split(String.fromCharCode(10)).slice(0,3).join(' | ') : (e.message || e.reason || e)).slice(0, 300) + ' @' + (window.__last || ''));
  window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onErr);
  let s = seed; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const btns = [...document.querySelectorAll('#dev .keys button')].filter((b) => !/^(off)$/.test(b.dataset.cmd || ''));
  const u = Museum.stageUnit();
  for (let i = 0; i < 400; i++) {
    const b = btns[Math.floor(rnd() * btns.length)]; window.__last = (b.dataset.cmd || '') + '#' + i;
    try { b.click(); } catch (e) { onErr(e); }
    if (i % 40 === 39) { await new Promise((r) => setTimeout(r, 30)); try { u.calc.power === false && u.press('on'); } catch (e) {} }
  }
  // typed input
  const keys = ['1','2','+','3','Enter','Escape','5','*','6','Enter','Backspace','ArrowUp','ArrowDown','Enter'];
  for (const k of keys) { window.__last = 'key ' + k; try { document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); } catch (e) { onErr(e); } }
  await new Promise((r) => setTimeout(r, 300));
  const pix = document.querySelector('.dev canvas'); let lit = null;
  if (pix) { try { const d = pix.getContext('2d').getImageData(0, 0, pix.width, pix.height).data; let a = new Set(); for (let i = 0; i < d.length; i += 4 * 97) a.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); lit = a.size; } catch (e) { lit = -1; } }
  window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onErr);
  done({ errs: [...new Set(errs)].slice(0, 6), colors: lit, power: u.calc.power !== false });
})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':1300,'height':1600})
        perr = []; pg.on('pageerror', lambda e: perr.append(str(e)[:160]))
        await pg.route('**/cdn.jsdelivr.net/**', lambda r: r.abort())
        res = {}
        for cid in ids:
            perr.clear()
            await pg.close(); pg = await b.new_page(viewport={'width':1300,'height':1600}); pg.on('pageerror', lambda e: perr.append(str(e)[:160])); await pg.route('**/cdn.jsdelivr.net/**', lambda r: r.abort())
            await pg.goto('http://localhost:8765/#' + cid); await pg.wait_for_timeout(500)
            await pg.evaluate("document.getElementById('hall') && document.getElementById('hall').classList.remove('on')")
            try: r = await pg.evaluate(FUZZ, 12345)
            except Exception as e: r = {'errs': ['EVAL ' + str(e)[:150]], 'colors': None}
            r['page'] = list(dict.fromkeys(perr))[:4]
            name = await pg.evaluate("Museum.stageUnit().D.name")
            res[cid] = r
            bad = r['errs'] or r['page'] or (r['colors'] is not None and r['colors'] < 2)
            print(('BAD ' if bad else 'ok  ') + cid.ljust(18) + name.ljust(12), '' if not bad else json.dumps(r, ensure_ascii=False)[:400])
        json.dump(res, open('/tmp/sweep.json', 'w'))
        await b.close()
asyncio.run(main())
