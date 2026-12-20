const species = {lintel:'Lintel', prowler:'Prowler'};
const petName = () => currentPet().name || species[currentEgg];
const isHappy = () => currentPet().mood >= 70;
const stages = {baby:'Baby',teen:'Teen',adult:'Adult'};
const growthXP = {baby:160,teen:380};
const nextStage = {baby:'teen', teen:'adult'};
const traits = {
    lintel:'Lintels lose mood more slowly and get 5 extra points from food or water.',
    prowler:'Prowlers earn 15% more points in Gather. Watch those wings!'
};
function anchorFor(pet,category) {
    const t = {...cosmeticAnchors[category]};
    const bigCat = pet===prowler && pet.stage!=='baby';
    const y = pet===lintel ? {baby:[26,53,71],teen:[18,48,67],adult:[15,42,65]} :
        {baby:[22,41,59],teen:[21,31,46],adult:[20,31,46]};
    const i = ['hat','face','neck'].indexOf(category);
    if (i>=0) {
        t.y = y[pet.stage][i];
        if (bigCat) Object.assign(t,{x:pet.stage==='adult'?25:31,scale:[0.6,0.41,0.52][i],rot:-8});
        if (pet.stage==='baby' && category==='neck') t.scale=.69;
    }
    return t;
}

function award(id) {
    if (meta.achievements.includes(id)) return;
    meta.achievements.push(id);
    customAlert('✦  '+achievementDefs[id].name);
}
function unlockFragment(id) {
    if (meta.fragments.includes(id) || !storyFragments.some(s=>s.id===id)) return;
    meta.fragments.push(id);
}
function ensureDaily() {
    const date = new Date().toISOString().slice(0,10);
    if (meta.daily?.date === date) return;
    // One care goal, one outing and one free choice. Shared by both companions.
    const day = Math.floor(Date.now()/86400000);
    const ids = [['feed','water','pet'][day%3],['wave','gather','catch'][Math.floor(day/3)%3],day%2 && day%3!==2?'pet':'mood80'];
    meta.daily = {date, goals:ids.map(id=>({id,progress:0,done:false}))};
}
function bumpDaily(type,amount=1) {
    ensureDaily();
    const goal = meta.daily.goals.find(g=>g.id===type && !g.done);
    if (!goal) return;
    const target = dailyGoalDefs[type].target;
    goal.progress = Math.min(target,goal.progress+amount);
    if (goal.progress !== target) return;
    goal.done = true;
    earnShards(1);
    let message = 'Daily wish fulfilled  ·  +1 star shard';
    if (meta.daily.goals.every(g=>g.done)) {
        if (meta.fragments.includes('grimoire')) {
            earnShards(2);
            message = 'All wishes fulfilled  ·  +3 star shards';
        } else {
            unlockFragment('grimoire');
            message = 'All wishes fulfilled  ·  Grimoire unlocked';
        }
    }
    customAlert(message);
}
function earnShards(count) {
    if (!count) return;
    resources.rareItem+=count;
    meta.stats.shards+=count;
    if (meta.stats.shards>=10) {
        award('shard_10');
        unlockFragment('nimbus');
    }
}
function addMood(amount) {
    const pet = currentPet();
    pet.mood = clamp(pet.mood+amount);
    if (amount>0) {
        if (pet.mood>=80) bumpDaily('mood80');
        if (pet.mood>=100) award('blissful');
    }
}
function gainExp(amount) {
    const pet = currentPet();
    if (!hatched(pet) || amount<=0) return 0;
    const earned = Math.round(amount*(isHappy()?1.25:1));
    pet.exp += earned;
    while (pet.exp >= pet.maxExp) {
        pet.exp -= pet.maxExp;
        pet.level++;
        pet.maxExp = Math.min(500,Math.round(pet.maxExp*1.25));
        resources.food++; resources.water++;
        customAlert('Level '+pet.level+'  ·  +1 food and water');
    }
    // Preserve the old percentage, even for pets saved with a different growth target.
    let remaining = earned;
    while (pet.stage !== 'adult' && remaining>0) {
        const cost = growthXP[pet.stage];
        const needed = cost*(1-pet.growthProgress/pet.growthNeeded);
        if (remaining+1e-7 < needed) {
            pet.growthProgress += remaining*pet.growthNeeded/cost;
            break;
        }
        remaining -= needed;
        pet.stage = nextStage[pet.stage];
        pet.growthProgress = 0;
        if (pet.stage==='adult') {
            award('first_adult');
            unlockFragment('merging');
        }
        const gift = pet.stage==='adult'?'Star Crown':'Cloud Cap';
        grantStageCosmetics(pet,false);
        announceGrowth(petName()+' grew into a '+stages[pet.stage].toLowerCase()+'!  ·  '+gift+' unlocked');
    }
    return earned;
}
