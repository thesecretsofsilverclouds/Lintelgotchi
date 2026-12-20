// Only static UI markup enters innerHTML. Player names and save contents are text.
const inside = $('inside');
function openSheet(title,markup) {
    $('sheet-title').textContent=title;
    inside.innerHTML=markup;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop=0;
}
listen('dismiss',()=>sheet.close());
sheet.addEventListener('click',e=>{
    if (e.target!==sheet) return;
    const box=sheet.getBoundingClientRect();
    if (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) sheet.close();
});
function nameDialog(first) {
    const pet=currentPet();
    openSheet(first?'Welcome, little one':'A name for your '+species[currentEgg],
        '<form id="name-form"><img id="newborn" alt=""><p id="trait"></p>'+
        '<label for="pet-name">Companion name</label><input id="pet-name" autocomplete="off" maxlength="24">'+
        '<button class="gold" id="name-confirm">'+(first?'Come home':'Save name')+'</button></form>');
    $('newborn').src=$('pet-image').src;
    $('trait').textContent=traits[currentEgg];
    $('pet-name').value=pet.name;
    $('pet-name').placeholder=species[currentEgg];
    if (!first || matchMedia('(pointer:fine)').matches) $('pet-name').select();
    $('name-form').onsubmit=e=>{
        e.preventDefault();
        pet.name=$('pet-name').value.trim();
        if (pet.name) award('named');
        sheet.close();
        finishCare(first?'Tap for a cuddle. A little fruit would be lovely, too.':petName()+' looks up at the sound of that.','♥');
    };
}
listen('rename',()=>nameDialog(false));
function showRewardScreen(title,lines) {
    openSheet(title,'<div class="reward-list"></div><button class="gold" id="home-again">Back to the rooftop</button>');
    for (const text of [...lines,...pendingRewards.splice(0),growthMessage].filter(Boolean)) {
        const p=document.createElement('p');
        p.textContent=text;
        inside.querySelector('.reward-list').append(p);
    }
    growthMessage='';
    playSound('present-sound');
    listen('home-again',()=>sheet.close());
    say(currentEgg==='lintel'?'A very proud puff of cloud.':'A little victory lap round the cushion.');
}
listen('boost',()=>{
    const count=resources.rareItem;
    openSheet('Star shards','<img class="shard" src="images/art/level_boost_icon_v2.webp" alt="">'+
        '<p>Spend one shard to give your companion '+(isHappy()?50:40)+' XP. Find shards in Gather, Adventure or by completing daily wishes.</p>'+
        '<button class="gold" id="use-shard">'+(count?'Use 1 of '+count+' shards':'See daily wishes')+'</button>');
    listen('use-shard',()=>{
        if (!resources.rareItem) return journal();
        sheet.close();
        resources.rareItem--;
        const xp = gainExp(40);
        playSound('present-sound');
        finishCare('A burst of starlight!  +'+xp+' XP');
    });
});
function journal(tab='Wishes') {
    ensureDaily();
    openSheet('Rooftop journal','<div class="tabs"></div><div id="pages"></div>');
    const pages=$('pages');
    for (const title of ['Wishes','Milestones','Stories']) {
        const btn=document.createElement('button');
        btn.textContent=title;
        btn.setAttribute('aria-pressed',String(tab===title));
        btn.onclick=()=>journal(title);
        inside.querySelector('.tabs').append(btn);
    }
    const row=(title,body,done)=>{
        const item=document.createElement('article');
        item.classList.toggle('collected',done);
        const heading=document.createElement('strong');
        heading.textContent=(done?'✦  ':'◇  ')+title;
        const text=document.createElement('p');
        text.textContent=body;
        item.append(heading,text);
        pages.append(item);
    };
    if (tab==='Wishes') {
        pages.innerHTML='<p>Earn one star shard for each daily wish. Both pets can help. Finish all three for '+
            (meta.fragments.includes('grimoire')?'two bonus shards.':'a page of the Grimoire.')+'</p>';
        for (const g of meta.daily.goals) {
            const def=dailyGoalDefs[g.id];
            row(def.label,g.done?'Complete · Reward saved':g.progress+' / '+def.target,g.done);
        }
        const progress=document.createElement('p');
        progress.textContent='Best score '+meta.stats.bestScore+'   ·   Best wave '+meta.stats.bestWave+'   ·   Bosses '+meta.stats.bossKills;
        pages.append(progress);
    } else if (tab==='Milestones') {
        for (const [id,item] of Object.entries(achievementDefs)) row(item.name,item.desc,meta.achievements.includes(id));
    } else {
        for (const s of storyFragments) {
            const unlocked=meta.fragments.includes(s.id);
            row(s.title,unlocked?s.text:s.hint,unlocked);
        }
    }
}
listen('journal',()=>journal());
listen('help',()=>{
    openSheet('Life above London',
        '<article><strong>Make a friend</strong><p>Choose an egg, then tap the shell to warm it. Use Switch to visit the other companion whenever you like. Tap a name to change it.</p></article>'+
        '<article><strong>Care and play</strong><p>Feed, give water or tap for a cuddle. In Play, tap five lights to lift mood. The first round each minute also earns XP and uses a little energy.</p></article>'+
        '<article><strong>Growing up</strong><p>At 70 mood, earn 25% more XP. Each level gives food and water. Teens get a wider basket and adults protect more health in Adventure. Shards give extra XP.</p></article>'+
        '<article><strong>Venture out</strong><p>Catch stars for food and drops for water in Gather. In Adventure, place heroes beside the path to guard your pet. Come home between waves for supplies.</p></article>'+
        '<article><strong>Come back when you like</strong><p>Leave for an hour and your friend may have a present for you. Adults can bring back star shards. Both pets stay safe while you’re away. Use the cloud button to take a backup with you.</p></article>');
});
function backupDialog() {
    openSheet('Save and restore','<p id="save-state"></p><label for="code">Your save code</label>'+
        '<textarea id="code" spellcheck="false" rows="3"></textarea><div class="actions">'+
        '<button class="utility" id="copy-code">Copy save</button><button class="gold" id="restore">Restore code</button></div>'+
        '<p id="save-note" role="status">To bring a pet here, replace the text above with a previous save code.</p>');
    $('save-state').textContent=storageProblem || 'Progress saves automatically in this browser. Keep a copy before changing devices or clearing site data.';
    $('code').value=exportSaveCode();
    listen('copy-code',async()=>{
        $('code').value=exportSaveCode();
        $('code').select();
        try {
            await navigator.clipboard.writeText($('code').value);
            $('save-note').textContent='Save code copied.';
        } catch { $('save-note').textContent='Copy the selected text and keep it somewhere safe.'; }
    });
    listen('restore',()=>{
        let imported;
        try { imported=decodeSaveCode($('code').value); }
        catch { $('save-note').textContent='That code looks incomplete. Your pets are safe. Try pasting the whole code.'; return; }
        openSheet('Replace this save?','<p id="restoring"></p><p>This replaces both companions, supplies and your journal in this browser.</p>'+
            '<div class="actions"><button class="utility" id="cancel">Cancel</button><button class="gold" id="confirm">Restore</button></div>');
        const candidate=imported[imported.currentEgg];
        $('restoring').textContent=(candidate.name||species[imported.currentEgg])+'  ·  Level '+candidate.level;
        listen('cancel',backupDialog);
        listen('confirm',()=>{
            const previous={lintel,prowler,currentEgg,resources,meta,gatherCount,musicEnabled};
            setState(imported); ensureDaily(); catchUp();
            if (!writeSave(snapshot(),true)) {
                setState(previous);
                backupDialog();
                return;
            }
            sheet.close();
            if (dressUpMode) toggleDressUp();
            playing=false; clearTimeout(hatchTimer);
            syncSound(); visit(currentEgg,true);
            customAlert('Save restored');
        });
    });
}
listen('save',backupDialog);
