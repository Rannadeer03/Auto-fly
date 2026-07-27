-- The dashboard needs to know where to reach this drone's edge API directly
-- on the LAN (see docs/ARCHITECTURE.md §3's hybrid connectivity model).
-- Manually entered by the operator (e.g. "https://192.168.1.50:8000") —
-- there's no LAN-side discovery mechanism, the Pi doesn't announce itself.
alter table public.drones add column lan_url text;
