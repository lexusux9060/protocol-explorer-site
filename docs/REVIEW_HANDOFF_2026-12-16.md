# Protocol Explorer — final targeted enhancement batch

Parent PR #3 head: `01efb6bff8a16af7862712397495dbc5945c4bc7`. All 54 topics remain in the catalog; 883 → 928 processing events, 383 state changes, 1,856 mode-position checks. Existing wire fixtures are unchanged. Ten remaining topics received specific enhancements; this is not a certification of every protocol's complete behavior.

- Ethernet: terminate L2 at router, compare actual adjacent wire samples (MAC/IP/TTL), separate same-port filtering model.
- ERSPAN: production receive events are independent of copy tunnel success/failure.
- OSPF: show Init, 2-Way, ExStart, Exchange, Loading, Full and request list completion; omitted messages explicitly modeled. Retain existing graph-based SPF and convergence.
- STP/802.1D: BPDU acceptance vs learning vs data forwarding, including Learning.
- RSTP/802.1w: data eligibility before/after alternate promotion.
- PVST+/Rapid PVST+: independent VLAN 20 forwarding gate as a teaching comparison, leaving VLAN 10 wire example unchanged.
- ACI L2: separate hardware-proxy example, remote-cache miss → proxy TEP → COOP hit / outer address rewrite, alternate unknown-MAC miss / drop.
- ACI L3: actual ingress versus tunneled inner TTL, permit UDP destination field, spine outer TTL versus retained inner TTL, egress rewrite distinct from ingress route.
- Added targeted independent Node regression checks. New model-only examples have no packet index and emit no synthetic wire packets.

## QA
Previous head: [CI run 49699565048](https://github.com/lexusux9060/protocol-explorer-site/actions/runs/49699565048) per-lesson desktop/mobile automated pass (108 results); continuous replay failed on WebRTC because 500 ms polling at 2× missed short-lived beats, despite reaching Replay. Changed continuous test to observe real DOM position mutations and require every beat in order, rather than weakening the coverage threshold. New browser run pending. Local Chromium binary unavailable; Playwright download returned HTTP 403. Node tests pass, browser Python syntax passes. The manually inspected screenshot gate remains pending; do not merge or publish yet.

## References for this batch
- OSPFv2: RFC 2328 §10.1–10.3, https://www.rfc-editor.org/rfc/rfc2328.html
- STP and per-VLAN port states: Cisco Catalyst 1300 administration guide, https://www.cisco.com/c/en/us/td/docs/switches/campus-lan-switches-access/Catalyst-1200-and-1300-Switches/Administration-Guide/catalyst-1300-admin-guide/spanning-tree.pdf
- ACI L2 forwarding / unknown unicast proxy: https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-policy-infrastructure-controller-apic/218035-troubleshoot-aci-intra-fabric-forwarding.html
- ACI Endpoint Learning: https://www.cisco.com/c/en/us/products/collateral/networking/cloud-networking/application-centric-infrastructure/fabric-endpoint-learning-wp.html
