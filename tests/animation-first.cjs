// Run from the repository root: node tests/animation-first.cjs
// Model / generated HTML checks only. This does not replace browser visual tests.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
for (const source of scripts) new vm.Script(source);
const ctx = vm.createContext({ TextEncoder, TextDecoder, console });
for (const source of scripts.slice(0, -1)) vm.runInContext(source, ctx);
const { ExplorerCore: core, ExplorerProcessing: model, ExplorerPlayback: playback, ExplorerProcessingView: view } = ctx;
const same = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg);
const counts = { lessons: 0, events: 0, changes: 0, tracedInsertions: 0, fieldTokens: 0, lookups: 0, basicMacChecks: 0, modeChecks: 0 };
const locale = { t: k => k, field: v => v, actor: v => v };
for (const lesson of core.lessons) {
  const plan = model.buildPlan(lesson, playback.buildTimeline(lesson));
  counts.lessons++;
  assert(plan.deep.some(f => f.processing), lesson.id + ': no processing scene');
  for (const [i, frame] of plan.deep.entries()) {
    const e = frame.processing;
    if (!e) continue;
    counts.events++;
    const markup = view.renderScene(e, frame.shown, locale);
    assert(markup.includes('data-scene'), e.id);
    const traces = view.entryFields(e, frame.shown);
    if (traces.length) {
      counts.tracedInsertions++;
      counts.fieldTokens += traces.length;
      for (const q of traces) assert(markup.includes('data-entry-target="' + q.cell + '"'), e.id + ': missing landing cell');
      if (e.table === 'mac') {
        assert.equal(traces.length, 3, e.id + ': VLAN/MAC/port');
        assert.equal(traces[1].value, e.change.after[1], e.id + ': MAC mismatch');
        assert.equal(e.fields.find(f => f.label === 'Source MAC').value.toLowerCase(), traces[1].value.toLowerCase());
      }
    }
    if (markup.includes('process-lookup-ink')) counts.lookups++;
    if (e.change) {
      counts.changes++;
      const at = model.commitAt(frame.start, frame.duration);
      for (const delta of [-.01, .01]) {
        const value = model.snapshotAt(plan, 'deep', at + delta)[e.device][e.table][e.change.key] ?? null;
        same(value, delta < 0 ? e.change.before : e.change.after, e.id + ': state commit');
      }
    }
    for (const elapsed of [frame.duration * .2, frame.duration * .8]) {
      const basic = model.translatePosition(plan, 'deep', i, elapsed);
      const deep = model.translatePosition(plan, 'basic', basic.index, basic.elapsed);
      assert.equal(deep.index, i, e.id + ': mode round-trip');
      counts.modeChecks++;
    }
  }
  if (lesson.id === 'ospf') {
    const trees = plan.deep.flatMap(f => f.processing?.spfTree ? [f.processing.spfTree] : []);
    same(trees.map(t => t.focus), ['R1','R2','R3','R4','R1','R3','R4','R2'], 'SPF candidate extraction order');
    for (const [tree, via, cost] of [[trees[3], 'R2', 20], [trees[7], 'R3', 40]]) {
      const node = tree.tree.find(v => v.name === 'R4');
      assert.equal(node.via, via);
      assert.equal(node.cost, cost);
      assert.equal(node.status, 'settled');
    }
    assert.equal(trees[4].tree.find(v => v.name === 'R2').status, 'unseen');
    same(plan.paths.map(p => p.nodes), [['r1','r2','r4'],['r1','r3','r4']], 'FIB route uses learned tree');
  }
  if (lesson.id === 'bgp') {
    const events = plan.deep.flatMap(f => f.processing ? [f.processing] : []);
    const localPref = events.find(e => e.result === 'bgp-higher-pref');
    same(localPref.candidates.map(r => [r.id,r.status]), [['Peer A','match'],['Peer B','miss'],['Peer C','match']], 'LOCAL_PREF precedes AS_PATH');
    const length = events.find(e => e.result === 'bgp-shorter-path');
    same(length.candidates.map(r => [r.id,r.status]), [['Peer A','miss'],['Peer C','match']], 'Compare AS_PATH only among tied candidates');
    same(events.filter(e => e.table === 'bgp-demo-local' && e.change).map(e => e.change.after.slice(1)),
      [['Peer C','192.0.2.13'],['Peer A','192.0.2.11']], 'Loc-RIB selection and withdrawal fallback');
    const withdraw = events.find(e => e.result === 'bgp-demo-withdraw');
    assert.equal(withdraw.change.key,'Peer C');
    assert.equal(withdraw.packet,null,'The modeled comparison must not masquerade as packet decode');
  }
  for (const [at, e] of plan.marks.basic.filter(([, e]) => e.table === 'mac')) {
    const i = plan.basic.findIndex(f => at >= f.start && at < f.start + f.duration);
    const elapsed = at - plan.basic[i].start;
    assert.equal(model.basicMacCue(plan, i, elapsed - .001).committed, false, e.id);
    assert.equal(model.basicMacCue(plan, i, elapsed + .001).committed, true, e.id);
    counts.basicMacChecks++;
  }
}
assert(counts.lessons >= 48);
assert(counts.tracedInsertions >= 16);
assert(counts.lookups >= 63);
assert(html.includes('id="network-processing"') && html.includes('id="canvas-flow"'));
console.log(JSON.stringify(counts, null, 2));
