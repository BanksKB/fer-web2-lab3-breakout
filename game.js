// Naziv pod kojim spremamo i citamo rekord u localStorageu.
const BEST_SCORE_KEY = "breakout.bestScore";

// Dohvacamo Canvas iz HTML-a i njegov kontekst za 2D crtanje.
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Razmak naslova i podnaslova je 10 px; najveci vremenski korak je 0.05 sekundi.
// PADDLE_OFFSET odreduje odmak sredine palice od donjeg ruba.
const TEXT_GAP = 10;
const MAX_DELTA_TIME = 0.05;
const PADDLE_OFFSET = 20;

/*
Pocetna brzina loptice zadana je simbolickom konstantom.
Za kut od 45 stupnjeva x i y komponente jednake su brzini podijeljenoj s korijenom iz 2.
*/
const BALL_INITIAL_SPEED = 200;
// Ogranicavamo vodoravnu komponentu nakon odbijanja da loptica nastavi ici i prema gore.
const PADDLE_MAX_HORIZONTAL_RATIO = 0.8;
const squareRootOfTwo = Math.sqrt(2);

/* U igri je 50 cigli rasporedenih u 5 redova i 10 stupaca. */
const BRICK_ROWS = 5;
const BRICK_COLUMNS = 10;
const BRICK_COUNT = BRICK_ROWS * BRICK_COLUMNS;

/* RGB boje redova iz upute: smeda, crvena, ruzicasta, zelena i zuta. */
const BRICK_ROW_COLORS = [
    "rgb(153, 51, 0)",
    "rgb(255, 0, 0)",
    "rgb(255, 153, 204)",
    "rgb(0, 255, 0)",
    "rgb(255, 255, 153)",
]

/* Razmak cigli mora biti barem 30 px vodoravno i 15 px okomito. */
const BRICK_X_GAP = 30;
const BRICK_Y_GAP = 15;

// Vlastiti odabir margina, pocetka mreze i visine cigle.
const BRICK_SIDE_MARGIN = 20;
const BRICK_TOP = 80;
const BRICK_HEIGHT = 20;

// Sirinu cigli prilagodavamo terenu tako da svih 10 stane uz odabrane razmake i margine.
const BRICK_WIDTH = (
    canvas.width - 2*BRICK_SIDE_MARGIN   //oduzmmemo od ukupne sirine prostor za margine s obe strane
    - (BRICK_COLUMNS - 1) * BRICK_X_GAP  // oduzmemo od toga prostor koji zauzimaju razmaci izmedu cigli
) / BRICK_COLUMNS;                       // podijelimo na zeljeni broj cigli tj koliko ima stupaca

// Tolerancija pri usporedbi udjela puta do sudara po x i y; nije vrijeme u sekundama.
const BRICK_CORNER_TIME = 0.00001;
/* Pri udaru u kut cigle brzina se mijenja; odabran je faktor 1.01. */
const BRICK_CORNER_HIT_SPEED_UP = 1.01;

// Dodatno ubrzanje radi igrivosti: svakih 10 cigli brzina raste za 5 posto.
const BRICKS_PER_SPEED_UP = 10;
const SCORE_SPEED_UP_FACTOR = 1.05;

// Sidriste naslova je u sredini Canvasa, a podnaslov ima istu x koordinatu.
const titleX = canvas.width / 2;
const titleY = canvas.height / 2;
const subtitleX = titleX;

// Stanje igre i vrijeme prethodnog kadra za racunanje proteklog vremena.
const game = {
    state: "start",
    previousTime: null
};

// Pamtimo drzi li se lijeva ili desna strelica izmedu keydown i keyup dogadaja.
const keys = {
    left: false,
    right: false
};

/* Palica je polozeni pravokutnik uz dno terena, dimenzija barem 25 x 10 px. */
// Objekt cuva polozaj, dimenzije i brzinu palice u pikselima u sekundi.
const paddle = {
    x: 0,
    y: 0,
    width: 70,
    height: 16,
    speed: 300
};

