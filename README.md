# Breakout — 3. laboratorijska vježba

HTML5 Canvas igra izrađena u JavaScriptu bez biblioteka i usporedba njezina učitavanja preko HTTP/1.1 i HTTP/2 na lokalnom nginx poslužitelju.

## Poveznice za predaju

- Javni git repozitorij: https://github.com/BanksKB/fer-web2-lab3-breakout
- URL igre na GitHub Pages: https://bankskb.github.io/fer-web2-lab3-breakout/

Javna igra koristi statički GitHub Pages hosting. Lokalni nginx, vlastiti certifikat i usporedba protokola opisani u nastavku zaseban su dio pokusa.

## Datoteke

- `index.html`, `style.css`, `game.js`: igra.
- `nginx/nginx.conf`: kopija konfiguracije lokalnog poslužitelja; HTTP/2 uključen.
- `slike/http2.jpg`, `slike/no_http2.jpg`: stvarne snimke kartice Network.
- `slike/http2.har`, `slike/no_http2.har`: po jedno učitavanje iste igre, tri zahtjeva po datoteci.

## Igranje i implementirane funkcionalnosti

1. Canvas 800 × 600, crna pozadina i bijeli rub širine 5 px; stranica centrira platno na tamnoj pozadini.
2. Početni prikaz BREAKOUT i Press SPACE to begin. Naslov je bold 36px Helvetica; podnaslov bold italic 18px Helvetica. Vidljivi razmak tekstova računa se iz mjera teksta i konstante 10 px.
3. SPACE pokreće igru i ponovno pokreće završenu partiju. Držanje lijeve/desne strelice pomiče palicu unutar terena.
4. Animacija koristi requestAnimationFrame i proteklo vrijeme u sekundama. Najveći vremenski korak ograničen je na 0,05 s.
5. Palica je svijetlosivi pravokutnik 70 × 16 px; loptica je bijeli kvadrat 10 × 10 px. Sjenčanje rubova iscrtava se Canvas API-jem.
6. Početna brzina loptice iznosi 200 px/s. Loptica kreće sa sredine palice nasumično lijevo-gore ili desno-gore pod 45°.
7. Mreža od 50 cigli: pet redaka i deset stupaca, vodoravni razmak 30 px i okomiti razmak 15 px. Boje redaka: rgb(153,51,0), rgb(255,0,0), rgb(255,153,204), rgb(0,255,0), rgb(255,255,153).
8. Odbijanje od lijevog, desnog i gornjeg ruba. Smjer odbijanja od palice ovisi o udaljenosti pogotka od njezine sredine.
9. Sudari s ciglama razlikuju vodoravno, okomito i kutno odbijanje. Pogođena cigla nestaje i donosi jedan bod. Kutni pogodak množi brzinu s 1,01; dodatno se svakih deset razbijenih cigli brzina množi s 1,05.
10. Trenutni rezultat prikazuje se na (20,20), a rekord desno poravnan na (canvas.width−100,20). Rekord se sprema u localStorage pod ključem breakout.bestScore.
11. Izlazak loptice ispod terena prikazuje GAME OVER; svih 50 uništenih cigli prikazuje Player WON. Ponovno pokretanje resetira partiju, zadržavajući rekord.

## Pokretanje

Za kratku provjeru igre može se otvoriti `index.html`. Za HTTP/2 pokus potreban je lokalni nginx s SSL i HTTP/2 modulima. Node.js nije potreban.

Postupak na Windowsu, iz korijena raspakirane nginx instalacije:

1. Napraviti `html/lab3` i u njega kopirati `index.html`, `style.css` i `game.js`.
2. Sačuvati postojeću konfiguraciju pa sadržaj priloženog `nginx/nginx.conf` postaviti u instalacijski `conf/nginx.conf`.
3. U `conf` napraviti vlastiti certifikat i privatni ključ. Primjer s OpenSSL-om iz Git for Windows, ako navedene putanje postoje i izlazne datoteke još ne postoje:

```powershell
& "C:\Program Files\Git\mingw64\bin\openssl.exe" req -x509 -newkey rsa:2048 -sha256 -noenc -days 7 -config "C:\Program Files\Git\mingw64\etc\ssl\openssl.cnf" -keyout "conf/localhost.key" -out "conf/localhost.crt" -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
```

