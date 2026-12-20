const lintelImages = {
    egg: 'images/art/lintel_egg_v2.webp',
    cracked_egg: 'images/art/lintel_cracked_egg_v2.webp',
    baby: 'images/art/lintel_baby_v2.webp',
    teen: 'images/art/lintel_teen_v2.webp',
    adult: 'images/art/lintel_adult_v2.webp'
};

const prowlerImages = {
    egg: 'images/art/prowler_egg_v2.webp',
    cracked_egg: 'images/art/prowler_cracked_egg_v2.webp',
    baby: 'images/art/prowler_baby_v2.webp',
    teen: 'images/art/prowler_teen_v2.webp',
    adult: 'images/art/prowler_adult_v2.webp'
};

const clickSounds = {
    lintel: {
        egg: 'lintel-click-egg-sound',
        cracked_egg: 'lintel-click-cracked-egg-sound',
        baby: 'lintel-click-baby-sound',
        teen: 'lintel-click-teen-sound',
        adult: 'lintel-click-adult-sound'
    },
    prowler: {
        egg: 'prowler-click-egg-sound',
        cracked_egg: 'prowler-click-cracked-egg-sound',
        baby: 'prowler-click-baby-sound',
        teen: 'prowler-click-teen-sound',
        adult: 'prowler-click-adult-sound'
    }
};

const cosmeticCatalog = {
    wizard_hat: { name: 'Wizard Hat', cat: 'hat' },
    cloud_cap: { name: 'Cloud Cap', cat: 'hat' },
    star_crown: { name: 'Star Crown', cat: 'hat' },
    flower_wreath: { name: 'Flower Wreath', cat: 'hat' },
    moon_halo: { name: 'Moon Halo', cat: 'hat' },
    gold_spectacles: { name: 'Gold Spectacles', cat: 'face' },
    bell_necklace: { name: 'Bell Necklace', cat: 'neck' },
    blue_silk_scarf: { name: 'Blue Silk Scarf', cat: 'neck' },
    leaf_collar: { name: 'Leaf Collar', cat: 'neck' },
    tiny_cape: { name: 'Tiny Cape', cat: 'neck' },
    cloud_satchel: { name: 'Cloud Satchel', cat: 'accessory' },
    snowflake_aura: { name: 'Snowflake Aura', cat: 'aura' },
    sparkle_aura: { name: 'Sparkle Aura', cat: 'aura' }
};

const cosmeticAnchors = {
    hat: { x: 50, y: 12, scale: 0.9, rot: 0 },
    face: { x: 50, y: 40, scale: 0.65, rot: 0 },
    neck: { x: 50, y: 64, scale: 0.8, rot: 0 },
    accessory: { x: 74, y: 66, scale: 0.6, rot: 0 },
    aura: { x: 50, y: 50, scale: 1.9, rot: 0 }
};

let dressUpMode = false;
let cosmeticDrag = null;

function currentPet() {
    return currentEgg === 'lintel' ? lintel : prowler;
}

function ownedCosmetics(data) {
    if (!Array.isArray(data.cosmetics)) {
        data.cosmetics = [];
    }
    return data.cosmetics;
}

function currentLook(data) {
    if (!data.cosmeticLayouts) data.cosmeticLayouts = {};
    if (!data.cosmeticLayouts[data.stage]) data.cosmeticLayouts[data.stage] = {};
    return data.cosmeticLayouts[data.stage];
}

function toggleDressUp() {
    const data = currentPet();
    if (data.stage === 'egg' || data.stage === 'cracked_egg') {
        customAlert('🥚 Hatch your creature first, then dress it up!');
        return;
    }
    dressUpMode = !dressUpMode;
    document.getElementById('wardrobe').style.display = dressUpMode ? 'block' : 'none';
    document.getElementById('game-container').classList.toggle('dress-up-active', dressUpMode);
    if (dressUpMode) {
        renderWardrobeGrid();
    }
    updateDisplay();
    saveGame();
}

function toggleEquip(id) {
    const data = currentPet();
    const look = currentLook(data);
    if (look[id]) {
        delete look[id];
    } else {
        // One item per category: unequip anything sharing the slot
        for (const other of Object.keys(look)) {
            if (cosmeticCatalog[other] && cosmeticCatalog[other].cat === cosmeticCatalog[id].cat) {
                delete look[other];
            }
        }
        look[id] = anchorFor(data, cosmeticCatalog[id].cat);
        if (Object.keys(look).length >= 3) {
            award('stylist');
        }
    }
    updateDisplay();
    renderWardrobeGrid();
    saveGame();
}

