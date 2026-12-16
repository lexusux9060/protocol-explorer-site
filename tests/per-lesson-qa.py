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

# The last enhancement batch needs direct visual evidence for its new wire
# processing as well as model-only scenarios. Keep the original coverage and
# explicitly capture these beats in both viewports (even repeated kinds).
STP_TOPICS={"stp","stp-8021d","stp-8021w","stp-pvst","stp-rapid-pvst"}
def focus_beat(lesson, beat):
    kind, table, result = beat["kind"], beat["table"], beat["result"]
    if lesson=="ethernet":
        return result in {"ethernet-hop-boundary","new-link","ethernet-same-port"}
    if lesson=="erspan":
        return result in {"independent","mirror-only","inner-retained",
                          "mirror-original-independent","mirror-drop-unspecified"}
    if lesson=="ospf":
        return (table=="neighbors" and beat["changes"]) or result=="ospf-lsr-complete" or (
            table=="lsdb" and (beat["changes"] or kind=="field-extract"))
    if lesson in STP_TOPICS:
        return result in {"tree-data-gate","tree-per-vlan","tree-sync","tree-synced","tree-bpdu-only"} or (
            table=="stp-port" and beat["changes"])
    if lesson in {"aci-l2","aci-l3"}:
        return bool(beat["scenario"]) or kind in {"header-rewrite","encapsulate","decapsulate","packet-drop","lookup-miss"} or (
            table in {"aci-coop","aci-policy","aci-endpoint","aci-underlay"} and kind=="table-lookup") or (
            table=="aci-coop" and beat["changes"])
    return False

def capture_details(page, scene, output_prefix, shots):
    # For scrollable panels keep the ordinary viewport evidence and additionally
    # capture lower/right content in its real, user-scrollable position.
    body=scene.locator(".process-scene-body")
    table_scrollers=scene.locator(".process-table-scroll")
    if body.evaluate("(e)=>e.scrollHeight>e.clientHeight+4"):
        body.evaluate("(e)=>{e.scrollTop=e.scrollHeight}")
        try:
            path=OUTPUT/f"{output_prefix}-after-bottom.png"
            page.locator("#network").screenshot(path=path,animations="disabled")
            shots.append(path.name)
        finally:
            body.evaluate("(e)=>{e.scrollTop=0}")
    for i in range(table_scrollers.count()):
        table=table_scrollers.nth(i)
        if table.evaluate("(e)=>e.scrollWidth>e.clientWidth+4"):
            table.evaluate("(e)=>{e.scrollLeft=e.scrollWidth}")
            try:
                table.scroll_into_view_if_needed()
                path=OUTPUT/f"{output_prefix}-after-right-{i}.png"
                page.locator("#network").screenshot(path=path,animations="disabled")
                shots.append(path.name)
            finally:
                table.evaluate("(e)=>{e.scrollLeft=0}")
                body.evaluate("(e)=>{e.scrollTop=0}")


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
                          scenario:f.processing.scenario||null,result:f.processing.result||null,duration:f.duration,
                          changes:!!f.processing.change}]:[]);
                    }""",lesson)
                    assert beats,lesson
                    # Desktop exercises every processing event. Mobile exercises each distinct
                    # kind and every newly modeled alternative scenario, not just one lesson.
                    seen=set()
                    targets=[]
                    for beat in beats:
                        key=(beat["kind"],beat["table"],beat["scenario"])
                        beat["focus"]=focus_beat(lesson,beat)
                        if label=="desktop" or key not in seen or beat["scenario"] or beat["focus"]:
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
                        page.clock.run_for(round(beat["duration"]*.25))
                        assert scene.get_attribute("data-committed")=="false",(lesson,beat,"early commit")
                        capture=beat==preferred or bool(beat["scenario"]) or beat["kind"]=="path-compare" or beat["focus"]
                        if capture:
                            button.evaluate("(b)=>b.click()")
                            path=OUTPUT/f"{label}-{lesson}-{beat['n']}-before.png"
                            page.locator("#network").screenshot(path=path,animations="disabled")
                            entry["shots"].append(path.name)
                            button.evaluate("(b)=>b.click()")
                        page.clock.run_for(round(beat["duration"]*.48))
                        assert scene.get_attribute("data-scene")==beat["id"],(lesson,beat,"unexpected event")
                        assert scene.get_attribute("data-committed")=="true",(lesson,beat,"late commit")
                        button.evaluate("(b)=>b.click()")
                        if capture:
                            path=OUTPUT/f"{label}-{lesson}-{beat['n']}-after.png"
                            page.locator("#network").screenshot(path=path,animations="disabled")
                            entry["shots"].append(path.name)
                            if beat["focus"]:
                                if beat["result"]=="ethernet-same-port":
                                    if beat["kind"]=="table-lookup":
                                        assert scene.locator('[data-process-table="mac-filter-demo"] [data-row="10/02:00:00:00:00:99"]').is_visible()
                                    else:
                                        assert scene.locator('[data-process-table="ports"] [data-match="ingress"]').is_visible()
                                        assert scene.locator('[data-process-table="ports"] [data-match="selected"]').count()==0
                                if beat["table"]=="stp-vlan20-port":
                                    assert scene.locator(".process-scenario").inner_text().find("diagram: VLAN 10")>=0
                                    assert scene.locator('[data-process-table="stp-vlan20-port"]').is_visible()
                                capture_details(page,scene,f"{label}-{lesson}-{beat['n']}",entry["shots"])
                        entry["events"].append({"id":beat["id"],"n":beat["n"],"kind":beat["kind"],
                                               "result":beat["result"],"table":beat["table"],
                                               "focus":beat["focus"],"status":"PASS"})
                    for beat in beats:
                        if beat["focus"]:
                            assert all(f"{label}-{lesson}-{beat['n']}-{phase}.png" in entry["shots"] for phase in ("before","after"))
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
