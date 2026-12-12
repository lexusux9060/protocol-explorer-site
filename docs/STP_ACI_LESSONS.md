# STP and ACI forwarding lessons

The six lessons are under the Network / Switching group (OSI L2 and L3). The original STP remains unchanged. Basic shows the wire journey; Deep Dive inserts device lookups, table entries, state transitions, and encapsulation beats on the same timeline.

| Lesson | Scenario and boundaries |
|---|---|
| IEEE 802.1D STP | Common tree; configuration BPDU, root-port selection, blocking, directly detected failure and default Listening/Learning timers. Time is compressed for teaching. |
| IEEE 802.1w RSTP | Common tree; point-to-point Proposal, synchronization and Agreement; directly failed root link and a healthy alternate promoted to root. This is not a universal convergence-time promise. |
| PVST+ | Cisco classic per-VLAN instances. Non-native tagged VLANs 10 and 20 choose different roots; the traffic and failure example follows VLAN 10. |
| Rapid PVST+ | Cisco rapid per-VLAN instances, including an example of P2P Proposal/Agreement and eligible alternate promotion on VLAN 10. VLAN 20 has its own root. |
| Cisco ACI L2 | Known remote destination, one BD and EPG. Endpoint learning and illustrative COOP registration are separate from the packet path. Ingress and egress VLANs differ; transit uses the BD VNID and the spine forwards on the outer address. |
| Cisco ACI L3 | Two BDs/EPGs within one enforced VRF; the gateway neighbor and remote endpoint are assumed known. Compare a permitted inter-EPG UDP flow with a later unmatched port that drops on ingress, with no subsequent VXLAN. Compare ingress/egress MAC, VLAN and IP TTL. Scope excludes L3Out, proxy miss, multi-pod and inter-VRF. |

Packet inspector bytes are synthetic, not captures. Excerpts intentionally omit repeated control traffic. Fabric encapsulation encodes a standard VXLAN VNID example rather than claiming to reproduce every Cisco iVXLAN metadata field; unknown fabric-internal MAC fields are not presented as decoded endpoint MACs. COOP is illustrated as a control-plane state update, not a per-packet step required on every known-unicast path.

References: [Cisco IOS XE STP modes](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr2-fwd/stp/stp-configuration-guide/m-stp.html), [Cisco Rapid PVST+](https://www.cisco.com/c/en/us/td/docs/switches/datacenter/nexus9000/sw/7-x/layer2/configuration/guide/b_Cisco_Nexus_9000_Series_NX-OS_Layer_2_Switching_Configuration_Guide_7x/b_Cisco_Nexus_9000_Series_NX-OS_Layer_2_Switching_Configuration_Guide_7x_chapter_0111.html), [ACI L2](https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-policy-infrastructure-controller-apic/218035-troubleshoot-aci-intra-fabric-forwarding.html), [ACI L3](https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-policy-infrastructure-controller-apic/218037-troubleshoot-aci-intra-fabric-forwarding.html).

Verification: `node tests/animation-first.cjs` and, with Chromium and Python Playwright, `BROWSER_FULL_REPLAY=1 python tests/browser-review.py`.
