const $ = id => document.getElementById(id);
const listen = (id, action) => $(id).addEventListener('click',action);
const sheet = $('sheet');
const room = $('room');
const display = $('lintel-display');
const soundtrack = $('background-music');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let playing = false, catches = 0, nextStroke = 0, hatchTimer, thoughtTimer, noticeTimer, growthMessage = '';
const busy = () => window.adventureActive || gatheringGameActive;
const pick = items => items[Math.floor(Math.random()*items.length)];

function playSound(id) {
    const sound = $(id);
    if (!musicEnabled || !sound) return;
    sound.volume = 0.38;
    sound.currentTime = 0;
    sound.play().catch(()=>{});
}
function syncSound() {
    $('sound').querySelector('use').setAttribute('href',musicEnabled?'#volume':'#silent');
    $('sound').setAttribute('aria-pressed',String(musicEnabled));
    if (!musicEnabled) document.querySelectorAll('audio').forEach(a=>a.pause());
}
function playMusic() {
    if (!musicEnabled || !soundtrack.paused || document.hidden) return;
    soundtrack.volume = 0.22;
    soundtrack.play().catch(()=>{});
}
function customAlert(text) {
    if (busy()) {
        pendingRewards.push(text);
        return;
    }
    $('notice').textContent = text;
    $('notice').classList.add('show');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(()=>$('notice').classList.remove('show'),3400);
}
const pendingRewards = [];
function announceGrowth(text) {
    growthMessage = text;
    if (!busy()) {
        flourish('✦');
        customAlert(text);
        growthMessage = '';
    }
}
function flourish(mark) {
    if (reduced.matches) return;
    display.animate([{translate:'0 0'},{translate:'0 -5%',rotate:'-3deg'},{translate:'0 0'}],
        {duration:440,easing:'ease-out'});
    for (let i=0;i<9;i++) {
        const star = document.createElement('i');
        star.textContent = mark;
        star.style.color = mark==='♥'?'#ffabbc':'#ffdf89';
        $('burst').append(star);
        const dir = (i-4)*0.32;
        star.animate([{opacity:0,transform:'scale(.4)'},{opacity:1,offset:0.24},
            {opacity:0,transform:'translate('+Math.sin(dir)*(95+Math.random()*92)+'px,'+
              (-Math.cos(dir)*170-30)+'px) scale(1.4)'}],{duration:880,delay:i*35}).onfinish=()=>star.remove();
    }
}
function say(text,delay=6500) {
    clearTimeout(thoughtTimer);
    $('thought').textContent = text;
    thoughtTimer = delay ? setTimeout(()=>{ if (!playing) idleThought(); },delay) : null;
}
function idleThought() {
    const pet = currentPet();
    if (!hatched(pet) || room.hidden || playing) return;
    let text;
    if (pet.water<35) text = 'A sip of water would be lovely.';
    else if (pet.food<35) text = 'Is there a little fruit left?';
    else if (pet.mood<70) text = 'A little scratch behind the ears?';
    else if (!meta.stats.gathers) text = 'See those stars? Try catching a few in Gather.';
    else if (currentEgg==='lintel') text = pick(['A tiny breeze tickles your cheek.','A wisp of cloud curls round your finger.','Two blue eyes watch the clouds drift by.']);
    else text = pick(['A tail curls around your wrist.','A little paw bats at the stars.','A low purr rattles the lanterns.']);
    say(text,0);
}

// Little moments at the window only play when the companion is free.
function rooftopMoment() {
    setTimeout(rooftopMoment,45000+Math.random()*36000);
    if (document.hidden || room.hidden || thoughtTimer || dressUpMode || playing || busy() ||
        sheet.open || !hatched(currentPet()) || currentPet().found) return;
    const pet=currentPet();
    if (Math.min(pet.food,pet.water,pet.mood)<35) return idleThought();
    const cloud = currentEgg==='lintel';
    const line = cloud ? pick(['A fleck of magic gets caught in the fluff.','A tiny sneeze. A shower of sparks.','The breeze smells faintly of rain.']) :
        pick(['One twitch of the tail. Two. Pounce!','Both ears swivel towards the light.','A paw darts out. Missed it by a whisker.']);
    if (reduced.matches) return;
    const light=document.createElement('div');
    light.className='visitor';
    light.textContent='✦';
    light.setAttribute('aria-hidden','true');
    $('nest').append(light);
    const side=Math.random()<.5 ? 1 : -1;
    const travel=light.animate([
        {opacity:0,transform:'translate('+side*42+'vw,-32vh) scale(.2)'},
        {opacity:1,transform:'translate('+side*18+'vw,-26vh)',offset:.45},
        {opacity:1,transform:'translate('+side*7+'vw,-11vh) scale(.7)',offset:.75},
        {opacity:0,transform:'translate('+side*2+'vw,-9vh) scale(1.2)'}
    ],{duration:3200,easing:'ease-in-out'});
    travel.onfinish=()=>{
        light.remove();
        if (pet!==currentPet() || document.hidden || room.hidden || thoughtTimer || dressUpMode || playing || busy() || sheet.open) return;
        say(line);
        flourish('✦');
    };
}

