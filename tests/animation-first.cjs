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
  if (lesson.id === 'l2-forwarding') {
    const es=plan.deep.flatMap(f=>f.processing?[f.processing]:[]);
    const move=es.find(e=>e.result==='mac-move');
    assert.equal(move.change.before[3],'p1');assert.equal(move.change.after[3],'p3');
    const flood=es.find(e=>e.scenario&&e.kind==='packet-replicate');
    same(flood.ports,['p1','p3'],'unknown unicast excludes p2 ingress, other VLAN and blocked port');
    const after=model.snapshotAt(plan,'deep',Infinity);
    assert.equal(after.switch.mac[move.change.key][3],'p1','separate scenario must not modify the original CAM state');
    assert.equal(after.switch['mac-demo'][move.change.key],undefined,'aged entry removed');
  }
  if (lesson.id === 'l3-forwarding') {
    const es=plan.deep.flatMap(f=>f.processing?[f.processing]:[]);
    const drops=es.filter(e=>e.scenario&&e.kind==='packet-drop');
    same(drops.map(e=>e.scenario),['No route*','TTL expired*','Unresolved neighbor*']);
    assert(drops.every(e=>e.packet===null && !e.outputs?.length));
    const noRoute=es.find(e=>e.scenario==='No route*'&&e.kind==='table-lookup');
    assert(noRoute.candidates.every(c=>c.status==='miss'));
    const arp=es.filter(e=>e.scenario==='Unresolved neighbor*');
    assert(arp.findIndex(e=>e.kind==='timer')<arp.findIndex(e=>e.kind==='packet-drop'));
    assert.equal(model.snapshotAt(plan,'deep',Infinity).r1['failure-neighbor']['198.51.100.99'][2],'Failed');
  }
  if (lesson.id === 'tcp') {
    const es=plan.deep.flatMap(f=>f.processing?[f.processing]:[]);
    const sack=es.find(e=>e.table==='tcp-tx'&&e.change?.after?.[1].startsWith('SACKed'));
    assert.equal(sack.change.key,'[1461, 2921)');
    assert.equal(sack.change.after[1],'SACKed · not cumulatively ACKed');
    same(model.snapshotAt(plan,'deep',Infinity).web['tcp-tx'],{},'cumulative ACK frees both ranges');
  }
  if (lesson.id === 'eigrp') {
    const es=plan.deep.flatMap(f=>f.processing?[f.processing]:[]);
    same(es.filter(e=>e.table==='fib'&&e.change).map(e=>e.change.after[2]),['r2','r3']);
    const demo=es.filter(e=>e.table==='dual-demo'&&e.change).map(e=>e.change.after[1]);
    same(demo,['Passive · FD 20 · R2 lost','Active · await R3 Reply','Passive · R3 · FD 40*']);
    assert(es.filter(e=>e.scenario).every(e=>e.packet===null));
  }
  if (lesson.id === 'dns') {
    const state=model.snapshotAt(plan,'deep',Infinity).dns;
    assert.equal(Object.keys(state['dns-cache']).length,1);
    assert.equal(Object.keys(state['dns-cache-demo']).length,0);
  }
  if (lesson.id === 'ntp') {
    const calc=plan.deep.flatMap(f=>f.processing?.ntpCalc?[f.processing.ntpCalc]:[]);
    same(calc.map(c=>[c.mode,c.answer]),[['offset',.046875],['delay',.15625]]);
    assert.equal(model.snapshotAt(plan,'deep',Infinity).client['ntp-sample']['Offset θ'][1],'0.046875 s*');
  }
  const es=plan.deep.flatMap(f=>f.processing?[f.processing]:[]);
  if (lesson.id==='omp') {
    const state=model.snapshotAt(plan,'deep',Infinity).edgeB;
    assert.equal(Object.keys(state['omp-rib']).length,0);
    assert.equal(Object.keys(state['omp-fib']).length,0);
    assert.equal(Object.keys(state.tloc).length,1,'OMP withdraw must not delete TLOC');
    assert(state['omp-fib-demo']['VPN 10 / 192.0.2.0/24'][1].includes('public-internet'));
    assert.equal(state['bfd-demo']['10.255.0.1 / biz-internet / ipsec'][1],'DOWN');
  }
  if (lesson.id==='dhcp') {
    same(es.filter(e=>e.table==='lease-demo'&&e.change?.after).map(e=>e.change.after.slice(1,3)),[['RENEWING',12],['REBINDING',21]]);
    same(es.filter(e=>e.scenario&&e.kind==='timer').map(e=>e.span),[12,21,24]);
    assert.equal(Object.keys(model.snapshotAt(plan,'deep',Infinity).client['lease-demo']).length,0);
  }
  if (lesson.id==='dnssec') {
    const demo=model.snapshotAt(plan,'deep',Infinity).dns['dnssec-demo'];
    assert.equal(demo.Validation[1],'BOGUS');
    assert(es.some(e=>e.scenario&&e.action==='SERVFAIL · AD=0*'));
    assert(!es.filter(e=>e.scenario).some(e=>e.outputs?.length));
  }
  if (lesson.id==='ipsec') {
    const update=es.findIndex(e=>e.table==='esp-window'&&e.change);
    assert(es[update-1].action==='AUTHENTICATE*');
    const drop=es.find(e=>e.scenario&&e.kind==='packet-drop');
    assert(drop&&!drop.outputs?.length);
  }
  if (lesson.id==='bgp') {
    same(es.filter(e=>e.table==='bgp-fsm'&&e.change&&e.device==='isp').map(e=>e.change.after[1]),['Connect','OpenSent','OpenConfirm','Established']);
    assert(es.findIndex(e=>e.device==='isp'&&e.change?.after?.[1]==='Established')<es.findIndex(e=>e.table==='bgp-in'&&e.change));
  }
  if (lesson.id==='ipv6') {
    const wait=es.filter(e=>e.result==='dad-wait');
    assert.equal(wait.length,2);
    assert(es.filter(e=>e.result==='dad-multicast').every(e=>e.fields.some(f=>f.label==='Source IP'&&f.value==='::')));
  }
  if (['https','tls'].includes(lesson.id)) {
    same(es.filter(e=>e.table==='tls-auth'&&e.change).map(e=>e.change.key),['Certificate chain','CertificateVerify','Finished']);
  }
  if (lesson.id==='smb') {
    assert.equal(es.filter(e=>e.table==='smb-pending'&&e.change?.after).length,7);
    assert.equal(es.filter(e=>e.table==='smb-pending'&&e.change&&!e.change.after).length,7);
    assert.equal(Object.keys(model.snapshotAt(plan,'deep',Infinity).client['smb-pending']).length,0);
  }
  if (lesson.id==='ftp') {
    const sockets=Object.values(model.snapshotAt(plan,'deep',Infinity).client['ftp-sockets']);
    assert.equal(sockets.length,2);assert(sockets.some(r=>r[1]==='Control'));assert(sockets.some(r=>r[1]==='Data'&&r[2].includes('FIN')));
  }
  if (lesson.id.startsWith('sdwan-')) {
    assert.equal(es.filter(e=>e.table==='sdwan-auth'&&e.change).length,3);
    const finished=es.findIndex(e=>e.result==='tls-peer-finished');
    assert(es.findLastIndex(e=>e.table==='sdwan-auth'&&e.change)<finished);
  }
  if (lesson.id==='websocket') {
    same(es.filter(e=>e.result==='ws-mask'&&e.kind==='field-extract').map(e=>e.key),['Mask = 1','Mask = 0']);
  }
  if (lesson.id==='webrtc') {
    same(es.filter(e=>e.table==='ice-pairs'&&e.change).map(e=>e.change.after.slice(1)),[['In progress','Not yet nominated'],['Succeeded','Nominated']]);
  }
  if (lesson.id==='sip') {
    assert.equal(Object.keys(model.snapshotAt(plan,'deep',Infinity).client['sip-dialog']).length,0);
  }
  if (lesson.id==='quic') {
    same(es.filter(e=>e.table==='quic-stream-demo'&&e.change).map(e=>e.change.key),['Stream 4','Stream 0']);
    assert(es.filter(e=>e.scenario).every(e=>e.packet===null&&!e.outputs?.length));
  }
  if (lesson.id==='pppoe') {
    same(es.filter(e=>e.table==='ppp-phases'&&e.change).map(e=>e.change.after[1]),['LCP negotiation','Authentication','IPCP negotiation','IPv4 open']);
  }
  if (['wifi','wpa3'].includes(lesson.id)) {
    same(es.filter(e=>e.table==='wifi-keys'&&e.change).map(e=>e.change.key),['PTK','GTK','Controlled port']);
  }
  if (lesson.id==='radius') {
    assert.equal(es.filter(e=>e.table==='radius-pending'&&e.change?.after).length,4);
    assert.equal(es.filter(e=>e.table==='radius-pending'&&e.change&&!e.change.after).length,4);
    assert.equal(Object.keys(model.snapshotAt(plan,'deep',Infinity).router['radius-pending']).length,0);
  }
  if (lesson.id==='portal') {
    assert.equal(model.snapshotAt(plan,'deep',Infinity).router['portal-policy']['Guest session'][1],'Allowed*');
  }
  if (lesson.id==='pop3') {
    assert.equal(model.snapshotAt(plan,'deep',Infinity).web['pop-abort-demo']['Message 1'][1],'Present');
  }
  if (/^stp-(8021d|8021w|pvst|rapid-pvst)$/.test(lesson.id)) {
    const rapid = ['stp-8021w','stp-rapid-pvst'].includes(lesson.id);
    const perVlan = lesson.id.includes('pvst');
    const events = plan.deep.flatMap(f => f.processing ? [f.processing] : []);
    const flags = p => core.decode(p).layers.find(l => /BPDU/.test(l.name)).bytes[4];
    const message = lesson.packets[0];
    const wire = core.decode(message);
    assert.equal(wire.layers.find(l => /BPDU/.test(l.name)).bytes[2], rapid ? 2 : 0);
    assert.equal(wire.layers[0].fields[0].value, perVlan ? '01:00:0c:cc:cc:cd' : '01:80:c2:00:00:00');
    for(const p of lesson.packets) assert.equal(core.decode(p).bytes.length, parseInt(p.size), lesson.id+' wire size');
    if(perVlan) {
      same(events.filter(e=>e.table==='tree-root'&&e.change).map(e=>e.change.after.slice(0,2)), [['VLAN 10','SW1'],['VLAN 20','SW2']]);
      assert(wire.layers.some(l=>l.name==='Originating VLAN TLV'));
    }
    same(events.filter(e=>e.kind==='timer').map(e=>e.span), rapid ? [] : [15,15]);
    if(rapid){
      assert(flags(lesson.packets.find(p=>p.tag==='Proposal')) & 2);
      assert(flags(lesson.packets.find(p=>p.tag==='Agreement')) & 64);
      assert(events.some(e=>e.change?.after?.[2]==='Discarding'));
    }
    const first = lesson.packets.find(p=>p.proto==='UDP');
    same(first.via,['sw2','sw1','sw3']);
    assert.equal(core.demoLinkState(lesson.demo.links[1],3),'down');
    assert.equal(core.demoLinkState(lesson.demo.links[2],5),'primary');
    const after = model.snapshotAt(plan, 'deep', Infinity);
    same(after.sw3['stp-port']['to SW2'],['to SW2','Root','Forwarding']);
  }
  if (/^aci-l[23]$/.test(lesson.id)) {
    const routed = lesson.id === 'aci-l3';
    const events=plan.deep.flatMap(f=>f.processing?[f.processing]:[]);
    const decode = (n,lay,k) => core.decode(lesson.packets[n]).layers.find(l=>l.name===lay).fields.find(f=>f.label===k).value;
    for(const p of lesson.packets) assert.equal(core.decode(p).bytes.length, parseInt(p.size), lesson.id+' wire size');
    const vnid = routed ? '2097154' : '15110';
    assert.equal(decode(1,'VXLAN','VNID'),vnid);
    assert.equal(decode(2,'VXLAN','VNID'),vnid);
    assert.equal(decode(1,'Outer IPv4','Destination IP'),'203.0.113.102');
    assert.equal(decode(2,'Outer IPv4','Destination IP'),'203.0.113.102');
    assert.equal(decode(2,'Outer IPv4','TTL'),'63');
    assert.equal(decode(3,'IPv4','TTL'),routed?'63':'64');
    assert.equal(decode(0,'IPv4','Destination IP'),decode(3,'IPv4','Destination IP'));
    assert.equal(decode(3,'Ethernet II','VLAN ID'),routed?'220':'120');
    assert.equal(decode(0,'Ethernet II','Destination MAC'),routed?'00:22:bd:f8:19:ff':'02:00:00:00:00:0b');
    assert.equal(decode(3,'Ethernet II','Destination MAC'),'02:00:00:00:00:0b');
    const decap=events.find(e=>e.kind==='decapsulate');
    assert.equal(decap.device,'leafB');
    assert(events.some(e=>e.device==='spine'&&e.table==='aci-underlay'&&e.outputs[0]===2));
    if(routed) {
      const drop=events.at(-1);
      assert.equal(drop.kind,'packet-drop');
      assert.equal(drop.device,'leafA');
      assert.equal(drop.packet,4);
      assert.equal(lesson.packets.length,5,'No downstream VXLAN packet after denied ingress');
    }
  }
  if (lesson.id === 'ethernet') {
    const hop=es.find(e=>e.result==='ethernet-hop-boundary'), rewrite=es.find(e=>e.device==='router'&&e.kind==='header-rewrite');
    assert.equal(hop.packet,10); assert.equal(rewrite.outputs[0],11);
    const ttl=rewrite.rewrites.find(f=>f.label==='TTL').values.map(Number);
    assert.equal(ttl[0]-ttl[1],1);
    const filter=es.find(e=>e.scenario==='Same-port MAC filter*'&&e.kind==='action-select');
    assert.equal(filter.action,'FILTER');same(filter.ports,[]);assert.equal(filter.packet,null);
    const lookup=es.find(e=>e.scenario===filter.scenario&&e.kind==='table-lookup');
    assert.equal(lookup.table,'mac-filter-demo');
    assert.equal(lookup.candidates[0].cells[3],'p1');
    assert.equal(lookup.selected,'10/02:00:00:00:00:99');
    assert(view.renderScene(lookup,11,locale).includes('data-row="10/02:00:00:00:00:99"'));
    assert.equal(filter.table,'ports');
    assert(filter.candidates.some(c=>c.id==='p1'&&c.status==='ingress'));
    assert(view.renderScene(filter,11,locale).includes('data-match="ingress"'));
    assert(!Object.hasOwn(model.snapshotAt(plan,'deep',Infinity).switch.mac,lookup.selected),'model-only MAC must not appear in original CAM');
    assert(es.some(e=>e.table==='mac'&&e.kind==='table-refresh'));
  }
  if (lesson.id === 'erspan') {
    const originals=es.filter(e=>e.device==='lan'&&e.result==='mirror-original-independent');
    same(originals.map(e=>e.packet),[1,3]);
    const drop=es.find(e=>e.kind==='packet-drop');
    assert.equal(drop.retainArrival,3);assert.equal(drop.retainDrop,4);
    same(drop.branches.map(b=>b.result),['delivered','dropped']);
  }
  if (/^stp(?:-|$)/.test(lesson.id)) {
    const gating=es.filter(e=>e.result==='tree-data-gate');
    assert(gating.some(e=>e.action==='BLOCK DATA'&&e.candidates[0].status==='match'));
    assert(gating.some(e=>e.action==='FORWARD DATA'&&e.candidates[2].status==='selected'));
    if (!['stp-8021w','stp-rapid-pvst'].includes(lesson.id)) {
      const learn=gating.find(e=>e.action==='LEARN ONLY');
      assert.equal(learn.candidates[1].status,'match');
      assert.equal(learn.candidates[2].status,'miss');
    }
    if (lesson.id.includes('pvst')) {
      const vlan20=gating.find(e=>e.key==='VLAN 20 / to SW2'&&e.action==='FORWARD DATA');
      assert(vlan20);
      assert.equal(vlan20.table,'stp-vlan20-port');
      assert(vlan20.scenario.includes('diagram: VLAN 10'));
      const separate=es.find(e=>e.result==='tree-per-vlan');
      assert.equal(separate.table,'stp-vlan20-port');
      same(separate.change.after,['VLAN 20 / to SW2','Root','Forwarding']);
      const frame=plan.deep.find(f=>f.processing===separate);
      const committed=model.snapshotAt(plan,'deep',frame.start+frame.duration*.9).sw3;
      assert.equal(committed['stp-vlan20-port']['VLAN 20 / to SW2'][2],'Forwarding');
      assert.equal(committed['stp-port']['to SW2'][2],lesson.id==='stp-rapid-pvst'?'Discarding':'Blocking');
      assert(!Object.hasOwn(committed['stp-port'],'VLAN 20 / to SW2'));
    }
  }
  if (lesson.id === 'aci-l2') {
    const cases=es.filter(e=>e.scenario==='L2 hardware proxy*');
    assert(cases.every(e=>e.packet===null&&!e.outputs?.length));
    assert(cases.some(e=>e.device==='spine'&&e.kind==='table-lookup'&&e.result==='aci-proxy-hit'));
    assert(cases.some(e=>e.device==='spine'&&e.kind==='lookup-miss'&&e.result==='aci-proxy-miss'));
    assert.equal(cases.at(-1).kind,'packet-drop');
  }
  if (/^aci-l[23]$/.test(lesson.id)) {
    const outer=es.find(e=>e.result==='aci-underlay-ttl');
    same(outer.rewrites.map(f=>f.values),[['64','63'],['203.0.113.102','203.0.113.102'],lesson.id==='aci-l3'?['63','63']:['64','64']]);
    if (lesson.id==='aci-l3') {
      const ingress=es.find(e=>e.result==='aci-ingress-route');
      same(ingress.rewrites[0].values,['64','63']);
      assert(ingress.rewrites[1].values[0]===ingress.rewrites[1].values[1]);
    }
  }
  if (lesson.id === 'ospf') {
    const fsm=es.filter(e=>e.table==='neighbors'&&e.change).map(e=>e.change.after[1]);
    same(fsm,['INIT','2-WAY','EXSTART','EXCHANGE','LOADING','FULL','DOWN']);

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
assert.equal(counts.lessons, 54);
assert(counts.tracedInsertions >= 16);
assert(counts.lookups >= 63);
assert(html.includes('id="network-processing"') && html.includes('id="canvas-flow"'));
console.log(JSON.stringify(counts, null, 2));
