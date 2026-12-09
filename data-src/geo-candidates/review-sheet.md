# Coordinate review sheet (2026-12-09)

Candidates from OpenStreetMap's geocoder. Open each map link and check the pin sits on the facility itself.
Approve: `node scripts/geo/review-coordinates.mjs approve <id> --as <your id>` (add `--force` for one outside its ward).
Reject: `node scripts/geo/review-coordinates.mjs reject <id> --as <your id> "<reason>"`.
Then: `node scripts/geo/apply-coordinates.mjs` (dry run) and `--apply`.

| Id | Name | Ward | Ward boundary | Geocoder match | Map |
|---|---|---|---|---|---|
| NYM-F0078 | Girango Dispensary | gachuba | inside | girango dispensary, Gachuba-Keboba-Keumbu Road, Girango, Rigoma ward, Masaba North, Nyamira County, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.7093016&mlon=34.8641563#map=17/-0.7093016/34.8641563) |
| KSI-H0044 | Magena Dispensary | bombaba-borabu | inside | Magena Dispensary, Ogembo-Nyangusu-Kilgoris, Mogonga, Boochi Borabu ward, Kenyenya, Kisii County, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.907147&mlon=34.7972654#map=17/-0.907147/34.7972654) |
| KSI-H0050 | Itierio Nursing Home | bomorenda | inside | Itierio Nursing Home, Rongo-Kisii Road, Suneka, Bogiakumu ward, Gesonso division, Kisii South, Kisii County, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.6778971&mlon=34.7144792#map=17/-0.6778971/34.7144792) |
| KSI-H0085 | Nyaura Dispensary | kiogoro | **outside** | Nyaura Dispensary, Kisii-Kilgoris Road, Kisii Central ward, Kisii Central, Kisii County, 40200, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.7007934&mlon=34.7748536#map=17/-0.7007934/34.7748536) |
| KSI-H0090 | Hema Hospital | kisii-central | **outside** | Hema Hospital, Stadium Road, Kisii Central ward, Kisii Central, Kisii County, 42001, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.6749327&mlon=34.7702263#map=17/-0.6749327/34.7702263) |
| KSI-H0099 | Ram Hospital | kisii-central | **outside** | RAM hospital, Jogoo Road, Kisii Central ward, Kisii Central, Kisii County, 42001, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.6767235&mlon=34.774168#map=17/-0.6767235/34.774168) |
| KSI-H0106 | Nyangena Hospital | kitutu-central | inside | Nyangena Hospital, Rongo-Kisii Road, Kisii, Gesonso division, Kitutu Central, Kisii County, 42001, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.6629048&mlon=34.7489688#map=17/-0.6629048/34.7489688) |
| KSI-H0123 | Ramasha Dispensary | masimba | inside | RAMASHA DISPENSARY, C14, Masimba, Masimba ward, Masaba South, Kisii County, 40202, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.8953306&mlon=34.9742567#map=17/-0.8953306/34.9742567) |
| KSI-H0159 | Tabaka Mission Hospital | tabaka | inside | Tabaka Mission Hospital, Rongo-Ogembo Road, Tabaka, Tabaka ward, Gucha South, Kisii County, Kenya | [map](https://www.openstreetmap.org/?mlat=-0.7481266&mlon=34.6670193#map=17/-0.7481266/34.6670193) |
