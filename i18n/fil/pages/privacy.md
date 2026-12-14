# Privacy

{{stats_status}}

Inilalarawan ng pahinang ito ang opsyonal at anonymous na mga estadistika na maaaring kolektahin ng site na ito, at ang lahat ng iniimbak ng site sa iyong browser. Hindi nagtatakda ng mga cookie ang site, hindi naglo-load ng anuman mula sa ibang website at hindi gumagamit ng third-party na analytics.

## I-off ang mga estadistika

{{stats_toggle}}

Awtomatikong iginagalang ang mga signal na Global Privacy Control at Do Not Track ng iyong browser: kapag naka-on ang alinman, walang ipapadala. Kasalukuyang setting para sa mga paunawa: {{consent_mode}}.

## Ano ang kinokolekta

Kapag naka-on ang mga estadistika, bawat view ng pahina o pag-click sa isang nakalistang elemento ay nagpapadala ng isang maliit na tala sa sariling collector ng proyekto. Ang isang tala ay naglalaman lamang ng mga field na ito:

| Field | Nilalaman |
|---|---|
| v | Bilang ng bersyon ng format ng tala |
| n | Pangalan ng kaganapan: view ng pahina, pagpili ng wika, button ng kalendaryo, pag-click sa opisyal na link o link ng pinagmulan, seksyong tiningnan |
| sid | Isang random na numero ng session na ginawa sa tab na ito ng browser at binubura kapag isinara ang tab |
| seq | Ang posisyon ng kaganapan sa loob ng session na iyon (0, 1, 2 at iba pa) |
| lang | Ang wika ng pahina |
| bl | Ang pangunahing wikang nakatakda sa iyong browser, gaya ng "zh" o "es" |
| dc | Pangkat ng laki ng screen: maliit, katamtaman o malaki |
| ref | Ang domain ng website na nag-link dito, nang walang address ng pahina, o "internal" |
| p | Ang uri ng pahina, ang code ng hurisdiksyon, ang code ng seksyon, ang button ng kalendaryo o ang uri ng link na pinili; para sa link sa isang binanggit na sanggunian, ang code ng sangguniang iyon sa pahina (gaya ng "el-s4"); para sa pagpapalit ng wika, ang dating wika, ang bagong wika at kung paano ito pinili (ang menu ng wika, ang setting ng wika ng browser o isang naunang naka-save na pagpili) |

Itinatala rin ng collector ang bansa, estado at lungsod na iniuugnay ng iyong network provider sa kahilingan, at ang oras na ibinaba sa pinakamalapit na oras.

## Ano ang hindi kinokolekta

- Mga IP address, postal code o eksaktong lokasyon
- Mga pangalan, email address o anumang itina-type mo, kasama ang teksto sa filter box sa pahina ng mga lugar
- Ang mga address ng mga pahinang pinupuntahan mo
- Anumang identifier na tumatagal nang lampas sa isang tab ng browser o nag-uugnay ng isang pagbisita sa isa pa
- Mga cookie ng anumang uri

## Bakit

Nakatutulong ang mga estadistika para mapanatiling tumatakbo ang site at ipakita kung anong impormasyon ang ginagamit ng mga mambabasa, upang mapabuti ito. Maaari ding gamitin ang pinagsama-sama at walang pagkakakilanlang mga resulta para sa akademikong pananaliksik.

## Gaano katagal iniingatan ang datos

Binubura ang mga tala pagkaraan ng {{retention_months}} buwan.

## Sino ang makakakita ng datos

Makikita ng mga tagapangasiwa ng site at ng mga mananaliksik na ang gawain ay inaprubahan ng institutional review board ang talahanayan ng mga tala. Pinoproseso ng Cloudflare ang mga kahilingan bilang tagapagbigay ng imprastraktura. Anumang inilathalang talahanayan ay nag-iiwang walang laman sa bawat cell na may mas kaunti sa {{min_cell}} session, at inaalis o pinapalitan ang mga numero ng session bago ibahagi ang datos sa mga katuwang.

## Ano ang iniimbak ng site na ito sa iyong browser

- **lang_pref** (local storage): ang wikang pinili mo sa menu ng wika
- **stats_optout** (local storage): itinatakda kapag ino-off mo ang mga estadistika
- **stats_optin** (local storage): itinatakda kapag pinapayagan mo ang mga estadistika, kung nagtatanong muna ang site
- **stats_notice_seen** (local storage): itinatakda kapag isinara mo ang paunawa tungkol sa mga estadistika
- **sid** at **seq** (session storage): ang numero ng session at counter ng kaganapan na inilarawan sa itaas, na inaalis kapag isinara ang tab

## Hosting

Naka-host ang site sa GitHub Pages. Pinoproseso ng GitHub ang mga server log para sa sarili nitong mga layunin alinsunod sa [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Walang access ang mga tagapangasiwa ng site na ito sa mga log na iyon.

Kumukuha ang mga subscription sa kalendaryo ng isang file mula sa parehong host. Pareho ang address ng feed para sa lahat at walang personal na impormasyon. Binubuksan ang mga link sa ibang website nang hindi ipinapadala ang address ng pahinang pinanggalingan mo.
