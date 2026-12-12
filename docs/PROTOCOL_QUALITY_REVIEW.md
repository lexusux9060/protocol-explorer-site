# Protocol animation quality review — Animation-first
Baseline: `1993051665a29e41414b85a9c59c8c82e9a437f9`. Implementation branch: `enhancement/animation-first-48-protocols`.

## Implemented
- All 48 existing lessons share the live processing view inside the main network stage, with device-to-scene animated connector. Deep Dive is the initial playback depth; Basic remains selectable.
- Ethernet and L2 Forwarding also show the CAM table in Basic. Source MAC is copied from the receiving device, then source MAC, VLAN and ingress port converge on corresponding cells. Insertion commits with the existing event clock, preserving other entries.
- 16 eligible insert events now have actual cell traces (34 value tokens); 63 lookup events have a lookup-key trace. Existing protocol timelines and packet fixtures remain the source of truth.
- Source MAC is a field from the Ethernet header, not an ARP-specific learning rule. VLAN/port are interface context. Visual traces are logical copies, not extra network packets.
- 15 inline script syntax checks, 48 plans, 522 generated processing scenes, 200 state-change before/after checks, 8 Basic MAC commit boundary checks, and 1,044 mode-position round trips were exercised in a JS isolate. No real browser visual playback was performed. The checked-in Node test reproduces the model assertions; the test file itself has not been run via Node here.

## Inventory and next review
Each lesson below received the shared main-stage integration. Counts are processing events, not proof of visual completeness. The last column records the next candidate for manual playback review/scene enhancement; these are proposals from source review, not verified on-screen defects.

| Lesson | Events | Next visual/technical review target |
|---|---:|---|
| HTTP | 5 | Request target → resource lookup → response body assembly |
| HTTPS | 10 | Certificate validation and handshake transcript; label encrypted content as conceptual |
| WebSocket | 7 | Upgrade validation → open state → independent bidirectional frames |
| WebRTC | 8 | ICE candidate-pair checks, nomination and selected SRTP path |
| SIP | 9 | Registrar binding and dialog identifiers → state transitions |
| RTSP | 9 | Session ID lookup → PLAY state and separate RTP flow |
| RTMP | 9 | Chunk stream IDs and message reassembly |
| QUIC | 7 | Packet number spaces and independent stream offset buffers |
| TCP | 21 | Receiver sequence gap, SACK and RTO trigger; add sender outstanding-window view |
| UDP | 5 | Destination port demultiplexing; optional closed-port ICMP scenario |
| IP/NAPT | 8 | Tuple extraction → rule match → translation allocation → header rewrite |
| BGP | 8 | Add an explicitly modeled multiple-path comparison with applicable Cisco policy |
| IPv6 | 8 | DAD, prefix lifetime, default-router and neighbor state transitions |
| DNS | 6 | Cache hit vs miss and TTL expiry; separate iterative referrals |
| DoH | 3 | HTTP/TLS outer and DNS inner layers; resolver-side visibility |
| DNSSEC | 8 | Trust anchor → DS digest → DNSKEY → RRSIG validation, failure branch |
| DHCP | 16 | Pool selection, reservation vs committed lease and T1/T2 timers |
| ICMP | 7 | TTL countdown and drop reason → quoted packet in error response |
| IGMP | 14 | Membership/snooping changes and replication eligibility per port |
| NTP | 3 | Animate four timestamps and derived offset/delay formula |
| Ethernet | 39 | CAM learning, refresh, destination lookup and frame flooding |
| PPPoE | 6 | Discovery selection, session ID lookup and PPP layer stack |
| Wi-Fi | 6 | Association state and WPA2 four-way handshake conditions |
| WPA3 | 10 | SAE commit/confirm and key-installation state; avoid exposing keys |
| RADIUS | 7 | EAPOL/RADIUS encapsulation and authorization state |
| Captive Portal | 4 | Restricted state → permitted HTTP probe/redirect → authorization |
| SMTP | 10 | Envelope vs message, MX lookup and server queue |
| POP3 | 6 | Authorization → transaction → update; delete only under applicable conditions |
| IMAP | 10 | Mailbox and UID/flag changes across clients |
| FTP | 6 | PASV endpoint derivation and separate control/data connection |
| SMB | 12 | Session/tree/file-handle identifiers and lookup |
| SSH | 8 | Host-key validation and channel multiplexing; distinguish modeled encryption |
| TLS | 12 | Handshake transcript and record protection; avoid pretending to decrypt fixtures |
| HTTP Proxy | 7 | Absolute URI vs CONNECT authority and separate connections |
| SOCKS5 | 6 | Method negotiation and CONNECT target resolution |
| Reverse Proxy | 5 | Frontend TLS termination and backend connection selection |
| WireGuard | 9 | Peer selection, receiver index and AllowedIPs; separate cryptokey routing |
| IPsec | 8 | SPD match, SPI-based SAD lookup and ESP decapsulation |
| Modbus | 6 | MBAP transaction/unit/function correlation in virtual fixture |
| ERSPAN | 12 | Original vs mirror copy, GRE stack and independent loss |
| OSPF | 27 | Expand path comparison into graph-based SPF tree, not only two path totals |
| EIGRP | 10 | RD/FD comparison, feasible successor and separate no-FS DUAL scenario |
| STP | 15 | BPDU comparison and classic Listening/Learning/Forwarding timer |
| OMP | 9 | TLOC tuple resolution and BFD status; separate AAR lesson if authorized |
| SD-WAN DTLS | 13 | Validator discovery, certificate validation and controller session state |
| SD-WAN TLS | 13 | TCP handshake, certificate validation and TLS control connection |
| L2 Forwarding | 36 | Source MAC/VLAN/port insertion, unicast match, parallel flood; add MAC move/aging scenario |
| L3 Forwarding | 39 | FIB LPM, adjacency and rewrite; add separate no-route/TTL/ARP failure scenarios |

## Remaining acceptance gate
P0: browser runtime errors, incorrect state/timing, parallel flood or drop regressions must be fixed before merge.
P1: prioritize L3 no-route, TTL-expired, unresolved neighbor outcomes, L2 MAC move/aging; add scenario-specific packet fixtures and model assertions before depicting them.
P2: manual CCNA learner review with long prose ignored; verify the source field, lookup, result, table update and egress are recognizable. Review all 48 on mobile and desktop, light/dark, reduced motion, pause/replay/seek and mode switching. Capture before/after screenshots or recordings; do not infer visual PASS from generated markup.
P3: refine camera and split-screen composition based on real playback evidence. Avoid overlong teaching pauses.
The current branch is not deployed or merged.

## Next implementation prompt
Read the latest branch and play each lesson. Review the animation, not just the caption. For each missing operation, specify a device, trigger event, visible field/token, lookup or state mutation, camera framing and resulting action. Implement within the shared event model, preserve wire causality, and verify with both state assertions and recorded browser playback. Correct in-scope findings, then repeat an independent review. Keep an evidence-based backlog of remaining improvements. Do not mark visual tests PASS without playback.