function choose() {
    clearTimeout(hatchTimer);
    clearTimeout(thoughtTimer);
    $('notice').classList.remove('show');
    room.hidden = true;
    $('selection').hidden = false;
    $('choose-title').textContent = currentEgg ? 'Who’s coming out?' : 'Choose your companion';
    $('intro-hint').textContent = currentEgg ? 'Both companions share your supplies.' : 'Pick an egg to hatch first. You can raise both.';
    for (const [kind,pet] of Object.entries({lintel,prowler})) {
        const btn = $('choose-'+kind);
        btn.querySelector('.plaque span').textContent = pet.name || species[kind];
        btn.querySelector('small').textContent = hatched(pet) ? stages[pet.stage]+' '+species[kind]+' · Lv '+pet.level :
            pet.warmth ? 'Ready for a little warmth' : kind==='lintel' ? 'Gentle cloud spirit' : 'Winged night hunter';
        const stage = hatched(pet)?pet.stage:'baby';
        btn.querySelector('.little').src = (kind==='lintel'?lintelImages:prowlerImages)[stage];
        btn.dataset.stage = stage;
    }
}
function visit(kind,returning=false) {
    currentEgg = kind;
    $('selection').hidden = true;
    room.hidden = false;
    const pet = currentPet();
    updateDisplay();
    if (hatched(pet)) {
        if (pet.found) say(petName()+' has been saving something for you.',0);
        else if (Math.min(pet.food,pet.water,pet.mood)<35) idleThought();
        else say(returning ? petName()+(kind==='lintel'?' drifts over to greet you.':' was keeping your seat warm.') :
            kind==='lintel'?'A cool breeze brushes your hand.':'You feel a familiar nose against your palm.');
    }
    if (!returning) {
        playSound(clickSounds[kind][pet.stage]);
        saveGame();
        if (document.activeElement.matches(':focus-visible')) display.focus({preventScroll:true});
    }
}

