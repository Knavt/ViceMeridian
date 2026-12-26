//! Choose a phone-reachable adapter independently of the internet/VPN route.
use std::net::Ipv4Addr;

#[derive(Clone, Copy)]
struct Address {
    ip: Ipv4Addr,
    prefix: u8,
    gateway: bool,
    hardware: bool,
    wifi: bool,
    metric: u32,
}

impl Address {
    fn usable(&self) -> bool {
        self.ip.is_private() && (1..=30).contains(&self.prefix) && (self.hardware || self.gateway)
    }

    fn rank(&self) -> impl Ord {
        use std::cmp::Reverse;
        (
            self.hardware,
            self.gateway,
            self.wifi,
            Reverse(self.metric),
            Reverse(self.ip),
        )
    }
}

fn best(addresses: &[Address]) -> Option<Ipv4Addr> {
    addresses
        .iter()
        .filter(|a| a.usable())
        .max_by_key(|a| a.rank())
        .map(|a| a.ip)
}

pub fn detect() -> Option<Ipv4Addr> {
    best(&addresses())
}

/// Recheck the exact bound address on startup. Never assume a /24 network.
pub fn prefix(local: Ipv4Addr) -> Option<u8> {
    addresses()
        .into_iter()
        .filter(|a| a.usable() && a.ip == local)
        .map(|a| a.prefix)
        .max()
}

#[cfg(not(windows))]
fn addresses() -> Vec<Address> {
    Vec::new()
}

