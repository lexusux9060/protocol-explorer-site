# Protocol animation quality review — Animation-first
Baseline: `1993051665a29e41414b85a9c59c8c82e9a437f9`. Implementation branch: `enhancement/animation-first-48-protocols`.

## Implemented
- All 48 existing lessons share the live processing view inside the main network stage, with device-to-scene animated connector. Deep Dive is the initial playback depth; Basic remains selectable.
- Ethernet and L2 Forwarding also show the CAM table in Basic. Source MAC is copied from the receiving device, then source MAC, VLAN and ingress port converge on corresponding cells. Insertion commits with the existing event clock, preserving other entries.
- 16 eligible insert events now have actual cell traces (34 value tokens); 68 lookup events have a lookup-key trace. Existing protocol timelines and packet fixtures remain the source of truth.
- Source MAC is a field from the Ethernet header, not an ARP-specific learning rule. VLAN/port are interface context. Visual traces are logical copies, not extra network packets.
- BGP Deep Dive adds an independent three-peer fixture, not decoded from the previous trace. With reachable next hops, equal weight, and no local origination, it applies higher local preference, then shortest AS_PATH on the tied paths. The model selects Peer C, installs it in the sample Loc-RIB, withdraws only C, then selects Peer A. Local preference values are teaching inputs after policy, not claimed eBGP wire attributes. [Cisco algorithm](https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/13753-25.html).
- OSPF shows candidate/settled nodes and animated distance relaxations for a point-to-point graph. The computed tree feeds the installed next hop: R2 at cost 20, then R3 at cost 40 after R1–R2 fails. The teaching graph is not a full multi-area or ECMP implementation. [RFC 2328 §16.1](https://www.rfc-editor.org/rfc/rfc2328.html#section-16.1).

## Reproduction
- `node tests/animation-first.cjs`: script syntax, all 48 plans, 542 processing scenes, 206 before/after state mutations, eight Basic MAC commit boundaries, and 1,084 mode-position round trips. Includes explicit BGP and SPF outcome assertions.
- With Python Playwright and Chromium available: `BROWSER_FULL_REPLAY=1 python tests/browser-review.py`. This exercises continuous replay for all 48 using the browser clock and visits every timeline beat in desktop Chromium. It also plays BGP, OSPF and L2 on 1440 px and 390 px viewports with long narration hidden, and checks mode switches. Use `BROWSER_EVIDENCE` to save representative frames and `CHROMIUM_PATH` for a system browser. Tests do not certify protocol cases absent from the lessons or engines other than Chromium.

## Inventory and next review
Each lesson below received the shared main-stage integration. Counts are processing events, not proof of visual completeness. The last column records an existing focus or an optional follow-up; these are not claims that every example is a full protocol implementation.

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
| BGP | 20 | Three-peer selection, local preference, AS_PATH and withdrawal reselection |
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
| OSPF | 35 | Graph-based SPF candidate insertion, settle, distance relaxation and reconvergence |
| EIGRP | 10 | RD/FD comparison, feasible successor and separate no-FS DUAL scenario |
| STP | 15 | BPDU comparison and classic Listening/Learning/Forwarding timer |
| OMP | 9 | TLOC tuple resolution and BFD status; separate AAR lesson if authorized |
| SD-WAN DTLS | 13 | Validator discovery, certificate validation and controller session state |
| SD-WAN TLS | 13 | TCP handshake, certificate validation and TLS control connection |
| L2 Forwarding | 36 | Source MAC/VLAN/port insertion, unicast match, parallel flood; add MAC move/aging scenario |
| L3 Forwarding | 39 | FIB LPM, adjacency and rewrite; add separate no-route/TTL/ARP failure scenarios |

## Future extensions
- Useful optional cases: L3 no-route, TTL-expired and unresolved-neighbor outcomes; L2 MAC move/aging; OMP/AAR as a separate lesson rather than making SLA a prerequisite for OMP.
- Keep the packet fixtures separate from declared teaching assumptions. For new scenes, demonstrate the causal action with long narration hidden, then verify actual browser playback, state commits and visible outputs.
