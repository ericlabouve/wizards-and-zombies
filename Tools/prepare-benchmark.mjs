import {readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {execFileSync as run} from 'node:child_process'
const read=p=>readFileSync(p,'utf8')
const source=read('Web/bridge.cpp').replace('"../Source','"../Source')+`
extern "C" void finishCareerRun(){
    game.grantXP(200);
    for(int i=0;i<game.localPlayers;++i)game.unlock(9,i);
    game.over=true;
    snapshot();
}
extern "C" void loseCourt(){
    if(game.map!=4)return;
    for(int i=0;i<game.localPlayers;i++){
        game.player(i).invulnerable=0;
        game.wound(i,game.party[i].p,10000);
    }
    snapshot();
}
extern "C" void visitBreach(int index){
    if(!game.entryActive(index))return;
    const auto& site=game.entry(index);
    game.party[0].p=game.entryPoint(site,2.5f,0);
    game.party[0].dir=site.inward*-1;
    for(auto& enemy:game.dead)enemy={};
    game.living=0;game.pending=9;game.spawn=120;game.invulnerable=120;
    for(int i=1;i<4;++i)game.party[i].attack=120;
    game.wardTarget=0;game.wardWork=0;game.entryWards[index]={};snapshot();
}
extern "C" void approachBreach(int index){
    game.spawnAtEntry(index,0,1,.04f);snapshot();
}
extern "C" void visitGuide(){
    if(game.adventure)return;
    game.opened=31;game.rebuildMap();game.buyDelay=0;game.invulnerable=10000;
    game.pending=8;game.spawn=180;
    for(auto& e:game.dead)e={};game.living=0;
    const V position=game.centaur.parked;
    game.party[0].p=position+game.centaur.dir*1.32f;
    game.party[0].dir=game.centaur.dir*-1;
    snapshot();
}
extern "C" void rideCrest(){
    if(game.map!=4||!game.mounted(0))return;
    game.party[0].p={0,11};game.centaur.dir={0,-1};
    game.orrery={};game.orrery.serial=1;game.orrery.speed=8;
    game.orrery.time=37.f/8-.31f;
    snapshot();
}
extern "C" void practiceRide(){
    if(game.adventure||!game.centaur.riding)return;
    game.party[0].p={0,2};game.centaur.dir={0,-1};game.buyDelay=0;
    snapshot();
}
extern "C" void meadowWaypoint(int location){
    if(!game.meadowActive)return;
    auto& wizard=game.party[0];
    if(location==0){
        constexpr V entries[]={{-13,8.3f},{-11,-5},{4,-12},{13,5}};
        wizard.p=entries[game.meadowStage];wizard.dir=(meadowSpawns[game.meadowStage][0]-wizard.p).unit();
    }else if(location==1&&game.meadowStage<3){
        const auto& gap=game.arena().seals[game.meadowStage].holes[0];
        constexpr V inward[]={{0,-1},{1,0},{0,1}};
        wizard.dir=inward[game.meadowStage];wizard.p=V{gap.x,gap.z}-wizard.dir*1.45f;
    }else if(location==2){
        wizard.p=meadowEntrance+V{0,-1.6f};wizard.dir={0,1};
    }else if(location==3){
        wizard.p=meadowStart;wizard.dir={0,-1};
    }
    snapshot();
}
extern "C" int aimMeadowEnemy(){
    if(!game.meadowActive)return -1;
    auto& wizard=game.party[0];
    int nearest=-1;float distance=100;
    for(int i=0;i<MaxDead;i++){
        const auto& e=game.dead[i];if(e.hp<=0||!game.clear(wizard.p,e.p))continue;
        const float d=(e.p-wizard.p).length();
        if(d<distance){nearest=i;distance=d;}
    }
    if(nearest>=0)wizard.dir=(game.dead[nearest].p-wizard.p).unit();
    snapshot();return nearest;
}
extern "C" void caveTrial(int phase){
    if(!game.adventure)return;
    if(phase==0)game.enterDungeon();
    if(phase==1){
        game.mirrorActive=0;game.dragonPhase(3,1);game.damageDragon(1e5f,true);
    }
    if(phase==2){
        game.opened=31;game.rebuildMap();
        game.party[0].p={-6,9};game.party[1].p={-6,-9};
    }
    snapshot();
}
extern "C" void tribunal(){
    if(!game.adventure)return;
    if(game.meadowActive)game.enterDungeon();
    game.opened=31;game.rebuildMap();game.enterChapter(5);
    game.living=game.pending=0;game.awaitingRoom=false;game.clueGiven=true;game.buyDelay=0;
    for(auto& e:game.dead)e={};
    auto& wizard=game.party[0];wizard.p=game.dragon.p+V{0,-3.8f};wizard.dir={0,1};wizard.shield=1500;wizard.shieldTime=180;
    game.learned=1023;game.invulnerable=10000;snapshot();
}
extern "C" void adventureCrowd(){
    if(!game.adventure)return;
    game.living=0;
    for(auto& e:game.dead)e={};
    for(int z=4;z<23&&game.living<MaxDead;z+=2)for(int x=9;x<23&&game.living<MaxDead;x+=2){
        V p={float(x),float(z)};
        if(!game.clear(p,p,.45f))continue;
        game.addDead(p,game.living%3==0?3:game.living%3==1?4:0);
    }
    for(auto& e:game.dead)if(e.hp>0)e.hp=e.maxHp=9000;
    game.dragon.maxHp=game.dragon.hp=99999;game.invulnerable=10000;snapshot();
}
// Stage the actual Orrery simulation in the clear north court. No fixture
// or privileged controls are linked into a release or an online room.
extern "C" void visitCourt(int round,int state,float phase){
    if(game.map!=4||round<1||round>5)return;
    game.crossing={};game.crossing.depth=round==1?0:round<4?1:2;
    if(state>=200){game.crossing.revolutions=1;state-=200;}
    game.opened=63;game.rebuildMap();
    game.invulnerable=600;game.spawn=600;game.pending=18;game.living=0;
    for(auto& e:game.dead)e={};
    game.nacre={};game.pause=0;game.ink={};game.newt={};game.placeDragon(round,5);
    for(auto& ride:game.manta)ride={};
    for(int i=0;i<game.partySize();i++){
        auto& a=game.party[i];a.attack=i<game.localPlayers?0:600;
        a.p={float(i==1?2:i==2?-3:i==3?3:0),-8.5f};
        a.dir={0,-1};
    }
    if(state==4||state==104){game.court.serial=state==104?1:0;game.windCourtAttack();}
    else if(state==7||state==9){game.dragonPhase(3,1);game.damageDragon(1000000,true);}
    else if(state==2)game.wakeDragon();
    else game.dragonPhase(state,state==11?2.15f:state==12?3.f:1.65f);
    if(state==8)game.dragon.hp=0;
    game.dragon.phase=phase;game.dragon.elapsed=phase*game.dragon.duration;
    game.orrery={};game.orrery.time=-8;game.orrery.speed=8;game.orrery.serial=1;
    snapshot();
}
extern "C" void visitDescent(int which,float t){
    if(which==7||which==8){
        visitDescent(which==7?3:5,1);
        game.crossing.revolutions=1;
        if(which==7){
            game.openDepth(game.Heal);
            game.crossing.left=game.HealDuration*(1.f-t);
        }
        snapshot();return;
    }
    if(which==5){
        visitDescent(3,1);
        game.wave+=2;game.living=game.pending=0;game.pause=.1f;
        for(int i=0;i<game.localPlayers;i++)game.restoreProgress(Night::totalXPForLevel(19),128,i);
        for(int i=0;i<game.partySize();i++)game.party[i].p={float(i*2),6};
        snapshot();return;
    }
    if(which==6){
        if(game.dragon.round==6&&game.dragonTarget()){
            game.damageDragon(1.e7f,true);
            snapshot();
        }
        return;
    }
    if(which==4){
        visitDescent(3,1);
        game.wave+=2;game.pending=0;game.nacre.serial=1;
        game.openDepth(4);
        game.crossing.left=game.RewindDuration*(1.f-t);
        if(t>=1.f)game.arriveBelow();
        snapshot();return;
    }
    if(which==3){
        const auto discoveries=game.nacre;
        visitCourt(5,8,0);game.wave=13;
        game.nacre=discoveries;
        game.openDepth(3);
        game.crossing.left=game.FallDuration*(1.f-t);
        if(t>=1.f)game.arriveBelow();
        snapshot();return;
    }
    if(which<1||which>2)return;
    visitCourt(which==1?1:3,3,0);
    game.damageDragon(1000000,true);
    game.advanceDragon(game.dragon.duration);
    game.crossing.left=game.FallDuration*(1.f-t);
    snapshot();
}
extern "C" void visitTerrace(float x,float z){
    if(game.crossing.depth!=3)visitCourt(1,0,0);
    for(int i=0;i<game.partySize();i++)game.party[i].p={x+i,z};
    snapshot();
}
extern "C" void visitNacre(float t){
    visitCourt(1,0,0);
    game.wave=2;game.opened=0;game.rebuildMap();game.placeDragon(1,5);
    game.pause=9;game.pending=0;game.nacre={};
    for(int i=0;i<game.partySize();i++)game.party[i].p={float(i==1?-3:i==2?3:0),9};
    game.callNacre();game.nacre.introduction=game.Passage-t;game.nacre.flight=t;
    snapshot();
}
extern "C" void visitPearl(int i){
    if(i<0||i>6||!game.nacre.serial)return;
    game.opened=63;game.rebuildMap();
    game.party[i%game.localPlayers].p=game.Pearls[i];
    snapshot();
}
extern "C" void visitPassage(){
    visitCourt(1,0,0);
    game.dragon.state=8;game.nacre.serial=1;game.nacre.flight=17;
    game.nacre.mask=127;game.nacre.chorus=1;
    for(int i=0;i<game.localPlayers;i++){
        game.party[i].p={float(i),18};game.party[i].dir={0,1};
        game.manta[i]={};
    }
    snapshot();
}
extern "C" void visitRegent(){
    visitCourt(1,0,0);
    game.opened=0;game.rebuildMap();game.placeDragon(1,5);
    game.wave=4;game.pending=26;game.ink={};
    game.party[0].p={0,9};
    for(int i=1;i<game.partySize();i++)game.party[i].p={float(4-i*2),12};
    game.addDead({0,2},2);game.ink.cooldown=0;
    game.addDead({-2,3},0);game.addDead({3,2},1);
    game.tickRegent(.01f);
    snapshot();
}
extern "C" void visitNewt(int phase,float progress,int dial){
    visitCourt(5,8,0);game.wave=12;
    game.orrery.time=-16;
    for(int i=0;i<game.partySize();i++){
        game.party[i].p={i?(i==1?-5.f:i==2?5.f:7.f):0,dial?2.f:7.f};
        game.party[i].hp=game.party[i].maxHp;
        game.player(i).invulnerable=60;
    }
    game.wakeNewt();
    int stop=phase==7?4:phase;
    for(int i=0;i<840&&game.newt.phase!=stop;i++)game.tickNewt(1.f/60);
    if(phase>=2)for(int i=0;i<game.partySize();i++)game.party[i].p.z+=6;
    if(phase==7&&game.newt.slot)game.damage(game.dead[game.newt.slot-1],999999,true);
    game.newt.elapsed=progress*game.newtSeconds();
    snapshot();
}
extern "C" void visitCoffer(int useKey){
    visitCourt(1,0,0);
    game.opened=0;game.rebuildMap();game.placeDragon(1,5);
    game.party[0].p={3.15f,6.95f};
    for(int i=1;i<game.partySize();i++)game.party[i].p={float(-2-i),10};
    game.ivoryKeys[0]=useKey;game.mana=useKey?0:400;game.buyDelay=0;
    snapshot();
}
extern "C" void visitBreaker(int shore){
    if(game.map!=4||shore<0||shore>3)return;
    visitCourt(1,0,0);
    game.crossing.depth=shore;
    game.opened=63;game.rebuildMap();
    game.orrery.serial=1;game.orrery.speed=10;
    game.orrery.time=(game.tideExtent()+9.f)/10-2.1f;
    for(int i=0;i<game.partySize();i++)game.party[i].p=Simulation::OpeningPlaces[i];
    snapshot();
}
extern "C" void visitSurf(){
    visitCourt(3,1,0);
    game.opened=31;game.rebuildMap();
    game.placeDragon(3,5);
    game.orrery={};game.orrery.time=4.08f;game.orrery.speed=8;game.orrery.serial=1;
    for(int i=0;i<game.partySize();i++){
        game.party[i].p={float(i*3),9};
        if(i<game.localPlayers){
            game.player(i).jumpHeight=.1f;
            game.player(i).jumpVelocity=5.5f;
        }
    }
    snapshot();
}
extern "C" void openDragonRoom(int all){
    game.opened|=all?((1<<game.arena().roomCount)-1):(1<<game.dragon.room);
    game.rebuildMap();game.invulnerable=10000;
    game.learned=1023;game.pending=30;game.spawn=180;
    for(auto& ally:game.party)ally.attack=180;
    snapshot();
}
extern "C" void watchDragon(float dist){
    const auto& d=game.dragon;
    V bearings[]={{0,1},{1,0},{-1,0},{0,-1},{.707f,.707f},{-.707f,.707f},{.707f,-.707f},{-.707f,-.707f}};
    for(;dist>=1.5f;dist-=.5f)for(V bearing:bearings){
        V p=d.p+bearing*dist;
        if(!game.inBounds(p)||!game.accessible(p)||!game.clear(p,p,.41f)||!game.clear(p,d.p,.02f))continue;
        game.party[0].p=p;game.party[0].dir=bearing*-1.f;
        snapshot();return;
    }
    snapshot();
}
extern "C" void defeatGuardian(){
    game.eventCount=0;
    game.damageDragon(100000,true);snapshot();
}
extern "C" void endDragonWave(){
    for(auto& e:game.dead)e={};
    game.living=game.pending=0;game.pause=.1f;snapshot();
}
extern "C" void dragonCrowd(){
    game.living=0;for(auto& e:game.dead)e={};
    auto& d=game.dragon;game.wave=15;
    for(int iz=-3;iz<11&&game.living<MaxDead;iz++)for(int ix=-5;ix<6&&game.living<MaxDead;ix++){
        V p=d.lair+V{float(ix)*1.27f,float(iz)*1.16f};
        if(!game.inBounds(p)||!game.clear(p,p,.46f)||(p-d.p).length()<1.7f)continue;
        game.addDead(p,game.living%3);
    }
    for(auto& e:game.dead)if(e.hp>0)e.maxHp=e.hp=10000;
    game.party[0].hp=100;game.invulnerable=10000;snapshot();
}
extern "C" void coopTrial(int phase){
    if(phase==1)game.wound(0,{},1000);
    else{
        game.opened=31;game.rebuildMap();game.pending=8;game.spawn=180;
        game.living=0;for(auto& e:game.dead)e={};
        game.party[0].hp=game.party[1].hp=100;
        game.party[0].p={1,9};game.party[1].p={-1,9};
        if(phase==3){
            game.party[0].p={-22,22};game.party[1].p={22,-22};
        }
        if(phase==0){
            for(int i=-1;i<=1;i+=2){
                auto& e=*game.addDead({float(i)*2.5f,3.8f},0);
                e.stun=100;e.hp=e.maxHp=500;
            }
        }
    }
    snapshot();
}
extern "C" void visitLairDoor(){
    const auto& gate=game.arena().seals[game.dragon.room];
    const auto& door=gate.holes[0];
    game.opened=1<<door.from;game.rebuildMap();
    game.invulnerable=120;game.spawn=120;game.pending=8;game.living=0;
    for(auto& e:game.dead)e={};
    const V facing=door.vertical?V{1,0}:V{0,-1};
    game.party[0].p=V{door.x,door.z}-facing*5.f;
    game.party[0].dir=facing;
    game.clearShardPiles();
    game.dropShards(game.party[0].p+facing*2.8f,5);
    game.mana=gate.cost;game.castMana=game.maxMana;snapshot();
}
extern "C" void testOrbCollection(int need){
    if(game.shardPileCount)game.party[0].p=game.shardPiles[0].p;
    game.castMana=game.maxMana-need;
    game.collectShards();snapshot();
}
extern "C" int atGate(){
    game.mana=1000;
    for(int row=0;row<5;row++)for(int i=0;i<game.arena().seals[row].count;i++){
        const auto& door=game.arena().seals[row].holes[i];
        if(door.from>=0)continue;
        V delta=door.vertical?V{1.25f,0}:V{0,1.25f};
        for(int side=-1;side<=1;side+=2){
            game.party[0].p=V{door.x,door.z}+delta*float(side);
            if(!game.accessible(game.party[0].p)||!game.clear(game.party[0].p,game.party[0].p,.41f))continue;
            if(game.nearby()==row+1){snapshot();return row;}
        }
    }
    return -1;
}
extern "C" void courtLoot(){
    if(game.map!=4)return;
    game.clearShardPiles();
    for(int i=0;i<15;++i){
        V p={float(i%5-2)*1.71f,5.2f-2.f*float(i/5)};
        if(game.clear(p,p,.55f))game.dropShards(p,i%2?4:5);
    }
    snapshot();
}
extern "C" void horde(int chapter){
    // Benchmark only. Pit a live guardian against the usual 44-enemy
    // stress fixture, including the last fight that normally runs alone.
    if(game.map==4&&chapter>=5&&chapter<=10){
        const int round=chapter-4;
        if(round==6){
            visitDescent(3,1);game.placeDragon(6,5);
        }else visitCourt(round,3,0);
        for(int i=0;i<game.partySize();i++)game.party[i].p={float(i*2),9};
        game.dragon.p=game.dragon.lair={0,-2.5f};
        game.dragon.hp=game.dragon.maxHp=1000000;
        game.dragonPhase(3,.21f);
        game.orrery.time=-20;
    }else if(game.map==4&&chapter>=1&&chapter<=4){
        visitCourt(chapter==1?1:chapter==2?3:5,chapter==4?8:0,0);
        game.crossing.depth=chapter-1;
        for(int i=0;i<game.partySize();i++)game.party[i].p={float(i*2),9};
    }
    game.opened=(1<<game.arena().roomCount)-1;game.rebuildMap();game.wave=15;game.pending=90;
    game.restoreProgress(1890,896);game.learned=1023;game.mana=1500;
    for(auto& e:game.dead)e={};
    game.living=0;
    for(int i=0;game.living<MaxDead && i<220;i++){
        V p={float(i%9-4)*1.24f,4.0f-float(i/9)*1.14f};
        if(!game.clear(p,p,.44f))continue;
        game.addDead(p,i%3);
    }
    for(auto& e:game.dead)e.hp=e.maxHp=9000;
    game.party[0].hp=100;game.invulnerable=10000;snapshot();
}
`
writeFileSync('.web-build/late.cpp',source)
run('/opt/homebrew/opt/llvm/bin/clang++',['-std=c++17','--target=wasm32','-ffreestanding','-fno-exceptions','-fno-rtti','-O3','-c','.web-build/late.cpp','-o','.web-build/late.o'])
run('node_modules/@oven/zig-darwin-arm64/zig',['wasm-ld','-z','stack-size=262144','--no-entry','--export=onlineParty','--export=onlineInput','--export=onlineTick','--export=canLean','--export=beginRun','--export=invoke','--export=godLevel','--export=beginCreation','--export=creationStep','--export=trainingRoom','--export=configureParty','--export=restoreSecondProgress','--export=secondInput','--export=setSharedCamera','--export=restoreProgress','--export=levelForXP','--export=startingXP','--export=startingCapacity','--export=primaryMultiplier','--export=playerXP','--export=spellManaCost','--export=advance','--export=loseCourt','--export=finishCareerRun','--export=visitBreach','--export=approachBreach','--export=visitGuide','--export=practiceRide','--export=rideCrest','--export=courtLoot','--export=horde','--export=coopTrial','--export=visitLairDoor','--export=testOrbCollection','--export=atGate','--export=meadowWaypoint','--export=aimMeadowEnemy','--export=visitCourt','--export=visitDescent','--export=visitTerrace','--export=visitSurf','--export=visitBreaker','--export=visitCoffer','--export=visitNewt','--export=visitRegent','--export=visitNacre','--export=visitPassage','--export=visitPearl','--export=openDragonRoom','--export=watchDragon','--export=defeatGuardian','--export=endDragonWave','--export=caveTrial','--export=tribunal','--export=adventureCrowd','--export=dragonCrowd','--export-memory','.web-build/late.o','-o','.web-build/late.wasm'])
const js=await build({stdin:{contents:read('Web/game.js')+`\nwindow.careerProbe=()=>[
      {level:data[1960],xp:core.playerXP(0),learned:data[5],maxMana:data[1964]},
      {level:data[2432],xp:core.playerXP(1),learned:data[2405],maxMana:data[2436]}
    ].slice(0,localPlayers);
    window.skipToSummit=()=>{core.finishCareerRun();startPursuit()};
    window.emberProbe=()=>flight?.trial;
    window.finishCareerRun=()=>core.finishCareerRun();
    window.loseCourt=()=>core.loseCourt()
    window.lastStand=()=>{
      const {frames,show}=watch.ending(data)
      const final=frames.length&&show(frames.length-1)
      return {samples:frames.length,down:final?Array.from({length:data[2438]},(_,i)=>final[36+i*16]<=0):[]}
    }
    window.equipCycleTestSpells=()=>{core.restoreProgress(200,128)};
    window.visitBreach=(index=0)=>{core.visitBreach(index);yaw=Math.atan2(data[34],-data[35]);pitch=.01;noticeTime=0};
    window.approachBreach=(index=0)=>core.approachBreach(index);
    window.breachState=(index=0)=>({site:data[2049],progress:data[2050],hp:data[2062+8*index],phase:data[2200],lift:data[2202],time:data[10],screen});
    window.visitGuide=()=>{core.visitGuide();yaw=Math.atan2(-data[1974],data[1975]);pitch=-.18};
    window.rideCrest=()=>{core.rideCrest();yaw=0;pitch=-.12};
    window.practiceRide=()=>{core.practiceRide();yaw=0;pitch=-.12};
    window.rideState=()=>({state:Array.from(data?.slice(1970,1978)||[]),visible:centaur?.root.visible,
      height:actors[0]?.root.position.y,eye:camera?.position.y,
      knee:actors[0]?.root.children[0].skeleton.getBoneByName('shin1').rotation.x,
      foreleg:centaur?.root.children[0].skeleton.getBoneByName('lowerFL').rotation.x});
    window.observeFlight=()=>flight?.race;
    window.flightProbe=()=>({stage:flight?.stage,phase:flight?.race.phase,time:flight?.race.time,reason:flight?.race.reason,
      cleared:progress.cleared,screen,party:flight?.race.players});
    window.flightTrial=step=>{
      const r=flight.race
      if(step==='close'){r.time=149.9;r.gap=.001;r.players.forEach(p=>p.speed=46)}
      if(step==='lose')r.time=149.99
      if(step==='win')r.target.hp=0
      if(step==='skip')flight.skip()
      if(step==='hit')r.target.hp=1
    };
    window.jumpView=()=>({height:data[7],body:actors[0].root.position.y,eye:camera.position.y});
    window.handPreviewFrame=()=>renderer?.info.render.frame;
    window.drownedWardrobe=()=>actors.slice(4).flatMap(a=>{
      if(!a?.root.visible)return []
      const body=a.root.children[0]
      const uniforms=renderer.properties.get(body.material).uniforms
      if(!uniforms)return []
      return [uniforms.brineWater?.value.x??-1]
    });
    window.inspectGame=()=>({screen,firstPerson,fov:camera?.fov,illustratedHands,handsReady:data?.[1846],fps,spell,laptopSpell,pad,yaw,pitch,resolution,asterScale:aster?.root.scale.x,adventure:Array.from(data||[]).slice(1868,1880),dragon:Array.from(data||[]).slice(1850,1865),renderWidth:canvas.width,renderHeight:canvas.height,state:Array.from(data||[]).slice(0,48),draws:renderer?.info.render.calls,tri:renderer?.info.render.triangles});window.courtLoot=()=>core.courtLoot();window.siege=(zone=-1)=>{core.horde(zone+1);noticeTime=0};window.atGate=()=>core.atGate();
    window.meadowProbe=()=>({active:!!data[1980],stage:data[1981],opened:data[1982],started:!!data[1983],remaining:data[1984],
      nearby:data[25],partyHP:[data[36],data[52],data[68],data[84]],position:[data[32],data[33]],shards:data[2],level:data[1960],learned:data[5]});
    window.meadowWaypoint=where=>{const key=['fight','gate','entrance','camp'].indexOf(where);if(key<0)throw Error('Unknown meadow waypoint');
      core.meadowWaypoint(key);yaw=Math.atan2(data[34],-data[35]);pitch=-.08;noticeTime=0;};
    window.aimMeadowEnemy=()=>{const target=core.aimMeadowEnemy();
      if(target>=0){yaw=Math.atan2(data[34],-data[35]);pitch=-.08}return target;};
    window.caveTrial=phase=>{core.caveTrial(phase);noticeTime=0};
    window.lookDown=()=>{pitch=-.72};
    window.caveProbe=()=>({ready:!meadowScene&&screen==='play',height:camera.position.y,
      clips:(scene?.children||[]).filter(m=>m.isInstancedMesh&&m.material?.clippingPlanes?.length).map(m=>m.material.clippingPlanes.length)});
    window.tribunal=()=>{core.tribunal();yaw=Math.PI;pitch=.025;noticeTime=0};window.adventureCrowd=()=>core.adventureCrowd();
    window.visitStrand=(x=0,z=9,a=0,tilt=.04)=>{core.visitDescent(3,1);core.visitTerrace(x,z);yaw=a;pitch=tilt;noticeTime=0}
    window.visitDescent=(which,t=0)=>core.visitDescent(which,t)
    window.visitPearl=i=>core.visitPearl(i)
    window.visitPassage=()=>{core.visitPassage();yaw=Math.PI;pitch=-.08;noticeTime=0}
    window.visitNacre=(sec=0)=>{core.visitNacre(sec);yaw=0;pitch=-.12;noticeTime=0}
    // A still camera for the guardian gallery. Preserve the actual
    // combat pose, animation clock, lighting and gameplay materials.
    window.reviewSet=()=>({scene,THREE:T,courtHeight})
    window.guardianCenter=()=>[data[1851],data[1852]];
    window.courtStudy=(x,y,z,r,angle,lift,fov)=>{
      const lens=camera.clone();
      lens.position.set(x+Math.sin(angle)*r,y+lift,z+Math.cos(angle)*r);
      lens.lookAt(x,y,z);lens.fov=fov;lens.updateProjectionMatrix();
      const visible=actors.map(a=>a?.root.visible);
      try{
        for(let i=0;i<actors.length;i++)if(actors[i]&&(i<4||i>4&&data[1990]===1&&data[1850]===0))actors[i].root.visible=false;
        renderer.render(scene,lens);
        return renderer.domElement.toDataURL("image/jpeg",.94);
      }finally{actors.forEach((a,i)=>{if(a)a.root.visible=visible[i]})}
    };
    window.visitRegent=()=>{core.visitRegent();yaw=0;pitch=-.08;noticeTime=0}
    window.visitNewt=(phase=1,t=0,dial=0)=>{core.visitNewt(phase,t,dial);yaw=0;pitch=-.18;noticeTime=0}
    window.visitCoffer=key=>{core.visitCoffer(key);yaw=.33;pitch=-.35;noticeTime=0}
    window.visitBreaker=z=>{core.visitBreaker(z);yaw=0;pitch=-.23;noticeTime=0}
    window.visitSurf=()=>{core.visitSurf();yaw=0;pitch=-.08;noticeTime=0}
    window.tideProbe=()=>({serial:data[2142],x:data[3449],z:data[3450],outcome:data[2147],
      arrival:(data[32]*data[3449]+data[33]*data[3450]+data[3451])/data[2140]-data[2141]})
    window.orreryProbe=()=>({rings:Array.from(data.slice(3459,3469)),cycle:data[3456],wave:data[0],mask:data[24],at:[data[32],data[33]],bossHP:data[1856],footing:[data[3452],data[3453]],newt:Array.from(data.slice(3427,3447)),bite:Array.from(data.slice(3447,3449)),keys:data[3274],coffer:opening,shards:data[2],dawn:data[3426],jumpDue:data[3424],move:data[3233],twin:Array.from(data.slice(3415,3422)),phase:data[1857],depth:data[3412],fall:data[3413],fraction:data[3414],stage:data[1990],state:data[1850],lite:consoleView,passage:data[3281],air:data[3380],lift:data[3381],rest:data[3382],trail:data[3282],caught:data[3283],chorus:data[3284],ink:data[3263],rides:[data[3250],data[3253]],time:data[10]})
    window.wardProbe=()=>({
      site:data[2049],progress:data[2050],target:data[2051],health:data[2062],
      eyes:scene.getObjectByName('Nacre • drowned galleries').material.uniforms.pools.value.map(v=>v.x*(1-v.z))
    })
    window.terrace=(x,z,a=0,tilt=.1)=>{core.visitTerrace(x,z);yaw=a;pitch=tilt;noticeTime=0}
    window.visitCourt=(stage,state=2,t=0)=>{core.visitCourt(stage,state,t);yaw=0;pitch=.1;noticeTime=0}
    window.openDragonRoom=all=>core.openDragonRoom(Number(all));
    window.watchDragon=(dist=6,tilt=.08)=>{core.watchDragon(dist);yaw=Math.atan2(data[34],-data[35]);pitch=tilt};
    window.defeatGuardian=()=>{core.defeatGuardian();events()};
    window.endDragonWave=()=>core.endDragonWave();
    window.visitLairDoor=()=>{core.visitLairDoor();yaw=Math.atan2(data[34],-data[35]);pitch=-.235;noticeTime=0};
    window.lairDraws=()=>{
      const watch=(object,key)=>{
        const previous=object.onAfterRender;
        object.onAfterRender=function(...args){
          previous.apply(this,args);
          if(args[2]===camera)window.lairDraws[key]++;
        };
      };
      window.lairDraws.dragon=window.lairDraws.wizard=0;
      watch(dragonRig.mesh,'dragon');
      actors[0].root.traverse(o=>{if(o.isMesh)watch(o,'wizard')});
    };
    window.checkOrbs=need=>{
      core.testOrbCollection(need)
      return [data[2],data[1963],data[4096],data[4096]?data[4100]:0]
    };
    window.visibleDrops=()=>['Shared shards','Shared mana orbs'].map(name=>scene.getObjectByName(name)?.geometry.instanceCount);
    window.shardTotal=()=>{
      let count=data[2];
      for(let i=0;i<data[4096];i++){
        let mask=data[4100+i*3]&4095;
        while(mask){mask&=mask-1;count++}
      }
      return count;
    };
    window.dragonProbe=()=>({walked:data[1865],speed:data[1866],prey:data[1867],state:data[1850],phase:data[1857],room:data[1991],round:data[1990],
      y:data[1993],scale:data[1992],power:data[1994],hp:data[1855],maxHp:data[1856],frozen:!!data[1995],
      visible:dragonRig.root.visible,visualY:dragonRig.root.position.y,visualScale:dragonRig.root.scale.x,
      visualX:dragonRig.root.position.x,visualZ:dragonRig.root.position.z,
      horns:dragonRig.root.getObjectByName('Big Daddy • hooked horns')?.visible,
      opened:data[24],wave:data[0],x:data[1851],z:data[1852],time:data[10],width:canvas.width,height:canvas.height});
    window.hordePositions=()=>Array.from({length:44},(_,i)=>[data[96+16*i],data[97+16*i]]);
    window.dragonCrowd=()=>core.dragonCrowd();
    window.coopTrial=phase=>core.coopTrial(phase);
    window.coopProbe=()=>({screen,firstPerson,locked:[data[2452],data[2453]],targets:[data[8],data[2408]],players:data?.[2438],party:data?.[2439],shared:data?.[2440],
      framing:[32,48].flatMap(p=>[0,3.8].map(h=>new T.Vector3(data[p],h,data[p+1]).project(camera).toArray())),
      selected:[hero,secondHero],hp:[data?.[36],data?.[52]],position:[...data.slice(32,34),...data.slice(48,50)],
      facings:[...data.slice(34,36),...data.slice(50,52)],jump:[data[7],data[2407]],mana:[data[1963],data[2435]],
      spells:[spell,secondSpell],shown:actors.slice(0,4).map(a=>!!a?.root.visible),
      camera:[camera.position.x,camera.position.y,camera.position.z],aspect:camera.aspect,
      partnerCamera:partnerCamera&&[partnerCamera.position.x,partnerCamera.position.y,partnerCamera.position.z],
      width:canvas.width,height:canvas.height,fps});
    window.crowd=()=>Array.from({length:44},(_,i)=>data[100+16*i]).filter(n=>n>0).length;
    window.gpuName=()=>{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unreported'};`,resolveDir:process.cwd()+'/Web'},bundle:true,write:false,minify:true,loader:{'.jpg':'dataurl','.png':'dataurl','.webp':'dataurl','.glb':'base64','.adpcm':'base64','.pcm':'base64'},define:{WASM_BYTES:JSON.stringify(readFileSync('.web-build/late.wasm').toString('base64'))}})
const html=read('Play Nightward.html').replace(/<script>[\s\S]*?<\/script>/,()=>'<script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
writeFileSync('.web-build/benchmark.html',html)
