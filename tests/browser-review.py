"""Replay the single-file app in Chromium (Python Playwright required).
Run from the repo root: python tests/browser-review.py
Set CHROMIUM_PATH only when using a system Chromium rather than Playwright's.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

HTML = Path(__file__).resolve().parents[1] / "index.html"
URL = HTML.as_uri()

def open_app(page):
    # Local sandbox browser may prohibit file: navigation; inline the identical
    # single-file artifact in an isolated context, without fetching external URLs.
    if os.environ.get("BROWSER_INLINE_HTML") == "1":
        page.set_content(HTML.read_text(encoding="utf-8"), wait_until="domcontentloaded")
    else:
        page.goto(URL)

def seek(page, n):
    page.locator("#process-seek").evaluate(
        "(s,n)=>{s.value=n;s.dispatchEvent(new Event('input',{bubbles:true}));}", n
    )
    page.wait_for_function(
        "(n)=>document.querySelector('#process-position').textContent.startsWith(n+' /')",
        arg=n,
    )

def choose(page, lesson):
    if not page.locator("#sidebar").is_visible():
        page.locator("#toggle-catalog").click()
    page.locator(f'#catalog [data-lesson="{lesson}"]').click()
    page.locator(f'#stage[data-active-lesson="{lesson}"]').wait_for()
    if page.evaluate("matchMedia('(max-width: 760px)').matches"):
        assert not page.locator("#sidebar").is_visible(), "Mobile drawer must dismiss after selecting a lesson"
    page.locator("#network").scroll_into_view_if_needed()

def boundary(page, selector):
    page.locator("#controls [data-action=play]").click()
    page.locator(selector).first.wait_for(state="visible")
    page.locator("#controls [data-action=play]").click()

def marks(page):
    return page.locator("#process-seek").evaluate("""slider => {
      const results = [], max = Number(slider.max);
      for (let n=1;n<=max;n++) {
        slider.value=n;
        slider.dispatchEvent(new Event('input',{bubbles:true}));
        if (!document.querySelector('#process-position').textContent.startsWith(n+' /')) {
          throw Error('Timeline seek did not settle at '+n);
        }
        const s=document.querySelector('#network-processing .process-scene');
        results.push(s ? [s.dataset.scene,s.dataset.kind,s.querySelector('.process-key')?.textContent,
          s.querySelector('.spf-beat')?.dataset.spfSettled,
          [...s.querySelectorAll('tr[data-row]')].map(r=>[r.dataset.row,r.dataset.match])] : null);
      }
      return results;
    }""")

def page_for(browser, width, height, errors):
    page = browser.new_page(viewport={"width": width, "height": height})
    page.set_default_timeout(6500)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("http**/*", lambda route: route.abort())
    open_app(page)
    page.add_style_tag(content="#caption-detail, .decision-log {visibility:hidden !important}")
    return page

def route_checks(page, evidence, suffix):
    choose(page, "bgp")
    bgp = marks(page)
    def bgp_beat(field, required):
        for i, obs in enumerate(bgp, 1):
            if obs and obs[2] == field and required <= set(map(tuple, obs[4])):
                return i
        raise AssertionError((field, required))
    for field, required, tag in [
        ("LOCAL_PREF", {("Peer A", "match"), ("Peer B", "miss"), ("Peer C", "match")}, "bgp-localpref"),
        ("AS_PATH", {("Peer A","miss"), ("Peer C","match")}, "bgp-aspath"),
        ("198.51.100.0/24", {("Peer A","other-path"), ("Peer B","other-path"), ("Peer C","selected")}, "bgp-best"),
        ("198.51.100.0/24", {("Peer A","selected"), ("Peer B","other-path")}, "bgp-after-withdraw"),
    ]:
        index = bgp_beat(field, required)
        seek(page, index)
        if field == "198.51.100.0/24":
            winner = next(row for row, status in required if status == "selected")
            boundary(page, f'.process-scene[data-committed=true] tr[data-row="{winner}"]')
        if evidence:
            page.locator("#network").screenshot(path=evidence / f"{tag}-{suffix}.png")
    choose(page, "ospf")
    ospf = marks(page)
    tree = [(i, row[3]) for i, row in enumerate(ospf, 1) if row and row[3]]
    assert [node for _, node in tree] == ["R1","R2","R3","R4","R1","R3","R4","R2"], tree
    for i, selected in [(3, "R2"), (6, "R3")]:
        seek(page, tree[i][0])
        boundary(page, '.process-scene[data-committed=true] .spf-beat')
        assert f"R4\n{20 if selected == 'R2' else 40}\n" in page.locator(".spf-beat ul").inner_text()
        assert page.locator('.spf-beat li[data-current]').inner_text().endswith(selected)
        if evidence:
            page.locator("#network").screenshot(path=evidence / f"ospf-via-{selected}-{suffix}.png")

def l2_checks(page, evidence, suffix):
    choose(page, "l2-forwarding")
    obs = marks(page)
    commit = next(i for i,row in enumerate(obs, 1) if row and row[1]=="table-insert")
    seek(page, commit)
    boundary(page, '#network-processing [data-entry-slot=stored]')
    assert "02:00:00:00:00:0a" in page.locator('[data-entry-slot=stored]').inner_text()
    if evidence:
        page.locator("#network").screenshot(path=evidence / f"l2-mac-{suffix}.png")
    seek(page, commit + 4)
    page.locator("#controls [data-action=play]").click()
    page.wait_for_function("""() => [...document.querySelectorAll('.network-flight[data-flight-state=transit]')]
       .map(e=>e.dataset.route).sort().join('|')==='switch hostB|switch hostC'""")
    seek(page, commit)
    page.locator("#depth-basic").click()
    page.locator("#controls [data-action=play]").click()
    page.locator("#network-processing .process-entry-trace").wait_for()
    page.locator("#controls [data-action=play]").click()
    page.locator("#depth-deep").click()

def extra_lessons(page,evidence,name):
    page.clock.install()
    checks={
        "stp-8021d":[("state-transition","Listening"),("timer","15 s")],
        "stp-8021w":[("field-extract","PROPOSAL"),("state-transition","AGREEMENT")],
        "stp-pvst":[("table-insert","VLAN 20"),("state-transition","Listening")],
        "stp-rapid-pvst":[("table-insert","VLAN 20"),("state-transition","AGREEMENT")],
        "aci-l2":[("encapsulate","15110"),("header-rewrite","120")],
        "aci-l3":[("encapsulate","2097154"),("packet-drop","DROP AT LEAF 101")],
    }
    for lesson,targets in checks.items():
        choose(page,lesson)
        found=page.locator("#process-seek").evaluate("""(slider,targets)=>{
          const hits = Array(targets.length).fill(null);
          for(let n=1;n<=+slider.max;n++){
            slider.value=n; slider.dispatchEvent(new Event('input',{bubbles:true}));
            const e=document.querySelector('#network-processing .process-scene');
            if(!e)continue;
            targets.forEach(([kind,content],i)=>{
              if(e.dataset.kind===kind && e.textContent.includes(content) && hits[i]===null) hits[i]=n;
            });
          }
          return hits;
        }""", targets)
        assert all(found),(lesson,targets,found)
        for i, index in enumerate(found):
            seek(page,index)
            kind, _ = targets[i]
            # Exercise the app's actual clock in a bounded step, rather than polling a short-lived frame.
            duration = page.evaluate("""([id,n]) => {
              const l=ExplorerCore.byId.get(id);
              return ExplorerProcessing.buildPlan(l,ExplorerPlayback.buildTimeline(l)).deep[n-1].duration;
            }""", [lesson,index])
            page.locator("#controls [data-action=play]").evaluate("(button)=>button.click()")
            page.clock.run_for(round(duration*.72))
            scene = page.locator(f'.process-scene[data-kind="{kind}"]')
            assert scene.get_attribute("data-committed")=="true", (lesson,name,kind,index)
            page.locator("#controls [data-action=play]").evaluate("(button)=>button.click()")
            if evidence:
                page.locator("#network").screenshot(path=evidence/f"{lesson}-{i}-{name}.png")
        page.locator("#depth-basic").click()
        assert page.locator("#stage").get_attribute("data-depth")=="basic"
        page.locator("#depth-deep").click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    print(f"{name}: all six new lessons and both playback modes",flush=True)

def full_replay(browser, errors):
    """Use Chromium's clock to check the real continuous player without minutes of waiting."""
    page = browser.new_page(viewport={"width": 1440, "height": 1000})
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("http**/*", lambda route: route.abort())
    page.clock.install()
    open_app(page)
    page.locator("#controls select").select_option("2")
    ids = page.locator("#catalog [data-lesson]").evaluate_all("(els)=>els.map(e=>e.dataset.lesson)")
    assert len(set(ids)) == 54
    for lesson in ids:
        choose(page, lesson)
        total = int(page.locator("#process-seek").get_attribute("max"))
        # Some wire beats last less than the 500 ms polling interval at 2x.
        # Observe the actual DOM position at each update, not occasional samples.
        page.evaluate("""() => {
          window.replayObserver?.disconnect();
          window.replayBeats = [];
          const pos = document.querySelector('#process-position');
          const record = () => {
            const n = parseInt(pos.textContent,10);
            if (Number.isInteger(n) && n > 0 && window.replayBeats.at(-1) !== n) window.replayBeats.push(n);
          };
          window.replayObserver = new MutationObserver(record);
          window.replayObserver.observe(pos,{childList:true,characterData:true,subtree:true});
          record();
        }""")
        page.locator("#controls [data-action=play]").click()
        for _ in range(total * 40 + 20):
            page.clock.run_for(500)
            state = page.locator("#controls [data-action=play]").get_attribute("title")
            if state == "重播":
                break
        beats = page.evaluate("window.replayBeats")
        assert state == "重播" and beats == list(range(1,total+1)), (lesson,state,total,beats)
        print(f"continuous {lesson}: {total} beats, Replay",flush=True)
    assert not errors, errors
    print("54 full continuous replays reached the Replay state.")
    page.close()