function updateDisplay() {
    if (!currentEgg) return;
    const pet = currentPet(), egg = !hatched(pet);
    room.classList.toggle('hatching',egg);
    room.classList.toggle('playing',playing);
    room.dataset.kind = currentEgg;
    room.dataset.stage = pet.stage;
    const stage = stageOrder.indexOf(pet.stage);
    const bottom = (currentEgg==='lintel'?[18,15.5,20.7,12.7,5.2]:[13.8,12.5,13.5,11,6.4])[stage];
    $('pet-base').style.setProperty('--foot',bottom+'%');
    const src = (currentEgg==='lintel'?lintelImages:prowlerImages)[pet.stage];
    if ($('pet-image').getAttribute('src')!==src) $('pet-image').src=src;
    display.setAttribute('aria-label',egg ? 'Warm the '+species[currentEgg]+' egg' : 'Pet '+petName());
    renderCosmeticLayers(pet);
    $('incubation').hidden = $('warm').hidden = !egg;
    $('vitals').hidden = $('dock').hidden = egg || dressUpMode || playing;
    $('thought').hidden = egg || dressUpMode;
    $('tools').hidden = dressUpMode || playing;
    $('dress').hidden = $('journal').hidden = egg;
    $('chase').hidden = !playing;
    $('find').hidden = egg || dressUpMode || playing || !pet.found;
    if (pet.found) $('find').querySelector('img').src = giftIcon(pet.found);
    if (egg) {
        $('egg-kind').textContent = species[currentEgg]+' egg';
        $('hatch-caption').textContent = pet.warmth===3?'Someone’s peeking out!':'Warm the egg';
        $('hatch-tip').textContent = ['Tap the shell three times to share your warmth.','It’s rocking. Two more taps.','One more tap. Can you hear it?',
            currentEgg==='lintel'?'A tiny cloud has its eyes on you.':'Two eyes shine in the dark.'][pet.warmth];
        [...$('warmth').children].forEach((s,i)=>s.classList.toggle('lit',i<pet.warmth));
        $('warm').textContent = pet.warmth===3?'Hatch your '+species[currentEgg]:'Warm egg  ·  '+pet.warmth+' / 3';
        return;
    }
    $('companion-name').textContent = petName();
    $('stage').textContent = stages[pet.stage]+' '+species[currentEgg]+'   ·   Lv '+pet.level;
    $('stage').title = Math.floor(pet.exp)+' / '+pet.maxExp+' XP to level up';
    const adult = pet.stage==='adult';
    const ratio = adult ? pet.exp/pet.maxExp : pet.growthProgress/pet.growthNeeded;
    $('progress-text').textContent = adult ? Math.floor(pet.exp)+' / '+pet.maxExp+' XP' :
        Math.ceil((1-ratio)*growthXP[pet.stage]-1e-7)+' XP to '+stages[nextStage[pet.stage]];
    $('growth').style.width = (ratio*100)+'%';
    for (const k of ['food','water','mood']) {
        const el = document.querySelector('#vitals .'+k);
        el.querySelector('b').textContent = Math.round(pet[k]);
        el.querySelector('i').style.width = pet[k]+'%';
        el.classList.toggle('low',pet[k]<30);
    }
    for (const [id,key] of [['feed','food'],['water','water'],['boost','rareItem']]) {
        $(id).querySelector('b').textContent = resources[key] > 999 ? '999+' : resources[key];
    }
}
function finishCare(text,mark='✦') {
    updateDisplay();
    saveGame();
    say(text);
    flourish(mark);
}
function touchPet() {
    if (dressUpMode || playing || busy()) return;
    const pet = currentPet();
    if (!hatched(pet)) {
        pet.warmth++;
        if (pet.warmth===3) pet.stage='cracked_egg';
        if (pet.warmth===4) {
            pet.stage = 'baby';
            pet.growthProgress=0; pet.growthNeeded=100; pet.lastCare=Date.now();
            grantStageCosmetics(pet,false);
            award('first_hatch');
            unlockFragment(currentEgg==='lintel'?'lintels':'prowlers');
            if (hatched(lintel) && hatched(prowler)) award('both_hatched');
            say('Tap me for a cuddle, or try a little fruit.');
            hatchTimer = setTimeout(()=>{if (!sheet.open && !busy() && !dressUpMode && !playing) nameDialog(true);},600);
        }
        playSound(clickSounds[currentEgg][pet.stage]);
        updateDisplay(); flourish('✦'); saveGame();
        return;
    }
    if (performance.now()<nextStroke) return;
    nextStroke=performance.now()+420;
    playSound(clickSounds[currentEgg][pet.stage]);
    const gain = Date.now()-pet.lastStroke>=3000;
    let xp = 0;
    if (gain) {
        pet.lastStroke=Date.now();
        xp=gainExp(4);
        bumpDaily('pet');
        addMood(6);
    }
    const line = currentEgg==='lintel'?pick(['A little rumble of thunder.','Your hand sinks into a cloud.','A small, very contented squeak.']):
        pick(['A velvet paw holds your hand.','The purring starts straight away.','Chin up. Eyes shut. Just there.']);
    finishCare(line+(gain?'  +'+xp+' XP':''),'♥');
}
function giftIcon(key) {
    return $(({food:'feed',water:'water',rareItem:'boost'})[key]).querySelector('img').src;
}
listen('find',()=>{
    const pet=currentPet(), key=pet.found;
    if (!key) return;
    pet.found='';
    pet.lastGift=Date.now();
    const amount=key==='rareItem'?1:2;
    if (key==='rareItem') earnShards(amount);
    else resources[key]+=amount;
    const line=key==='rareItem'?'A star shard, tucked under the cushion.  +1':
        key==='food'?'Two apples. Only one has little teeth marks.  +2 food':
        'Two bottles of rain, caught before it hit London.  +2 water';
    playSound('present-sound');
    finishCare(line,'♥');
});
function offer(key) {
    if (reduced.matches) return;
    const icon = document.createElement('img');
    icon.src = giftIcon(key);
    icon.className='treat';
    const from=$(key==='food'?'feed':'water').getBoundingClientRect();
    const to=display.getBoundingClientRect();
    const cat=currentEgg==='prowler', grown=cat && currentPet().stage!=='baby';
    const x=to.x+to.width*(grown ? .23 : .5);
    const y=to.y+to.height*(grown ? .37 : cat ? .48 : .59);
    const x0=from.x+from.width/2, y0=from.y;
    document.body.append(icon);
    const at=(a,b,s)=>'translate('+a+'px,'+b+'px) scale('+s+')';
    icon.animate([{transform:at(x0,y0,.65)},{transform:at((x0+x)/2,y-12,1),offset:.52},
        {transform:at(x,y,.2),opacity:0}],{duration:620,easing:'ease-out'}).onfinish=()=>icon.remove();
}
function give(key) {
    const pet = currentPet(), food = key==='food';
    if (pet[key]>=99) return say(food?'Full tummy. Save that for later.':'No more water just yet.');
    if (!resources[key]) return say('Out of '+key+'. Catch some in Gather.');
    resources[key]--;
    const before = pet[key];
    pet[key] = clamp(before+(currentEgg==='lintel'?30:25));
    const xp=gainExp(10);
    addMood(3);
    bumpDaily(food?'feed':'water');
    offer(key);
    playSound('star-sound');
    const line=food?(currentEgg==='lintel'?'Crumbs in the fluff.':'A very quick bite!'):(currentEgg==='lintel'?'A tiny raincloud!':'Whiskers dripping.');
    finishCare(line+'  +'+Math.round(pet[key]-before)+' '+key+'  ·  +'+xp+' XP');
}
function chaseLight() {
    catches=0;
    playing=true;
    updateDisplay();
    moveStar();
    $('spark').focus({preventScroll:true});
}
function moveStar() {
    const cloud = currentEgg==='lintel';
    const locations=cloud ? [[70,34],[22,46],[51,28],[78,58],[34,37]] : [[23,54],[72,32],[24,29],[78,53],[50,35]];
    const [x,y] = locations[catches];
    $('spark').style.left=x+'%';
    $('spark').style.top=y+'%';
    $('pet-base').style.setProperty('--pounce',(x-50)*0.48+'%');
    say((cloud?'Catch the fireflies':'Chase the starlight')+'  ·  '+catches+' / 5',0);
}
function endPlay() {
    playing=false;
    $('pet-base').style.removeProperty('--pounce');
    if (catches===5) {
        const pet=currentPet(), gain=Date.now()-pet.lastPlay>=60000;
        const xp = gain ? gainExp(15) : 0;
        if (gain) {
            pet.lastPlay=Date.now();
            pet.food=clamp(pet.food-5);
            pet.water=clamp(pet.water-5);
        }
        addMood(12);
        finishCare(gain?'Caught them all!  +'+xp+' XP  ·  +12 mood':'A happy little encore.  +12 mood','♥');
    } else { updateDisplay(); idleThought(); }
}
listen('spark',()=>{
    catches++;
    playSound('star-sound');
    if (catches===5) endPlay(); else moveStar();
});
listen('end-play',endPlay);
listen('play',chaseLight);
listen('feed',()=>give('food'));
listen('water',()=>give('water'));
listen('gather',startGatheringGame);
listen('adventure',startAdventure);
listen('swap',choose);
listen('choose-lintel',()=>visit('lintel'));
listen('choose-prowler',()=>visit('prowler'));
listen('warm',touchPet);
listen('lintel-display',touchPet);
listen('dress',()=>{ $('notice').classList.remove('show'); toggleDressUp(); });
listen('done-dress',toggleDressUp);
for (const [ev,fn] of Object.entries({pointerdown:dressPointerDown,pointermove:dressPointerMove,
    pointerup:dressPointerEnd,pointercancel:dressPointerEnd,wheel:dressWheel})) display.addEventListener(ev,fn,{passive:false});
