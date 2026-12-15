# Protocol Explorer — 54-lesson review checkpoint (2026-12-15)
Baseline main: `5688e8917b647bf993b61c7d5c56c8131a07acc3`. PR #1 was merged before this task. This branch does not alter production.
 
## Evidence and scope
All 54 lesson plans and generated processing scenes were enumerated; the actual new Node CI test passed on run 49507873869 (job 152414646761): 692 processing events, 279 state changes, 29 entry traces, 51 field tokens, 98 lookup traces, 8 Basic MAC boundaries, 1,384 mode-position checks. These are model checks, not 54 complete visual certifications. Six lessons have targeted new scenes. All remaining lessons retain their current animations and have a specific next review target. The first Chromium CI job failed on Ubuntu 26.04 dependency installation, before playback; workflow pinned to Ubuntu 24.04 for the retry.
 
## Individual lesson checklist
The machine-readable [checklist](PROTOCOL_REVIEW_54.json) includes topology actor inventory, wire protocol/count, decoded field events, table names, encapsulation/decapsulation, state and rewrite events, original review target, implementation status, browser/performance and screenshot evidence status for every lesson. The standards listed are from the existing catalog; they are not all independently re-verified in this pass.
 
| Protocol | Events baseline → new | Specific animation review / next step | Status |
|---|---:|---|---|
| HTTP | 5 → 5 | Verify URI/Host extraction → resource lookup → response body/DOM; add 404 and cache branch if useful. | Inventory/model verified; browser/manual pending |
| HTTPS | 10 → 10 | Separate certificate identity/trust checks from key derivation; encrypted payload remains modeled. | Inventory/model verified; browser/manual pending |
| WebSocket | 7 → 7 | Show HTTP 101 Upgrade, mask direction, ping/pong and close handshake. | Inventory/model verified; browser/manual pending |
| WebRTC | 8 → 8 | Distinguish STUN discovery from nominated ICE pair; add candidate checklist/failed pair. | Inventory/model verified; browser/manual pending |
| SIP | 9 → 9 | Show registrar binding and dialog Call-ID/CSeq when fixture supports them; signaling distinct from RTP. | Inventory/model verified; browser/manual pending |
| RTSP | 9 → 9 | Check SETUP transport/session ID, PLAY and independent RTP; do not show HTTP-like response body for RTP. | Inventory/model verified; browser/manual pending |
| RTMP | 9 → 9 | Show RTMP message and chunk stream reassembly; distinguish transport from logical stream. | Inventory/model verified; browser/manual pending |
| QUIC | 7 → 7 | Independent streams and packet number spaces; no false decoding of protected frames. | Inventory/model verified; browser/manual pending |
| TCP | 21 → 30 | Implemented sender prepared ranges, SACK vs cumulative ACK and release; review actual sender/receiver pacing and window UI. | New scenes, model verified; browser/manual pending |
| UDP | 5 → 5 | Demultiplex by UDP destination port; optional closed-port error; no TCP-like reliability. | Inventory/model verified; browser/manual pending |
| IP | 8 → 8 | Verify NAPT rule and tuple/reverse translation; highlight IP and transport checksum changes with fixture support. | Inventory/model verified; browser/manual pending |
| BGP | 20 → 20 | Existing comparison uses local preference and AS_PATH in a separate three-peer scenario. Verify OPEN/FSM and policy context. | Inventory/model verified; browser/manual pending |
| IPv6 | 8 → 8 | Show solicited-node multicast for DAD/NS; prefix lifetime, default router and neighbor state not conflated. | Inventory/model verified; browser/manual pending |
| DNS | 6 → 13 | Implemented separate cache hit, timer expiry, delete and resolve-again scene; verify cache timeline visually. | New scenes, model verified; browser/manual pending |
| DNS over HTTPS | 3 → 3 | Compare plaintext DNS fixture with TLS-protected HTTP envelope; no fake decryption. | Inventory/model verified; browser/manual pending |
| DNSSEC | 8 → 8 | Visual trust chain, DNSKEY digest/DS/RRSIG checks; optional failed validation/SERVFAIL scenario. | Inventory/model verified; browser/manual pending |
| DHCP | 16 → 16 | Show DORA transaction ID matching, offer vs committed lease and T1/T2 distinction. | Inventory/model verified; browser/manual pending |
| ICMP | 7 → 7 | Inspect quoted original header for errors; distinguish TTL expiry and port unreachable. | Inventory/model verified; browser/manual pending |
| IGMP | 14 → 14 | Show group membership vs snooping, eligible egress and delayed leave/prune. | Inventory/model verified; browser/manual pending |
| NTP | 3 → 9 | Implemented four stamps and progressive offset/delay arithmetic, with T4 locally sampled*. | New scenes, model verified; browser/manual pending |
| Ethernet | 39 → 39 | Verify actual MAC copy and row storage, dynamic refresh and parallel replication in both modes. | Inventory/model verified; browser/manual pending |
| PPPoE | 6 → 6 | Discovery/session ID lookup; show PPP encapsulation and session teardown if fixture supports it. | Inventory/model verified; browser/manual pending |
| Wi-Fi | 6 → 6 | Show association then WPA2 four-way handshake; distinguish link-layer association from authenticated access. | Inventory/model verified; browser/manual pending |
| WPA3 | 10 → 10 | SAE commit/confirm and subsequent key installation; no invented plaintext secrets. | Inventory/model verified; browser/manual pending |
| RADIUS | 7 → 7 | EAPOL to RADIUS encapsulation and authorization; validate success/failure state. | Inventory/model verified; browser/manual pending |
| Captive Portal | 4 → 4 | Restricted state → permitted probe/redirect → authorization, no TLS bypass. | Inventory/model verified; browser/manual pending |
| SMTP | 10 → 10 | Envelope vs message, MX lookup, queued delivery and retry if included. | Inventory/model verified; browser/manual pending |
| POP3 | 6 → 6 | AUTHORIZATION/TRANSACTION/UPDATE; DELE marking differs from committed deletion on QUIT. | Inventory/model verified; browser/manual pending |
| IMAP | 10 → 10 | UID and flag updates with two clients; avoid conflating sequence numbers and UIDs. | Inventory/model verified; browser/manual pending |
| FTP | 6 → 6 | Control vs passive data connection; PASV address/port calculation. | Inventory/model verified; browser/manual pending |
| SMB | 12 → 12 | Session/Tree/File identifiers and request-response correlation. | Inventory/model verified; browser/manual pending |
| SSH | 8 → 8 | Host-key verification vs user auth; channel multiplexing and opaque encrypted bytes. | Inventory/model verified; browser/manual pending |
| TLS/SSL | 12 → 12 | Certificate/Finished validation as declared success model; record protection and close_notify. | Inventory/model verified; browser/manual pending |
| HTTP Proxy | 7 → 7 | Absolute-form vs CONNECT authority; two connections and tunnel data. | Inventory/model verified; browser/manual pending |
| SOCKS5 | 6 → 6 | Method negotiation and CONNECT target; separate DNS resolution and stream relay. | Inventory/model verified; browser/manual pending |
| Reverse Proxy | 5 → 5 | TLS termination and independent upstream request; backend selection if multiple backend fixture exists. | Inventory/model verified; browser/manual pending |
| WireGuard | 9 → 9 | Peer key / AllowedIPs selection, receiver index and encrypted transport; no IKE SA model. | Inventory/model verified; browser/manual pending |
| IPsec | 8 → 8 | SPD → SAD and SPI lookup, ESP encapsulation/decryption as logical model; anti-replay scenario. | Inventory/model verified; browser/manual pending |
| Modbus | 6 → 6 | Transaction ID, Unit ID and Function match in virtual fixture, no real controller access. | Inventory/model verified; browser/manual pending |
| ERSPAN | 12 → 12 | Original/mirror independent packet paths, outer GRE headers and collector decapsulation. | Inventory/model verified; browser/manual pending |
| OSPF | 35 → 35 | Existing graph-based SPF and failure; verify adjacency/LSDB and route install timing. | Inventory/model verified; browser/manual pending |
| EIGRP | 10 → 24 | Implemented RIB/FIB install & lookup and a separately labeled no-feasible-successor QUERY/REPLY model. | New scenes, model verified; browser/manual pending |
| STP | 15 → 15 | Classic root comparison, blocked port and timer; verify BPDU versus data-plane eligibility. | Inventory/model verified; browser/manual pending |
| OMP | 9 → 9 | Verify OMP install/withdraw versus TLOC/BFD state; add independent AAR policy scenario rather than making SLA mandatory. | Inventory/model verified; browser/manual pending |
| SD-WAN DTLS | 13 → 13 | Discovery/certificate verification and DTLS sequence/retry; distinguish transport and OMP session. | Inventory/model verified; browser/manual pending |
| SD-WAN TLS | 13 → 13 | TCP + TLS handshake and authenticated control state; distinguish TLS versions and OMP. | Inventory/model verified; browser/manual pending |
| L2 Forwarding | 36 → 43 | Implemented separate MAC move, 300 s example aging, miss and eligible-port unknown-unicast flood; preserve original CAM. | New scenes, model verified; browser/manual pending |
| 802.1D STP | 15 → 15 | Verify configuration BPDU, root port and Listening/Learning 15 s teaching timers. | Inventory/model verified; browser/manual pending |
| 802.1w RSTP | 15 → 15 | Verify Proposal/Agreement and alternate promotion on point-to-point link, no universal fast timing guarantee. | Inventory/model verified; browser/manual pending |
| PVST+ | 17 → 17 | Verify per-VLAN root decisions and non-native tagged PVST+ frames. | Inventory/model verified; browser/manual pending |
| Rapid PVST+ | 17 → 17 | Verify per-VLAN roots and rapid proposal/agreement separate from classic PVST. | Inventory/model verified; browser/manual pending |
| Cisco ACI L2 | 13 → 13 | Verify BD VNID, endpoint/COOP learning, outer fabric forwarding and VLAN rewrite. | Inventory/model verified; browser/manual pending |
| Cisco ACI L3 | 16 → 16 | Verify VRF VNID, policy permit/drop and ingress/egress TTL/MAC changes; no VXLAN after deny. | Inventory/model verified; browser/manual pending |
| L3 Forwarding | 39 → 53 | Implemented no-route, TTL expired and unresolved-neighbor cases with drops and conditional ICMP; preserve original successful fixture. | New scenes, model verified; browser/manual pending |
 