/* Loptica je mali kvadrat; boja se postavlja pri crtanju. */
// Objekt cuva polozaj, dimenzije i x/y komponente brzine. Pocetni smjer postavlja resetRound.
const ball = {
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    velocityX: BALL_INITIAL_SPEED/squareRootOfTwo,
    velocityY: BALL_INITIAL_SPEED/squareRootOfTwo
};

// Trenutni broj bodova i najbolji rezultat; restart mijenja samo trenutni broj bodova.
const score = {
    current: 0,
    best: 0
}

// Polje objekata cigli; active odreduje treba li ciglu crtati i provjeravati njezine sudare.
const bricks = [];

// Stvaramo novu mrezu cigli na pocetku svake partije.
function createBricks() {
    // Brisemo prethodnu mrezu kako restart ne bi dodao jos 50 cigli.
    bricks.length = 0;

    // Vanjska petlja bira red i boju, a unutarnja stupac; koordinate ukljucuju razmake.
    for (let row = 0; row < BRICK_ROWS; row++) {
        for (let column = 0; column < BRICK_COLUMNS; column++) {
            const x = BRICK_SIDE_MARGIN + column * (BRICK_WIDTH + BRICK_X_GAP);
            const y = BRICK_TOP + row * (BRICK_HEIGHT + BRICK_Y_GAP);

            // Svaka cigla dobiva vlastiti objekt s koordinatama, dimenzijama, bojom i stanjem.
            bricks.push({
                x: x,
                y: y,
                width: BRICK_WIDTH,
                height: BRICK_HEIGHT,
                color: BRICK_ROW_COLORS[row],
                active: true
            })
        }
    }
}

// Iz y sidrista i mjera slova racunamo stvarni razmak tekstova i ispisujemo ga radi provjere.
function checkTextGap(titleY, subtitleY, titleMetrics, subtitleMetrics) {
    const titleBottom = titleY + titleMetrics.actualBoundingBoxDescent;
    const subtitleTop = subtitleY - subtitleMetrics.actualBoundingBoxAscent;
    const textGap = subtitleTop - titleBottom;

    console.log("Razmak izmedu tekstova:", textGap, "px");
}

/* Svi objekti iscrtavaju se Canvas API-jem i imaju sjencanje rubova za 3D dojam. */
// x/y su gornji lijevi kut, width/height dimenzije, color osnovna boja, a edgeWidth sirina ruba.
function draw3DRect (x, y, width, height, color, edgeWidth) {
    // save/restore cuvaju prethodne postavke crtanja kako ova funkcija ne bi utjecala na ostale.
    ctx.save();

    // Osnovni pravokutnik, svijetli gornji/lijevi rub i tamni donji/desni rub.
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);

    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.fillRect(x, y, width, edgeWidth);
    ctx.fillRect(x, y, edgeWidth, height);

    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fillRect(x, y + height - edgeWidth, width, edgeWidth);
    ctx.fillRect(x + width - edgeWidth, y, edgeWidth, height);

    ctx.restore();
}

/*
Pocetni prikaz: BREAKOUT bijelo, bold 36 px Helvetica, centrirano u oba smjera.
Ispod je bijeli bold italic podnaslov 18 px, vodoravno centriran, uz razmak 10 px.
*/
function drawStartScreen() {

    // Poravnanja se odnose na sidriste fillTexta, a ne na CSS izgled stranice.
    ctx.save();
    ctx.fillStyle = "white";
    ctx.font = "bold 36px Helvetica";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // measureText mjeri zadani tekst s trenutno postavljenim ctx.font i poravnanjem.
    const titleMetrics = ctx.measureText("BREAKOUT");
    ctx.fillText("BREAKOUT", titleX, titleY);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = "white";
    ctx.font = "italic bold 18px Helvetica";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const subtitleMetrics = ctx.measureText("Press SPACE to begin");

    // Donji rub naslova + zadani razmak + visina podnaslova iznad njegova sidrista.
    const subtitleY = titleY + titleMetrics.actualBoundingBoxDescent
    + TEXT_GAP + subtitleMetrics.actualBoundingBoxAscent;

    ctx.fillText("Press SPACE to begin", subtitleX, subtitleY);
    ctx.restore();

    // Provjeravamo dobiveni razmak; taj ispis ne utjece na igru.
    checkTextGap(titleY, subtitleY, titleMetrics, subtitleMetrics);
}

