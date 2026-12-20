// Keep the published storage keys and save-code format so a backup travels with its owner.
const SAVE_KEYS = ['selectedEgg', 'lintel', 'prowler', 'resources', 'tiredUntil', 'gatherCount',
    'lintelgotchiMusicEnabled', 'lintelgotchiTutorialSeen', 'lintelgotchiMeta'];
let lintel, prowler, currentEgg, resources, meta, gatherCount, musicEnabled;
let storageProblem = '', lastWritten;
const clamp = (v, low = 0, high = 100) => Math.min(high, Math.max(low, v));
const hatched = pet => stageOrder.indexOf(pet.stage) >= 2;
const number = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const listOf = (items, keys) => [...new Set(Array.isArray(items) ? items.filter(k => keys.includes(k)) : [])];
function parseRecord(raw) {
    if (raw == null) return {};
    if (typeof raw !== 'string') throw Error('Bad record');
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error('Bad record');
    return obj;
}

function readPet(raw) {
    const old = parseRecord(raw);
    if (raw != null && !stageOrder.includes(old.stage)) throw Error('Unknown growth stage');
    const pet = {stage:old.stage || 'egg', level:1, exp:0, maxExp:100, food:50, water:50, mood:70,
        growthProgress:0, growthNeeded:100, name:typeof old.name === 'string' ? old.name.slice(0,32) : '',
        cosmetics:listOf(old.cosmetics, Object.keys(cosmeticCatalog)), selectedCosmetic:'', cosmeticLayouts:{},
        warmth:0, lastCare:Date.now(), lastStroke:0, lastPlay:0, lastGift:0,
        found:typeof old.found==='string' && ['food','water','rareItem'].includes(old.found) ? old.found : ''};
    for (const key of Object.keys(pet)) {
        if (typeof pet[key] === 'number') {
            if (old[key] != null && !Number.isFinite(old[key])) throw Error('Bad number');
            pet[key] = Math.max(0,number(old[key],pet[key]));
        }
    }
    for (const k of ['food','water','mood']) pet[k] = clamp(pet[k]);
    pet.maxExp = Math.max(1,pet.maxExp);
    pet.level = Math.max(1,Math.floor(pet.level));
    pet.exp = Math.min(pet.exp,pet.maxExp);
    pet.growthNeeded = Math.max(1,pet.growthNeeded);
    pet.growthProgress = Math.min(pet.growthNeeded,pet.growthProgress);
    if (pet.stage === 'cracked_egg') pet.warmth = 3;
    else if (pet.stage === 'egg') pet.warmth = Math.min(2,Math.max(Math.floor(pet.warmth),Math.floor(pet.growthProgress/pet.growthNeeded*2)));
    for (const stage of stageOrder) {
        const look = old.cosmeticLayouts?.[stage];
        if (!look) continue;
        const layout = pet.cosmeticLayouts[stage] = {};
        for (const id of pet.cosmetics) {
            const t = look[id];
            if (t) layout[id] = {x:clamp(number(t.x,50),-20,120),y:clamp(number(t.y,50),-20,120),
                scale:clamp(number(t.scale,1),0.2,2.6),rot:number(t.rot)%360};
        }
    }
    return pet;
}
function readSave(raw) {
    if (raw.selectedEgg != null && !['lintel','prowler'].includes(raw.selectedEgg)) throw Error('Unknown companion');
    const journal = parseRecord(raw.lintelgotchiMeta), bag = parseRecord(raw.resources);
    const stats = {};
    for (const key of ['gathers','bossKills','bestWave','bestScore','shards']) {
        stats[key] = Math.max(0,number(journal.stats?.[key]));
    }
    const daily = journal.daily;
    const validGoals = Array.isArray(daily?.goals) && daily.goals.length === 3 &&
        daily.goals.every(g => g && Object.hasOwn(dailyGoalDefs,g.id) && Number.isFinite(g.progress));
    return {
        lintel:readPet(raw.lintel), prowler:readPet(raw.prowler), currentEgg:raw.selectedEgg || '',
        resources:{food:5,water:5,rareItem:0,...Object.fromEntries(['food','water','rareItem']
            .filter(k => Number.isFinite(bag[k])).map(k => [k,Math.max(0,Math.floor(bag[k]))]))},
        meta:{stats, achievements:listOf(journal.achievements,Object.keys(achievementDefs)),
            fragments:listOf(journal.fragments,storyFragments.map(s=>s.id)), daily:validGoals ? daily : null},
        gatherCount:Math.max(0,number(Number(raw.gatherCount))), musicEnabled:raw.lintelgotchiMusicEnabled === 'true'
    };
}
function setState(state) {
    ({lintel,prowler,currentEgg,resources,meta,gatherCount,musicEnabled} = state);
    grantStageCosmetics(lintel,false);
    grantStageCosmetics(prowler,false);
}
function stored() {
    return Object.fromEntries(SAVE_KEYS.map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null));
}
function snapshot() {
    const raw = {lintel:JSON.stringify(lintel), prowler:JSON.stringify(prowler),
        resources:JSON.stringify(resources), gatherCount:String(gatherCount), tiredUntil:'0',
        lintelgotchiMeta:JSON.stringify(meta), lintelgotchiMusicEnabled:String(musicEnabled),
        lintelgotchiTutorialSeen:'true'};
    if (currentEgg) raw.selectedEgg = currentEgg;
    return raw;
}
function loadGame() {
    try { lastWritten = stored(); setState(readSave(lastWritten)); }
    catch {
        storageProblem = lastWritten ? 'A saved record is unreadable. The original is protected. Restore a backup in Save.'
            : 'Storage is blocked. Use Save to keep a code before you leave.';
        setState(readSave({}));
    }
}
function writeSave(raw, replace = false) {
    if (storageProblem && !replace) return false;
    try {
        const prev = stored();
        if (!replace && SAVE_KEYS.some(k => prev[k] !== lastWritten[k])) {
            storageProblem = 'Another tab changed this save. Reload to continue there or keep a code for this session.';
            customAlert(storageProblem);
            return false;
        }
        try {
            for (const key of SAVE_KEYS) {
                if (prev[key] === raw[key]) continue;
                if (raw[key] == null) localStorage.removeItem(key);
                else localStorage.setItem(key,raw[key]);
            }
        } catch (error) {
            for (const key of SAVE_KEYS) {
                if (prev[key] == null) localStorage.removeItem(key);
                else localStorage.setItem(key,prev[key]);
            }
            throw error;
        }
        lastWritten = raw;
        storageProblem = '';
        return true;
    } catch {
        storageProblem = 'Unable to autosave. Keep a save code before you leave.';
        customAlert(storageProblem);
        return false;
    }
}
function saveGame() { return writeSave(snapshot()); }
function saveMeta() { saveGame(); }
function exportSaveCode() {
    const bytes = new TextEncoder().encode(JSON.stringify(snapshot()));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
}
function decodeSaveCode(text) {
    if (text.length > 100000) throw Error('Too large');
    const bytes = Uint8Array.from(atob(text.trim()),ch=>ch.charCodeAt(0));
    const obj = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if (!obj || (!obj.lintel && !obj.prowler)) throw Error('No pets');
    const state = readSave(obj);
    if (!state.currentEgg) state.currentEgg = obj.lintel ? 'lintel' : 'prowler';
    return state;
}

// Catch up on both pets together. Even after months away they are safe.
function catchUp(now = Date.now()) {
    for (const pet of [lintel,prowler]) {
        const hours = clamp((now-pet.lastCare)/3600000,0,12);
        pet.lastCare = now;
        if (!hatched(pet)) continue;
        // One find per companion, kept for you until collected. No streak to lose.
        if (hours>=1 && !pet.found && now-pet.lastGift>=86400000) {
            pet.found = pet.stage==='adult' ? 'rareItem' : pet===lintel ? 'water' : 'food';
        }
        pet.food = clamp(pet.food-hours*4);
        pet.water = clamp(pet.water-hours*5);
        pet.mood = clamp(pet.mood-hours*(pet===lintel ? 1.25 : 2));
    }
}
