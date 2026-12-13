#include "../Source/Nightward/GripGesture.h"
#include "../Source/Nightward/VigilSpellPreview.h"

using namespace Night;
static SpellPreview preview;
static Simulation& game=preview.scene;
static float output[8192];
static unsigned lastShardRevision=~0u;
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
// Compact frame snapshot for WebGL. Slots 0..31 HUD, 32..799 actors, 800+ effects.
static float* snapshot(){
    auto& g=game;
    float* p=output;
    *p++=g.wave;*p++=g.pending+g.living;*p++=g.mana;*p++=g.xp;*p++=g.kills;
    *p++=g.learned;*p++=g.pause;*p++=g.jumpHeight;*p++=g.target;*p++=g.over;
    *p++=g.age;*p++=g.powerScale;*p++=g.eventCount;*p++=g.invulnerable;
    for(float c:g.cooldown)*p++=c;
    *p++=g.opened;*p++=g.nearby();*p++=g.blessings;*p++=g.gestureSlot;*p++=g.castStage();*p++=g.castPhase();*p++=g.jumpVelocity;
    p=output+32;
    for(int i=0;i<4+MaxDead;i++){
        auto& a=i<4?g.party[i]:g.dead[i-4];
        *p++=a.p.x;*p++=a.p.z;*p++=a.dir.x;*p++=a.dir.z;*p++=a.hp;*p++=a.maxHp;
        *p++=a.type;*p++=a.moving;*p++=a.casting;*p++=a.hurt;*p++=a.stun;
        *p++=a.hex;*p++=a.shield;*p++=a.boostTime;*p++=a.returnTime;*p++=a.speed;
    }
    for(int i=0;i<g.eventCount;i++){
        auto& e=g.events[i];
        *p++=e.type;*p++=e.who;*p++=e.a.x;*p++=e.a.z;*p++=e.b.x;*p++=e.b.z;
        *p++=e.size;*p++=e.slot;
    }
    p=output+1840;
    for(int side=0;side<2;side++){
        const auto pose=gripGesture(g,side);
        *p++=pose.x;*p++=pose.y;*p++=pose.roll;
    }
    *p++=g.handsReady;
    p=output+1850;
    const auto& d=g.dragon;
    *p++=d.state;*p++=d.p.x;*p++=d.p.z;*p++=d.dir.x;*p++=d.dir.z;
    *p++=d.hp;*p++=d.maxHp;*p++=d.phase;*p++=d.lair.x;*p++=d.lair.z;
    *p++=d.aim.x;*p++=d.aim.z;*p++=d.range;*p++=d.hurt;*p++=d.breathLength;
    *p++=d.walked;*p++=d.walkSpeed;*p++=g.closestHuman(d.p);
    p=output+1868;
    *p++=g.adventure;*p++=g.chapter;*p++=g.dialogue;*p++=g.won;
    *p++=g.encounterLeft();*p++=g.attackKind;*p++=g.awaitingRoom;
    *p++=g.duelPhase;*p++=g.mirrorActive;*p++=g.potionProgress;*p++=g.mirrorWindup;
    float* reflectionCount=p++;*reflectionCount=0;
    for(const auto& shot:g.reflections){
        if(shot.active)++*reflectionCount;
        *p++=shot.active;*p++=shot.from.x;*p++=shot.from.z;*p++=shot.to.x;*p++=shot.to.z;
        *p++=shot.p.x;*p++=shot.p.z;*p++=shot.owner;*p++=shot.slot;
    }
    p=output+1952;
    *p++=g.escapeGate.x;*p++=g.escapeGate.z;*p++=g.escapeStart.x;*p++=g.escapeStart.z;*p++=g.escapeClock/g.PortalEnd;
    p=output+1960;
    *p++=g.characterLevel;*p++=g.levelXP;*p++=g.nextLevelXP;
    *p++=g.castMana;*p++=g.maxMana;*p++=MaxCharacterLevel;
    p=output+1970;
    V mount=g.centaurPosition();
    *p++=g.centaurVisible();*p++=g.centaur.riding;*p++=mount.x;*p++=mount.z;
    *p++=g.centaur.dir.x;*p++=g.centaur.dir.z;*p++=g.centaur.discovered;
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
    if(lastShardRevision!=g.shardRevision){
        lastShardRevision=g.shardRevision;
        p=output+4096;
        *p++=g.shardPileCount;*p++=float(g.shardRevision & 0x00ffffffu);
        for(int i=0;i<g.shardPileCount;++i){
            const auto& pile=g.shardPiles[i];
            // Each player owns up to 12 shards and 12 mana orbs per pile.
            // A 24-bit integer is exactly representable in the float snapshot.
            *p++=pile.p.x;*p++=pile.p.z;*p++=float(pile.mask|(pile.orbMask<<12));
            output[6800+i]=float(pile.secondMask|(pile.secondOrbMask<<12));
        }
    }
    p=output+2048;
    *p++=g.entryCount();*p++=g.wardSite();*p++=g.wardWork;*p++=g.aimedEntry();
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
    const auto& ps=g.second;
    p=output+2400;
    *p++=g.wave;*p++=g.pending+g.living;*p++=ps.mana;*p++=ps.xp;*p++=g.kills;
    *p++=ps.learned;*p++=g.pause;*p++=ps.jumpHeight;*p++=ps.target;*p++=g.over;
    *p++=g.age;*p++=ps.powerScale;*p++=g.eventCount;*p++=ps.invulnerable;
    for(float c:ps.cooldown)*p++=c;
    *p++=g.opened;*p++=g.localPlayers==2?g.nearby(1):-1;*p++=g.blessings;
    *p++=ps.gestureSlot;*p++=ps.castStage();*p++=ps.castPhase();*p++=ps.jumpVelocity;
    p=output+2432;
    *p++=ps.characterLevel;*p++=ps.levelXP;*p++=ps.nextLevelXP;
    *p++=ps.castMana;*p++=ps.maxMana;*p++=MaxCharacterLevel;
    *p++=g.localPlayers;*p++=g.partySize();*p++=g.sharedCamera;*p++=ps.wardWork;
    *p++=g.localPlayers==2?g.wardSite(1):-1;*p++=g.localPlayers==2?g.aimedEntry(1):-1;
    for(int side=0;side<2;side++){
        const auto pose=gripGesture(g,side,1);*p++=pose.x;*p++=pose.y;*p++=pose.roll;
    }
    *p++=ps.handsReady;*p++=g.mountOwner;
    *p++=g.autoLocked && g.target>=0 && g.targetAlive(g.target);
    *p++=ps.autoLocked && ps.target>=0 && g.targetAlive(ps.target);
    for(int who=0;who<2;++who){
        const auto* z=g.activeSentry(who);
        float* seed=output+8180+who*3;
        seed[0]=z?z->pods:0;
        seed[1]=z?z->p.x:0;
        seed[2]=z?z->p.z:0;
    }
    g.forestSnapshot(output);
    if(g.training){
        output[8188]=preview.hitCount;output[8189]=preview.killCount;
        output[8190]=preview.resetting;
    }
    return output;
}
extern "C" float* trainingRoom(int hero,int slot){
    preview.prepare(hero,slot,true);
    game.alertHandsFor=30;
    return snapshot();
}
extern "C" float* beginRun(int hero,int map,unsigned seed){lastShardRevision=~0u;game.start(hero,map,seed);game.raisedTerrain=map==1;return snapshot();}
extern "C" float* restoreProgress(int totalXP,int chestBits){game.restoreProgress(totalXP,chestBits);return snapshot();}
extern "C" float* configureParty(int players,int fill,int p2Hero,int sharedCamera){
    game.configureParty(players,fill,p2Hero,sharedCamera);return snapshot();
}
extern "C" float* setSharedCamera(int shared){game.setSharedCamera(shared);return snapshot();}
extern "C" float* restoreSecondProgress(int totalXP,int chestBits){game.restoreSecondProgress(totalXP,chestBits);return snapshot();}
extern "C" void secondInput(float dt,float mx,float mz,float dx,float dz,float pitch,int slot,int flags){
    game.secondInput(dt,mx,mz,dx,dz,pitch,slot,flags);
}
extern "C" int spellManaCost(int slot){return Night::spellManaCost(slot);}
// Float snapshots round large totals. Save XP directly as an integer instead.
extern "C" int playerXP(int who){return game.player(who).xp;}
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
