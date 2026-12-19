"""Browser regression: run after `lovable auth-session --json --self`.
Copy to a dedicated /tmp/browser folder before running. Remove only the trial
ID written to trial-id.txt afterwards using the Lovable Cloud data tool.
"""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

ROOT = Path(__file__).parent
expect.set_options(timeout=15000)

async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        admin_context = await signed_in_context(browser, viewport={"width": 1280, "height": 1800})
        admin = await admin_context.new_page()
        pages = [admin]
        errors = []
        admin.on("pageerror", lambda e: errors.append(str(e)))
        try:
            await admin.goto('http://localhost:8080/?tab=turing_test', wait_until='domcontentloaded')
            await expect(admin.get_by_role('button', name='Test erstellen', exact=True)).to_be_visible()
            async with admin.expect_response(lambda r: '/rpc/turing_admin' in r.url and r.request.post_data_json.get('p_action') == 'create') as creation:
                await admin.get_by_role('button', name='Test erstellen', exact=True).click()
            test_id = (await (await creation.value).json())['created_id']
            (ROOT / 'trial-id.txt').write_text(test_id)
            await expect(admin.get_by_label('Teilnahme-Link', exact=True)).to_have_value(f'http://localhost:8080/turing/{test_id}')
            guests = []
            for i in range(3):
                context = await browser.new_context(viewport={"width": 1280, "height": 1800})
                guest = await context.new_page()
                pages.append(guest)
                guest.on('pageerror', lambda e: errors.append(str(e)))
                await guest.goto(f'http://localhost:8080/turing/{test_id}', wait_until='domcontentloaded')
                name = f'Three-person regression {i+1}'
                await guest.get_by_label('Dein Name', exact=True).fill(name)
                await guest.get_by_role('button', name='Anmelden', exact=True).click()
                await expect(guest.get_by_text('Angemeldet. Warte auf den Start des Turing Tests…', exact=True)).to_be_visible()
                guests.append((name, guest))
                await expect(admin.get_by_text(name, exact=True)).to_be_visible()
            async with admin.expect_response(lambda r: '/rpc/turing_admin' in r.url and r.request.post_data_json.get('p_action') == 'start') as starting:
                await admin.get_by_role('button', name='Start', exact=True).click()
            test = next(t for t in (await (await starting.value).json())['tests'] if t['id'] == test_id)
            humans = [p for p in test['participants'] if p['grp'] == 'B']
            bots = [p for p in test['participants'] if p['grp'] == 'A']
            assert len(humans) == 2 and len(bots) == 1, test['participants']
            assert humans[0]['pair_id'] and humans[0]['pair_id'] == humans[1]['pair_id']
            assert bots[0]['pair_id'] is None
            for human in humans:
                await expect(admin.get_by_text(f"spricht mit {human['name']}", exact=True)).to_be_visible()
            print('PASS: exactly three participants produce one human pair and one chatbot participant.')
            await admin.get_by_role('button', name='Beenden', exact=True).click()
            by_name = {p['name']: p for p in test['participants']}
            for i, (name, guest) in enumerate(guests):
                await expect(guest.get_by_role('heading', name='Ist das Chatbot?', exact=True)).to_be_visible()
                actual = 'bot' if by_name[name]['grp'] == 'A' else 'human'
                guess = actual if i != 1 else ('human' if actual == 'bot' else 'bot')
                await guest.get_by_role('button', name='Ja' if guess == 'bot' else 'Nein', exact=True).click()
                await expect(guest.get_by_role('heading', name='Deine Antwort wird geprüft…', exact=True)).to_be_visible()
            async def verify_result(i, name, guest):
                actual = 'einem Chatbot' if by_name[name]['grp'] == 'A' else 'einem Menschen'
                await expect(guest.get_by_role('heading', name=f'Du hast mit {actual} gesprochen.', exact=True)).to_be_visible()
                result = guest.get_by_role('status').filter(has_text=f'Du hast mit {actual} gesprochen.')
                verdict = 'falsch' if i == 1 else 'richtig'
                await expect(result.get_by_text(f'Deine Antwort war {verdict}.', exact=True)).to_be_visible()
                style = await result.evaluate('(el) => ({animation:getComputedStyle(el).animationName, color:getComputedStyle(el.querySelector("p")).color, emblem:getComputedStyle(el.querySelector(".turing-result-emblem")).animationName})')
                assert style['animation'] == 'turing-reveal', style
                assert style['emblem'] == ('turing-sway' if i == 1 else 'turing-celebrate'), style
                await result.screenshot(path=str(ROOT / f'result-{i}.png'))
                return style['color']
            colors = await asyncio.gather(*(verify_result(i, name, guest) for i, (name, guest) in enumerate(guests)))
            assert colors[0] == colors[2] and colors[0] != colors[1], colors
            print('PASS: correct and wrong reveals have distinct colors and animations; truth remains gated until everyone answers.')
            await guests[1][1].emulate_media(reduced_motion='reduce')
            result = guests[1][1].get_by_role('status').filter(has_text='Deine Antwort war falsch.')
            assert await result.evaluate('(el) => getComputedStyle(el).animationName') == 'none'
            print('PASS: reduced-motion preference disables result animation.')
            assert not errors, errors
        except Exception:
            for page in pages:
                print('FAILED at', page.url)
                print(await page.locator('body').aria_snapshot())
            raise
        finally:
            await browser.close()

asyncio.run(main())