// Crtamo svijetlosivu palicu na njezinu trenutnom polozaju, s rubom od 2 px.
function drawPaddle() {
    draw3DRect(paddle.x, paddle.y, paddle.width, paddle.height, "lightgray", 2);
}

// Crtamo bijelu kvadratnu lopticu, s rubom od 1 px.
function drawBall(){
    draw3DRect(ball.x, ball.y, ball.width, ball.height, "white", 1);
}

// Prolazimo poljem i crtamo samo aktivne cigle u boji njihova reda.
function drawBricks() {
    for (const brick of bricks) {
        if (brick.active) {
            ctx.fillStyle = brick.color;

            // Ista funkcija za 3D pravokutnik koristi se i za palicu i lopticu.
            draw3DRect(brick.x, brick.y, brick.width, brick.height, brick.color, 2);
        }
    }
}

/*
Trenutni bodovi: 20 px od lijevog i gornjeg ruba, align left.
Rekord: 100 px od desnog i 20 px od gornjeg ruba, align right.
*/
function drawScore() {
    ctx.save();

    ctx.fillStyle = "white";
    ctx.font = "18px Helvetica";
    ctx.textBaseline = "top";

    ctx.textAlign = "left";
    ctx.fillText("Score: " + score.current, 20, 20);

    ctx.textAlign = "right";
    ctx.fillText("Best: " + score.best, canvas.width - 100, 20);

    ctx.restore();
}