function renderWardrobeGrid() {
    const grid = document.getElementById('wardrobe-grid');
    grid.innerHTML = '';
    const data = currentPet();
    const owned = ownedCosmetics(data);
    const look = currentLook(data);
    const items = Object.entries(cosmeticCatalog);
    items.sort(([a],[b])=>Number(owned.includes(b))-Number(owned.includes(a)));
    for (const [id, def] of items) {
        const cell = document.createElement('button');
        cell.className = 'wardrobe-item';
        const img = document.createElement('img');
        img.src = `images/cosmetics/${id}.webp`;
        img.alt = '';
        img.draggable = false;
        cell.appendChild(img);
        const label = document.createElement('span');
        if (owned.includes(id)) {
            label.textContent = def.name;
            cell.setAttribute('aria-pressed',String(!!look[id]));
            if (look[id]) {
                cell.classList.add('equipped');
            }
            cell.onclick = () => toggleEquip(id);
        } else {
            cell.classList.add('locked'); cell.disabled=true;
            label.textContent = def.name;
        }
        cell.appendChild(label);
        grid.appendChild(cell);
    }
    document.getElementById('wardrobe-count').textContent = `${owned.length}/${Object.keys(cosmeticCatalog).length} collected`;
}

function applyLayerTransform(el, t) {
    el.style.left = t.x + '%';
    el.style.top = t.y + '%';
    el.style.width = (t.scale * 50) + '%';
    el.style.transform = `translate(-50%, -50%) rotate(${t.rot}deg)`;
}

function renderCosmeticLayers(data) {
    if (cosmeticDrag) return; // don't rebuild layers mid-drag
    const display = document.getElementById('lintel-display');
    display.querySelectorAll('.cosmetic-layer').forEach(el => el.remove());
    const look = (data.cosmeticLayouts || {})[data.stage] || {};
    for (const [id, t] of Object.entries(look)) {
        if (!cosmeticCatalog[id]) continue;
        const img = document.createElement('img');
        img.className = 'cosmetic-layer' + (cosmeticCatalog[id].cat === 'aura' ? ' aura' : '');
        img.src = `images/cosmetics/${id}.webp`;
        img.dataset.itemId = id;
        img.alt = '';
        img.draggable = false;
        applyLayerTransform(img, t);
        display.appendChild(img);
    }
}

function gestureStart() {
    const t = currentLook(currentPet())[cosmeticDrag.id];
    cosmeticDrag.start = {
        t: { ...t },
        pts: [...cosmeticDrag.pointers.values()].map(p => ({ ...p }))
    };
}

function dressLayerEl(id) {
    return document.querySelector(`.cosmetic-layer[data-item-id="${id}"]`);
}

// Find the equipped item under the cursor; prefer the smallest hit-box so
// big transparent auras don't swallow grabs aimed at hats and scarves
function dressItemAt(clientX, clientY) {
    let best = null;
    document.querySelectorAll('.cosmetic-layer').forEach(el => {
        const r = el.getBoundingClientRect();
        if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
            const area = r.width * r.height;
            if (!best || area < best.area) {
                best = { id: el.dataset.itemId, area };
            }
        }
    });
    return best ? best.id : null;
}

function dressPointerDown(e) {
    if (!dressUpMode) return;
    if (!cosmeticDrag) {
        const id = dressItemAt(e.clientX, e.clientY);
        if (!id) return;
        cosmeticDrag = { id, pointers: new Map() };
    }
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* pointer already released */ }
    cosmeticDrag.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gestureStart();
}

function dressPointerMove(e) {
    if (!dressUpMode || !cosmeticDrag || !cosmeticDrag.pointers.has(e.pointerId)) return;
    e.preventDefault();
    cosmeticDrag.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = document.getElementById('lintel-display').getBoundingClientRect();
    const t = currentLook(currentPet())[cosmeticDrag.id];
    if (!t) return;
    const { start } = cosmeticDrag;
    const pts = [...cosmeticDrag.pointers.values()];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    if (pts.length === 1) {
        // One finger / mouse: move
        t.x = clamp(start.t.x + (pts[0].x - start.pts[0].x) / rect.width * 100, -20, 120);
        t.y = clamp(start.t.y + (pts[0].y - start.pts[0].y) / rect.height * 100, -20, 120);
    } else {
        // Two fingers: pinch to scale, twist to rotate, midpoint to move
        const dist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
        const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
        t.scale = clamp(start.t.scale * (dist(pts[0], pts[1]) / (dist(start.pts[0], start.pts[1]) || 1)), 0.2, 2.6);
        t.rot = start.t.rot + (angle(pts[0], pts[1]) - angle(start.pts[0], start.pts[1])) * 180 / Math.PI;
        t.x = clamp(start.t.x + ((pts[0].x + pts[1].x) / 2 - (start.pts[0].x + start.pts[1].x) / 2) / rect.width * 100, -20, 120);
        t.y = clamp(start.t.y + ((pts[0].y + pts[1].y) / 2 - (start.pts[0].y + start.pts[1].y) / 2) / rect.height * 100, -20, 120);
    }
    const el = dressLayerEl(cosmeticDrag.id);
    if (el) applyLayerTransform(el, t);
}

