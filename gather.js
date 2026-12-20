// Starfall. Only the finished haul enters the existing pet save.
let gatheringGameActive = false;

function startGatheringGame() {
    if (gatheringGameActive) return;
    gatheringGameActive = true;
    const duration = 20;
    const pet = currentPet();
    const quick = pet.stage === 'teen' || pet.stage === 'adult';
    const nightHunter = currentEgg === 'prowler';
    const bonusDrop = isHappy();
    const haul = { food: 0, water: 0, shard: 0, xp: 0, score: 0, combo: 0, best: 0, count: 0 };
    const names = { magnet: 'Magnet', slow: 'Slow time', double: 'Double loot', shield: 'Shield' };
    const powers = {};
    const keys = new Set();
    const drops = [];
    const dialog = document.createElement('dialog');
    dialog.className = 'starfall';
    dialog.id = 'mini-game';
    dialog.setAttribute('aria-label', 'Starfall gathering game');

    const glyph = (id) => `<svg viewBox="0 0 48 48" class="sf-icon sf-${id}" aria-hidden="true"><use href="#sf-${id}"/></svg>`;
    dialog.innerHTML = `
        <svg width="0" height="0" aria-hidden="true" style="position:absolute">
            <defs>
                <linearGradient id="sf-gold" x2=".3" y2="1">
                    <stop stop-color="#fff9c7"/><stop offset=".34" stop-color="#ffda79"/>
                    <stop offset=".65" stop-color="#c17a2f"/><stop offset="1" stop-color="#ffdd9e"/>
                </linearGradient>
                <linearGradient id="sf-blue" x2=".1" y2="1">
                    <stop stop-color="#c9fcff"/><stop offset=".58" stop-color="#28d4ff"/><stop offset="1" stop-color="#1a66ea"/>
                </linearGradient>
                <linearGradient id="sf-weave" x2="0" y2="1">
                    <stop stop-color="#965230"/><stop offset=".22" stop-color="#3d2747"/><stop offset="1" stop-color="#151434"/>
                </linearGradient>
                <g id="sf-food" stroke-linejoin="round">
                    <path d="M24 2 31 16 46 19 35 30 38 45 24 38 10 45 13 30 2 19 17 16Z" fill="url(#sf-gold)" stroke="#ffffd8" stroke-width="2"/>
                    <path fill="#fffbd5" d="M24 3V24L17 17ZM24 24 4 20 13 30ZM24 24 11 43 24 37ZM24 24 37 43 35 30ZM24 24 44 20 31 17Z"/>
                </g>
                <g id="sf-water">
                    <path d="M24 2C18 12 8 19 8 29a16 16 0 0 0 32 0C40 19 30 12 24 2Z" fill="url(#sf-blue)" stroke="#dbfeff" stroke-width="2"/>
                    <path d="M21 15Q6 31 19 36Q13 29 21 15Z" fill="#fff"/>
                    <path d="M22 41Q34 41 36 32" fill="none" stroke="#6dffff" stroke-width="2"/>
                </g>
                <g id="sf-shard" stroke="#f5ddff" stroke-linejoin="round">
                    <path d="M24 2 42 17 32 39 24 46 7 25 11 11Z" fill="#9050ea" stroke-width="2"/>
                    <path d="M24 2 33 15 24 46 16 22Z" fill="#d888ff"/>
                    <path d="M11 11 24 2 16 22 7 25Z M24 2 42 17 33 15Z" fill="#ffecff"/>
                </g>
                <g id="sf-xp" fill="#83ffdf" stroke="#e4fff8" stroke-width="1.7">
                    <path d="M21 5Q23 22 38 26Q23 29 21 45Q18 29 3 26Q18 22 21 5Z"/>
                    <path d="M37 2 39 10 46 12 39 14 37 21 35 14 28 12 35 10Z"/>
                </g>
                <g id="sf-hazard" stroke-linejoin="round">
                    <path d="M24 1 31 8 41 7 40 17 47 24 40 31 41 41 31 40 24 47 17 40 7 41 8 31 1 24 8 17 7 7 17 8Z" stroke="#ff637a" stroke-width="2.2" fill="#760629"/>
                    <path d="M29 6 12 27H23L19 42 36 20H26Z" stroke="#ffb2a8" fill="#fffbef"/>
                </g>
                <path id="sf-magnet" d="M12 9V27A12 12 0 0 0 36 27V9M9 17H16M32 17H39" fill="none" stroke="#fff9d5" stroke-width="6"/>
                <path id="sf-shield" d="M24 6Q31 11 38 11V24Q38 33 24 42Q10 33 10 24V11Q17 11 24 6Z" fill="#41b9bf" stroke="#edffef" stroke-width="3"/>
                <path id="sf-slow" d="M13 8H35C35 25 13 23 13 40H35C35 23 13 25 13 8Z" fill="#c4aeff" stroke="#fff" stroke-width="3"/>
                <g id="sf-double" stroke="#fff6cd" fill="none" stroke-width="4" stroke-linecap="round">
                    <path d="M8 17 19 30M8 30 19 17M25 17A7 7 0 1 1 36 23L25 34H40"/>
                </g>
            </defs>
        </svg>
        <div class="sf-window">
            <div class="sf-head">
                <span class="sf-title">Starfall</span>
                <span>Score <b id="gather-score">0</b></span>
                <b id="gather-timer">20s</b>
                <button type="button" class="sf-pause" aria-label="Pause gathering" title="Pause gathering">
                    <svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true"><path stroke="currentColor" stroke-width="3.5" d="M4 1V15M12 1V15"/></svg>
                </button>
            </div>
            <div class="sf-meter"><div></div></div>
            <div class="sf-sky" aria-label="Slide or use the arrow keys to guide the basket">
                <div id="gather-powerups" role="status"></div>
                <div class="sf-track"></div>
                <svg id="basket" aria-hidden="true" viewBox="0 0 124 54">
                    <ellipse cx="62" cy="10" rx="59" ry="7" fill="#70e7ff" stroke="#fff5c5" stroke-width="3"/>
                    <path fill="url(#sf-weave)" stroke="url(#sf-gold)" stroke-width="3" d="M5 10Q62 21 119 10L105 41Q62 57 19 41Z"/>
                    <path fill="none" stroke="url(#sf-gold)" stroke-width="1.6" d="M9 17Q62 29 115 17M17 36Q62 51 107 36M17 19Q30 55 46 22Q57 62 77 22Q94 55 107 19M31 20Q45 55 62 20Q76 54 93 20"/>
                    <path fill="#196785" stroke="url(#sf-gold)" stroke-width="2" d="M62 12L79 32 62 51 45 32Z"/>
                    <path fill="#c7ffff" d="M62 19 65 29 72 32 65 35 62 45 59 35 52 32 59 29Z"/>
                </svg>
            </div>
            <div class="sf-foot">
                <img class="sf-friend" alt="" width="46" height="46">
                <span id="gather-combo">No chain</span>
                <span>${glyph('food')}<b class="sf-food-count">0</b></span>
                <span>${glyph('water')}<b class="sf-water-count">0</b></span>
                <span>${glyph('shard')}<b class="sf-shard-count">0</b></span>
            </div>
            <div class="sf-cover">
                <p class="sf-kicker"></p>
                <h2>Catch the starfall</h2>
                <p class="sf-how">Slide the basket or use the arrow keys.<br>Catch in the centre for extra points.</p>
                <div class="sf-guide">
                    ${Object.entries({food:'Food',water:'Water',shard:'Shard',xp:'XP',hazard:'Dodge'}).map(([id,text]) =>
                        `<span>${glyph(id)}${text}</span>`).join('')}
                </div>
                <p class="sf-trait"></p>
                <button class="sf-start" type="button" autofocus>Start gathering</button>
                <button class="sf-home" type="button">Back home</button>
            </div>
        </div>`;
    document.body.append(dialog);
    const find = selector => dialog.querySelector(selector);
    const sky = find('.sf-sky');
    const basket = find('#basket');
    const cover = find('.sf-cover');
    const pause = find('.sf-pause');
    const start = find('.sf-start');
    const home = find('.sf-home');
    const meter = find('.sf-meter div');
    const timer = find('#gather-timer');
    const friend = find('.sf-friend');
    friend.src = document.getElementById('pet-image').src;
    const label = pet.name || (nightHunter ? 'Prowler' : 'Lintel');
    find('.sf-kicker').textContent = '20 seconds   ·   ' + (meta.stats.bestScore
        ? 'Best score ' + meta.stats.bestScore : '250 for a prize');
    const perks = [quick && 'wider basket', nightHunter && '+15% score', bonusDrop && 'extra power-up'].filter(Boolean);
    find('.sf-trait').textContent = perks.length ? label + '   ·   ' + perks.join('   ·   ') : 'Catch the glowing orbs for power-ups.';
    let round = 'ready';
    let elapsed = 0, lastFrame = 0, frameId, scheduleIndex = 0;
    let basketX = 0.5, width, height, span, radius, line;
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const events = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
    const pick = array => array[Math.floor(Math.random() * array.length)];

    // One continuous stream. Leaves time to steer between catches, even on keys.
    // Every item crosses the lip before the timer ends, including during slow time.
    const schedule = [];
    const powerSlots = bonusDrop ? [7, 14, 21] : [7, 21];
    const available = Object.keys(names);
    let x = 0.5;
    for (let i = 0; i < 32; i++) {
        let type;
        if (powerSlots.includes(i)) {
            type = available.splice(Math.floor(Math.random() * available.length), 1)[0];
        } else {
            const roll = Math.random();
            type = roll < .34 ? 'food' : roll < .68 ? 'water' : roll < .8 ? 'xp' : roll < .86 ? 'shard' : 'hazard';
            if (i < 2) type = ['food','water'][i];
            if (type === 'hazard' && (i < 4 || schedule[i-1].type === 'hazard')) type = pick(['food','water']);
        }
        if (i) {
            const step = .18 + Math.random() * .23;
            const direction = x < .09 + step ? 1 : x > .91 - step ? -1 : pick([-1, 1]);
            x += step * direction;
        }
        const p = i / 31;
        schedule.push({ type, x, at: p * (20 - 2.1 * p), travel: 2.48 - p * .65 });
    }

    function move(x) {
        basketX = clamp(x, span/2, 1-span/2);
        basket.style.transform = `translate3d(${(basketX - span/2) * width}px,0,0)`;
    }
    function resize() {
        width = sky.clientWidth || 1;
        height = sky.clientHeight || 1;
        span = Math.min(.26, Math.max(.155, 58/width) * (quick ? 1.2 : 1));
        radius = clamp(height/19, 14, 22);
        line = height - width * span * .355 - 7;
        basket.style.width = width * span + 'px';
        sky.style.setProperty('--sf-lip',line + 'px');
        sky.style.setProperty('--sf-size',radius * 2 + 'px');
        move(basketX);
    }
    function steer(event) {
        if (round !== 'playing' || !event.isPrimary) return;
        const rect = sky.getBoundingClientRect();
        move((event.clientX-rect.left)/rect.width);
    }
    function spawn(drop) {
        const sprite = document.createElement('div');
        sprite.className = 'sf-drop' + (names[drop.type] ? ' sf-orb' : '');
        sprite.dataset.kind = drop.type;
        sprite.innerHTML = glyph(drop.type);
        sky.append(sprite);
        drops.push({ ...drop, sprite });
    }
    function flash(text, color) {
        sky.querySelector('.sf-burst')?.remove();
        const effect = document.createElement('div');
        effect.className = 'sf-burst';
        effect.style.color = color;
        effect.style.left = clamp(basketX * width, 66, width - 66) + 'px';
        effect.textContent = text;
        sky.append(effect);
        effect.onanimationend = () => effect.remove();
        if (motion) {
            friend.animate([{transform:'translateY(0)'},{transform:'translateY(-6px)'},{transform:'translateY(0)'}],230);
        }
    }
    function refreshHud() {
        find('#gather-score').textContent = haul.score;
        find('#gather-combo').textContent = haul.combo ? 'Chain ×' + haul.combo : 'No chain';
        for (const id of ['food','water','shard']) find('.sf-'+id+'-count').textContent = haul[id];
        find('#gather-powerups').textContent = Object.keys(powers).map(key => names[key]).join('  ·  ');
        basket.classList.toggle('sf-ward',!!powers.shield);
    }
    function collect({type, x}) {
        const distance = Math.abs(x - basketX);
        const power = names[type];
        const hazard = type === 'hazard';
        if (distance > span/2 + (hazard ? 0 : .01)) {
            if (!hazard && !power) haul.combo = 0;
        } else if (power) {
            powers[type] = type === 'shield' ? Infinity : 8;
            playSound('present-sound');
            flash(power,'#adfff0');
        } else if (hazard) {
            if (powers.shield) {
                delete powers.shield;
                flash('Blocked!','#adfff0');
            } else {
                haul.combo = 0;
                const loss = Math.min(20,haul.score);
                haul.score -= loss;
                flash(loss ? 'Storm  −' + loss : 'Storm!', '#ff9aab');
            }
        } else {
            const mult = powers.double ? 2 : 1;
            const perfect = distance < span * .19;
            haul.count++;
            haul.combo++;
            haul.best = Math.max(haul.best,haul.combo);
            haul[type] += mult * (type === 'xp' ? 5 : 1);
            const base = ({ food:10, water:10, xp:25, shard:50 })[type] * mult;
            const points = Math.round((base + Math.min(10,haul.combo) + (perfect ? 10 : 0)) * (nightHunter ? 1.15 : 1));
            haul.score += points;
            playSound(type === 'shard' ? 'present-sound' : 'star-sound');
            flash((perfect ? 'Perfect  +' : '+') + points,perfect ? '#ffdc88' : '#fff');
        }
        refreshHud();
    }
    function tick(now) {
        if (round !== 'playing') return;
        const dt = clamp((now-lastFrame)/1000, 0, .08);
        lastFrame = now;
        elapsed += dt * (powers.slow ? .58 : 1);
        const heading = Number(keys.has('arrowright') || keys.has('d')) - Number(keys.has('arrowleft') || keys.has('a'));
        if (heading) move(basketX + heading * dt * (quick ? 1.35 : 1.08));
        for (const key in powers) {
            powers[key] -= dt;
            if (powers[key] <= 0) {
                delete powers[key];
                refreshHud();
            }
        }
        while (scheduleIndex < schedule.length && schedule[scheduleIndex].at <= elapsed) spawn(schedule[scheduleIndex++]);
        for (let i=drops.length-1; i>=0; i--) {
            const drop = drops[i];
            const progress = (elapsed-drop.at)/drop.travel;
            if (powers.magnet && !names[drop.type] && drop.type !== 'hazard' && progress > .41 && Math.abs(basketX-drop.x)<.3) {
                drop.x += clamp(basketX-drop.x,-dt,dt);
            }
            if (progress>=1) {
                collect(drop);
                drop.sprite.remove();
                drops.splice(i,1);
            } else {
                const y = -radius + line * (.75 * progress + .25 * progress * progress);
                drop.sprite.style.transform = `translate3d(${width*drop.x-radius}px,${y}px,0)`;
            }
        }
        const remaining = Math.max(0,duration-elapsed);
        const value = Math.ceil(remaining)+'s';
        if (timer.textContent!==value) timer.textContent=value;
        meter.style.transform = 'scaleX('+remaining/duration+')';
        if (remaining <= 0) finish(true);
        else frameId=requestAnimationFrame(tick);
    }
    function run() {
        if (round === 'ready') gatherCount++;
        if (round !== 'ready' && round !== 'paused') return;
        round = 'playing';
        cover.hidden = true;
        pause.disabled = false;
        pause.focus({ preventScroll:true });
        resize();
        lastFrame = performance.now();
        frameId = requestAnimationFrame(tick);
    }
    function hold() {
        if (round !== 'playing') return;
        round='paused';
        cancelAnimationFrame(frameId);
        keys.clear();
        pause.disabled=true;
        cover.hidden=false;
        find('.sf-kicker').textContent = 'Starfall   ·   '+Math.ceil(duration-elapsed)+'s left';
        find('h2').textContent = 'Taking a breather';
        find('.sf-trait').textContent = 'Finish the round for bonus XP and mood.';
        start.textContent = 'Resume';
        home.textContent = haul.count ? 'Keep catches and leave' : 'Leave round';
        start.focus({preventScroll:true});
    }
    function finish(complete) {
        if (round === 'closed') return;
        round='closed';
        cancelAnimationFrame(frameId);
        events.abort();
        observer.disconnect();
        dialog.close();
        dialog.remove();
        if (!complete && !haul.count) {
            gatheringGameActive=false;
            return;
        }
        resources.food += haul.food;
        resources.water += haul.water;
        earnShards(haul.shard);
        if (haul.count) bumpDaily('catch',haul.count);
        const xp = haul.xp + (complete ? 20 + Math.floor(haul.score / 50) * 5 : 0);
        const earned = xp ? gainExp(xp) : 0;
        const rewards = [`Food ×${haul.food}   ·   Water ×${haul.water}`];
        if (haul.shard) rewards.push('Star shards ×'+haul.shard);
        if (complete) {
            addMood(5);
            meta.stats.gathers++;
            const record = haul.score > meta.stats.bestScore;
            meta.stats.bestScore = Math.max(meta.stats.bestScore,haul.score);
            unlockFragment('shattering');
            if (haul.score >= 300) award('score_300');
            bumpDaily('gather');
            rewards.unshift((record ? 'New best ' : 'Score ') + haul.score + '   ·   Best chain ×'+haul.best);
            rewards.push('+5 mood   ·   +'+(earned ?? xp)+' XP');
            if (haul.score >= 250) unlockRandomCosmetic();
        } else if (xp) rewards.push('+'+(earned ?? xp)+' XP');
        updateDisplay();
        saveGame();
        gatheringGameActive=false;
        showRewardScreen(complete ? 'Starfall complete' : 'Your catches',rewards);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(sky);
    on(sky,'pointerdown',event => {
        if (event.isPrimary) sky.setPointerCapture(event.pointerId);
        steer(event);
    });
    on(sky,'pointermove',steer);
    on(dialog,'keydown',event => {
        const key=event.key.toLowerCase();
        if (!['arrowleft','arrowright','a','d'].includes(key) || round!=='playing') return;
        event.preventDefault();
        keys.add(key);
    });
    on(dialog,'keyup',event => keys.delete(event.key.toLowerCase()));
    on(dialog,'cancel',event => {
        event.preventDefault();
        if (round==='ready') finish(false);
        else if (round==='paused') run();
        else hold();
    });
    on(document,'visibilitychange',() => {if (document.hidden) hold()});
    on(window,'blur',hold);
    on(pause,'click',hold);
    on(start,'click',run);
    on(home,'click',() => finish(false));
    pause.disabled=true;
    dialog.showModal();
    resize();
}