// Nakon kraja partije biramo poruku prema tome jesu li unistene sve cigle.
function drawEndScreen() {
    let titleMetrics = null;

    // Pobjedu razlikujemo po broju bodova; oba naslova crtamo na sredini terena.
    if (score.current === BRICK_COUNT) {
        ctx.save();
        ctx.fillStyle = "green";
        ctx.font = "bold 40px Helvetica";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        titleMetrics = ctx.measureText("Player WON");

        ctx.fillText("Player WON", titleX, titleY);
        ctx.restore();
    } else {
        /* GAME OVER mora biti zut, bold 40 px Helvetica i centriran u oba smjera. */
        ctx.save();
        ctx.fillStyle = "yellow";
        ctx.font = "bold 40px Helvetica";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        titleMetrics = ctx.measureText("GAME OVER");

        ctx.fillText("GAME OVER", titleX, titleY);
        ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = "white";
    ctx.font = "italic bold 18px Helvetica";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Dodatni podnaslov za restart koristi iste mjere i razmak kao pocetni ekran.
    const subtitleMetrics = ctx.measureText("Press SPACE to restart");

    const subtitleY = titleY + titleMetrics.actualBoundingBoxDescent
    + TEXT_GAP + subtitleMetrics.actualBoundingBoxAscent;

    ctx.fillText("Press SPACE to restart", subtitleX, subtitleY);
    ctx.restore();

    // I za zavrsni ekran ispisujemo provjeru razmaka naslov/podnaslov.
    checkTextGap(titleY, subtitleY, titleMetrics, subtitleMetrics);
}

// Loptica se odbija od lijevog, desnog i gornjeg ruba promjenom odgovarajuce komponente brzine.
function handleWallCollisions(){
    // Smjer brzine sprjecava ponovno odbijanje dok loptica vec ide od zida.
    // Polozaj vracamo tocno na rub da loptica ne ostane izvan terena.
    if (ball.x <= 0 && ball.velocityX < 0) {
        ball.x = 0;
        ball.velocityX = -ball.velocityX;
    }

    if (ball.x + ball.width >= canvas.width && ball.velocityX > 0) {
        ball.x = canvas.width - ball.width;
        ball.velocityX = -ball.velocityX;
    }

    if (ball.y <= 0 && ball.velocityY < 0) {
        ball.y = 0;
        ball.velocityY = -ball.velocityY;
    }
}

// previousBottom je donji rub loptice prije pomicanja u ovom kadru.
function handlePaddleCollision(previousBottom) {
    // Treba postojati vodoravno preklapanje i prijelaz preko vrha palice odozgo.
    const horizontalOverlap = (ball.x < paddle.x + paddle.width) && (ball.x + ball.width > paddle.x);
    const crossedPaddle = previousBottom <= paddle.y && ball.y + ball.height >= paddle.y;

    // Provjeravamo i ide li loptica prema dolje kako ne bi odbila pri odlasku od palice.
    if (horizontalOverlap && crossedPaddle && ball.velocityY > 0) {
        // Udaljenost sredine loptice od sredine palice odreduje lijevi/desni smjer odbijanja.
        const ballCenterX = ball.x + ball.width / 2;
        const paddleCenterX = paddle.x + paddle.width / 2;
        const hitOffset = ballCenterX - paddleCenterX;

        const rawRelativeHit = hitOffset / (paddle.width / 2);
        console.log("Relative hit:", rawRelativeHit);

        // Ogranicavamo relativni pogodak na -1 do 1 i vracamo lopticu iznad palice.
        const relativeHit = Math.max(-1, Math.min(1, rawRelativeHit));

        ball.y = paddle.y - ball.height; 

        // hypot racuna ukupnu brzinu iz x i y komponenti kako je odbijanjem ne bismo promijenili.
        const speed = Math.hypot(ball.velocityX, ball.velocityY);

        ball.velocityX = relativeHit * speed * PADDLE_MAX_HORIZONTAL_RATIO;
        //pa pitagora za y jer je ukupna brzina zapravo vektor po hipotenuzi od x i y komponenti
        ball.velocityY = -Math.sqrt(speed * speed - ball.velocityX * ball.velocityX);
    }
}

// Prethodni polozaj usporedujemo s novim da odredimo stranu ulaska u ciglu.
function handleBricksCollision(previousBottom, previousLeft) {
    // Iz prethodnog donjeg ruba dobijemo gornji rub, a zatim pomak po objema osima.
    const previousTop = previousBottom - ball.height;
    const moveX = ball.x - previousLeft;
    const moveY = ball.y - previousTop;

    for (const brick of bricks) {
        if (brick.active) {
            //provjera sudara za sve aktivne cigle
            const overlapX = ball.x < brick.x + brick.width && ball.x + ball.width > brick.x;
            const overlapY = ball.y < brick.y + brick.height && ball.y + ball.height > brick.y;

            // Prethodni rubovi i smjer pomaka govore s koje je strane loptica mogla doci.
            const hitFromLeft = previousLeft + ball.width <= brick.x && moveX > 0;
            const hitFromRight = previousLeft >= brick.x + brick.width && moveX < 0;
            const hitFromAbove =  previousBottom <= brick.y && moveY > 0;
            const hitFromBelow = previousTop >= brick.y + brick.height && moveY < 0;

            // Udjeli pomaka do dodira po x i y; -1 znaci da na toj osi nema takvog ulaska.
            let entryX = -1;
            let entryY = -1;

            if (hitFromLeft) {
                entryX = (brick.x - (previousLeft + ball.width)) / moveX;
            } else if (hitFromRight) {
                entryX = (brick.x + brick.width - previousLeft) / moveX;
            } 
            
            // Osi provjeravamo neovisno jer kod prilaska kutu mogu postojati oba ulaska.
            if (hitFromAbove) {
                entryY = (brick.y - previousBottom) / moveY;
            } else if (hitFromBelow) {
                entryY = (brick.y + brick.height - previousTop) / moveY;
            }

            // Sudar obradujemo kad na novom polozaju postoji preklapanje i poznata strana dolaska.
            if (overlapX && overlapY && (hitFromLeft || hitFromRight || hitFromAbove || hitFromBelow)) {

                // Jednaki udjeli znace kut; inace kasniji ulazak odreduje plohu o koju se odbijamo.
                const isCornerHit = Math.abs(entryX - entryY) <= BRICK_CORNER_TIME;

                const reflectX = isCornerHit || entryX > entryY;
                const reflectY = isCornerHit || entryY > entryX;

                // Vracamo lopticu uz bocnu plohu i mijenjamo predznak vodoravne brzine.
                if (reflectX) {
                    if (hitFromLeft) {
                        ball.x = brick.x - ball.width;
                    } else {
                        ball.x = brick.x + brick.width;
                    }

                    ball.velocityX = - ball.velocityX;
                }

                // Vracamo je iznad/ispod cigle i mijenjamo predznak okomite brzine.
                if (reflectY) {
                    if (hitFromAbove) {
                        ball.y = brick.y - ball.height;
                    } else {
                        ball.y = brick.y + brick.height;
                    }

                    ball.velocityY = -ball.velocityY;
                }

                // Nakon odbijanja od kuta jednako skaliramo obje komponente za povecanje ukupne brzine.
                if (isCornerHit) {
                    ball.velocityX *= BRICK_CORNER_HIT_SPEED_UP;
                    ball.velocityY *= BRICK_CORNER_HIT_SPEED_UP;
                } 

                
                /* Pogodena cigla nestaje iz igre i donosi tocno 1 bod. */
                brick.active = false;

                //implementiranje bodovanja i update najveceg broja bodovad
                score.current += 1;

                // Ostatak dijeljenja 0 oznacava svaki deseti pogodak; obje komponente skaliramo jednako.
                if (score.current % BRICKS_PER_SPEED_UP === 0) {
                    ball.velocityX *= SCORE_SPEED_UP_FACTOR;
                    ball.velocityY *= SCORE_SPEED_UP_FACTOR;
                }

                if (score.current > score.best) {
                    score.best = score.current;

                    // Novi rekord odmah spremamo da ostane i nakon osvjezavanja stranice.
                    saveBestScore();
                }

                // Nakon svih 50 cigli prelazimo na zavrsni prikaz pobjede.
                if (score.current === BRICK_COUNT) {
                    game.state = "end";
                }

                // Jednim pozivom obradujemo jednu ciglu, bez visestrukog odbijanja u istoj petlji.
                return;
            }
        }
    }
}

// Brisemo stari kadar i prema stanju igre crtamo teren ili zavrsni ekran.
function renderGame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if(game.state === "playing") {

        // Pozivi crtaju objekte na novim koordinatama i zatim rezultat.
        drawPaddle();
        drawBall();
        drawBricks();
        drawScore();

    } else if (game.state === "end") {

        // Zavrsni prikaz zamjenjuje teren nakon pobjede ili poraza.
        drawEndScreen();

    }
}