function dressPointerEnd(e) {
    if (!cosmeticDrag) return;
    cosmeticDrag.pointers.delete(e.pointerId);
    if (cosmeticDrag.pointers.size === 0) {
        cosmeticDrag = null;
        saveGame();
    } else {
        gestureStart();
    }
}

function dressWheel(e) {
    if (!dressUpMode) return;
    const id = dressItemAt(e.clientX, e.clientY);
    if (!id) return;
    e.preventDefault();
    const t = currentLook(currentPet())[id];
    if (!t) return;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    if (e.shiftKey) {
        t.rot += e.deltaY > 0 ? 5 : -5;
    } else {
        t.scale = clamp(t.scale * (e.deltaY > 0 ? 0.95 : 1.05), 0.2, 2.6);
    }
    const el = dressLayerEl(id);
    if (el) applyLayerTransform(el, t);
    saveGame();
}

function unlockCosmetic(id, announce = true) {
    const owned = ownedCosmetics(currentPet());
    if (owned.includes(id)) return false;
    owned.push(id);
    if (announce) {
        customAlert(`New cosmetic: ${cosmeticCatalog[id].name}! Check Dress Up.`);
    }
    if (owned.length >= Object.keys(cosmeticCatalog).length) {
        award('full_wardrobe');
    }
    return true;
}