4. Provjeriti konfiguraciju; tek nakon uspjeha pokrenuti nginx:

```powershell
.\nginx.exe -t
Start-Process -FilePath ".\nginx.exe" -WorkingDirectory (Get-Location).Path -WindowStyle Hidden
```

5. Otvoriti `https://localhost:8443/lab3/`. Samopotpisani certifikat traži ručnu lokalnu iznimku preglednika. HTTP provjera dostupna je na `http://127.0.0.1:8080/lab3/`.
6. Zaustavljanje iz iste instalacijske mape: `.\nginx.exe -s quit`.

Privatni ključ nije dio repozitorija. SSL direktive `localhost.crt` i `localhost.key` relativne su prema direktoriju konfiguracije `conf`; OpenSSL naredba iz korijena instalacije koristi `conf/`.

## HTTP/2 pokus i rezultati

Pokus je proveden 13. prosinca 2026. na lokalnom nginx-u 1.31.11, u privatnom prozoru Bravea. U oba slučaja korišten je isti HTTPS URL `https://localhost:8443/lab3/`, isključen cache (Disable cache) i No throttling. U HTTPS serveru mijenjana je postavka `http2 on;` / `http2 off;`; prije novog uvjeta korišteni su ponovno pokretanje nginx-a i novi privatni prozor.

Network snimka i HAR za pojedini uvjet predstavljaju isto učitavanje. To su dva pojedinačna mjerenja, po jedno po uvjetu; nisu medijani niti dokaz statističke razlike u brzini.

| Pokazatelj | HTTP/2 | HTTP/1.1 |
|---|---:|---:|
| HAR: pageTimings.onLoad | 80,915 ms | 77,345 ms |
| HAR: pageTimings.onContentLoad | 80,655 ms | 77,092 ms |
| Zbroj response._transferSize | 15 061 B | 15 394 B |
| Broj zahtjeva / statusi | 3 / svi 200 | 3 / svi 200 |
| response.httpVersion | http/2.0 | HTTP/1.1 |

Vrijeme onLoad je vremenska oznaka učitavanja iz HAR-a, usporediva između uvjeta. Nije zbroj vremena triju zahtjeva. Vrijednost _transferSize predstavlja zapis DevToolsa; ne obuhvaća nužno sav promet na nižim mrežnim slojevima. Oba uvjeta imaju ista tijela resursa: HTML 373 B, CSS 374 B i JS 13 915 B.

### Zašto su dobiveni takvi rezultati?

U ovom pokusu HTTP/1.1 imao je oko 3,57 ms kraće vrijeme učitavanja. Učitavana su samo tri mala resursa s lokalnog računala, gdje je mrežno kašnjenje vrlo malo. Prednosti HTTP/2 stoga ne moraju proizvesti vidljivo ubrzanje, a na pojedinačne rezultate mogu utjecati promjenjivo trajanje obrade i raspoređivanje rada preglednika i sustava. Bez ponavljanja nije opravdano zaključiti da je jedan protokol općenito brži.

Zabilježeni prijenos za HTTP/2 manji je 333 B, uz jednake veličine tijela resursa. Razlika u režiji odgovora u skladu je s učinkovitijim prijenosom zaglavlja i HPACK-om, ali ovi podaci sami ne izdvajaju točan doprinos svake protokolske značajke. Nema Content-Encoding zaglavlja, pa ovaj pokus ne pokazuje gzip/Brotli kompresiju sadržaja. Potvrđeno je stvarno korištenje h2 za sve resurse, uz nešto manji zabilježeni prijenos; ubrzanje učitavanja ovim uzorkom nije pokazano.

### Druga ključna prednost i prijedlog eksperimentalne demonstracije

Uz kompresiju zaglavlja, ključna je prednost HTTP/2 multipleksiranje: više zahtjeva i odgovora mogu napredovati kao odvojeni tokovi kroz jednu TCP vezu. Podaci različitih tokova mogu se ispreplitati; veliki odgovor ne mora završiti prije nego što kroz tu vezu počne pristizati drugi. HTTP/1.1 preglednici također mogu paralelno učitavati resurse, ali to tipično postižu otvaranjem više veza.