// deltaTime je proteklo vrijeme u sekundama; pomak je brzina puta vrijeme.
function updatePaddle(deltaTime) {
    if (keys.left) {
        paddle.x -= paddle.speed * deltaTime;
    }

    if (keys.right) {
        paddle.x += paddle.speed * deltaTime;
    }

    // Palica cijelom sirinom ostaje unutar lijevog i desnog ruba.
    if (paddle.x < 0) {
        paddle.x = 0;
    }

    if (paddle.x + paddle.width > canvas.width) {
        paddle.x = canvas.width - paddle.width;
    }
}

// Svaki animacijski korak pomicemo lopticu i provjeravamo sudare te izlazak s terena.
function updateBall(deltaTime) {
    // Spremamo rubove prije pomicanja za provjere palice i cigli.
    const previousBottom = ball.y + ball.height;
    const previousLeft = ball.x;

    ball.x += ball.velocityX * deltaTime;
    ball.y += ball.velocityY * deltaTime;

    // Redom provjeravamo zidove, palicu i cigle koristeci novi polozaj loptice.
    handleWallCollisions();
    handlePaddleCollision(previousBottom);
    handleBricksCollision(previousBottom, previousLeft);

    /* Ako cijela loptica izade ispod terena, partija zavrsava. */
    if (ball.y >= canvas.height) {
        game.state = "end";
    }
}

/* Rekord mora ostati dostupan i nakon ponovnog otvaranja stranice. */
// getItem vraca spremljeni tekst ili null ako rekord jos ne postoji.
function loadBestScore(){
    const storedScore = localStorage.getItem(BEST_SCORE_KEY);

    if (storedScore == null) {
        return;
    }

    // Pretvaramo tekst u broj i prihvacamo samo vrijednost unutar moguceg raspona bodova.
    const parsedScore = Number(storedScore);
    if ( parsedScore >= 0 && parsedScore <= BRICK_COUNT) {
            score.best = parsedScore;
        }
}

