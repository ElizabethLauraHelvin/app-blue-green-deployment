#!/bin/sh
# Ambil DNS server dari container (Docker: 127.0.0.11, Kubernetes: IP CoreDNS).
ns=$(awk '/^nameserver/{print $2; exit}' /etc/resolv.conf)
echo "resolver ${ns:-127.0.0.11} valid=10s ipv6=off;" > /etc/nginx/resolver.conf