Za jasniju eksperimentalnu demonstraciju poslužio bi se veći broj neovisnih resursa iste domene, uz istu HTTPS adresu i jednake postavke cachea i ograničenja mreže u oba uvjeta. U DevTools Networku usporedili bi se Protocol, Connection ID i Waterfall, posebno vremenski preklop prijenosa odgovora na istoj vezi. HTTP/2 omogućuje taj preklop na jednoj vezi; HTTP/1.1 uobičajeno raspoređuje paralelne zahtjeve na više veza. Veći resursi ili kontrolirano mrežno ograničenje učinili bi ponašanje vidljivijim. Ovaj prošireni pokus je prijedlog demonstracije i nije proveden u priloženim logovima.

U priloženim snimkama svi zahtjevi pojedinog učitavanja imaju isti Connection ID i za HTTP/2 i za HTTP/1.1. Zato isti ID sam nije dokaz multipleksiranja: može označavati i uzastopno ponovno korištenje HTTP/1.1 veze. Connection ID brojevi iz različitih učitavanja ne uspoređuju se međusobno kao mjera učinkovitosti.

### Napomena o formulaciji zadatka

Binarno uokvirivanje HTTP/2, kompresija zaglavlja HPACK i kompresija tijela gzip/Brotli različiti su mehanizmi. Server push naveden u starijim uputama ovdje nije demonstriran: u Chromiumu je isključen od verzije 106, a nginx direktiva http2_push zastarjela je od 1.25.1.

## Ograničenja i završne provjere

- Dodani su hrvatski komentari uz zahtjeve zadatka, objekte, funkcije, pozive i glavne logičke blokove u HTML/JavaScript izvoru. Preostaje studentski pregled komentara i završna provjera razumijevanja.
- Detekcija cigli traži preklapanje na kraju vremenskog koraka. Vrlo kratak dodir kuta između dvaju kadrova može biti propušten; kontinuirana detekcija cijele putanje nije implementirana.
- Poruka pobjede trenutačno je zelena, a GAME OVER žut; izgled pobjede treba završno uskladiti s izvornom uputom o prikazu na isti način.
- Zvuk nije implementiran; prema zadatku je opcionalan.
- localStorage se koristi bez dodatnog oporavka kada preglednik zabranjuje pohranu. Rekord je vezan uz origin i profil; novi privatni prozor ili druga adresa/port mogu imati zasebnu pohranu.
- Nakon promjene igre ponovno kopirati konačne datoteke u nginx i obnoviti dokaze ako trebaju predstavljati konačnu inačicu izvora.
- Priloženi HAR-ovi sadrže izvedbu prije dopune komentara, s palicom širine 50 px; trenutni izvor ima 70 px i dopunjene komentare. Usporedba obaju HAR-ova odnosi se na istu raniju izvedbu. Pri završnom snimanju kopirati konačne HTML/CSS/JS datoteke u nginx i obnoviti oba para dokaza ako trebaju predstavljati konačni izvor.

## Ručna provjera igre

Provjeriti početni prikaz, SPACE, držanje/otpuštanje strelica i rubove palice; nasumični početni smjer, odbijanje od rubova/palice/cigli, nestanak cigle i jedan bod; poraz, pobjedu i restart; zadržavanje rekorda nakon osvježavanja u istom profilu i na istoj adresi. Za HTTP/2 provjeriti sva tri statusa 200 i Protocol=h2 na HTTPS adresi; za usporedbu promijeniti samo HTTP/2 postavku uz iste ostale uvjete.

## Izvori za HTTP/2 objašnjenje

- [RFC 9113: HTTP/2, Streams and Multiplexing](https://www.rfc-editor.org/rfc/rfc9113.html#section-5)
- [Chrome DevTools: Network reference](https://developer.chrome.com/docs/devtools/network/reference/)
- [nginx HTTP/2 modul](https://nginx.org/en/docs/http/ngx_http_v2_module.html)
- [Chromium: uklanjanje HTTP/2 server pusha](https://developer.chrome.com/blog/removing-push)

Dokumentacija, nacrti objašnjenja i dopuna komentara pripremljeni su uz pomoć AI asistenta. Student treba pregledati komentare i odgovore, prilagoditi ih vlastitim riječima i provjeriti podudaranje s konačnim izvorom prije predaje.
