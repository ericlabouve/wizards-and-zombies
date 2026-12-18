#include "../Source/Nightward/GripGesture.h"
#include "../Source/Nightward/VigilSpellPreview.h"

using namespace Night;
static SpellPreview preview;
static Simulation& game=preview.scene;
static float output[8192+1+17*(Simulation::CastSlots-4)];
static unsigned lastShardRevision=~0u;
// A client receives its own hero in renderer slot zero. This transposition
// works in both directions and never reorders simulation state.
static int viewSeat;
static int swapSeat(int index){
    return index==0?viewSeat:index==viewSeat?0:index;
}
static int eventOwner(const Event& event){
    switch(event.type){
    case Beam:case Pulse:case Hit:case Learned:case BlinkTravel:case Rescue:
    case Purchase:case Mark:case Strike:case Opened:case Offering:case Impact:
    case Gather:case Release:case DragonHit:case MirrorReturn:case LevelUp:
    case SaltBreak:case CentaurRide:case MeadowOpened:case JumpTakeoff:case SeedShot:
        return swapSeat(event.who);
    default:
        return event.who; // Fall carries the enemy kind. World events use zero.
    }
}
#ifdef __wasm__
extern "C" void* memset(void* ptr,int value, __SIZE_TYPE__ n){
    auto bytes=static_cast<unsigned char*>(ptr);
    for(__SIZE_TYPE__ i=0;i<n;i++)bytes[i]=static_cast<unsigned char>(value);
    return ptr;
}
extern "C" void* memcpy(void* dst,const void* src,__SIZE_TYPE__ n){
    auto bytes=static_cast<unsigned char*>(dst);
    auto from=static_cast<const unsigned char*>(src);
    for(__SIZE_TYPE__ i=0;i<n;i++)bytes[i]=from[i];
    return dst;
}
#endif
// Compact frame snapshot for WebGL. Slots 0..31 HUD, 32..799 actors, 800+ effects.
static float* snapshot(){
    auto& g=game;
    const int other=swapSeat(1);
    const auto& local=g.player(viewSeat);
    float* p=output;
    *p++=g.wave;*p++=g.pending+g.living;*p++=local.mana;*p++=local.xp;*p++=g.kills;
    *p++=local.learned;*p++=g.pause;*p++=local.jumpHeight;*p++=local.target;*p++=g.over;
    *p++=g.age;*p++=local.powerScale;*p++=g.eventCount;*p++=local.invulnerable;
    for(float c:local.cooldown)*p++=c;
    *p++=g.opened;*p++=g.nearby(viewSeat);*p++=g.blessings;*p++=local.gestureSlot;*p++=local.castStage();*p++=local.castPhase();*p++=local.jumpVelocity;
    p=output+32;
    for(int i=0;i<4+MaxDead;i++){
        auto& a=i<4?g.party[swapSeat(i)]:g.dead[i-4];
        *p++=a.p.x;*p++=a.p.z;*p++=a.dir.x;*p++=a.dir.z;*p++=a.hp;*p++=a.maxHp;
        *p++=a.type;*p++=a.moving;*p++=a.casting;*p++=a.hurt;*p++=a.stun;
        *p++=a.hex;*p++=a.shield;*p++=a.boostTime;*p++=a.returnTime;*p++=a.speed;
    }
    for(int i=0;i<g.eventCount;i++){
        auto& e=g.events[i];
        *p++=e.type;*p++=eventOwner(e);*p++=e.a.x;*p++=e.a.z;*p++=e.b.x;*p++=e.b.z;
        *p++=e.size;*p++=e.slot;
    }
    p=output+1840;
    for(int side=0;side<2;side++){
        const auto pose=gripGesture(g,side,viewSeat);
        *p++=pose.x;*p++=pose.y;*p++=pose.roll;
    }
    *p++=local.handsReady;
    p=output+1850;
    const auto& d=g.dragon;
    *p++=d.state;*p++=d.p.x;*p++=d.p.z;*p++=d.dir.x;*p++=d.dir.z;
    *p++=d.hp;*p++=d.maxHp;*p++=d.phase;*p++=d.lair.x;*p++=d.lair.z;
    *p++=d.aim.x;*p++=d.aim.z;*p++=d.range;*p++=d.hurt;*p++=d.breathLength;
    *p++=d.walked;*p++=d.walkSpeed;*p++=swapSeat(g.closestHuman(d.p));
    p=output+1868;
    *p++=g.adventure;*p++=g.chapter;*p++=g.dialogue;*p++=g.won;
    *p++=g.encounterLeft();*p++=g.attackKind;*p++=g.awaitingRoom;
    *p++=g.duelPhase;*p++=g.mirrorActive;*p++=g.potionProgress;*p++=g.mirrorWindup;
    // Pack only live bolts. Keep the nearest impact in the first eight rows
    // for the mirror ripple, then use the free range after chapter profiles.
    constexpr int first=1880,legacyRows=8,overflow=2560,stride=9;
    static_assert(first+legacyRows*stride<=1952 && overflow>=2540+4*4 &&
                  overflow+(Simulation::MaxReflections-legacyRows)*stride<=3100,
                  "Reflection rows overlap portal, player or forest state");
    int count=0;
    float nearest=0;
    if(g.adventure&&g.dragonTarget())for(const auto& shot:g.reflections)if(shot.active){
        p=output+(count<legacyRows?first+count*stride:overflow+(count-legacyRows)*stride);
        const V delta=shot.p-shot.from;
        const float distance=delta.dot(delta);
        if(!count||distance<nearest){
            if(count)for(int j=0;j<stride;j++)p[j]=output[first+j];
            p=output+first;
            nearest=distance;
        }
        *p++=1;*p++=shot.from.x;*p++=shot.from.z;*p++=shot.to.x;*p++=shot.to.z;
        *p++=shot.p.x;*p++=shot.p.z;*p++=swapSeat(shot.owner);*p++=shot.slot;
        ++count;
    }
    output[1879]=count;
    for(int i=count;i<legacyRows;i++)output[first+i*stride]=0;
    p=output+1952;
    *p++=g.escapeGate.x;*p++=g.escapeGate.z;*p++=g.escapeStart.x;*p++=g.escapeStart.z;*p++=g.escapeClock/g.PortalEnd;
    p=output+1960;
    *p++=local.characterLevel;*p++=local.levelXP;*p++=local.nextLevelXP;
    *p++=local.castMana;*p++=local.maxMana;*p++=MaxCharacterLevel;
    p=output+1970;
    V mount=g.centaurPosition();
    *p++=g.centaurVisible();*p++=g.centaur.riding;*p++=mount.x;*p++=mount.z;
    *p++=g.centaur.dir.x;*p++=g.centaur.dir.z;*p++=g.centaur.discovered;
    *p++=g.ridingCrest(g.mountOwner)?g.orrery.surf[g.mountOwner]:0;
    p=output+1980;
    *p++=g.meadowActive;*p++=g.meadowStage;*p++=g.meadowOpened;
    *p++=g.meadowStarted;*p++=g.meadowActive?g.encounterLeft():0;
    p=output+1990;
    *p++=d.round;*p++=d.room;*p++=d.scale;*p++=d.height;*p++=d.power;*p++=g.hordeFrozen();*p++=d.lootCount;*p++=g.dragonsSlain();
    p=output+2000;
    for(int j=0;j<12;++j){
        V ground{};float height=-1;
        g.flyingShard(j,ground,height);
        *p++=ground.x;*p++=ground.z;*p++=height;
    }
    static_assert(4098+Simulation::MaxShardPiles*3<=6800 && 6800+Simulation::MaxShardPiles<=8050,"Shard snapshot exceeds allocated buffer");
    if(lastShardRevision==~0u){
        p=output+8050;
        for(auto offset:Simulation::ShardOffsets){*p++=offset.x;*p++=offset.z;}
        for(auto offset:Simulation::OrbOffsets){*p++=offset.x;*p++=offset.z;}
    }
    const unsigned revision=g.online?g.shardViewRevision[viewSeat]:g.shardRevision;
    if(lastShardRevision!=revision){
        lastShardRevision=revision;
        p=output+4096;
        *p++=g.shardPileCount;*p++=float(revision & 0x00ffffffu);
        for(int i=0;i<g.shardPileCount;++i){
            auto& pile=g.shardPiles[i];
            // Each player owns up to 12 shards and 12 mana orbs per pile.
            // A 24-bit integer is exactly representable in the float snapshot.
            const float mask=float(pile.shards(viewSeat)|(pile.orbs(viewSeat)<<12));
            *p++=pile.p.x;*p++=pile.p.z;*p++=mask;
            // A two-seat online game uses one viewport and one visible loot layer.
            output[6800+i]=g.online?mask:float(pile.secondMask|(pile.secondOrbMask<<12));
        }
    }
    p=output+2048;
    *p++=g.entryCount();*p++=g.wardSite(viewSeat);*p++=local.wardWork;*p++=g.aimedEntry(viewSeat);
    p=output+2056;
    for(int i=0;i<g.entryCount();i++){
        const auto& entry=g.entry(i);
        *p++=entry.sill.x;*p++=entry.sill.z;*p++=entry.inward.x;*p++=entry.inward.z;
        *p++=g.entryActive(i);*p++=entry.portal;*p++=g.entryWards[i].hp;*p++=g.entryWards[i].flash;
    }
    p=output+2200;
    for(const auto& e:g.dead){
        *p++=e.entryPhase;*p++=e.entryT;*p++=e.entryLift;*p++=e.entrySlot-1;
    }
    const auto& ps=g.player(other);
    p=output+2400;
    *p++=g.wave;*p++=g.pending+g.living;*p++=ps.mana;*p++=ps.xp;*p++=g.kills;
    *p++=ps.learned;*p++=g.pause;*p++=ps.jumpHeight;*p++=ps.target;*p++=g.over;
    *p++=g.age;*p++=ps.powerScale;*p++=g.eventCount;*p++=ps.invulnerable;
    for(float c:ps.cooldown)*p++=c;
    *p++=g.opened;*p++=g.localPlayers>=2?g.nearby(other):-1;*p++=g.blessings;
    *p++=ps.gestureSlot;*p++=ps.castStage();*p++=ps.castPhase();*p++=ps.jumpVelocity;
    p=output+2432;
    *p++=ps.characterLevel;*p++=ps.levelXP;*p++=ps.nextLevelXP;
    *p++=ps.castMana;*p++=ps.maxMana;*p++=MaxCharacterLevel;
    *p++=g.localPlayers;*p++=g.partySize();*p++=g.online?g.thirdPerson[viewSeat]:g.sharedCamera;*p++=ps.wardWork;
    *p++=g.localPlayers>=2?g.wardSite(other):-1;*p++=g.localPlayers>=2?g.aimedEntry(other):-1;
    for(int side=0;side<2;side++){
        const auto pose=gripGesture(g,side,other);*p++=pose.x;*p++=pose.y;*p++=pose.roll;
    }
    *p++=ps.handsReady;*p++=swapSeat(g.mountOwner);
    *p++=local.autoLocked && local.target>=0 && g.targetAlive(local.target);
    *p++=ps.autoLocked && ps.target>=0 && g.targetAlive(ps.target);
    // Pose and summon data for every wizard in the same order as the actors.
    for(int i=0;i<4;i++){
        const int who=swapSeat(i);
        const auto& state=g.player(who);
        const auto* z=g.activeSentry(who);
        p=output+2500+i*8;
        *p++=state.jumpHeight;*p++=state.jumpVelocity;*p++=state.gestureSlot;
        *p++=state.castStage();*p++=state.castPhase();
        p[0]=z?z->pods:0;p[1]=z?z->p.x:0;p[2]=z?z->p.z:0;
        if(i<2)for(int j=0;j<3;j++)output[8180+i*3+j]=p[j];
        output[2532+i]=who<g.localPlayers?state.target:-1;
    }
    // Chapter handoff consumes profiles in network order on every client.
    p=output+2540;
    for(int seat=0;seat<4;seat++){
        if(seat>=g.localPlayers){
            for(int j=0;j<4;j++)*p++=0;
            continue;
        }
        const auto& state=g.player(seat);
        *p++=state.characterLevel;*p++=state.learned;
        *p++=g.party[seat].maxHp;*p++=state.maxMana;
    }
    p=output+3500;
    for(int i=0;i<4;i++){
        const auto& c=g.calls[swapSeat(i)];
        *p++=c.code;*p++=c.position.x;*p++=c.position.z;*p++=c.dir.x;*p++=c.dir.z;
        *p++=c.channel;*p++=c.life;*p++=c.attack;*p++=c.cooldown;*p++=c.flash;
    }
    p=output+3540;
    for(int i=0;i<4;i++){
        const int who=swapSeat(i);
        const auto& c=g.calls[who];
        const auto& runtime=g.creations[who];
        if(c.code<Simulation::FirstCreation||runtime.index<0){
            for(int j=0;j<6;j++)*p++=0;
            continue;
        }
        const auto& step=runtime.program.steps[runtime.index];
        *p++=int(step.op);*p++=step.seconds-c.attack;
        *p++=runtime.target.x;*p++=runtime.target.z;
        *p++=step.strength;*p++=step.radius;
    }
    for(int i=0;i<4;i++){
        const int seat=swapSeat(i);
        const auto& c=g.calls[seat];
        const auto& program=g.creations[seat].program;
        output[3564+i]=c.code>=Simulation::FirstCreation?program.art:0;
        output[3576+i]=c.code>=Simulation::FirstCreation?program.mana:0;
        output[3572+i]=c.code>=Simulation::FirstCreation?g.creations[seat].hp:0;
        output[3568+i]=c.code>=Simulation::FirstCreation?program.duration-c.life:0;
    }
    // Additional casts are packed in simulation slot order, independent of
    // the viewer. Stable slot numbers keep the rigs alive across compaction.
    p=output+8193;
    for(int i=4;i<Simulation::CastSlots;i++){
        const auto& c=g.calls[i];
        if(!c.code)continue;
        const auto& r=g.creations[i];
        const auto& step=r.program.steps[r.index<0?0:r.index];
        *p++=i;*p++=c.code;*p++=c.position.x;*p++=c.position.z;
        *p++=c.dir.x;*p++=c.dir.z;*p++=r.program.mana;*p++=c.life;*p++=c.attack;
        *p++=r.program.art;*p++=c.flash;*p++=int(step.op);*p++=step.seconds-c.attack;
        *p++=r.target.x;*p++=r.target.z;*p++=step.strength;*p++=step.radius;
    }
    output[8192]=(p-output-8193)/17;
    g.forestSnapshot(output);
    g.snapshotOrrery(output+2140,viewSeat);
    g.snapshotBellDivers(output+3200);
    g.courtSnapshot(output+3232);
    g.snapshotSurfers(output+3250,viewSeat);
    g.snapshotRegent(output+3262);
    for(int i=0;i<4;i++)output[3274+i]=g.ivoryKeys[swapSeat(i)];
    g.divineSnapshot(output);
    output[3278]=g.nacre.flight;
    g.snapshotNacre(output+3280);
    g.snapshotPassage(output+3380,viewSeat);
    g.snapshotFlightCourse(output+3459,viewSeat);
    output[3412]=g.crossing.depth;
    output[3413]=g.descending()?g.crossing.destination:0;
    output[3414]=g.descending()?1-g.crossing.left/g.crossingDuration():0;
    output[3456]=g.crossing.revolutions;
    output[3457]=g.crossing.landingWave;
    output[3458]=g.crossing.returnWave;
    output[3415]=g.court.twin.x;output[3416]=g.court.twin.z;
    for(int i=0;i<2;i++){
        output[3417+2*i]=g.court.blade[i].x;
        output[3418+2*i]=g.court.blade[i].z;
    }
    output[3421]=g.court.slope;
    output[3426]=g.firstLight();
    g.snapshotNewt(output+3427);
    const auto current=g.tideHeading();
    output[3449]=current.x;output[3450]=current.z;output[3451]=g.tideExtent();
    if(g.belowGlass()){++output[1];++output[2401];}
    for(int i=0;i<2;i++){
        const int seat=swapSeat(i);
        const auto& a=g.party[seat];
        output[3447+i]=g.newt.phase==Simulation::Snap&&g.newt.elapsed<.75f&&a.hp>0&&g.snapThreat(a.p);
        output[3424+i]=g.courtJumpDue(seat);
        output[3452+i]=g.courtFooting(seat);
        output[3422+i]=g.twinsApart()&&!g.player(seat).autoLocked&&g.moonInSight(a.p,a.dir);
    }
    output[3300]=g.craterOpen;
    if(g.craterOpen){
        p=output+3301;
        for(const auto& b:g.boulders){
            *p++=b.target.x;*p++=b.target.z;*p++=b.age;*p++=b.flight;*p++=b.radius;
        }
    }
    if(g.training){
        output[8188]=preview.hitCount;output[8189]=preview.killCount;
        output[8190]=preview.resetting;
    }
    return output;
}
extern "C" float* trainingRoom(int hero,int slot){
    viewSeat=0;lastShardRevision=~0u;
    preview.prepare(hero,slot,true);
    game.alertHandsFor=30;
    return snapshot();
}
extern "C" float* beginRun(int hero,int map,unsigned seed){viewSeat=0;lastShardRevision=~0u;game.start(hero,map,seed);game.raisedTerrain=map==1;return snapshot();}
extern "C" float* restoreProgress(int totalXP,int chestBits){game.restoreProgress(totalXP,chestBits);return snapshot();}
extern "C" float* configureParty(int players,int fill,int p2Hero,int sharedCamera){
    viewSeat=0;game.configureParty(players,fill,p2Hero,sharedCamera);return snapshot();
}
extern "C" float* onlineParty(int count,int h0,int h1,int h2,int h3,int seat,int chapter=1){
    const int heroes[]={h0,h1,h2,h3};
    game.configureOnline(count,heroes);
    if(game.adventure&&chapter>1&&chapter<=4){
        const int xp=Night::totalXPForLevel(chapter);
        for(int i=0;i<game.localPlayers;i++)game.restoreProgress(xp,0,i);
    }
    viewSeat=seat>=0&&seat<game.localPlayers?seat:0;
    lastShardRevision=~0u;
    return snapshot();
}
extern "C" int godLevel(int seat){return game.godLevel(seat);}
extern "C" int beginCreation(int seat,int id,float duration,int art=0,int health=0,int mana=100,int members=1){
    return game.beginCreation(seat,id,duration,art,health,mana,members);
}
extern "C" int creationStep(int seat,int op,float seconds,float strength,float radius,float impact=-1){
    return game.creationStep(seat,op,seconds,strength,radius,impact);
}
extern "C" void invoke(int seat,int code){game.invoke(seat,code);}
extern "C" void onlineInput(int seat,float mx,float mz,float dx,float dz,float pitch,int slot,int flags,int shared){
    game.queueOnline(seat,{{mx,mz},{dx,dz},pitch,slot,flags},shared!=0);
}
// Test the same closed gates, obstacles and radius as unmounted movement.
// Does not advance the simulation or mutate its shared snapshot.
extern "C" int canLean(float dx,float dz){
    const V p=game.party[viewSeat].p,q=p+V{dx,dz};
    return game.inBounds(q)&&game.clear(p,q,.41f);
}
extern "C" float* onlineTick(float dt){
    game.stepOnline(dt);
    return snapshot();
}
extern "C" float* setSharedCamera(int shared){game.setSharedCamera(shared);return snapshot();}
extern "C" float* restoreSecondProgress(int totalXP,int chestBits){game.restoreSecondProgress(totalXP,chestBits);return snapshot();}
extern "C" void secondInput(float dt,float mx,float mz,float dx,float dz,float pitch,int slot,int flags){
    game.secondInput(dt,mx,mz,dx,dz,pitch,slot,flags);
}
extern "C" int spellManaCost(int slot){return Night::spellManaCost(slot);}
// Float snapshots round large totals. Save XP directly as an integer instead.
extern "C" int playerXP(int who){return game.player(swapSeat(who)).xp;}
extern "C" int startingXP(int level){return Night::totalXPForLevel(level);}
extern "C" float startingCapacity(int level){return Night::capacityAtLevel(level);}
extern "C" float primaryMultiplier(int level){return Night::primaryAttackAtLevel(level);}
extern "C" int levelForXP(int totalXP){return Night::levelForXP(totalXP);}
extern "C" float* advance(float dt,float mx,float mz,float dx,float dz,float pitch,int slot,int flags,
                          float eyeX,float eyeZ,float rayX,float rayZ,float height,float slope){
    if(game.training){preview.advance(dt);return snapshot();}
    if(flags&48){game.eventCount=0;game.advanceDialogue(flags&32);return snapshot();}
    const AimRay ray=flags&64?AimRay{{eyeX,eyeZ},{rayX,rayZ},height,slope}:AimRay{};
    game.step(dt,{mx,mz},{dx,dz},pitch,slot,flags&1,flags&2,flags&4,flags&8,ray,flags&128,flags&256);
    return snapshot();
}