## Architecture and design system review
Preserve existing CSS semantic tokens, device SVG icons, shared wire timeline, device state inspector, and existing reduced-motion mode. New scenarios carry an explicit modeled-scenario marker, not simulated capture data. NTP uses a distinct calculation layout instead of a generic lookup table; other new scenes reuse table mutations, branches and timers. MAC move uses a separate CAM table so the original packet fixture state stays unchanged. Do not add animation libraries to duplicate the existing SVG/requestAnimationFrame engine. Ponytail finding: shared lookup / table/branch views are appropriate; avoid duplicating scene-specific state machines. Potential follow-up: separate presentation, model and localization modules if build/tooling can preserve the portable single-file artifact; do not refactor solely for line count.
 
## References for changed logic
- RFC 1812 §5.2.7: no route, TTL expiration and ICMP errors; §3.3.2 neighbor resolution. https://www.rfc-editor.org/rfc/rfc1812
- RFC 7868: DUAL feasibility condition and FD history. https://www.rfc-editor.org/rfc/rfc7868
- RFC 5905 §8: four timestamp offset/delay. https://www.rfc-editor.org/rfc/rfc5905
- TCP cumulative acknowledgment and SACK: RFC 9293 / RFC 2018. DNS TTL: RFC 1034 / RFC 1035. MAC aging/move: platform-dependent logical bridge behavior. The independent examples use explicitly modeled values and don't invent capture bytes.
 
## Release gates and handoff
1. Inspect GitHub Actions for latest branch commit. Run node tests/animation-first.cjs and both Chromium suites. Collect per-lesson-results.json and screenshots; any failed UI check is a blocker. Do not infer visual quality from DOM assertions.
2. Manually inspect actual screenshots/recordings with narration hidden; evaluate overlapping labels, legibility, meaningful field/row motions, state, camera, timeline, mobile and dark mode. Record individual evidence links and mark each item pass/fail/not applicable.
3. Implement remaining individualized review targets, prioritize technical inaccuracies before optional new protocol scenarios; repeat standards checks and visual review per batch.
4. No merge or deployment until acceptance criteria are met. No claim that all 54 are fully optimized.