document.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || sheet.open || busy()) return;
    if (playing) endPlay();
    else if (dressUpMode) toggleDressUp();
    else if (currentEgg && room.hidden) visit(currentEgg);
});
listen('sound',()=>{
    musicEnabled=!musicEnabled;
    syncSound(); playMusic(); saveGame();
});
document.addEventListener('click',e=>{ if (!e.target.closest('#sound')) playMusic(); });
function refresh() {
    const away=currentEgg && !currentPet().found;
    catchUp();
    ensureDaily();
    if (!busy() && !dressUpMode) updateDisplay();
    if (away && currentPet().found && !busy() && !playing) say(petName()+' has a present for you.',0);
    if (currentEgg) saveGame();
}
document.addEventListener('visibilitychange',()=>{
    if (document.hidden) soundtrack.pause();
    else { refresh(); playMusic(); }
});
window.addEventListener('pagehide',()=>{ if (currentEgg) saveGame(); });
window.setInterval(()=>{if (!document.hidden) refresh();},60000);
loadGame();
ensureDaily();
catchUp();
syncSound();
if (currentEgg) { visit(currentEgg,true); saveGame(); } else choose();
$('game-container').hidden=false;
if (storageProblem) customAlert(storageProblem);
if (!reduced.matches) setTimeout(rooftopMoment,28000);