def main():
    errors = []
    evidence = Path(os.environ["BROWSER_EVIDENCE"]) if os.environ.get("BROWSER_EVIDENCE") else None
    if evidence:
        evidence.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as p:
        exe = os.environ.get("CHROMIUM_PATH")
        browser = p.chromium.launch(**({"executable_path":exe} if exe else {}))
        if os.environ.get("BROWSER_FULL_REPLAY") == "1":
            full_replay(browser, errors)
        for width,height,name in [(1440,1000,"desktop"),(390,844,"mobile")]:
            page = page_for(browser,width,height,errors)
            extra_lessons(page,evidence,name)
            route_checks(page,evidence,name)
            if name == "mobile":
                # BGP/OSPF cards must not require horizontal page scrolling on a phone.
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            l2_checks(page,evidence,name)
            print(f"{name}: BGP, SPF, MAC write and parallel ARP flood played",flush=True)
            page.close()
        page = page_for(browser,1440,1000,errors)
        ids = page.locator("#catalog [data-lesson]").evaluate_all("(xs)=>xs.map(x=>x.dataset.lesson)")
        assert len(set(ids)) == 54
        scenes = 0
        for lesson in ids:
            choose(page,lesson)
            entries = marks(page)
            indices = [i for i, row in enumerate(entries, 1) if row]
            assert indices, f"{lesson}: no visual processing scene"
            scenes += len(indices)
            if evidence:
                representative = next((i for i in indices if entries[i-1][1]=='table-lookup'), indices[len(indices)//2])
                seek(page,representative)
                page.locator("#network").screenshot(path=evidence / f"lesson-{lesson}.png")
            print(lesson, len(indices), "browser scenes", flush=True)
        page.locator("#dark").click()
        page.locator("#mode-sequence").click()
        assert page.locator("#sequence").is_visible()
        page.locator("#mode-network").click()
        assert page.locator("#network-processing").is_visible()
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_function("document.querySelector('#focus-toggle').disabled")
        assert not errors, errors
        print(f"54 lessons, {scenes} processing scenes, zero browser errors; dark, sequence and reduced motion checked.")
        browser.close()

if __name__ == "__main__":
    main()
