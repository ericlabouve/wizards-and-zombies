#pragma once
#if defined(_MSC_VER)
#include <cmath>
#endif

// Engine-independent world in metres. Both renderers drive the same simulation.
namespace Night {
constexpr int MaxDead = 44;
constexpr int MaxEvents = 128;
constexpr int SentryCapacity=100;
constexpr float SentryInterval=.2f, SentryFlight=.15f, SentryDelay=.8f;
// Keep every level reachable with the signed 32-bit XP stored in wizard profiles.
constexpr int MaxWizardXP=2147483647;
constexpr double FirstLevelCost=200, LevelCostGrowth=1.5;
constexpr int levelForXP(int total){
    int level=1;
    for(double cost=FirstLevelCost;total>=int(cost+.5);cost*=LevelCostGrowth){
        total-=int(cost+.5);
        ++level;
    }
    return level;
}
constexpr int MaxCharacterLevel=levelForXP(MaxWizardXP);
constexpr int LastSpellLevel=8;
// Round each level's exact geometric cost only when awarding whole XP.
constexpr int xpToNextLevel(int level){
    if(level<1||level>=MaxCharacterLevel)return 0;
    double exact=FirstLevelCost;
    for(int i=1;i<level;i++)exact*=LevelCostGrowth;
    return int(exact+.5);
}
constexpr int totalXPForLevel(int level){
    int total=0;
    for(int i=1;i<level&&i<MaxCharacterLevel;i++)total+=xpToNextLevel(i);
    return total;
}
constexpr float capacityAtLevel(int level){
    double capacity=100;
    for(int i=3;i<=level&&i<=MaxCharacterLevel;i+=2)capacity*=1.2;
    return float(capacity);
}
// Each odd level after the first adds half of the original primary hit.
constexpr float primaryAttackAtLevel(int level){return 1.f+.5f*((level-1)/2);}
constexpr int spellManaCost(int slot){return slot==0?3:slot<3?10:slot<7?15:22;}
enum Kind { bolt, burst, chain, cone, drain, pierce, nova, freeze, ward, heal,
            storm, repel, sentry, haste, vortex, meteor, curse, sanctuary };
enum EventType { Beam, Pulse, Fall, Hit, Learned, Round, BlinkTravel, Rescue, Purchase, Mark, Strike, Opened, Offering, Impact, Gather, Release, DragonWake, DragonInhale, DragonBreath, DragonHit, DragonSlain, AdventureRoom, AdventureClue, DuelStart, DuelTell, DuelRelease, AdventureVictory, MirrorReturn, LevelUp, CentaurRide, MeadowOpened, DungeonEntered, MeadowCleared, JumpTakeoff, DragonFled, DragonRelocated, HordeScream, MotherArrival, DragonClaw, MotherLanded, SeedShot, BoulderImpact, SaltBreak, Evade, PerfectDodge, Parry, Stagger, Execute, BreakPoint, SplitBeam, CounterHit, CounterMiss };
inline float squareRoot(float value){
#if defined(_MSC_VER)
    return std::sqrt(value);
#else
    return __builtin_sqrtf(value);
#endif
}
struct V {
    float x, z;
    V operator+(V b) const { return {x+b.x,z+b.z}; }
    V operator-(V b) const { return {x-b.x,z-b.z}; }
    V operator*(float s) const { return {x*s,z*s}; }
    float dot(V b) const { return x*b.x+z*b.z; }
    float length() const { return squareRoot(dot(*this)); }
    V unit() const { float d=length(); return d<0.0001f ? V{0,0} : *this*(1/d); }
};
struct AimRay { V offset,dir; float height,slope; };
struct Spell { const char* name; const char* description; Kind kind; float power,radius,cooldown,duration; const char* category; };
struct Hero { const char* name; const char* title; unsigned color; Spell spells[10]; };
struct Block { float x,z,w,d,h; };
struct Opening { float x,z,w; bool vertical; int from; };
struct Gate { const char* name; int cost,count; Opening holes[7]; };
struct Arena { const char* name; V chest; int count; Block walls[64]; int gates; V spawns[20]; Gate seals[6]; V altar,relic; Block regions[6]; int roomCount; };
#include "WorldData.inl"
#include "AdventureData.inl"
#include "MeadowData.inl"
constexpr int maxCorners(){
    // Seals, galleries and changing terrain also contribute corners.
    // Cover the full active wall array in every pathfinding scratch buffer.
    return 4*int(sizeof(Arena::walls)/sizeof(Block));
}
inline float low(float a,float b){return a<b?a:b;}
inline float high(float a,float b){return a>b?a:b;}
inline float absVal(float a){return a<0?-a:a;}
inline float clamp(float a,float l,float h){return low(h,high(a,l));}
inline float decay(float t,float dt){return high(0,t-dt);}

struct HordeMind {
    V flank,drift,seen;
    float flankWidth,gait,notice,check,grudge,search;
    int victim,favourite;
    bool idle;
    V shove;
    float shoveLeft,stampedeAfter,swipeLeft;
    bool combo,followup,alternate; // current strike, queued return, walker cadence
};
struct Actor {
    HordeMind mind;
    V p, dir;
    float hp, maxHp, speed, attack, stun, hex, amp, shield, shieldTime, boost, boostTime;
    float hurt, moving, casting, returnTime;
    int type,entrySlot,entryPhase;
    float entryT,entryLift,entryLane;
    // Pact allies keep the normal zombie mesh and movement slots.
    int pact,pactOwner;
    float pactTime,pactPower,pactRest,slow;
    float posture,staggerLeft;
};
struct Area { V p; float life,tick; int slot, owner; V impact; float flight; int pods=0; };
struct Event { int type, who; V a,b; float size; int slot; int combo=0; };
// Casting, movement and progression belong to the controller that owns a wizard.
struct PlayerState {
    float dodgeLeft,dodgeRecovery,riposte,parryLeft,parryRecovery,executeLeft;
    V dodgeDir,dodgeFrom,executionPoint;
    int dodges,weakPoint;
    bool evaded,useHeld;
    int gestureSlot;
    float windup, windupTotal, recovery, recoveryTotal;
    int castStage()const{return windup>0?1:recovery>0?2:0;}
    float castPhase()const{
        if(windup>0)return clamp(1-windup/windupTotal,0,1);
        if(recovery>0)return clamp(1-recovery/recoveryTotal,0,1);
        return 0;
    }
    int mana, xp, learned, target;
    float invulnerable, cooldown[10], lock, buyDelay, powerScale;
    int characterLevel,levelXP,nextLevelXP;
    float castMana,maxMana;
    // Releases are explicit. A neutral network frame cancels a held shot.
    float primaryCharge, shotCharge, bufferedCharge, bufferLeft;
    struct Counter {
        float left,incoming;
        int source,round,done,count,pattern[6];
        bool moon;
    } counterChain;
    unsigned counterSerial;
    unsigned long long marks,bufferedMarks,shotMarks;
    void forgetMarks(unsigned long long bits){marks&=~bits;bufferedMarks&=~bits;shotMarks&=~bits;}
    void cancelCharge(){primaryCharge=bufferedCharge=bufferLeft=0;marks=bufferedMarks=0;}
    float handsReady, alertHandsFor;
    float jumpHeight, jumpVelocity;
    bool jumpHeld,autoLocked,sprinting;
    int wardTarget;
    float wardWork;
};
struct Simulation : PlayerState {
    Actor party[4], dead[MaxDead];
    // A single strongest contact per foe per step. Cosmetic only. Do not
    // consume gameplay events or send pose data across the network.
    struct Contact {
        V ground,travel,facing;
        float height,offset,strength,lift;
        int type;
        bool fatal,execution;
    } contacts[MaxDead];
    unsigned long long contactMask;
    Area zones[12];
    Event events[MaxEvents];
    // Seat zero remains the inherited PlayerState for the existing native controller.
    PlayerState second, extraPlayers[2];
    struct PlayerInput {V move, facing;float pitch;int slot,flags;} queuedInput[4];
    bool online, thirdPerson[4];
    int localPlayers, eventCount, map, wave, pending, living, kills, opened, blessings, mountOwner;
    bool fillParty, sharedCamera, training, raisedTerrain;
    float pause, spawn, age;
    bool nativeShore, nativeCombat;
    float assistLeft[4]{};
    void participate(int who){
        if(nativeShore&&who>=0&&who<localPlayers)assistLeft[who]=12.f;
    }
    // Stage reinforcements in the wings. No wave budget or special enemy
    // is discarded. Use the salt limit one crossing early for the landing.
    int waveCapacity()const{
        if(nativeShore)return crossing.depth>=2?12:16;
        return MaxDead-(map==4&&belowGlass());
    }
    float arrivalInterval()const{
        // Longer early waves, converging to a sustained horde on the return.
        if(nativeShore)return high(.56f,2.12f/(1.f+.19f*(wave-1)));
        return high(.24f,.8f-wave*.06f);
    }
    PlayerState& player(int id){return id==1?second:id>=2&&id<4?extraPlayers[id-2]:static_cast<PlayerState&>(*this);}
    const PlayerState& player(int id)const{return id==1?second:id>=2&&id<4?extraPlayers[id-2]:static_cast<const PlayerState&>(*this);}
    unsigned seed;
    bool over;
    Arena activeMap;
#include "ShardLoot.inl"
#include "PyreHazards.inl"
#include "DragonEncounter.inl"
#include "Adventure.inl"
#include "SurvivalEntrances.inl"
#include "AbbeyMirrors.inl"
#include "ForestGuardians.inl"
#include "Invocations.inl"
#include "OrreryTide.inl"
#include "BellDivers.inl"
#include "InkRegent.inl"
#include "Nacre.inl"
#include "StarPassage.inl"
#include "OrreryCourt.inl"
#include "OrreryDescent.inl"
#include "GlassNewt.inl"
    int spentBodies;
    int partySize()const{return !adventure&&fillParty?4-spentBodies:localPlayers;}
    const Arena& arena()const{return activeMap;}
    struct CentaurSite { V home, direction; int region; };
    static constexpr CentaurSite CentaurSites[]={
        {{-16,15},{.6f,-.8f},2},        // Behind the West Crypt sarcophagi
        {{-29,32},{.6f,-.8f},2},       // Sulfur Steps
        {{-20.2f,7.0f},{.8f,-.6f},2},  // Beyond the ash trunk in Briar Hollow
        {}, // 3 is Adventure
        {{-19,9},{.8f,-.6f},0}
    };
    struct { V parked,dir; bool riding,discovered; } centaur;
    AimRay riderSight;
    static constexpr float MountedRadius=.64f, RiderLift=.66f;
    bool centaurVisible()const{return !adventure && (opened&(1<<CentaurSites[map].region));}
    V centaurPosition()const{return centaur.riding?party[mountOwner].p:centaur.parked;}
    bool mounted(int id)const{return centaur.riding&&mountOwner==id;}
    float riderLift(int id=0)const{
        if(mounted(id))return RiderLift;
        if(!surfing(id))return 0;
        const float left=orrery.surf[id];
        return .37f*low(1,low(left*3,(SurfDuration-left)*5));
    }
    bool dismountSpot(V& landing,int id=0)const{
        const V p=party[id].p,f=centaur.dir,r={-f.z,f.x};
        const V exits[]={r*-1,r,f*-1,f,(f-r)*.7071f,(f+r)*.7071f,
                         (r-f)*.7071f,(r+f)*-.7071f};
        for(V dir:exits){
            const V next=p+dir*1.18f;
            if(inBounds(next)&&accessible(next)&&clear(p,next,.42f)){
                landing=next;return true;
            }
        }
        return false;
    }
    void switchRide(int id=0){
        auto& lead=party[id];
        if(mounted(id)){
            V landing;
            if(!dismountSpot(landing,id))return;
            centaur.parked=lead.p;
            lead.p=landing;
            centaur.riding=false;
        }else{
            mountOwner=id;lead.p=centaur.parked;
            centaur.riding=centaur.discovered=true;
        }
        if(map==4)orrery.surf[id]=0;
        player(id).buyDelay=.45f;
        emit(CentaurRide,id,lead.p,centaurPosition(),1,centaur.riding?1:0);
    }
    // Test the path the hooves actually covered, independent of wand aim.
    // One hit per pass, even when a wall pins the victim against the rider.
    static constexpr float ShoveTime=.28f;
    void stampede(int who,V origin,float distance,float dt,V forward){
        if(dt<=0||distance<4.f*dt||hordeFrozen())return;
        const V right={-forward.z,forward.x};
        const float strength=low(1.f,distance/(dt*9.f));
        const bool wake=ridingCrest(who);
        for(auto& e:dead){
            if(e.hp<=0||e.pact||e.entrySlot||e.type>2)continue;
            auto& m=e.mind;
            const V offset=e.p-origin;
            if(m.stampedeAfter>0){
                if(age<m.stampedeAfter||offset.dot(offset)<4.f)continue;
                m.stampedeAfter=0;
            }
            const float along=offset.dot(forward);
            if(along<0)continue;
            const V nearest=origin+forward*low(along,distance);
            const V gap=e.p-nearest;
            const float reach=(wake?1.48f:MountedRadius)+(e.type==2?.88f:.52f);
            if(gap.dot(gap)>reach*reach||!clear(nearest,e.p))continue;
            const bool starfire=(surfing(who)||wake)&&dragonsSlain()>=3;
            damage(e,(starfire?96.f:48.f)*strength*(wake?2.f:1.f),true,who);
            if(e.hp<=0)continue;
            const float side=offset.dot(right);
            // Split the crowd to either side. Brutes absorb more momentum.
            const V away=(forward+right*(side<0?-1.15f:1.15f)).unit();
            m.shove=away*((e.type==2?1.65f:2.9f)*strength);
            m.shoveLeft=ShoveTime;
            m.stampedeAfter=age+.85f;
            e.casting=0;
            e.attack=high(e.attack,ShoveTime+.25f);
        }
    }
    bool accessible(V p)const{
        if(map==4){
            int room=shoreRoom(p);
            return room<0||(opened&(1<<room));
        }
        if(craterOpen&&(p-ventCenter).length()<craterRadius)return false;
        for(int i=0;i<arena().roomCount;i++){
            const auto& region=arena().regions[i];
            if(absVal(p.x-region.x)<=region.w*0.5f+0.0001f&&absVal(p.z-region.z)<=region.d*0.5f+0.0001f)
                return (opened&(1<<i))!=0;
        }
        return true;
    }
    int destination(int row,int hole)const{
        if(!(opened&(1<<row)))return row;
        int from=arena().seals[row].holes[hole].from;
        return from>=0&&!(opened&(1<<from))?from:-1;
    }
    bool sealed(int row,int hole)const{return destination(row,hole)>=0;}
    // Native Astra opens both beaches. The four remaining purchases total
    // about three waves of pickups. The Crown must stay the costliest seal
    // because resetDragon uses it to place the Bell Prior.
    static constexpr int ShoreCost[]={0,0,6,6,4,14};
    void rebuildMap(){
        activeMap=meadowActive?meadowArena:arenas[map];
        if(nativeShore&&map==4){
            for(int i=0;i<6;i++)activeMap.seals[i].cost=ShoreCost[i];
        }
        if(map==4)rebuildShore();
        for(int i=0;i<arena().roomCount;i++){
            const auto& gate=activeMap.seals[i];
            for(int j=0;j<gate.count;j++)if(sealed(i,j)){
                auto opening=gate.holes[j];
                activeMap.walls[activeMap.count++]=opening.vertical
                    ? Block{opening.x,opening.z,0.8f,opening.w,3.2f}
                    : Block{opening.x,opening.z,opening.w,0.8f,3.2f};
            }
        }
        addGalleryColliders();
        buildRoutes();
    }
    int reviveTarget(int who)const{
        const V p=party[who].p;
        int target=-1;
        float closest=2.8f;
        for(int i=0;i<localPlayers;i++)if(i!=who&&party[i].hp<=0){
            const float distance=(p-party[i].p).length();
            if(distance<closest&&clear(p,party[i].p)){target=i;closest=distance;}
        }
        return target;
    }
    // 0 chest, 1..5 sealed passages, 6 altar, 7 relic, 8 story conversation, 9 mount, 10 dismount, 11 dungeon, 12 revive, 13 sixth gate.
    int nearby(int who=0)const{
        if(soaring(who))return -1;
        if(party[who].hp<=0)return -1;
        V p=party[who].p;
        if(reviveTarget(who)>=0)return 12;
        if(meadowActive&&meadowStage==3&&(p-meadowEntrance).length()<2.9f&&clear(p,meadowEntrance,.15f))return 11;
        if((p-arena().chest).length()<2.65f)return 0;
        for(int i=0;i<arena().roomCount;i++){
            auto& gate=arena().seals[i];
            for(int j=0;j<gate.count;j++){
                int region=destination(i,j);
                if(region<0)continue;
                int from=gate.holes[j].from;
                if(from>=0&&!(opened&(1<<i))&&!(opened&(1<<from)))continue;
                const auto& gap=gate.holes[j];
                float across=gap.vertical?p.z-gap.z:p.x-gap.x;
                float distance=gap.vertical?p.x-gap.x:p.z-gap.z;
                if(absVal(across)<gap.w*0.5f+0.22f&&absVal(distance)<3.1f)return region<5?region+1:13;
            }
        }
        if(adventure&&dragon.state==1&&chapter==5&&!encounterLeft()&&!awaitingRoom&&(p-dragon.p).length()<5.1f&&clear(p,dragon.p))return 8;
        if(accessible(arena().altar)&&!(blessings&1)&&(p-arena().altar).length()<2.9f)return 6;
        if(accessible(arena().relic)&&!(blessings&2)&&(p-arena().relic).length()<2.9f)return 7;
        if(player(who).jumpHeight>0)return -1;
        if(mounted(who)){V landing;return dismountSpot(landing,who)?10:-1;}
        if(!centaur.riding&&centaurVisible() && (p-centaur.parked).dot(p-centaur.parked)<2.4f*2.4f &&
           clear(p,centaur.parked,.35f))return 9;
        return -1;
    }
    void reviveHuman(int who,bool roundClear){
        auto& ally=party[who];
        // The survivor may have crossed the entire arena while the partner
        // was down. Regroup on wave clear without moving the survivor.
        if(roundClear && sharedCamera && localPlayers==2 && (ally.p-party[1-who].p).length()>6.f){
            auto anchor=party[1-who].p;
            // A mount is wider than a survivor on foot. Its starting disc
            // must clear the gate before travel resolves the separation.
            if(soaring(1-who)||(map==4&&mounted(who)))anchor=mantaLanding(anchor);
            const float radius=mounted(who)?MountedRadius:.41f;
            ally.p=travel(anchor,{1.35f,0},radius);
            if((ally.p-anchor).length()<.9f)ally.p=travel(anchor,{-1.35f,0},radius);
        }
        ally.hp=roundClear?ally.maxHp:ally.maxHp*.65f;
        ally.hurt=ally.returnTime=0;
        player(who).invulnerable=1.4f;
        emit(Rescue,who,ally.p,{},1,roundClear?1:0);
    }
    bool hasSurvivor()const{
        for(int i=0;i<localPlayers;i++)if(party[i].hp>0)return true;
        return false;
    }
    void revivePartnerOnClear(){
        if(localPlayers<2||over||!hasSurvivor())return;
        for(int i=0;i<localPlayers;i++)if(party[i].hp<=0)reviveHuman(i,true);
    }
    void interact(int who=0,int expected=-1){
        auto& ps=player(who);
        if(ps.buyDelay>0)return;
        int id=nearby(who);
        // A teammate may have just completed the requested interaction.
        // Never turn their second rescue press into a purchase at the chest.
        if(expected>=0&&id!=expected)return;
        if(id==12){
            participate(who);reviveHuman(reviveTarget(who),false);ps.buyDelay=.5f;return;
        }
        if(id<0)return;
        if(meadowActive){interactMeadow(id,who);return;}
        if(id==0){draw(who);return;}
        if(id==9||id==10){switchRide(who);return;}
        if(id==8){dialogue=1;stopPartyActions();ps.buyDelay=.5f;return;}
        if(id<=5||id==13){
            if(id==13)id=6; // Sixth gate, separate from altar and revival actions.
            if(adventure&&(encounterLeft()||id!=chapter+1||awaitingRoom))return;
            int cost=arena().seals[id-1].cost;
            if(ps.mana<cost)return;
            participate(who);ps.mana-=cost; opened|=1<<(id-1); rebuildMap();
            if(adventure)enterChapter(id);else emit(Opened,who,party[who].p,{},1,id);
        }else{
            blessings|=1<<(id-6);
            if(id==6){for(int i=0;i<partySize();i++){
                auto& a=party[i];
                if(i>=localPlayers||a.hp>0)a.hp=a.maxHp;
                a.shield=100;a.shieldTime=map==4?180:120;
            }}
            else for(int i=0;i<localPlayers;i++)player(i).powerScale+=.5f;
            emit(Offering,who,party[who].p,{},1,id);
        }
        ps.buyDelay=0.5f;
    }
    const Spell& spell(int slot,int who=0)const{return roster[party[who].type].spells[slot];}
    static constexpr float MaxCharge=5.f, ChargeStart=.20f;
    static int primaryCost(float seconds){
        return spellManaCost(0)+(seconds<ChargeStart?0:int(3.f*low(seconds,MaxCharge)+.5f));
    }
    float affordableCharge(int who,float seconds)const{
        const int manaUnits=int(player(who).castMana);
        if(manaUnits<spellManaCost(0))return 0;
        return low(seconds,manaUnits>=primaryCost(seconds)?MaxCharge:
                           float(manaUnits-spellManaCost(0))/3.f);
    }
    // Repeat the same cooldown decay as movePlayer. Fractional cooldowns
    // round to simulation ticks, so solo and online rates differ slightly.
    float primaryRate(int who)const{
        const float hz=online?30.f:60.f;
        const float dt=1.f/hz;
        float remaining=spell(0,who).cooldown;
        int frames=0;
        do{
            remaining-=dt;
            ++frames;
        }while(remaining>0);
        return hz/frames;
    }
    float primaryMultiplier(int who,float seconds)const{
        return seconds<ChargeStart?1.f:1.f+1.25f*primaryRate(who)*low(MaxCharge,seconds);
    }
    unsigned roll(unsigned n){
        seed=seed*1664525u+1013904223u;
        return (seed>>8)%n;
    }
    void emit(int type,int who,V a,V b,float size=1,int slot=0,int combo=0){
        if(eventCount<MaxEvents)events[eventCount++]={type,who,a,b,size,slot,combo};
    }
    bool clear(V a,V b,float margin=0.06f,int ignoreBlock=-1)const{
        V half=(b-a)*0.5f, center=a+half;
        for(int i=0;i<arena().count;i++){
            if(i==ignoreBlock)continue;
            auto& w=arena().walls[i];
            V off=center-V{w.x,w.z};
            float x=w.w*0.5f+margin, z=w.d*0.5f+margin;
            if(absVal(off.x)>x+absVal(half.x)||absVal(off.z)>z+absVal(half.z))continue;
            if(absVal(off.x*half.z-off.z*half.x)<=x*absVal(half.z)+z*absVal(half.x))return false;
        }
        return true;
    }
    V slide(V p,V delta,float r=0.41f)const{
        V next=p+delta;
        next.x=clamp(next.x,-mapLimit(),mapLimit());
        next.z=clamp(next.z,-mapLimit(),mapLimit());
        for(int i=0;i<arena().count;i++){
            auto& w=arena().walls[i];
            float x=w.w*0.5f+r,z=w.d*0.5f+r;
            if(absVal(next.x-w.x)>=x||absVal(next.z-w.z)>=z)continue;
            if(absVal(p.x-w.x)>=x-.00001f)next.x=w.x+(p.x<w.x?-x:x);
            else next.z=w.z+(p.z<w.z?-z:z);
        }
        return rimSafe(next,r);
    }
    V travel(V p,V step,float radius=.41f)const{
        for(int i=0;i<16;i++)p=slide(p,step*(1.f/16),radius);
        return p;
    }
    // Cache distances between obstacle corners when a gate opens,
    // then connect each moving actor and goal to their visible corners.
    static constexpr int CornerCapacity=maxCorners();
    V corners[CornerCapacity];
    float paths[CornerCapacity][CornerCapacity];
    float mapLimit()const{return map==1?36.f:23.f;}
    bool inBounds(V p)const{return absVal(p.x)<=mapLimit()&&absVal(p.z)<=mapLimit();}
    struct GoalRoutes{
        V goal;
        bool valid;
        float remaining[CornerCapacity],cost[CornerCapacity];
    };
    GoalRoutes partyRoutes[4],escapeRoutes;
    void buildRoutes(){
        escapeRoutes.valid=false;
        for(auto& route:partyRoutes)route.valid=false;
        const int count=arena().count*4;
        constexpr float unreachable=1e6f;
        bool usable[CornerCapacity];
        for(int i=0;i<count;i++){
            const auto& w=arena().walls[i/4];
            V point={w.x+(i&1?1:-1)*(w.w*0.5f+0.68f),w.z+(i&2?1:-1)*(w.d*0.5f+0.68f)};
            corners[i]=point;
            // A corner inside a neighbouring wall cannot be an endpoint of a clear segment.
            usable[i]=inBounds(point)&&clear(point,point,.44f);
            paths[i][i]=0;
            for(int j=0;j<i;j++){
                paths[i][j]=paths[j][i]=usable[i]&&usable[j]&&clear(point,corners[j],.44f)
                    ? (point-corners[j]).length() : unreachable;
            }
        }
        for(int k=0;k<count;k++)if(usable[k]){
            const float* through=paths[k];
            for(int i=0;i<count;i++){
                float* row=paths[i];
                const float toPivot=row[k];
                if(i==k||toPivot>=unreachable)continue;
                for(int j=0;j<count;j++)row[j]=low(row[j],toPivot+through[j]);
            }
        }
    }
    V pursue(V a,V goal,GoalRoutes* shared=nullptr)const{
        if(clear(a,goal,0.405f))return aroundVent(a,goal);
        const int count=arena().count*4;
        GoalRoutes local;
        GoalRoutes& routeCache=shared?*shared:local;
        if(!shared||!routeCache.valid||routeCache.goal.x!=goal.x||routeCache.goal.z!=goal.z){
            routeCache.valid=true;routeCache.goal=goal;
            for(int j=0;j<count;j++){
                routeCache.remaining[j]=clear(corners[j],goal,.405f)?(corners[j]-goal).length():1e6f;
                routeCache.cost[j]=-1;
            }
        }
        float best=1e6f;
        V route=goal;
        for(int i=0;i<count;i++){
            const float d=(corners[i]-a).length();
            if(!inBounds(corners[i])||d<0.2f||d+(corners[i]-goal).length()>=best||!clear(a,corners[i],0.405f))continue;
            float& via=routeCache.cost[i];
            if(via<0){
                via=routeCache.remaining[i];
                if(via>=1e6f)for(int j=0;j<count;j++)via=low(via,paths[i][j]+routeCache.remaining[j]);
            }
            if(d+via<best){best=d+via;route=corners[i];}
        }
        return aroundVent(a,route);
    }
    static float hordePace(int round,int type){
        constexpr float paces[]={1.0f,1.7f,2.65f,3.75f,5.0f};
        const int step=round<=1?0:round>=13?4:(round-1)/3;
        return paces[step]*(type==2?.90f:1.f);
    }
    Actor* addDead(V p,int type){
        for(auto& e:dead)if(e.hp<=0){
            if(nativeShore)for(int i=0;i<localPlayers;++i){
                player(i).forgetMarks(1ULL<<int(&e-dead));
                if(player(i).counterChain.source==int(&e-dead))player(i).counterChain={};
            }
            e={}; e.p=p; e.type=type; e.dir={0,1};
            e.maxHp=e.hp=(65+10*wave+1.15f*wave*wave)*(type==2?3.8f:type==1?0.74f:1);
            e.speed=hordePace(wave,type);
            if(type==3){e.speed=3.15f;e.hp=e.maxHp=63+chapter*5;}
            if(type==4){e.speed=1.05f;e.hp=e.maxHp=190+chapter*14;}
            if(nativeShore&&type<2)e.speed=low(e.speed,type==1?2.25f:1.85f);
            awaken(e);e.speed*=e.mind.gait;
            e.attack=.25f+roll(70)*.01f;living++;
            if(map==4&&!training){
                appointRegent(e);assignBellDiver(e);
                e.hp=e.maxHp*=1+.25f*echoPower();
            }
            return &e;
        }
        return nullptr;
    }
    static constexpr int waveBudget(int number){return 10+number*5;}
    bool heavyArrival()const{
        return (wave>=3&&pending%13==0)||(map==4&&pending==9&&wave<=2);
    }
    void nextWave(){
        // The dragon can still down a player during the intermission.
        revivePartnerOnClear();
        wave++; pending=waveBudget(wave); spawn=nativeShore?arrivalInterval():.5f;
        emit(Round,0,party[0].p,{},float(wave));
        if(dragon.state==10&&wave>=dragon.returnWave)relocateDragon();
        if(map==4)wakeNewt();
        if(wave==1){
            for(int i=0;i<(nativeShore?2:6);i++){
                if(spawnAtEntry(i%2,0,i/2,.08f+.18f*(i/2)))--pending;
            }
        }
    }
    static constexpr V OpeningPlaces[]={{0,9},{-2.7f,8},{2.7f,8},{0,11.6f}};
    void start(int hero,int level,unsigned randomSeed,bool expedition=false){
        *this={}; localPlayers=1;fillParty=true;handsReady=1; alertHandsFor=1.15f; seed=randomSeed; lootSeed=randomSeed^0xc53e394du; map=level; learned=7; powerScale=1;target=-1;
        nativeShore=expedition&&level==4;
        nativeCombat=expedition;
        raisedTerrain=expedition&&level==1;
        if(nativeCombat)dodges=2;
        opened=nativeShore?3:0;
        adventure=level==3;meadowActive=adventure;
        rebuildMap();
        if(adventure){dragon.p=dragon.lair=adventureBoss;dragon.maxHp=dragon.hp=920;dragon.range=14;dragon.dir={0,-1};}
        else{
            resetDragon();
            centaur.parked=CentaurSites[map].home;
            centaur.dir=CentaurSites[map].direction;
        }
        for(int i=0;i<partySize();i++){
            Actor& a=party[i]; a.type=(hero+i)%4; a.hp=a.maxHp=100;
            a.p=meadowActive&&!i?meadowStart:OpeningPlaces[i]; if(map==1)a.p.z+=23; a.dir={0,-1}; a.attack=1.4f+i*0.3f;
        }
        if(map==2)resetForest();
        restoreProgress(0,0);
        if(adventure)beginMeadowStage(0);else nextWave();
    }
    V spawnBesideLeader(int who)const{
        constexpr V offsets[]={{0,0},{-1.5f,0},{1.5f,0},{0,1.5f}};
        return travel(party[0].p,offsets[who]);
    }
    void prepareHuman(int who,int hero){
        auto& a=party[who];
        if(who){a={};a.p=spawnBesideLeader(who);a.dir=party[0].dir;}
        a.type=hero;a.boost=1;
        auto& ps=player(who);
        ps={};if(nativeCombat)ps.dodges=2;ps.powerScale=1;ps.target=-1;ps.handsReady=1;ps.alertHandsFor=1.15f;
        restoreProgress(0,0,who);
        queuedInput[who]={{},a.dir,0,-1,0};
    }
    void configureOnline(int count,const int* heroes){
        online=true;sharedCamera=false;fillParty=false;
        localPlayers=count<1?1:count>4?4:count;
        if(map==4&&!dragon.state)fitCourt();
        int used=0;
        for(int who=0;who<localPlayers;who++){
            int hero=heroes[who];
            if(hero<0||hero>=4||(used&(1<<hero))){
                hero=0;while(used&(1<<hero))++hero;
            }
            used|=1<<hero;
            prepareHuman(who,hero);
            thirdPerson[who]=false;
        }
        for(int i=localPlayers;i<4;i++)party[i]={};
    }
    void configureParty(int humans,bool fill,int hero2,bool shared){
        online=false;localPlayers=humans==2?2:1;fillParty=fill;sharedCamera=shared;
        if(map==4&&!dragon.state)fitCourt();
        int used=1<<party[0].type;
        if(localPlayers==2){
            const int requested=(hero2>=0&&hero2<4)?hero2:(party[0].type+1)%4;
            prepareHuman(1,requested);
            used|=1<<requested;
        }
        for(int i=localPlayers;i<4;i++){
            if(i>=partySize()){party[i]={};continue;}
            if(used&(1<<party[i].type))for(int h=0;h<4;h++)if(!(used&(1<<h))){party[i].type=h;break;}
            used|=1<<party[i].type;
        }
    }
    // Queue input only. Both humans advance on the single world tick.
    void secondInput(float,float mx,float mz,float dx,float dz,float pitch,int slot,int flags){
        queuedInput[1]={{mx,mz},{dx,dz},pitch,slot,flags};
    }
    // Inputs are keyed by canonical seat. The viewer never affects simulation order.
    void queueOnline(int who,PlayerInput input,bool third){
        if(!online||who<0||who>=localPlayers)return;
        // A delayed Use must match the prompt shown when pressed. Zero is
        // legacy input, 1..14 encode nearby()+1. Prompt 15 can only
        // execute a staggered target in range, never spend shards.
        const int prompt=(input.flags>>10)&15;
        if((input.flags&2)&&prompt){
            if(prompt==15){if(executionTarget(who)<0)input.flags&=~(2|0x3c00);}
            else if(nearby(who)!=prompt-1)input.flags&=~(2|0x3c00);
        }
        queuedInput[who]=input;
        thirdPerson[who]=third;
    }
    void stepOnline(float dt){
        if(!online)return;
        int dialogueFlags=0;
        for(int i=0;i<localPlayers;i++)dialogueFlags|=queuedInput[i].flags&48;
        if(dialogue&&dialogueFlags){
            contactMask=0;eventCount=0;
            advanceDialogue(dialogueFlags&32);
        }else{
            const auto input=queuedInput[0];
            const int f=input.flags;
            step(dt,input.move,input.facing,input.pitch,input.slot,f&1,f&2,f&4,f&8,{},f&128,f&256,f&16,f);
        }
        // Discard one-shot commands even if a cutscene interrupted this tick.
        for(int i=0;i<localPlayers;i++)queuedInput[i]={{},party[i].dir,0,-1,0};
    }
    void restoreSecondProgress(int totalXP,int chestBits){if(localPlayers==2)restoreProgress(totalXP,chestBits,1);}
    // Only Adventure keeps both players together for scripted encounters.
    static constexpr float AdventurePartyRange=18.f;
    bool adventureTether() const {
        return !online&&adventure&&sharedCamera&&localPlayers==2&&party[0].hp>0&&party[1].hp>0;
    }
    void setSharedCamera(bool shared){
        // Online camera changes arrive only in the same input stream as movement.
        if(online)return;
        sharedCamera=shared;
        if(adventureTether()&&(party[0].p-party[1].p).length()>AdventurePartyRange){
            party[1].p=travel(party[0].p,{1.35f,0},mounted(1)?MountedRadius:.41f);
        }
    }
    int closestHuman(V pos)const{
        int best=0;
        for(int i=1;i<localPlayers;i++)if(party[i].hp>0&&
            (party[best].hp<=0||(party[i].p-pos).length()<(party[best].p-pos).length()))best=i;
        return best;
    }
    // Called after start when the selected wizard has an existing profile.
    // The four level spells are derived from XP; chest discoveries are independent.
    void restoreProgress(int lifetimeXP,int chestBits,int who=0){
        auto& ps=player(who);
        ps.xp=lifetimeXP<0?0:lifetimeXP;
        ps.characterLevel=levelForXP(ps.xp);
        ps.nextLevelXP=xpToNextLevel(ps.characterLevel);
        ps.levelXP=ps.nextLevelXP?ps.xp-totalXPForLevel(ps.characterLevel):0;
        const int spellLevel=ps.characterLevel<LastSpellLevel?ps.characterLevel:LastSpellLevel;
        ps.learned=((1<<(3+spellLevel/2))-1)|(chestBits<0?0:chestBits&896);
        ps.maxMana=ps.castMana=party[who].maxHp=party[who].hp=capacityAtLevel(ps.characterLevel);
    }
    void grantXP(int amount){for(int who=0;who<localPlayers;who++)grantPlayerXP(amount,who);}
    void grantPlayerXP(int amount,int who){
        auto& ps=player(who);
        if(amount<=0)return;
        const int gained=amount>MaxWizardXP-ps.xp?MaxWizardXP-ps.xp:amount;
        ps.xp+=gained;
        ps.levelXP+=gained;
        while(ps.nextLevelXP && ps.levelXP>=ps.nextLevelXP){
            ps.levelXP-=ps.nextLevelXP;
            ps.nextLevelXP=xpToNextLevel(++ps.characterLevel);
            // Shared XP still advances a downed wizard's stats, but cannot revive them.
            ps.maxMana=ps.castMana=party[who].maxHp=capacityAtLevel(ps.characterLevel);
            if(party[who].hp>0)party[who].hp=party[who].maxHp;
            emit(LevelUp,who,party[who].p,{},primaryAttackAtLevel(ps.characterLevel),ps.characterLevel);
            if(ps.characterLevel<=LastSpellLevel && ps.characterLevel%2==0)unlock(2+ps.characterLevel/2,who);
        }
        if(!ps.nextLevelXP)ps.levelXP=0;
    }
    void unlock(int slot,int who=0){
        auto& ps=player(who);
        ps.learned|=1<<slot;
        emit(Learned,who,party[who].p,{},1,slot);
    }
#include "AstralDuels.inl"
#include "AstraLock.inl"
    void damage(Actor& e,float amount,bool personal,int caster=-1,V impulse={},float hitY=.62f,float offset=0,bool execution=false){
        if(e.hp<=0||e.pact)return;
        const int who=caster>=0&&caster<localPlayers?caster:0;
        const bool glass=map==4&&glassBody(e);
        const bool openShell=map==4&&((ink.phase==Unbound&&regent(e))||(glass&&newt.grounded));
        const float harm=amount*(e.hex>0?e.amp:1)*(personal?player(who).powerScale:1)*(openShell?2:1);
        if(personal&&harm>0)participate(who);
        e.hp-=harm;
        if(nativeCombat&&harm>0&&!glass&&!regent(e)){
            const int id=int(&e-dead);
            const auto bit=1ULL<<id;
            auto& hit=contacts[id];
            const float power=clamp(.25f+harm/high(1,e.maxHp)*1.5f+(directCharge?.28f:0.f),.25f,1.f);
            if(e.hp<=0||!(contactMask&bit)||power>=hit.strength){
                if(impulse.length()<.001f)impulse=caster>=0&&caster<partySize()?e.p-party[caster].p:e.dir*(-1.f);
                hit={e.p,impulse.unit(),e.dir,hitY,offset,power,e.entryLift,e.type,e.hp<=0,execution};
                contactMask|=bit;
            }
        }
        if(personal&&eventCount<MaxEvents/3)emit(Impact,who,e.p,{},harm);
        e.hurt=0.14f;
        if(e.hp>0){
            if(nativeShore&&personal&&harm>0)
                strain(e,who,harm/high(1.f,e.maxHp)*(directCharge?2.15f:1.38f));
            noticeCaster(e,personal?who:caster);return;
        }
        // A freshly spawned zombie can reuse this slot on the same tick.
        for(int i=0;i<localPlayers;++i){
            auto& state=player(i);
            if(nativeCombat){
                state.forgetMarks(1ULL<<int(&e-dead));
                if(state.counterChain.source==int(&e-dead))state.counterChain={};
            }
            if(state.autoLocked && state.target>=0 && state.target<MaxDead && &dead[state.target]==&e)
                state.autoLocked=false;
        }
        if(glass)scatterNewt();
        else rememberFallen(e);
        e.hp=0; living--; kills++;
        if(training){emit(Fall,e.type,e.p,{},1);return;}
        const int rewardXP=e.type==2?40:e.type==1?30:20;
        if(nativeShore&&!personal){
            for(int i=0;i<localPlayers;++i)if(assistLeft[i]>0)grantPlayerXP(rewardXP,i);
        }else grantXP(rewardXP);
        const int commonDrop=int(lootRoll(2));
        if(e.type<=2)dropShards(entryLootSpot(e),(e.type==2?4:0)+commonDrop);
        else {
            const int reward=personal?65:35;
            for(int i=0;i<localPlayers;i++)player(i).mana+=reward;
            // Dungeon creatures pay shards directly, but drop the same
            // zero or one mana orb as the walkers in their chamber.
            dropLoot(e.p,commonDrop,false);
        }
        const bool ivory=map==4&&regent(e);
        if(ivory)for(int i=0;i<localPlayers;i++)++ivoryKeys[i];
        emit(Fall,e.type,e.p,{},ivory||glass?2.f:personal?1.f:0.55f);
        if(adventure)finishEncounter();
    }
    void draw(int who=0){
        auto& ps=player(who);
        const bool key=map==4&&ivoryKeys[who]>0;
        if(ps.buyDelay>0||(party[who].p-arena().chest).length()>2.65f||(!key&&ps.mana<400))return;
        ps.buyDelay=.5f;
        if(key)--ivoryKeys[who];else ps.mana-=400;
        int pool[3],count=0;
        for(int i=7;i<10;i++)if(!(ps.learned&(1<<i)))pool[count++]=i;
        if(count)unlock(pool[roll(count)],who);
        else {ps.powerScale+=0.15f;emit(Purchase,who,arena().chest,{},ps.powerScale);}
    }
    // Both wings share an encounter slot. Track the selected body per
    // seat so crossing trajectories cannot pull focus onto the other ray.
    bool trackingMoon(int who)const{
        const auto& a=party[who];
        const auto& ps=player(who);
        if(nativeShore&&twinsApart()&&ps.autoLocked&&ps.target==MaxDead){
            const bool moon=(court.trackMask&(1<<who))!=0;
            const V p=moon?court.twin:dragon.p;
            if((p-a.p).length()<=36.f&&clear(a.p,p))return moon;
        }
        return moonInSight(a.p,a.dir);
    }
    V focusPoint(int who,int id)const{
        if(nativeShore&&id==MaxDead&&trackingMoon(who))return court.twin;
        return targetPoint(id);
    }
    // Keep a lock through strafing and crossing enemies. Reacquire only
    // after losing sight, range or the enemy, or releasing focus.
    int lockTarget(int who,float pitch=0,bool painting=false)const{
        const auto& ps=player(who);
        const auto& actor=party[who];
        const V p=actor.p;
        auto visible=[&](int id){
            return id>=MaxDead?clear(p,focusPoint(who,id)):visibleEnemy(p,dead[id]);
        };
        // If the tracked wing leaves sight, the other one must pass
        // the normal acquisition cone. Both share the MaxDead slot.
        const bool lostWing=nativeShore&&twinsApart()&&ps.autoLocked&&ps.target==MaxDead&&
            trackingMoon(who)!=bool(court.trackMask&(1<<who));
        if(ps.autoLocked && !lostWing && ps.target>=0 && targetAlive(ps.target) &&
           (!nativeCombat||inFocusCone(who,focusPoint(who,ps.target),pitch,ps.target==MaxDead,true))&&
           (focusPoint(who,ps.target)-p).length()<=36.f && visible(ps.target))return ps.target;
        float best=1e6f;
        int chosen=-1;
        for(int id=0;id<=MaxDead+(inForest()?4:0);++id){
            if(id>MaxDead?!treeHostile(id):!targetAlive(id))continue;
            const V delta=focusPoint(who,id)-p;
            const float distance=delta.length();
            if(distance>36.f)continue;
            const float alignment=actor.dir.dot(delta)/high(.01f,distance);
            // Native first and chase cameras turn with the lock. Prefer the
            // sight line and never spin to a fresh target behind the player.
            // Keep the browser's overhead fallback for threats on all sides.
            if(nativeCombat&&!inFocusCone(who,p+delta,pitch,id==MaxDead))continue;
            // A giant fills the sight even when a walker crosses its feet.
            // Keep deliberate off-axis choices and existing locks intact.
            float priority=0;
            if(nativeCombat&&alignment>.95f){
                // A centered boss keeps priority across the full 36 m
                // focus range. Wide near misses retain a smaller bias.
                if(id==MaxDead)priority=alignment>.99f?40.f:14.f;
                else if(id<MaxDead&&(regent(dead[id])||glassBody(dead[id]))&&alignment>.995f)
                    priority=37.f;
            }
            // A close zombie or a guardian must not monopolize a sweep.
            // Once charging, favor whatever actually crosses the reticle.
            const float score=painting?(1.f-alignment)*10000.f+(distance-priority)*.1f:
                                        distance+(1.f-alignment)*(nativeCombat?96.f:8.f)-priority;
            if(score<best && visible(id)){best=score;chosen=id;}
        }
        return chosen;
    }
    // Match the renderer's smooth six-metre climb. Overhead players steer
    // in the horizontal plane, so height is only relevant to eye-level aim.
    float terrainRise(V at)const{
        if(sharedCamera&&localPlayers==2)return 0;
        if(map==4&&!training){
            // Match Web/orreryHeight.js so aiming uphill follows the reticle.
            auto ease=[](float t){t=clamp(t,0.f,1.f);return t*t*(3-2*t);};
            const float quay=ease((at.z-11)/7),crown=ease((-1-at.z)/12);
            const float side=1.24f*ease((-7-at.x)/7)-.76f*ease((at.x-7)/7);
            return 3.12f*crown-1.14f*quay+side*(1-quay);
        }
        if(!raisedTerrain)return 0;
        const float t=clamp(((at-V{0,-2}).length()-9.f)/26.f,0.f,1.f);
        return 6.f*(1.f-t*t*(3.f-2.f*t));
    }
    int aim(V p,V dir,float pitch,bool focus,AimRay ray={},int who=0)const{
        const float floorY=terrainRise(p);
        const bool mountedView=mounted(who)&&ray.dir.dot(ray.dir)>.9f;
        const V eye=mountedView?p+ray.offset:p,forward=mountedView?ray.dir:dir;
        auto project=[&](V point,float y,float& side,float& height){
            const V d=point-eye;
            side=absVal(d.x*forward.z-d.z*forward.x);
            if(mountedView)height=absVal(ray.height+ray.slope*d.dot(forward)-y);
        };
        float best=100;
        int which=-1;
        if(dragonTarget()){
            const V body=moonInSight(p,dir)?court.twin:dragon.p;
            V d=body-p;float along=d.dot(dir),side=absVal(d.x*dir.z-d.z*dir.x);
            const float lift=adventure?0.f:(dragon.scale-1.f)*2.45f+terrainRise(body)-floorY;
            float height=absVal(pitch*(along+3.6f)-.5f-lift+riderLift(who)+player(who).jumpHeight);
            project(body,2.45f+lift,side,height);
            if(along>0&&along<36&&side<1.6f*rivalScale()+along*(focus?.085f:.14f)&&height<3*rivalScale()+along*.16f&&clear(p,body)){
                best=(high(0,side-.8f*rivalScale())+height*.2f)/(along+3)+along*.004f;which=MaxDead;
            }
        }
        for(int i=0;i<MaxDead;i++){
            auto& e=dead[i]; if(e.hp<=0)continue;
            V d=e.p-p; float along=d.dot(dir);
            float side=absVal(d.x*dir.z-d.z*dir.x);
            if(along<0||along>36)continue;
            const float lift=e.entryLift+terrainRise(e.p)-floorY;
            float height=absVal(pitch*(along+3.6f)+1.05f+riderLift(who)+player(who).jumpHeight-lift-(e.type==2?0.65f:0));
            project(e.p,lift+(e.type==2?1.85f:1.22f),side,height);
            if(side>0.82f+along*(focus?0.085f:0.14f))continue;
            if(height>2.1f+along*0.16f)continue;
            float score=(side+height*0.2f)/(along+3)+along*0.004f;
            if(score<best&&visibleEnemy(p,e)){best=score;which=i;}
        }
        // Unprovoked keepers require deliberate aim. Soft targeting and
        // secondary chains never select one to initiate a fight.
        if(inForest())for(int i=0;i<4;i++){
            const int id=FirstKeeper+i;
            if(!treeTarget(id))continue;
            const V q=trees[i].p,d=q-p;
            const float along=d.dot(dir);
            if(along<=0||along>36)continue;
            const float middle=i<3?2.3f:grovePhase==Sapling?.45f+3*groveTime/SaplingTime:4.1f;
            const float radius=i<3?1.12f:grovePhase==Sapling?.52f+1.5f*groveTime/SaplingTime:2.25f;
            float side=absVal(d.x*dir.z-d.z*dir.x);
            float height=absVal(pitch*(along+3.6f)+2.f+riderLift(who)+player(who).jumpHeight-middle);
            project(q,middle,side,height);
            const float score=(side+.12f*height)/(along+3)+along*.004f;
            if(side<radius+along*.022f&&height<middle+1&&score<best&&clear(p,q)){
                which=id;best=score;
            }
        }
        return which;
    }
    void splash(V point,const Spell& s,float amount,int slot=-1,int who=0){
        for(auto& e:dead)if(e.hp>0&&(e.p-point).length()<=s.radius&&visibleEnemy(point,e)){
            if(s.kind==freeze)e.stun=high(e.stun,s.duration);
            if(s.kind==repel){
                // Backdraft must not push a freshly parried enemy out of
                // execution range or interrupt a swing about to be parried.
                const bool counter=nativeCombat&&slot==1&&
                    (e.staggerLeft>0||(e.mind.victim==who&&e.mind.swipeLeft>0&&
                      e.mind.swipeLeft<=player(who).parryLeft));
                if(!counter){
                    if(!e.entrySlot)e.p=avoidLair(e.p,travel(e.p,(e.p-point).unit()*5));
                    e.stun=nativeCombat?high(e.staggerLeft,s.duration):s.duration;
                }
            }
            if(s.kind==curse){e.hex=s.duration;e.amp=s.power;continue;}
            if(s.kind==vortex&&!e.entrySlot)e.p=avoidLair(e.p,travel(e.p,(point-e.p)*0.42f));
            damage(e,amount,true,who,s.kind==vortex?point-e.p:e.p-point,s.kind==meteor?.92f:.5f);
        }
        if(inForest())for(int i=0;i<4;i++){
            const int id=FirstKeeper+i;
            if(!treeTarget(id)||(s.kind==sentry&&!treeHostile(id)))continue;
            if((trees[i].p-point).length()<=s.radius+1.f&&clear(point,trees[i].p))damageTree(id,amount,true,who);
        }
        if(!dragonTarget())return;
        auto hits=[&](V body){return (body-point).length()<=s.radius+1.2f*rivalScale()&&clear(point,body);};
        const bool primary=hits(dragon.p),secondary=twinsApart()&&hits(court.twin);
        if(!primary&&!secondary)return;
        if(reflectSpell(who,slot,amount))return;
        if(s.kind==curse){dragon.hex=s.duration;dragon.amp=s.power;return;}
        damageBodies(primary,secondary,amount,who);
        if(!dragonTarget()||dragon.staggerGrace>0)return;
        if(s.kind==freeze||s.kind==repel||s.kind==vortex){
            dragon.poise+=s.kind==vortex?.28f:.75f;
            if(dragon.poise>=1){
                dragon.poise=0;dragon.staggerGrace=5;dragonPhase(6,1.15f);
            }
        }
    }
    const Area* activeSentry(int who)const{
        for(const auto& z:zones)
            if(z.life>0&&z.owner==who&&spell(z.slot,who).kind==sentry)return &z;
        return nullptr;
    }
    int sentryAmmo(int who)const{
        const auto* z=activeSentry(who);
        return z?z->pods:0;
    }
    // The pod lands where the target was when it fired. A fast monster
    // can evade it, while a whole pack can be caught in the same blast.
    void tickSentry(Area& z,const Spell& s,float dt){
        if(z.flight>0){
            z.flight-=dt;
            if(z.flight<=0){
                splash(z.impact,s,s.power,z.slot,z.owner);
                emit(Pulse,z.owner,z.impact,{},s.radius,z.slot);
            }
        }
        // Keep the final projectile alive through impact. The zone has
        // no time limit, even when a whole wave passes out of sight.
        if(z.flight>0)return;
        if(!z.pods){z.life=0;return;}
        if(z.life<=0||z.tick>0)return;
        int best=-1;
        float nearest=0;
        for(int i=0;i<=MaxDead+(inForest()?4:0);i++)if(i>MaxDead?treeHostile(i):targetAlive(i)){
            const V point=targetPoint(i),gap=point-z.p;
            const float d2=gap.dot(gap);
            if(best>=0&&d2>=nearest)continue;
            if(i>=MaxDead?clear(z.p,point):visibleEnemy(z.p,dead[i])){
                nearest=d2;best=i;
            }
        }
        // The two native wings share an encounter slot, but an autonomous
        // sentry must still be able to see the nearer wing independently.
        bool moon=false;
        if(nativeShore&&twinsApart()&&dragonTarget()){
            const V gap=court.twin-z.p;
            moon=(best<0||gap.dot(gap)<nearest)&&clear(z.p,court.twin);
        }
        // Retry at a bounded rate without accumulating missed volleys.
        if(best<0&&!moon){z.tick=.08f;return;}
        --z.pods;
        z.flight=high(.001f,SentryFlight+z.tick);
        z.tick+=SentryInterval;
        z.impact=moon?court.twin:targetPoint(best);
        emit(SeedShot,z.owner,z.p,z.impact,z.flight,z.slot);
    }
    void aid(V point,const Spell& s){
        for(auto& a:party)if(a.hp>0&&(a.p-point).length()<=s.radius+0.01f){
            if(s.kind==haste){a.boostTime=s.duration;a.boost=s.power;}
            else a.hp=low(a.maxHp,a.hp+s.power);
        }
    }
    void cast(int slot,float pitch,int who=0,float chargeSeconds=0){
        auto& ps=player(who);
        if(slot<0||slot>=10||!(ps.learned&(1<<slot))||ps.cooldown[slot]>0||ps.lock>0||ps.windup>0)return;
        constexpr float preparations[]={.10f,.19f,.22f,.29f,.11f,.14f,.34f,.31f,.27f,.37f,.48f,.23f,.17f,.32f,.49f,.64f,.36f,.51f};
        if(spell(slot,who).kind==sentry&&activeSentry(who))return;
        const float charge=nativeCombat&&slot==0&&chargeSeconds>=ChargeStart?low(MaxCharge,chargeSeconds):0;
        const int cost=charge>0?primaryCost(charge):spellManaCost(slot);
        if(ps.castMana<cost)return;
        participate(who);
        ps.castMana-=cost;
        const Spell& s=spell(slot,who);
        ps.gestureSlot=slot;ps.shotCharge=charge;
        ps.shotMarks=charge>0?ps.bufferedMarks:0;
        ps.windupTotal=preparations[s.kind]+(slot>=7?.13f:0);
        if(party[who].type==1&&slot==6)ps.windupTotal=.58f;
        // Primary casts keep their repeat interval even with a short wind-up.
        if(slot==0)ps.windupTotal=low(ps.windupTotal,.14f);
        ps.windup=ps.windupTotal;
        ps.recovery=0;
        ps.cooldown[slot]=s.cooldown;
        emit(Gather,who,party[who].p,{},ps.windup,slot);
    }
    void releaseCast(float pitch,int who=0){
        auto& ps=player(who);
        const int slot=ps.gestureSlot;
        Actor& a=party[who];
        const Spell& s=spell(slot,who);
        // Snapshot once so leveling up mid-burst or mid-pierce never splits
        // damage across victims. Healing and other spell effects stay at base.
        const bool counter=nativeCombat&&slot==0&&ps.riposte>0;
        if(counter)ps.riposte=0;
        const float hitPower=s.power*(slot==0?primaryAttackAtLevel(ps.characterLevel)*primaryMultiplier(who,ps.shotCharge):1)*(counter?1.65f:1.f);
        ps.windup=0;
        ps.recoveryTotal=slot==0?.24f:slot>=7?.64f:.43f;
        ps.recovery=ps.recoveryTotal;
        a.casting=ps.recovery;
        ps.lock=slot==0?.075f:.15f;
        V p=a.p, dir=a.dir;
        V point;
        const bool hitMoon=ps.target==MaxDead&&(nativeShore||!ps.autoLocked)&&trackingMoon(who);
        if(hitMoon)point=court.twin;
        else if(ps.target>=0)point=targetPoint(ps.target);
        else if(mounted(who)&&riderSight.dir.dot(riderSight.dir)>.9f){
            // Project the crosshair to the ground, then measure the spell's
            // range from the caster and stop at any wall along the cast.
            const float depth=clamp(riderSight.height/high(.05f,-riderSight.slope),3,36);
            const V toGround=riderSight.offset+riderSight.dir*depth;
            const float distance=toGround.length();
            if(distance>.01f&&toGround.dot(dir)>.01f)dir=toGround*(1.f/distance);
            point=travel(p,dir*clamp(distance,3,16));
        }else point=travel(p,dir*clamp((2.f+riderLift(who)+ps.jumpHeight)/high(.05f,-pitch),3,16));
        // Preserve the aim BEFORE damage or crowd control moves the target.
        if(s.kind==sentry)point=travel(p,dir*3.55f+V{-dir.z,dir.x}*.95f);
        if(nativeCombat&&ps.shotMarks){
            const auto volley=validMarks(who,ps.shotMarks);
            ps.shotMarks=0;
            // Keep Wildthorn's normal lane when only one enemy was locked.
            const bool singlePierce=s.kind==pierce&&ps.target>=0&&ps.target<MaxDead&&volley==(1ULL<<ps.target);
            if(volley&&!singlePierce){
                int first=0;
                while(!(volley&(1ULL<<first)))++first;
                emit(Release,who,p,volleyPoint(first),ps.recovery,slot);
                fireVolley(who,volley,hitPower);
                return;
            }
        }
        emit(Release,who,p,point,ps.recovery,slot);
        switch(s.kind){
        case bolt: case drain: case chain: {
            emit(Beam,who,p,point,1,slot);
            if(ps.target<0)break;
            int id=ps.target;
            V origin=p;
            bool visited[FirstKeeper+4]={};
            for(int j=0;j<(s.kind==chain?(slot>=7?9:4):1);j++){
                visited[id]=true;
                const V from=j?targetPoint(id):point;
                if(id==MaxDead&&reflectSpell(who,slot,hitPower))break;
                if(id==MaxDead&&nativeShore&&hitMoon)damageDragon(hitPower,true,who,-1,true);
                else if(nativeCombat&&id<MaxDead){
                    const auto& foe=dead[id];
                    const V path=foe.p-origin;
                    const float body=foe.type==2?2.63f:foe.type==1?1.52f:1.73f;
                    float hitY=.68f,side=0;
                    if(!j&&!ps.autoLocked){
                        const float y=2.f+pitch*(path.dot(dir)+3.6f)+riderLift(who)+ps.jumpHeight
                            +terrainRise(p)-terrainRise(foe.p)-foe.entryLift;
                        hitY=clamp(y/body,.08f,.97f);
                        side=clamp((path.x*dir.z-path.z*dir.x)/(foe.type==2?.68f:.38f),-.94f,.94f);
                    }
                    damage(dead[id],hitPower,true,who,path,hitY,side);
                }else damageTarget(id,hitPower,true,who);
                origin=from;
                if(s.kind==drain)a.hp=low(a.maxHp,a.hp+s.power*0.16f);
                if(s.kind!=chain)break;
                float best=s.radius; int to=-1;
                for(int i=0;i<=MaxDead+(inForest()?4:0);i++)if(!visited[i]&&(i>MaxDead?treeHostile(i):targetAlive(i))){
                    V candidate=targetPoint(i);float d=(candidate-from).length();
                    if(d<best&&(i>=MaxDead?clear(from,candidate):visibleEnemy(from,dead[i]))){best=d;to=i;}
                }
                if(to<0)break;
                emit(Beam,-1,from,targetPoint(to),1,slot); id=to;
            }
            break;
        }
        case cone: case pierce:{
            // At contact the two centres can coincide. Keep the prior
            // heading so a zero vector cannot turn a lance into a miss.
            if(ps.target>=0&&(!nativeCombat||(point-p).length()>.0001f))dir=(point-p).unit();
            // Keep the defensive slot's brief protection on Wraith Claw.
            if(a.type==3&&slot==1)ps.invulnerable=high(ps.invulnerable,.6f);
            bool coneCast=s.kind==cone;
            const float range=coneCast?s.radius:(nativeCombat?36.f:34.f);
            auto inReach=[&](float along,float radius){
                return nativeCombat?along>=0&&along<=range+radius:along>0&&along<range+radius;
            };
            for(auto& e:dead)if(e.hp>0){
                V d=e.p-p;float along=d.dot(dir);
                if(inReach(along,0)&&absVal(d.x*dir.z-d.z*dir.x)<(coneCast?0.8f+along*0.65f:s.radius+0.32f)&&visibleEnemy(p,e))damage(e,hitPower,true,who,dir,coneCast?.54f:.72f);
            }
            if(dragonTarget()){
                auto hits=[&](V body){
                    V d=body-p;float along=d.dot(dir);
                    return inReach(along,1.2f*rivalScale())&&absVal(d.x*dir.z-d.z*dir.x)<1.2f*rivalScale()+(coneCast?.8f+along*.65f:s.radius+.32f)&&clear(p,body);
                };
                damageBodies(hits(dragon.p),twinsApart()&&hits(court.twin),hitPower,who,slot);
            }
            if(inForest())for(int i=0;i<4;i++){
                const V delta=trees[i].p-p;const float along=delta.dot(dir);
                if(treeTarget(FirstKeeper+i)&&along>0&&along<range+1&&
                   absVal(delta.x*dir.z-delta.z*dir.x)<(coneCast?1.f+along*.65f:s.radius+.55f)&&clear(p,trees[i].p))
                    damageTree(FirstKeeper+i,hitPower,true,who);
            }
            emit(Beam,who,p,travel(p,dir*range),coneCast?3:1.6f,slot);
            break;
        }
        case ward:
            // The Well and the tide chart grant a longer ward in the Orrery.
            // A defensive cast can replenish it, but cannot shorten it or stack HP.
            if(map==4&&a.shield>0&&a.shieldTime>0){
                a.shield=high(a.shield,s.power);
                a.shieldTime=high(a.shieldTime,s.duration);
            }else{a.shield=s.power;a.shieldTime=s.duration;}
            emit(Pulse,who,p,{},1.65f,slot);break;
        case heal:case haste:aid(p,s);emit(Pulse,who,p,{},s.radius,slot);break;
        case sentry:case sanctuary:case vortex:case storm:case meteor:{
            if(s.kind==sanctuary)point=p;
            for(auto& z:zones)if(z.life<=0){
                if(s.kind==sentry)z={point,1,SentryDelay,slot,who,{},0,SentryCapacity};
                else{
                    const float delay=s.kind==storm&&a.type==0&&slot==9?.32f:0;
                    z={point,high(0.1f,s.duration),delay,slot,who,{},0};
                }
                emit(Mark,who,point,{},s.radius,slot);break;
            }
            break;
        }
        default:
            if(s.kind==nova||s.kind==repel)point=a.p;
            else emit(Beam,who,p,point,1,slot);
            splash(point,s,hitPower,slot,who);emit(Pulse,who,point,{},s.radius,slot);
        }
    }
#include "AllyBehaviour.inl"
#include "HordeBehaviour.inl"
    int crowdPositions(V* neighbours)const{
        int count=0;
        for(const auto& other:dead)if(other.hp>0&&!other.pact)neighbours[count++]=other.p;
        return count;
    }
    void shamble(Actor& e,float dt){
        V neighbours[MaxDead];
        shamble(e,dt,neighbours,crowdPositions(neighbours));
    }
    float incomingDamage(float amount)const{
        return map==4?amount*(1+.15f*echoPower()):amount;
    }
    void wound(int victim,V origin,float amount,bool continuous=false,int threat=-1){
        if(nativeCombat&&victim>=0&&victim<localPlayers&&party[victim].hp>0&&!soaring(victim)&&
           counterThreat(victim,origin,amount,threat))return;
        if(victim<0||victim>=partySize()||soaring(victim)||(victim<localPlayers&&(player(victim).invulnerable>0||protectedByBarrier(victim)||inMeadowCamp(party[victim].p))))return;
        Actor& a=party[victim];
        amount=incomingDamage(amount);
        if(victim<localPlayers&&a.hp>0&&reflectStrength[victim]>0){
            amount=reflectIncoming(victim,origin,amount);
            if(amount<=0)return;
        }
        const float blocked=low(a.shield,amount);a.shield-=blocked;
        if(map==4&&a.shield<=0)a.shieldTime=0;
        const float damage=victim<localPlayers?interceptDamage(victim,amount-blocked):amount-blocked;
        applyHealthDamage(victim,origin,damage,continuous);
    }
    void applyHealthDamage(int victim,V origin,float damage,bool continuous){
        Actor& a=party[victim];
        a.hp=high(0,a.hp-damage);
        a.returnTime=15;
        // A sustained stream respects active protection. Throttle its sound and
        // shake independently so each slice can drain shields and health.
        if(!continuous||a.hurt<=0||a.hp<=0){
            a.hurt=.45f;
            emit(Hit,victim,origin,a.p,damage);
        }
        if(victim<localPlayers){
            if(!continuous)player(victim).invulnerable=.42f;
            if(a.hp<=0){
                a.moving=a.casting=0;
                auto& ps=player(victim);
                ps.counterChain={};
                ps.autoLocked=ps.jumpHeld=ps.sprinting=false;ps.target=-1;
                ps.cancelCharge();ps.shotCharge=0;ps.shotMarks=0;
                ps.parryLeft=ps.riposte=ps.dodgeLeft=ps.executeLeft=0;
                ps.weakPoint=0;ps.useHeld=false;
                if(map==4)orrery.surf[victim]=0;
                ps.windup=ps.recovery=ps.jumpHeight=ps.jumpVelocity=0;
                ps.wardTarget=0;ps.wardWork=0;
                if(!hasSurvivor())over=true;
            }
        }
    }
    V boundedMove(int who,V before,V after,float radius)const{
        if(!adventureTether())return after;
        const V other=party[1-who].p,gap=after-other;
        const float oldDistance=(before-other).length(),limit=high(AdventurePartyRange,oldDistance);
        if(gap.length()<=limit)return after;
        const V bounded=other+gap.unit()*limit;
        return clear(before,bounded,radius)?bounded:before;
    }
    void movePlayer(int who,float dt,V move,V facing,float pitch,int active,bool jump,bool use,bool focus,bool sprint,AimRay ray,bool wardHeld,bool focusOverride=false,int expected=-1,bool primaryHeld=false,int duelFlags=0){
        auto& ps=player(who);Actor& hero=party[who];
        ps.sprinting=false;
        if(hero.hp<=0)return;
        ps.invulnerable=decay(ps.invulnerable,dt);ps.lock=decay(ps.lock,dt);ps.buyDelay=decay(ps.buyDelay,dt);
        ps.castMana=low(ps.maxMana,ps.castMana+dt*5);
        for(float& c:ps.cooldown)c=decay(c,dt*hero.boost);
        if(facing.dot(facing)>.01f)hero.dir=facing.unit();
        hero.moving=low(1,move.length());
        if(move.length()>1)move=move.unit();
        if(nativeCombat){
            tickDuel(who,dt,move,duelFlags);
            if(ps.executeLeft>0){
                hero.moving=0;
                return;
            }
            if(ps.dodgeLeft>0){jump=sprint=false;active=-1;primaryHeld=wardHeld=false;use=false;}
            if(use&&expected>=100){
                const int victim=expected-100;
                if(executionTarget(who)==victim){finishDuel(who,victim);return;}
                // Another seat may have finished it. Never spend the X press elsewhere.
                use=false;
            }
        }
        if(map==4&&flyPassage(who,dt,move,facing,jump)){ps.cancelCharge();ps.shotCharge=0;ps.shotMarks=0;return;}
        if(map==4)orrery.surf[who]=decay(orrery.surf[who],dt);
        const float speed=surfing(who)?(focus?4.5f:10.5f):
                          mounted(who)?(focus?5.4f:ridingCrest(who)?12.2f:9.f):(focus?3.3f:sprint?7.f:5.1f);
        const float radius=mounted(who)?MountedRadius:.41f;
        V previous=hero.p;
        const V displacement=nativeCombat&&ps.dodgeLeft>0
            ?ps.dodgeDir*(low(ps.dodgeLeft,dt)*DodgeSpeed):move*(dt*speed*hero.boost);
        const V next=slide(hero.p,displacement,radius);
        hero.p=boundedMove(who,previous,next,radius);
        // Both clients derive the presentation from the sprint bit and
        // actual travel, including analog movement and wall collisions.
        ps.sprinting=sprint&&!focus&&!mounted(who)&&!surfing(who)&&
            (hero.p-previous).length()>dt*.07f;
        if(map==4&&enterPassage(who,previous,jump)){ps.cancelCharge();ps.shotCharge=0;ps.shotMarks=0;return;}
        if(jump&&!ps.jumpHeld&&ps.jumpHeight==0&&ps.jumpVelocity==0){
            ps.jumpVelocity=5.9f;
            emit(JumpTakeoff,who,hero.p,hero.p);
        }else if(onStrand()&&jump&&!ps.jumpHeld&&ps.jumpHeight>.45f&&ps.jumpVelocity>DiveVelocity){
            ps.jumpVelocity=DiveVelocity;
        }
        ps.jumpHeld=jump;
        if(ps.jumpVelocity!=0||ps.jumpHeight>0){
            const float gravity=onStrand()?10.2f:19.6f;
            ps.jumpHeight+=dt*(ps.jumpVelocity-.5f*gravity*dt);
            ps.jumpVelocity-=gravity*dt;
            if(ps.jumpHeight<=0&&ps.jumpVelocity<=0){
                if(onStrand()&&ps.jumpVelocity<=DiveVelocity){
                    // Recover the height where the dive began from v² = u² + 2gh.
                    // Keeping overshoot below the floor cancels the final partial tick.
                    const float drop=ps.jumpHeight+(ps.jumpVelocity*ps.jumpVelocity-DiveVelocity*DiveVelocity)/(2*gravity);
                    breakSalt(who,drop);
                }
                ps.jumpHeight=ps.jumpVelocity=0;
            }
        }
        const V traveled=hero.p-previous;
        if(mounted(who)&&traveled.dot(traveled)>.000001f){
            const float distance=traveled.length();
            centaur.dir=traveled*(1.f/distance);
            stampede(who,previous,distance,dt,centaur.dir);
        }else if(surfing(who)&&traveled.dot(traveled)>.000001f){
            const float distance=traveled.length();
            orrery.bearing[who]=traveled*(1.f/distance);
            stampede(who,previous,distance,dt,orrery.bearing[who]);
        }
        if(map==0&&!training&&crossAbbeyMirror(who,previous))ray={};
        if(mounted(who))riderSight=ray;
        // Bit 256 reverses the Endless camera default for this player's focus.
        // Only the browser Adventure uses its legacy third-person default.
        const bool overhead=!online&&localPlayers==2&&sharedCamera;
        const bool autoAim=focus&&(adventure&&!nativeCombat?((online?thirdPerson[who]:sharedCamera)&&!focusOverride)
                                             :(overhead!=focusOverride));
        const bool painting=nativeCombat&&autoAim&&(primaryHeld||(active==0&&ps.primaryCharge>0));
        if(nativeCombat&&autoAim){
            const int action=(duelFlags>>14)&3;
            if(action)switchLock(who,action,pitch);
            else if(painting){
                // Re-score along the raw sight line while painting a volley.
                ps.autoLocked=false;
            }
        }
        const int picked=autoAim?lockTarget(who,pitch,painting):aim(hero.p,hero.dir,pitch,focus,mounted(who)?ray:AimRay{},who);
        if(nativeShore&&twinsApart()){
            if(autoAim&&picked==MaxDead&&trackingMoon(who))court.trackMask|=1<<who;
            else court.trackMask&=~(1<<who);
        }
        ps.target=picked;
        ps.autoLocked=autoAim&&ps.target>=0;
        if(nativeCombat&&(!ps.autoLocked||picked!=MaxDead||(court.brokenMask&(1<<ps.weakPoint))||
            (ps.weakPoint==3&&!court.staggerLeft)))ps.weakPoint=0;
        if(ps.autoLocked){
            const V delta=focusPoint(who,ps.target)-hero.p;
            if(delta.dot(delta)>.0001f)hero.dir=delta.unit();
        }
        if(!adventure)workOnWard(dt,wardHeld,who);
        if(nativeCombat){
            assistLeft[who]=decay(assistLeft[who],dt);
            if(ps.wardWork>0||traveled.dot(traveled)>.000001f)participate(who);
        }
        if(use&&aimedEntry(who)<0){
            const bool outside=meadowActive;
            interact(who,expected);
            if(dialogue||meadowActive!=outside)return;
        }
        if(nativeCombat){
            // Keep a near-ready tap for at most 120 ms. A secondary or
            // combined-button action must never leave a surprise shot behind.
            ps.bufferLeft=decay(ps.bufferLeft,dt);
            if(!ps.bufferLeft)ps.bufferedMarks=0;
            // A simultaneous LT/RT release still spends the marks acquired
            // on the previous tick. Dropping LT alone returns to a free shot.
            if(painting)ps.marks=validMarks(who,ps.marks)|focusMarks(who);
            else if(active!=0)ps.marks=0;
            if(active>0)ps.cancelCharge();
            else if(active==0){
                if(!ps.bufferLeft||ps.primaryCharge>ps.bufferedCharge){
                    ps.bufferLeft=.12f;
                    ps.bufferedCharge=ps.primaryCharge;
                    ps.bufferedMarks=ps.primaryCharge>=ChargeStart?ps.marks:0;
                }
                ps.primaryCharge=0;
            }else if(primaryHeld){
                ps.primaryCharge=low(MaxCharge,ps.primaryCharge+dt);
            }else ps.primaryCharge=0;
            if(!ps.primaryCharge)ps.marks=0;
        }
        if(ps.windup>0){
            ps.windup-=dt*hero.boost;
            if(ps.windup<=0){
                directCaster=nativeCombat&&ps.gestureSlot==0?who:-1;
                directCharge=directCaster>=0&&ps.shotCharge>=ChargeStart;
                releaseCast(pitch,who);
                directCharge=false;directCaster=-1;
            }
        }else{
            ps.recovery=decay(ps.recovery,dt);
            if(!ps.recovery)ps.shotCharge=0;
            if(nativeCombat&&ps.bufferLeft>0){
                if(!ps.cooldown[0]&&!ps.lock&&ps.castMana>=spellManaCost(0)){
                    // Spend only on commitment. Low mana still buys the
                    // strongest affordable shot, down to a regular tap.
                    cast(0,pitch,who,affordableCharge(who,ps.bufferedCharge));
                    ps.bufferedCharge=ps.bufferLeft=0;
                    ps.bufferedMarks=0;
                }
            }else cast(active,pitch,who);
        }
    }
    void step(float dt,V move,V facing,float pitch,int active,bool jump,bool use,bool focus,bool sprint,AimRay ray={},bool wardHeld=false,bool focusOverride=false,bool primaryHeld=false,int duelFlags=0){
        contactMask=0;eventCount=0;
        if(nativeCombat&&(over||won||courtScene()||descending()||whaleScene())){
            for(int i=0;i<localPlayers;i++){
                player(i).cancelCharge();
                player(i).counterChain={};
            }
        }
        if(over||won)return;
        // The final shot lives on the guardian clock. Preserve every
        // pending wave, attack and collection timer across the cut.
        if(courtScene()&&!descending()&&!whaleScene()){
            advanceDragon(dt);
            // An interrupted swipe can be a single tick from contact.
            // Give native players one fresh reaction window when control
            // returns. Crossings already protect players in arriveBelow.
            if(nativeShore&&!courtScene()&&!descending()){
                for(int i=0;i<localPlayers;++i){
                    if(party[i].hp<=0)continue;
                    auto& ps=player(i);
                    ps.invulnerable=high(ps.invulnerable,.45f);
                }
            }
            return;
        }
        if(duelPhase==1){advancePotion(dt);return;}
        if(duelPhase==3){advanceEscape(dt);return;}
        if(dialogue)return;
        if(map==2&&!training&&forestMovie()){tickForest(dt);return;}
        if(localPlayers==1&&calls[0].channel>0&&canInvoke(0)){
            // During solo speech only locomotion and the channel safety timeout advance.
            auto& hero=party[0];
            if(facing.dot(facing)>.01f)hero.dir=facing.unit();
            hero.moving=low(1,move.length());
            if(move.length()>1)move=move.unit();
            const V previous=hero.p;
            hero.p=slide(hero.p,move*(dt*(sprint?7.f:5.1f)),mounted(0)?MountedRadius:.41f);
            player(0).sprinting=sprint&&!mounted(0)&&(hero.p-previous).length()>dt*.07f;
            calls[0].channel=decay(calls[0].channel,dt);
            return;
        }
        if(descending()){
            crossing.left=decay(crossing.left,dt);
            if(!crossing.left)arriveBelow();
            return;
        }
        // The input clock stays at 60/30 Hz, including in a party. Every
        // peer derives the same world speed from the same parry state.
        if(nativeCombat&&counterActive()){
            for(int i=0;i<localPlayers;++i){
                const auto& in=queuedInput[i];
                advanceCounter(i,dt,i?in.flags:duelFlags,i?in.slot:active);
                if(courtScene()||descending()||won||over)return;
            }
            dt*=CounterSpeed;
        }
        age+=dt;
        if(whaleScene()){
            nacre.introduction=decay(nacre.introduction,dt);
            nacre.flight=Passage-nacre.introduction;
            return;
        }
        if(volcanoMovie()){evacuateSummit(dt);advanceDragon(dt);advanceEruption(dt);return;}
        for(int i=0;i<partySize();i++){
            Actor& a=party[i];
            a.shieldTime=decay(a.shieldTime,dt);if(a.shieldTime<=0)a.shield=0;
            a.boostTime=decay(a.boostTime,dt);if(a.boostTime<=0)a.boost=1;
            a.attack=decay(a.attack,dt*a.boost);a.hurt=decay(a.hurt,dt);a.casting=decay(a.casting,dt);
            if(a.hp>0&&a.returnTime>0)a.returnTime=decay(a.returnTime,dt);
            if(a.hp>0){
                if(i<localPlayers)a.hp=low(a.maxHp,a.hp+dt*2);
                else if(a.returnTime<=10)a.hp=low(a.maxHp,a.hp+dt*3);
            }
        }
        prepareDivine(dt);
        tickCalls(dt);
        if(!storyMoving()&&!hordeFrozen())advancePacts(dt);
        if(storyMoving())return;
        if(!adventure)for(auto& wall:entryWards)wall.flash=decay(wall.flash,dt*2.5f);
        const bool outside=meadowActive;
        bool focusing[4]={focus};
        int expected[4]={-1,-1,-1,-1};
        // Resolve each Use press against the same starting world. Ignore
        // commands queued while down, even if revived earlier in seat order.
        unsigned activeSeats=0;
        for(int who=0;who<localPlayers;who++){
            if(party[who].hp<=0)continue;
            activeSeats|=1u<<who;
            const bool pressed=who?(queuedInput[who].flags&2)!=0:use;
            if(nativeCombat){
                const bool previous=player(who).useHeld;
                player(who).useHeld=pressed;
                if(previous&&pressed){
                    if(!who)use=false;else queuedInput[who].flags&=~2;
                    continue;
                }
            }
            if(!pressed)continue;
            const int flags=who?queuedInput[who].flags:duelFlags;
            const int prompt=(flags>>10)&15;
            const int victim=(!online||!prompt||prompt==15)?executionTarget(who):-1;
            expected[who]=victim>=0?100+victim:nearby(who);
            // A scene transition supersedes concurrent casts and movement,
            // whichever seat initiated it. Do not charge for a cancelled cast.
            if(localPlayers>1&&(expected[who]==8||expected[who]==11)){
                interact(who,expected[who]);
                if(dialogue||outside!=meadowActive)break;
            }
        }
        if(!dialogue&&outside==meadowActive)
            movePlayer(0,dt,move,facing,pitch,active,jump,use,focus,sprint,ray,wardHeld,focusOverride,expected[0],primaryHeld,duelFlags);
        for(int who=1;who<localPlayers;who++){
            const auto input=queuedInput[who];
            queuedInput[who]={{},{},0,-1,0};
            if(!(activeSeats&(1u<<who))||dialogue||storyMoving()||meadowActive!=outside)continue;
            const int f=input.flags;
            focusing[who]=(f&4)!=0;
            movePlayer(who,dt,input.move,input.facing,input.pitch,input.slot,f&1,f&2,f&4,f&8,{},f&128,f&256,expected[who],f&16,f);
        }
        if(meadowActive!=outside)return;
        if(daybreakScene())return;
        collectShards();
        if(!adventure)discoverDragon();
        if(dialogue||storyMoving())return;
        Actor& hero=party[0];
        for(auto& z:zones)if(z.life>0){
            z.tick-=dt;
            auto& s=spell(z.slot,z.owner);
            if(s.kind==sentry){tickSentry(z,s,dt);continue;}
            z.life-=dt;
            if(s.kind==meteor){
                if(z.life<=0){splash(z.p,s,s.power,z.slot,z.owner);emit(Strike,z.owner,z.p,{},s.radius,z.slot);}
            }else if(z.tick<=0&&z.life-z.tick>.0001f){
                // Count scheduled pulses before expiry, never a bonus tick
                // if the frame straddles the exact end of the field.
                z.tick+=0.5f;
                if(s.kind==sanctuary)aid(z.p,s);else splash(z.p,s,s.power,z.slot,z.owner);
                emit(Pulse,z.owner,z.p,{},s.radius,z.slot);
            }
        }
        if(storyMoving()||daybreakScene())return;
        if(map==2&&!training)tickForest(dt);
        if(map==4&&!training){tickOrrery(dt);tickNacre(dt);tickRegent(dt);tickBellDivers(dt);tickNewt(dt);if(descending())return;}
        for(int i=localPlayers;i<partySize();i++){allyAI(i,dt);if(storyMoving()||daybreakScene())return;}
        // Movement stays in slot order. A compact position array keeps the crowd
        // separation loop cache-friendly and skips empty slots on early waves.
        V neighbours[MaxDead];
        const int count=crowdPositions(neighbours);
        int index=0;
        bool raiseHands=focus || primaryCharge>0 || castStage()!=0 || hero.hurt>0 || ((dragon.state>=2 && dragon.state<=6)||dragon.state>=13);
        for(auto& e:dead)if(e.hp>0&&!e.pact){
            if(nativeCombat)e.staggerLeft=decay(e.staggerLeft,dt);
            const V reach=e.p-hero.p;
            if(reach.dot(reach)<49.f) raiseHands=true;
            if(training){
                e.hurt=decay(e.hurt,dt);e.stun=decay(e.stun,dt);e.hex=decay(e.hex,dt);
            }else if(!hordeFrozen()&&!(map==4&&glassBody(e)))shamble(e,dt*(1-e.slow),neighbours,count);
            if(meadowActive&&e.p.x<0)e.p.z=low(e.p.z,meadowSafeLine-.5f);
            neighbours[index++]=e.p;
        }
        alertHandsFor=raiseHands?1.4f:decay(alertHandsFor,dt);
        for(int who=1;who<localPlayers;who++){
            auto& ps=player(who);
            bool alerted=focusing[who]||ps.primaryCharge>0||ps.castStage()!=0||party[who].hurt>0||dragonTarget();
            for(int i=0;i<count&&!alerted;i++){const V reach=neighbours[i]-party[who].p;alerted=reach.dot(reach)<49;}
            ps.alertHandsFor=alerted?1.4f:decay(ps.alertHandsFor,dt);
            ps.handsReady+=((ps.alertHandsFor>0?1.f:0.f)-ps.handsReady)*clamp(dt*(ps.alertHandsFor>0?12.f:1.65f),0.f,1.f);
        }
        const float change=alertHandsFor>0 ? 12.f : 1.65f;
        handsReady+=((alertHandsFor>0?1.f:0.f)-handsReady)*clamp(change*dt,0.f,1.f);
        if(training)return; // A cleared demonstration never schedules a new wave.
        if(adventure){advanceAdventure(dt);return;}
        advanceDragon(dt*(1-dragonSlow));advanceEruption(dt);
        if(hordeFrozen()||hordeFleeing()||daybreakScene())return;
        if(pending>0&&living<waveCapacity()){
            spawn-=dt;
            if(spawn<=0){
                const bool heavy=heavyArrival();
                const int kind=heavy?2:wave>=10&&roll(100)<30?1:0;
                if(spawnSurvivorWaveEnemy(kind))--pending;
                spawn=arrivalInterval();
            }
        }
        if(!living&&!pending&&!over&&!(map==4&&(belowGlass()||dragon.round==6))){
            if(pause<=0){
                pause=9;
                if(map==4)callNacre();
                revivePartnerOnClear();
                for(auto& a:party){a.hp=a.maxHp;a.returnTime=0;}
            }else if((pause-=dt)<=0){
                pause=0;
                if(lastSaltWave())lastHour();
                else nextWave();
            }
        }
    }
};
}
