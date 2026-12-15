"""Per-lesson visual QA; execute locally or on GitHub Actions.
Uses the actual app playback clock, not a mock event renderer.
Screenshot and JSON evidence are written for each lesson. A screenshot is
not an automatic judgment of visual clarity; manual review remains required.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
# The existing runner uses a hyphenated filename, not an importable module name.
from runpy import run_path
helpers = run_path(str(Path(__file__).with_name("browser-review.py")))
open_app, choose, seek = (helpers[name] for name in ("open_app", "choose", "seek"))

OUTPUT=Path(os.environ.get("BROWSER_EVIDENCE","artifacts/animation-qa"))
OUTPUT.mkdir(parents=True,exist_ok=True)

def main():
    report=[]
    errors=[]
    with sync_playwright() as p:
        exe=os.environ.get("CHROMIUM_PATH")
        browser=p.chromium.launch(**({"executable_path":exe} if exe else {}))
        for width,height,label in [(1440,1000,"desktop"),(390,844,"mobile")]:
            page=browser.new_page(viewport={"width":width,"height":height})
            page.set_default_timeout(10000)
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("console",lambda m:errors.append("console: "+m.text) if m.type=="error" else None)
            page.route("http**/*",lambda route:route.abort())
            page.clock.install()
            open_app(page)
            page.add_style_tag(content="#caption-detail,.decision-log{visibility:hidden!important}")
            cdp=page.context.new_cdp_session(page)
            cdp.send("Performance.enable")
            ids=page.locator("#catalog [data-lesson]").evaluate_all("(xs)=>xs.map(x=>x.dataset.lesson)")
            assert len(set(ids))==54,ids
            for lesson in ids:
                start_errors=len(errors)
                entry={"lesson":lesson,"viewport":label,"status":"PENDING","shots":[],"events":[]}
                try:
                    choose(page,lesson)
                    page.locator("#depth-deep").click()
                    beats=page.evaluate("""id=>{
                      const l=ExplorerCore.byId.get(id);
                      return ExplorerProcessing.buildPlan(l,ExplorerPlayback.buildTimeline(l)).deep.flatMap((f,i)=>f.processing?
                        [{n:i+1,id:f.processing.id,kind:f.processing.kind,table:f.processing.table||null,
                          scenario:f.processing.scenario||null,duration:f.duration,
                          changes:!!f.processing.change}]:[]);
                    }""",lesson)
                    assert beats,lesson
                    # Desktop exercises every processing event. Mobile exercises each distinct
                    # kind and every newly modeled alternative scenario, not just one lesson.
                    seen=set()
                    targets=[]
                    for beat in beats:
                        key=(beat["kind"],beat["table"],beat["scenario"])
                        if label=="desktop" or key not in seen or beat["scenario"]:
                            targets.append(beat)
                            seen.add(key)
                    preferred=next((b for b in targets if b["changes"]),targets[0])
                    for beat in targets:
                        seek(page,beat["n"])
                        scene=page.locator("#network-processing .process-scene")
                        assert scene.get_attribute("data-scene")==beat["id"]
                        assert scene.is_visible()
                        # Sample a pre-commit frame and a post-commit frame using the actual UI play button.
                        button=page.locator("#controls [data-action=play]")
                        button.evaluate("(b)=>b.click()")
                        page.clock.fast_forward(round(beat["duration"]*.25))
                        assert scene.get_attribute("data-committed")=="false",(lesson,beat,"early commit")
                        capture=beat==preferred or bool(beat["scenario"]) or beat["kind"]=="path-compare"
                        if capture:
                            button.evaluate("(b)=>b.click()")
                            path=OUTPUT/f"{label}-{lesson}-{beat['n']}-before.png"
                            page.locator("#network").screenshot(path=path,animations="disabled")
                            entry["shots"].append(path.name)
                            button.evaluate("(b)=>b.click()")
                        page.clock.fast_forward(round(beat["duration"]*.48))
                        assert scene.get_attribute("data-scene")==beat["id"],(lesson,beat,"unexpected event")
                        assert scene.get_attribute("data-committed")=="true",(lesson,beat,"late commit")
                        button.evaluate("(b)=>b.click()")
                        if capture:
                            path=OUTPUT/f"{label}-{lesson}-{beat['n']}-after.png"
                            page.locator("#network").screenshot(path=path,animations="disabled")
                            entry["shots"].append(path.name)
                        entry["events"].append({"id":beat["id"],"kind":beat["kind"],"status":"PASS"})
                    page.locator("#depth-basic").click()
                    assert page.locator("#stage").get_attribute("data-depth")=="basic"
                    page.locator("#depth-deep").click()
                    assert page.locator("#stage").get_attribute("data-depth")=="deep"
                    page.locator("#mode-sequence").click()
                    assert page.locator("#sequence").is_visible()
                    page.locator("#mode-network").click()
                    assert page.locator("#network-processing").is_visible()
                    page.locator("#dark").click()
                    assert page.locator("html").get_attribute("data-theme")=="dark"
                    page.locator("#light").click()
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),"horizontal page overflow"
                    assert len(errors)==start_errors,errors[start_errors:]
                    metrics=cdp.send("Performance.getMetrics")["metrics"]
                    entry["cdp_metrics"]={m["name"]:m["value"] for m in metrics if m["name"] in
                        {"JSHeapUsedSize","Nodes","LayoutCount","RecalcStyleCount","TaskDuration"}}
                    entry["status"]="AUTOMATED_PASS"
                    entry["manual_visual_review"]="PENDING"
                except Exception as exc:
                    entry["status"]="FAIL"
                    entry["error"]=str(exc)
                    try:
                        page.screenshot(path=OUTPUT/f"{label}-{lesson}-failure.png")
                    except Exception:
                        pass
                finally:
                    report.append(entry)
                    (OUTPUT/"per-lesson-results.json").write_text(json.dumps({"results":report,"errors":errors},ensure_ascii=False,indent=2),encoding="utf8")
                    print(label,lesson,entry["status"],len(entry["events"]),flush=True)
            page.close()
        browser.close()
    assert len(report)==108, len(report)
    assert all(x["status"]=="AUTOMATED_PASS" for x in report),[(x["lesson"],x["viewport"],x.get("error")) for x in report if x["status"]!="AUTOMATED_PASS"]
    assert not errors,errors
if __name__=="__main__":
    main()
