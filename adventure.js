// Adventure runs on its own clock. Leaving drops the run, including pending spawns
// and spell timers. Only the pet's earnings enter the main save.
(() => {
    'use strict';
    const el = id => document.getElementById(id);
    const root = el('tower-defense-container');
    const canvas = el('tower-defense-canvas');
    const panel = el('tower-defense-ui');
    const status = el('td-status-display');
    const start = el('td-start-button');
    const leave = el('td-exit-button');
    const actions = el('td-context-menu');
    const tip = document.createElement('div');
    tip.id = 'td-tip';
    const heroes = {
        goaden:  { name: 'Goaden', cost: 75, range: 120, role: 'Heavy strikes', spell: 'Summon spirits' },
        ashai:   { name: 'Ashai', cost: 100, range: 150, role: 'Long range', spell: 'Heal 30 HP' },
        yukon:   { name: 'Yukon', cost: 125, range: 100, role: 'Shifts and stuns', spell: 'Primal surge' },
        whisper: { name: 'Whisper', cost: 150, range: 100, role: 'Piercing shots', spell: 'Poison nearby' },
        chill:   { name: 'Chill', cost: 125, range: 100, role: 'Slows enemies', spell: 'Freeze all' }
    };
    const bosses = [
        ['gloom_colossus', 'Gloom Colossus', 1.4, .35],
        ['frost_wyrm', 'Frost Wyrm', 1, .5],
        ['starlash_runner', 'Starlash Runner', .6, .9],
        ['spectral_regent', 'Spectral Regent', .8, .5],
        ['eclipse_devourer', 'Eclipse Devourer', 1.2, .45]
    ];
    const path = [[0,250],[200,250],[200,150],[600,150],[600,450],[800,450]].map(([x,y]) => ({x,y}));
    const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
    const range = tower => heroes[tower.type].range * 1.2 ** (tower.level-1) * (tower.surge > run.time ? 1.5 : 1);
    const art = {};
    let run, ctx, backdrop, loading, frame, upgrade, cast;
    window.adventureActive = false;

    function setup() {
        ctx = canvas.getContext('2d');
        root.setAttribute('aria-label', 'Adventure');
        root.setAttribute('role', 'region');
        canvas.setAttribute('aria-label', 'Defence path. Tap beside the path to build, or tap a tower to select it.');
        status.setAttribute('role', 'status');
        const header = document.createElement('header');
        header.innerHTML = '<h2>Adventure</h2>';
        leave.textContent = 'Back to pet';
        leave.onclick = () => finish(false);
        header.append(el('tower-defense-info'), leave);
        root.prepend(header);
        panel.prepend(status);
        actions.innerHTML = '<button type="button">Upgrade · 50</button><button type="button"></button>';
        [upgrade, cast] = actions.children;
        upgrade.onclick = improve;
        cast.onclick = special;
        panel.append(actions, tip, start);
        start.onclick = beginWave;
        for (const [type, hero] of Object.entries(heroes)) {
            hero.button = el('td-place-' + type);
            hero.button.innerHTML = '<img alt=""><b>' + hero.name + '</b><small>' + hero.role +
                '</small><span>✦ ' + hero.cost + '</span>';
            hero.button.setAttribute('aria-label', hero.name + ', ' + hero.role + ', ' + hero.cost + ' Presence');
            hero.button.onclick = () => {
                if (!run || run.presence < hero.cost) return;
                run.placing = run.placing === type ? null : type;
                run.selected = run.pointer = null;
                sync(run.placing ? hero.name + ' · ' + hero.role + '. Tap beside the path to build.' : instructions());
            };
        }
        canvas.addEventListener('click', choose);
        canvas.addEventListener('pointermove', event => {
            if (!run?.placing || event.pointerType === 'touch') return;
            run.pointer = point(event);
            draw();
        });
        canvas.addEventListener('pointerleave', () => {
            if (run?.pointer) { run.pointer = null; draw(); }
        });
        document.addEventListener('keydown', event => {
            if (run && event.key === 'Escape') {
                if (run.selected || run.placing) {
                    run.placing = run.selected = run.pointer = null;
                    sync(instructions());
                } else finish(false);
            }
        });
        document.addEventListener('visibilitychange', () => {
            if (run) run.lastFrame = null;
        });
    }

    async function loadArt() {
        const keys = ['adventure_game_background', 'enemy_normal', 'enemy_fast', 'enemy_spectral',
            ...bosses.map(([id]) => 'boss_' + id), 'yukon_attack_bear', 'yukon_attack_cheetah', 'yukon_attack_bird'];
        for (const type of Object.keys(heroes)) {
            keys.push(type + '_tower');
            if (type !== 'yukon') keys.push(type + '_attack');
        }
        await Promise.all(keys.map(key => {
            const image = new Image();
            image.src = 'images/art/' + key + '_v2.webp';
            art[key] = image;
            return image.decode();
        }));
        for (const [type, hero] of Object.entries(heroes)) {
            hero.button.querySelector('img').src = art[type + '_tower'].src;
        }
        makeBackdrop();
    }

    window.startAdventure = async function () {
        if (run) return;
        if (['egg','cracked_egg'].includes(currentPet().stage)) {
            customAlert('Hatch your egg before setting off on an adventure.');
            return;
        }
        if (!ctx) setup();
        const maxHP = currentPet().stage === 'adult' ? 120 : 100;
        const visit = run = {
            maxHP, hp: maxHP, presence: isHappy() ? 250 : 200, wave: 0, cleared: 0, waveXP: 0, time: 0,
            towers: [], enemies: [], spirits: [], effects: [], home: el('game-container').style.display,
            focus: document.activeElement, ready: false, active: false
        };
        window.adventureActive = true;
        tip.textContent = isHappy() ? 'Happy pet · +50 starting Presence' : 'Spend Presence on towers and upgrades.';
        el('game-container').style.display = 'none';
        document.body.classList.add('adventure-open');
        root.scrollTop = 0;
        leave.focus({preventScroll:true});
        sync('Opening the path…');
        try {
            await (loading ||= loadArt());
        } catch {
            loading = null;
            if (run === visit) {
                finish(false);
                customAlert('Adventure could not load. Please try again.');
            }
            return;
        }
        if (run !== visit) return;
        run.ready = true;
        sync(instructions());
        frame = requestAnimationFrame(tick);
    };

    function finish(defeat) {
        if (!run) return;
        const {cleared, waveXP, wave, home, focus} = run;
        run = null;
        cancelAnimationFrame(frame);
        for (const hero of Object.values(heroes)) hero.sound?.pause();
        document.body.classList.remove('adventure-open');
        el('game-container').style.display = home;
        focus?.focus({preventScroll:true});
        if (!cleared) {
            window.adventureActive = false;
            if (defeat) customAlert('The path fell on wave 1. Try a tower inside the bend.');
            return;
        }
        const supplies = cleared * 5;
        const shards = Math.floor(cleared / 3);
        const xp = gainExp(cleared * 25) ?? cleared * 25;
        resources.food += supplies;
        resources.water += supplies;
        earnShards(shards);
        updateDisplay();
        saveGame();
        window.adventureActive = false;
        // Wave XP and boss shards were saved at each clear. Include them in the summary only.
        const rewards = ['Waves +' + waveXP + ' XP · Return +' + xp + ' XP', 'Food ×' + supplies + '   ·   Water ×' + supplies];
        const totalShards = shards + Math.floor(cleared / 5);
        if (totalShards) rewards.push('+' + totalShards + (totalShards === 1 ? ' star shard' : ' star shards'));
        showRewardScreen((defeat ? 'Fell on wave ' + wave + ' · ' : 'Home safe · ') +
            cleared + (cleared === 1 ? ' wave cleared' : ' waves cleared'), rewards);
    }
    window.exitTowerDefense = () => finish(false);

    function instructions() {
        return run.towers.length ? 'Tap a tower to upgrade it or use its special power.'
            : 'Protect your pet. Choose a tower, then tap beside the path.';
    }

    function sync(message) {
        if (message) status.textContent = message;
        el('td-presence-display').textContent = '✦ ' + run.presence + ' Presence';
        el('td-wave-display').textContent = 'Wave ' + (run.active ? run.wave : run.wave + 1);
        el('td-health-display').textContent = run.hp + '/' + run.maxHP + ' HP';
        start.textContent = run.active ? 'Defending · ' + (run.queue.length + run.enemies.length) + ' left'
            : 'Start wave ' + (run.wave + 1) + ((run.wave + 1) % 5 ? '' : ' · Boss');
        start.disabled = run.active || (!run.towers.length && run.presence >= 75);
        for (const [type, hero] of Object.entries(heroes)) {
            hero.button.disabled = !run.ready || run.presence < hero.cost;
            hero.button.setAttribute('aria-pressed', String(run.placing === type));
        }
        canvas.style.cursor = run.placing ? 'crosshair' : 'pointer';
        actions.hidden = !run.selected;
        tip.hidden = !!run.selected;
        if (run.selected) {
            const tower = run.selected;
            upgrade.disabled = run.presence < 50 || tower.level === 3;
            upgrade.textContent = tower.level === 3 ? 'Max level' : 'Upgrade · 50';
            const wait = Math.ceil((tower.cooldown - run.time) / 1000);
            run.wait = wait;
            cast.textContent = wait > 0 ? 'Ready in ' + wait + 's' : heroes[tower.type].spell;
            cast.disabled = wait > 0 || (!run.active && tower.type !== 'ashai') ||
                (tower.type === 'ashai' && run.hp === run.maxHP);
        }
        if (run.ready) draw();
    }

    function point(event) {
        const box = canvas.getBoundingClientRect();
        return {x:(event.clientX-box.left)*800/box.width, y:(event.clientY-box.top)*600/box.height};
    }

    function valid(p) {
        if (p.x < 30 || p.y < 30 || p.x > 770 || p.y > 570) return false;
        const clamp = (n,a,b) => Math.max(Math.min(a,b), Math.min(n,Math.max(a,b)));
        for (let i=1; i<path.length; i++) {
            const a = path[i-1], b = path[i];
            if (distance(p, {x:clamp(p.x,a.x,b.x), y:clamp(p.y,a.y,b.y)}) < 16) return false;
        }
        return run.towers.every(t => distance(p,t) >= 42);
    }

    function choose(event) {
        if (!run?.ready) return;
        const p = point(event);
        if (run.placing) {
            if (!valid(p)) {
                run.pointer = p;
                sync('Leave room for the path and other towers. Try a little further across.');
                return;
            }
            const type = run.placing;
            run.presence -= heroes[type].cost;
            run.selected = {...p, type, level:1, cooldown:0, nextAttack:0, nextForm:0};
            run.towers.push(run.selected);
            run.placing = run.pointer = null;
            unlockFragment(type);
        } else {
            const closest = run.towers.reduce((best,t) => !best || distance(t,p) < distance(best,p) ? t : best, null);
            run.selected = closest && distance(closest,p) < 40 ? closest : null;
        }
        const t = run.selected;
        sync(t ? heroes[t.type].name + ' · Level ' + t.level + (run.active ? '' : '. Build more or start the wave.') : instructions());
    }

    function improve() {
        const t = run?.selected;
        if (!t || t.level >= 3 || run.presence < 50) return;
        run.presence -= 50;
        t.level++;
        sync(heroes[t.type].name + ' · Level ' + t.level + '. Stronger, faster shots and longer range.');
    }

    function special() {
        const t = run?.selected;
        if (!t || cast.disabled) return;
        const near = run.enemies.filter(e => distance(e,t) <= range(t));
        if (t.type === 'whisper' && !near.length) return sync('Wait until an enemy enters the circle.');
        if (t.type === 'chill' && !run.enemies.length) return sync('Wait until enemies arrive.');
        switch (t.type) {
            case 'goaden':
                for (let i=0; i<t.level; i++) run.spirits.push({x:t.x, y:t.y, step:0, speed:1.1});
                break;
            case 'ashai': run.hp = Math.min(run.maxHP, run.hp + 30); break;
            case 'yukon': t.surge = run.time + 10000; break;
            case 'whisper': near.forEach(e => e.poison = run.time + 5000); break;
            case 'chill': run.enemies.forEach(e => e.stop = run.time + 5000); break;
        }
        t.cooldown = run.time + 30000;
        const hero = heroes[t.type];
        if (musicEnabled) {
            hero.sound ||= new Audio('sounds/' + t.type + '_special.mp3');
            hero.sound.volume = .38;
            hero.sound.currentTime = 0;
            hero.sound.play().catch(() => {});
        }
        sync(hero.name + ' · ' + hero.spell);
    }

    function enemy(type, boss, position = path[0], step = 1) {
        const scale = 1 + (run.wave-1)*.25;
        const [health, speed, damage, bounty] = boss
            ? [600*boss[2]*(1+Math.max(0,run.wave-5)*.12), boss[3], 30, 150]
            : {normal:[100*scale,1,10,10], fast:[50*scale,1.5,10,12], spectral:[70*scale,1.1,20,15]}[type];
        return {x:position.x, y:position.y, step, type, boss, smash:!!boss, hp:Math.round(health),
            max:Math.round(health), speed, base:speed, damage, bounty, stop:0};
    }

    function beginWave() {
        if (!run?.ready || start.disabled) return;
        run.active = true;
        tip.textContent = currentEgg === 'prowler' ? 'Prowler · +20% Presence from enemies' : 'Defeat enemies to earn more Presence.';
        const n = ++run.wave;
        run.queue = Array.from({length:4+n*2}, () => {
            const roll = Math.random();
            return enemy(n>=3 && roll<.12+n*.02 ? 'spectral' : n>=2 && roll<.45 ? 'fast' : 'normal');
        });
        run.nextSpawn = run.time;
        if (n % 5 === 0) {
            const boss = bosses[(n/5-1) % bosses.length];
            run.queue.push(enemy('boss',boss));
            sync(boss[1] + ' can smash one tower. Keep your distance.');
        } else sync(instructions());
    }

    function completeWave() {
        const n = run.cleared = run.wave;
        run.active = false;
        const boss = n % 5 === 0;
        const bonus = 40 + n*10 + (boss ? 100 : 0);
        run.presence += bonus;
        if (boss) {
            earnShards(1);
            unlockRandomCosmetic();
        }
        const xp = gainExp(10 + n*3) ?? 10 + n*3;
        run.waveXP += xp;
        addMood(3);
        meta.stats.bestWave = Math.max(meta.stats.bestWave,n);
        unlockFragment('presence');
        if (n >= 5) award('wave_5');
        if (n >= 10) { award('wave_10'); unlockFragment('sanctuary'); }
        bumpDaily('wave');
        updateDisplay();
        saveGame();
        tip.textContent = 'Head home for supplies or defend again.';
        sync('Wave ' + n + ' cleared! +' + bonus + ' Presence · +' + xp + ' XP' + (boss ? ' · +1 Star shard' : ''));
    }

    function attack(t) {
        if (run.time < t.nextAttack) return;
        const reach = range(t);
        const target = run.enemies.find(e => e.hp > 0 && distance(t,e) <= reach);
        if (!target) return;
        const surge = t.surge > run.time;
        let damage = (t.type === 'goaden' ? 20 : 10) * 1.5 ** (t.level-1) * (surge ? 3 : 1) * (t.buff > run.time ? 1.2 : 1);
        let rate = 1.2 ** (t.level-1) * (surge ? 2 : 1);
        const slow = (e, amount) => e.speed = Math.max(e.base * (e.boss ? .6 : .4), e.speed * amount);
        switch (t.type) {
            case 'goaden':
            case 'ashai':
                if (t.level >= 2) for (const other of run.towers) {
                    if (other !== t && distance(other,t) <= reach) {
                        other[t.type === 'goaden' ? 'buff' : 'shield'] = run.time + 5000;
                    }
                }
                break;
            case 'yukon':
                if (run.time >= t.nextForm) {
                    t.form = ['bear','cheetah','bird'][Math.floor(Math.random()*3)];
                    t.nextForm = run.time + (t.level >= 2 ? 3000 : 5000);
                    for (const e of run.enemies) if (distance(e,t)<=reach) e.stop = Math.max(e.stop,run.time+1000);
                }
                if (t.form === 'bear') { damage *= 2; rate /= 2; }
                if (t.form === 'cheetah') { damage /= 2; rate *= 2; }
                if (t.form === 'bird') for (const e of run.enemies) if (distance(t,e)<=reach) e.hp -= damage/2;
                break;
            case 'whisper': {
                if (Math.random() < .2) damage *= 2;
                if (t.level >= 2 && !target.boss && Math.random() < .1) target.hp = 0;
                const angle = e => Math.atan2(e.y-t.y,e.x-t.x);
                for (const e of run.enemies) if (e !== target && Math.cos(angle(e)-angle(target)) > Math.cos(.1)) e.hp -= damage/2;
                break;
            }
            case 'chill':
                slow(target,.8);
                if (t.level >= 2) for (const e of run.enemies) if (distance(e,target) <= 50) {
                    e.hp -= damage/2;
                    slow(e,.9);
                }
                break;
        }
        target.hp -= damage;
        t.nextAttack = run.time + 1000/rate;
        run.effects.push({from:t, to:target, start:run.time, image:art[t.type + '_attack' + (t.form ? '_' + t.form : '')]});
    }

    function advance(e, dt) {
        if (e.stop > run.time) return false;
        const next = path[e.step];
        const length = distance(e,next);
        const step = e.speed*dt*.06;
        if (length <= step) {
            e.x = next.x; e.y = next.y;
            return ++e.step === path.length;
        }
        e.x += (next.x-e.x)*step/length;
        e.y += (next.y-e.y)*step/length;
        return false;
    }

    function fight(dt) {
        let changed = false;
        if (run.queue.length && run.time >= run.nextSpawn) {
            run.enemies.push(run.queue.shift());
            run.nextSpawn = run.time + Math.max(450,1500-run.wave*50);
        }
        run.towers.forEach(attack);
        run.spirits = run.spirits.filter(s => {
            for (const e of run.enemies) if (distance(e,s) < 30) e.hp -= .12*dt;
            return !advance(s,dt);
        });
        const adds = [];
        run.enemies = run.enemies.filter(e => {
            if (e.poison > run.time) e.hp -= .006*dt;
            if (e.hp <= 0) {
                run.presence += Math.round(e.bounty * (currentEgg === 'prowler' ? 1.2 : 1));
                if (e.boss) {
                    meta.stats.bossKills++;
                    award('boss_slayer');
                    if (meta.stats.bossKills >= 5) award('boss_5');
                    unlockFragment('guardians');
                    saveMeta();
                    if (e.boss[0] === 'spectral_regent') {
                        for (const x of [e.x-25,e.x,e.x+25]) adds.push(enemy('spectral',null,{x,y:e.y},e.step));
                    }
                }
                changed = true;
                return false;
            }
            if (advance(e,dt)) {
                run.hp = Math.max(0,run.hp-e.damage);
                changed = true;
                return false;
            }
            if (e.smash) {
                const victim = run.towers.find(t => distance(t,e) < 70);
                if (victim) {
                    e.smash = false;
                    if (victim.shield > run.time) status.textContent = 'Ashai’s shield stopped the blow!';
                    else {
                        run.towers.splice(run.towers.indexOf(victim),1);
                        if (run.selected === victim) run.selected = null;
                        status.textContent = e.boss[1] + ' smashed a tower!';
                    }
                    changed = true;
                }
            }
            return true;
        });
        run.enemies.push(...adds);
        if (run.hp <= 0) finish(true);
        else if (!run.queue.length && !run.enemies.length) completeWave();
        else if (changed) sync();
    }

    function tick(now) {
        const dt = Math.min(80,now - (run.lastFrame ?? now));
        run.lastFrame = now;
        run.time += dt;
        if (run.active) fight(dt);
        if (!run) return;
        if (run.selected && run.wait > 0 && run.wait !== Math.ceil((run.selected.cooldown-run.time)/1000)) sync();
        if (run.active || run.effects.length) draw();
        frame = requestAnimationFrame(tick);
    }

    function makeBackdrop() {
        backdrop = document.createElement('canvas');
        backdrop.width = 800;
        backdrop.height = 600;
        const c = backdrop.getContext('2d');
        c.drawImage(art.adventure_game_background,0,-100,800,800);
        c.fillStyle = '#120b3780';
        c.fillRect(0,0,800,600);
        c.lineJoin = 'round';
        c.beginPath();
        path.forEach(p => c.lineTo(p.x,p.y));
        for (const [width,color] of [[35,'#34204a80'], [32,'#ffdb91'], [29,'#1d1745'], [21,'#3b3367']]) {
            c.strokeStyle = color;
            c.lineWidth = width;
            c.stroke();
        }
        c.strokeStyle = '#ffeacd';
        c.lineWidth = 2;
        for (let i=1; i<path.length; i++) {
            const p = path[i-1], q = path[i];
            c.save();
            c.translate(p.x,p.y);
            c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
            for (let x=45; x<distance(p,q); x+=60) {
                c.beginPath(); c.moveTo(x-4,-5); c.lineTo(x+2,0); c.lineTo(x-4,5); c.stroke();
            }
            c.restore();
        }
    }

    function disc(p, r, fill, edge) {
        ctx.beginPath();
        ctx.arc(p.x,p.y,r,0,Math.PI*2);
        ctx.fillStyle = fill;
        ctx.fill();
        if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
    }
    function sprite(image, p, size) {
        ctx.drawImage(image,p.x-size/2,p.y-size/2,size,size);
    }
    function draw() {
        ctx.drawImage(backdrop,0,0);
        const pet = el('pet-image');
        if (pet?.complete && pet.naturalWidth) {
            disc({x:768,y:450},29,'#10162f','#ffdc8c');
            sprite(pet,{x:768,y:450},50);
        }
        if (run.pointer) {
            const p = run.pointer;
            disc(p, heroes[run.placing].range, '#1b21473b', valid(p) ? '#97ffda' : '#ff8994');
            sprite(art[run.placing+'_tower'],p,60);
        }
        if (run.selected) disc(run.selected,range(run.selected),'#19143b4d','#ffebbe');
        for (const t of run.towers) {
            disc(t,27,'#181436cc',run.selected===t ? '#fff2ae' : t.shield>run.time ? '#77f8ff' : '#c2a5de');
            sprite(art[t.type+'_tower'],t,56);
            for (let i=0;i<t.level;i++) disc({x:t.x+10*(i-(t.level-1)/2),y:t.y+26},4,'#ffdc8c','#482854');
        }
        for (const s of run.spirits) {
            disc(s,18,'#287675','#9cffee');
            sprite(art.enemy_spectral,s,34);
        }
        for (const e of run.enemies) {
            const r = e.boss ? 38 : 19;
            if (e.stop>run.time || e.poison>run.time) disc(e,r+2,e.stop>run.time ? '#76ecffbe' : '#f06fffba');
            sprite(e.boss ? art['boss_'+e.boss[0]] : art['enemy_'+e.type],e,r*2);
            ctx.fillStyle = '#1c1233';
            ctx.fillRect(e.x-r-1,e.y-r-9,r*2+2,8);
            ctx.fillStyle = '#ff7386';
            ctx.fillRect(e.x-r,e.y-r-8,r*2*e.hp/e.max,6);
        }
        run.effects = run.effects.filter(fx => {
            const t = (run.time-fx.start)/200;
            if (t>=1) return false;
            sprite(fx.image,{x:fx.from.x+(fx.to.x-fx.from.x)*t,y:fx.from.y+(fx.to.y-fx.from.y)*t},34);
            return true;
        });
    }
})();