// localStorage cuva tekst, pa rekord pretvaramo u string prije spremanja.
function saveBestScore(){
    localStorage.setItem(BEST_SCORE_KEY, String(score.best));
}

// Pripremamo pocetne polozaje, tipke, brzinu, bodove i cigle nove partije; rekord ostaje.
function resetRound() {
    paddle.x = (canvas.width - paddle.width) / 2;
    paddle.y = canvas.height - PADDLE_OFFSET - paddle.height / 2;
    /* Loptica na pocetku stoji na sredini palice. */
    ball.x = paddle.x + (paddle.width - ball.width) / 2;
    ball.y = paddle.y - ball.height;

    keys.left = false;
    keys.right = false;

    /* Pocetni smjer nasumicno je lijevo-gore ili desno-gore pod kutom od 45 stupnjeva. */
    // random daje broj od 0 do manje od 1; pola raspona bira negativnu x brzinu.
    ball.velocityX = BALL_INITIAL_SPEED / squareRootOfTwo;
    if (Math.random() < 0.5) {
        ball.velocityX = -ball.velocityX;
    }
    ball.velocityY = -BALL_INITIAL_SPEED / squareRootOfTwo;

    score.current = 0;

    // Poziv stvara novih 50 aktivnih cigli za ovu partiju.
    createBricks();
}

// SPACE pokrece prvu ili novu partiju; ako igra vec traje, ne stvaramo jos jednu animacijsku petlju.
function startGame() {
    if (game.state === "playing") {
        return;
    }

    // Resetiramo partiju i vrijeme kadra kako stanka na zavrsnom ekranu ne bi postala veliki pomak.
    resetRound();
    game.state = "playing";
    game.previousTime = null;

    // Predajemo funkciju pregledniku da je pozove prije sljedeceg crtanja i preda joj vrijeme.
    requestAnimationFrame(animate);
}

// timestamp preglednik predaje u milisekundama pri pozivu zakazanom requestAnimationFrameom.
function animate(timestamp) {
    if (game.state !== "playing") {
        return;
    }

    let deltaTime = 0;

    // U prvom kadru pomak je 0; dalje razliku vremena pretvaramo iz milisekundi u sekunde.
    if (game.previousTime !== null) {
        deltaTime = (timestamp - game.previousTime) / 1000;
    }

    game.previousTime = timestamp;

    // Ogranicenje smanjuje velike skokove nakon zastoja ili povratka na karticu.
    if (deltaTime > MAX_DELTA_TIME) {
        deltaTime = MAX_DELTA_TIME;
    }

    // Prvo azuriramo polozaje i sudare, pa jednim crtanjem prikazemo novo stanje.
    updatePaddle(deltaTime);
    updateBall(deltaTime);
    renderGame();

    // Sljedeci kadar zakazujemo samo dok igra traje; time petlja staje nakon kraja partije.
    if (game.state === "playing") {
        requestAnimationFrame(animate);
    }
}

// Jedna funkcija obraduje pritisak i otpustanje tipki prema event.code i event.type.
function handleKey(event) {

    // Pokrecemo igru jednim pritiskom SPACE-a; ignoriramo ponavljanja dok se tipka drzi.
    if (event.code === "Space" && event.type === "keydown" && !event.repeat) {
        startGame();
    }

    // Strelice samo mijenjaju zapamceno stanje; stvarni pomak racuna updatePaddle u svakom kadru.
    if (event.code === "ArrowRight" && event.type === "keydown") {
        keys.right = true;
    }

    if (event.code === "ArrowRight" && event.type === "keyup") {
        keys.right = false;
    }

    if (event.code === "ArrowLeft" && event.type === "keydown") {
        keys.left = true;
    }

    if (event.code === "ArrowLeft" && event.type === "keyup") {
        keys.left = false;
    }
}

// Registriramo istu funkciju za pritisak i otpustanje tipke; preglednik joj predaje dogadaj.
window.addEventListener("keydown", handleKey);
window.addEventListener("keyup", handleKey);

// Nakon ucitavanja skripte citamo rekord i crtamo pocetni ekran s bodovima; partija jos ne traje.
loadBestScore();
drawStartScreen();
drawScore();