function unlockRandomCosmetic() {
    const owned = ownedCosmetics(currentPet());
    const locked = Object.keys(cosmeticCatalog).filter(id => !owned.includes(id));
    if (locked.length === 0) return;
    unlockCosmetic(locked[Math.floor(Math.random()*locked.length)]);
}
const achievementDefs = {
    first_hatch: { emoji: '🐣', name: 'First Hatch', desc: 'Hatch your first creature' },
    named: { emoji: '✍️', name: 'A True Name', desc: 'Name a creature' },
    both_hatched: { emoji: '🌗', name: 'Sky and Shadow', desc: 'Hatch both Lintel and Prowler' },
    first_adult: { emoji: '👑', name: 'All Grown Up', desc: 'Raise a creature to adulthood' },
    wave_5: { emoji: '🌊', name: 'Cloud Defender', desc: 'Clear wave 5 in an adventure' },
    wave_10: { emoji: '⚔️', name: 'Silver Sentinel', desc: 'Clear wave 10 in an adventure' },
    boss_slayer: { emoji: '💥', name: 'Boss Slayer', desc: 'Defeat a boss' },
    boss_5: { emoji: '🐉', name: 'Legend of the Skies', desc: 'Defeat 5 bosses' },
    score_300: { emoji: '🏅', name: 'Star Harvester', desc: 'Score 300+ in one gathering round' },
    shard_10: { emoji: '💎', name: 'Shard Collector', desc: 'Collect 10 star shards' },
    blissful: { emoji: '💗', name: 'Blissful', desc: 'Reach 100 mood' },
    stylist: { emoji: '🎩', name: 'Stylist', desc: 'Wear 3 cosmetics at once' },
    full_wardrobe: { emoji: '👗', name: 'Full Wardrobe', desc: 'Collect every cosmetic for one creature' }
};
const storyFragments = [
    { id: 'shattering', title: 'The Celestial Shattering', hint: 'Finish a gathering round',
      text: 'Long ago, a star fell from the Celestial Realm and shattered, scattering Heavenly Fragments across the Earth. The veil between realms broke with it — and nothing was ever ordinary again.' },
    { id: 'merging', title: 'The Merging of Realms', hint: 'Raise a creature to adulthood',
      text: 'When the star fell, the barriers between dimensions turned thin as mist. The Fairy Realm, the Demon Realm and hundreds of others merged with the human world. The Merging changed everything.' },
    { id: 'presence', title: 'Presence', hint: 'Clear your first adventure wave',
      text: 'Presence is the fundamental force beneath all existence. It can be trained, grown, and tested — the strong radiate it like heat. Every tower you raise draws upon it.' },
    { id: 'lintels', title: 'Lintels of the Skies', hint: 'Hatch a Lintel',
      text: 'Lintels drift through the skies of the merged world — cloud-like creatures born of holy radiation and city haze. They bend the weather, amplify magic, and carry a gentle healing aura wherever they float.' },
    { id: 'prowlers', title: 'The Prowlers', hint: 'Hatch a Prowler',
      text: 'In Duskkin territory, giant spectral winged felines called Prowlers stand watch. Fiercely loyal guardians, they bond for life with elite Duskkin warriors — and never forget a friend.' },
    { id: 'ashai', title: 'Ashai and the Pendant of Life', hint: 'Place an Ashai tower',
      text: 'Ashai Bennet came to London searching for the truth about her parents. Around her neck hangs Thyia, the Pendant of Life — a Holy Item that weaves shields and light from the energy of all living things.' },
    { id: 'goaden', title: 'Goaden of the Demon’s Legion', hint: 'Place a Goaden tower',
      text: 'Goaden Reeves grew up on the streets and rose to lead the Demon’s Legion — vigilantes turned global music icons. His sword Vega is forged from Stellarian metal, burning with celestial energy.' },
    { id: 'yukon', title: 'Yukon of the Onari', hint: 'Place a Yukon tower',
      text: 'Yukon is an Onari — grey-skinned shapeshifters, custodians of nature. Most Onari take three animal forms, a gift from Yuvan. Yukon alone can become any creature he chooses.' },
    { id: 'whisper', title: 'Whisper and the All-Seeing Eye', hint: 'Place a Whisper tower',
      text: 'Whisper keeps most of his face wrapped up, which is rather unfair when you consider what he can see of yours. His Infernal Item, the All-Seeing Eye, shows him the truth.' },
    { id: 'chill', title: 'Chill, Born of Ice', hint: 'Place a Chill tower',
      text: 'A fairy born of ice, as tall as a human and without a wing in sight. You’d be hard pressed to find anyone warmer. Stand close when the path gets busy and watch the frost spread.' },
    { id: 'guardians', title: 'Fate and the Guardians', hint: 'Defeat a boss',
      text: 'From the fallen star’s essence, the cosmic entity Fate forged the Holy Items and bestowed them upon worthy souls. With them came the Guardians — celestial beings bonded to each item, visible only to their masters… and to beings of significant power.' },
    { id: 'sanctuary', title: 'Sanctuary in the Sky', hint: 'Clear wave 10',
      text: 'Above London, held aloft on clouds, floats the Sanctuary in the Sky. The Church built it as a holy site; these days it is also the city’s most impossible nightclub. Unity, it turns out, has a dance floor.' },
    { id: 'nimbus', title: 'Nimbus, the Cloud Rat', hint: 'Collect 10 star shards',
      text: 'They call him the Cloud Rat. Nimbus is a mutated Lintel who swallows spells whole and drinks in stray magic — proof that even the softest creatures of the sky can grow strange and wonderful.' },
    { id: 'grimoire', title: 'The Silver Cloud Grimoire', hint: 'Complete all 3 daily goals',
      text: 'Deep in the Church’s keeping lies the Silver Cloud Grimoire, said to hold all arcane knowledge. Those who touch it for the first time receive a vision. No two visions are ever the same.' }
];
const dailyGoalDefs = {
    feed: { label: 'Feed your creature 2 times', target: 2 },
    water: { label: 'Give water 2 times', target: 2 },
    pet: { label: 'Pet your creature 3 times', target: 3 },
    gather: { label: 'Finish a gathering round', target: 1 },
    catch: { label: 'Catch 12 items while gathering', target: 12 },
    wave: { label: 'Clear 3 adventure waves', target: 3 },
    mood80: { label: 'Keep mood at 80 or more with a little care', target: 1 }
};
const stageOrder = ['egg', 'cracked_egg', 'baby', 'teen', 'adult'];

function grantStageCosmetics(data, announce = true) {
    const stageIdx = stageOrder.indexOf(data.stage);
    const grants = [];
    if (stageIdx >= 2) grants.push('flower_wreath', 'blue_silk_scarf');
    if (stageIdx >= 3) grants.push('cloud_cap');
    if (stageIdx >= 4) grants.push('star_crown');
    const owned = ownedCosmetics(data);
    let added = 0;
    for (const id of grants) {
        if (!owned.includes(id)) {
            owned.push(id);
            added++;
            if (announce) {
                customAlert(`Growth gift: ${cosmeticCatalog[id].name}!`);
            }
        }
    }
    if (added > 0 && owned.length >= Object.keys(cosmeticCatalog).length) {
        award('full_wardrobe');
    }
    return added;
}