#[cfg(windows)]
fn addresses() -> Vec<Address> {
    use std::mem::size_of;
    use windows_sys::Win32::{
        Foundation::{ERROR_BUFFER_OVERFLOW, NO_ERROR},
        NetworkManagement::{
            IpHelper::{
                GetAdaptersAddresses, GetIfEntry2, GAA_FLAG_INCLUDE_GATEWAYS,
                GAA_FLAG_SKIP_ANYCAST, GAA_FLAG_SKIP_DNS_SERVER, GAA_FLAG_SKIP_MULTICAST,
                IF_TYPE_ETHERNET_CSMACD, IF_TYPE_IEEE80211, IP_ADAPTER_ADDRESSES_LH, MIB_IF_ROW2,
            },
            Ndis::{IfOperStatusUp, TUNNEL_TYPE_NONE},
        },
        Networking::WinSock::{IpDadStatePreferred, AF_INET, SOCKADDR_IN, SOCKET_ADDRESS},
    };

    // SAFETY: Only use with a SOCKET_ADDRESS from the live IP Helper buffer.
    unsafe fn ipv4(addr: &SOCKET_ADDRESS) -> Option<Ipv4Addr> {
        let ptr = addr.lpSockaddr;
        if ptr.is_null()
            || addr.iSockaddrLength < size_of::<SOCKADDR_IN>() as i32
            || (*ptr).sa_family != AF_INET
        {
            return None;
        }
        Some(Ipv4Addr::from(
            (*ptr.cast::<SOCKADDR_IN>())
                .sin_addr
                .S_un
                .S_addr
                .to_ne_bytes(),
        ))
    }

    let flags = GAA_FLAG_INCLUDE_GATEWAYS
        | GAA_FLAG_SKIP_ANYCAST
        | GAA_FLAG_SKIP_DNS_SERVER
        | GAA_FLAG_SKIP_MULTICAST;
    let mut bytes = 15 * 1024u32;
    // A typed buffer keeps Win32's linked structures aligned. Retry if the list
    // grows while an interface connects or disconnects.
    for _ in 0..3 {
        let n = (bytes as usize).div_ceil(size_of::<IP_ADAPTER_ADDRESSES_LH>());
        let mut buf = vec![IP_ADAPTER_ADDRESSES_LH::default(); n];
        let mut out = Vec::new();
        // SAFETY: All list nodes and socket pointers are supplied by Windows.
        // The buffer stays allocated until only copied IPv4 values remain.
        unsafe {
            let mut next = buf.as_mut_ptr();
            match GetAdaptersAddresses(AF_INET.into(), flags, std::ptr::null(), next, &mut bytes) {
                ERROR_BUFFER_OVERFLOW => continue,
                NO_ERROR => (),
                _ => break,
            }
            while let Some(adapter) = next.as_ref() {
                next = adapter.Next;
                if adapter.OperStatus != IfOperStatusUp
                    || adapter.TunnelType != TUNNEL_TYPE_NONE
                    || !matches!(adapter.IfType, IF_TYPE_ETHERNET_CSMACD | IF_TYPE_IEEE80211)
                {
                    continue;
                }
                let mut row = MIB_IF_ROW2 {
                    InterfaceLuid: adapter.Luid,
                    ..Default::default()
                };
                // HardwareInterface is bit 0 of InterfaceAndOperStatusFlags.
                let hardware = GetIfEntry2(&mut row) == NO_ERROR
                    && row.InterfaceAndOperStatusFlags._bitfield & 1 != 0;
                let mut unicast = adapter.FirstUnicastAddress;
                while let Some(addr) = unicast.as_ref() {
                    unicast = addr.Next;
                    let prefix = addr.OnLinkPrefixLength;
                    if addr.DadState != IpDadStatePreferred || !(1..=30).contains(&prefix) {
                        continue;
                    }
                    let Some(ip) = ipv4(&addr.Address) else {
                        continue;
                    };
                    let mut gw = adapter.FirstGatewayAddress;
                    let mut gateway = false;
                    while let Some(entry) = gw.as_ref() {
                        gw = entry.Next;
                        if let Some(router) = ipv4(&entry.Address) {
                            let mask = u32::MAX << (32 - prefix);
                            if router != ip && (u32::from(router) ^ u32::from(ip)) & mask == 0 {
                                gateway = true;
                                break;
                            }
                        }
                    }
                    out.push(Address {
                        ip,
                        prefix,
                        gateway,
                        hardware,
                        wifi: adapter.IfType == IF_TYPE_IEEE80211,
                        metric: adapter.Ipv4Metric,
                    });
                }
            }
        }
        return out;
    }
    Vec::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOME: Address = Address {
        ip: Ipv4Addr::new(192, 168, 1, 69),
        prefix: 24,
        gateway: true,
        hardware: true,
        wifi: true,
        metric: 50,
    };

    #[test]
    fn wifi_beats_low_metric_virtual_adapter() {
        let vpn = Address {
            ip: Ipv4Addr::new(172, 19, 0, 1),
            hardware: false,
            wifi: false,
            gateway: false,
            metric: 1,
            ..HOME
        };
        assert_eq!(best(&[vpn]), None);
        assert_eq!(best(&[vpn, HOME]), Some(HOME.ip));
        assert_eq!(
            best(&[
                HOME,
                Address {
                    gateway: true,
                    ..vpn
                }
            ]),
            Some(HOME.ip)
        );
    }

    #[test]
    fn wired_lan_with_router_beats_disconnected_gateway() {
        let wired = Address {
            ip: Ipv4Addr::new(10, 0, 7, 4),
            prefix: 20,
            wifi: false,
            ..HOME
        };
        assert_eq!(
            best(&[
                wired,
                Address {
                    gateway: false,
                    ..HOME
                }
            ]),
            Some(wired.ip)
        );
        assert_eq!(best(&[wired, HOME]), Some(HOME.ip));
    }

    #[test]
    fn reject_public_loopback_link_local_and_point_to_point() {
        for ip in [
            Ipv4Addr::LOCALHOST,
            Ipv4Addr::new(169, 254, 1, 1),
            Ipv4Addr::new(203, 0, 113, 7),
        ] {
            assert_eq!(best(&[Address { ip, ..HOME }]), None);
        }
        for prefix in [0, 31, 32, 255] {
            assert_eq!(best(&[Address { prefix, ..HOME }]), None);
        }
        assert_eq!(best(&[]), None);
    }
}
