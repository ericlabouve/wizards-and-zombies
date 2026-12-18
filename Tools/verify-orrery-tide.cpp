#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>
using namespace Night;
static Simulation g;
static constexpr float dt=1.f/60;
static void prepare(int humans=1,bool fill=false,bool shared=false){
    g.start(0,4,1773);
    g.configureParty(humans,fill,1,shared);
    for(auto& e:g.dead)e={};
    g.living=0;g.pending=1;g.spawn=500;
}
static void step(bool jump=false){
    g.step(dt,{},g.party[0].dir,0,-1,jump,false,false,false);
}
static void waitForFront(float position){
    for(int n=0;n<2400;n++){
        g.tickOrrery(dt);
        if(g.tideFront()>=position)return;
    }
    assert(false&&"tide did not arrive");
}
static void nextTide(){
    const int serial=g.orrery.serial;
    for(int n=0;n<600;n++){
        g.tickOrrery(dt);
        if(g.orrery.serial>serial)return;
    }
    assert(false&&"tide did not end");
}
static void jumpWindow(){
    for(int lead:{0,1,6,18,30,42}){
        prepare();
        const V spawn=g.party[0].p;
        for(int n=0;n<900;n++){
            step(n==742-lead);
            if(g.orrery.crossed)break;
        }
        // First contact is at 12.375 seconds with a stationary player.
        assert(g.age>12.35f&&g.age<12.4f);
        const bool jumped=lead>=6&&lead<=30;
        assert((g.orrery.outcome[0]==-2)==jumped);
        assert((g.party[0].hp==100)==jumped);
        assert((g.party[0].p.z==spawn.z)==jumped);
        if(!jumped)assert(g.party[0].p.z>spawn.z+2);
        for(int n=0;n<120;n++)step();
        assert(!g.jumpHeight&&g.party[0].hp>=83);
    }
}
static void protections(){
    prepare(1,true);
    g.party[0].p={0,13}; // pushed toward a closed gate
    waitForFront(14);
    assert(g.party[0].hp<100&&g.party[0].p.z<14);
    assert(g.clear(g.party[0].p,g.party[0].p,.4f));
    for(int i=1;i<4;i++)assert(g.party[i].hp==100);
    prepare();g.party[0].shield=100;
    waitForFront(10);
    assert(g.party[0].hp==100&&g.party[0].shield<100&&g.party[0].p.z==9);
    prepare();g.invulnerable=1;
    waitForFront(10);
    assert(g.party[0].hp==100&&g.party[0].p.z==9);
    prepare(2);g.party[1].hp=0;
    waitForFront(10);g.party[1].hp=50;
    waitForFront(13);
    assert(g.orrery.outcome[1]==-4&&g.party[1].hp==50);
    prepare();g.dragon.state=11;g.dragon.round=3;
    g.tickOrrery(dt);assert(!g.orrery.serial);
    prepare();g.pause=1;
    for(int n=0;n<600;n++)g.tickOrrery(dt);
    assert(g.orrery.time==-8);
}
static void reflect(){
    prepare(2);
    g.party[0].p=g.party[1].p=g.Resonators[0];
    g.castMana=g.second.castMana=1;
    auto* ally=g.addDead({1,2},0);ally->pact=1;
    auto* entering=g.addDead({1,1},0);entering->entrySlot=1;
    auto* blocked=g.addDead({0,-9},0);
    auto* brute=g.addDead({-2,2},2);
    auto* first=g.addDead({3,2},0);
    auto* second=g.addDead({1,5},0);
    auto* distant=g.addDead({0,9},0);
    waitForFront(4);
    assert(ally->hp==ally->maxHp&&entering->hp==entering->maxHp&&blocked->hp==blocked->maxHp);
    assert(g.kills==2&&first->hp==0&&second->hp==0&&distant->hp==distant->maxHp);
    assert(brute->stun>0&&brute->hp>0&&brute->hp<brute->maxHp);
    assert(g.mana==1&&g.second.mana==1&&g.castMana==9&&g.second.castMana==9);
    assert(g.orrery.streak==1&&g.orrery.fired==1);
    assert(g.orrery.outcome[0]==1&&g.orrery.outcome[1]==6);
    assert(g.party[0].hp==100&&g.party[1].hp==100);
    int beams=0;
    for(int i=0;i<g.eventCount;i++)beams+=g.events[i].type==Beam;
    assert(beams==3);
}
static void survey(){
    prepare();
    for(int i=1;i<7;i++)assert(g.resonatorAt(g.Resonators[i])<0);
    g.opened=63;g.rebuildMap();
    for(int i=0;i<7;i++){
        const auto site=g.Resonators[i];
        assert(g.accessible(site)&&g.clear(site,site,g.ResonatorRadius));
        g.party[0].p=site;
        waitForFront(23);
        assert(g.orrery.fired==1<<i);
        assert(g.orrery.streak==(i>=3?4:i+1));
        assert(g.orrery.chart==(2<<i)-1);
        nextTide();
    }
    assert(g.party[0].shield==100&&g.party[0].shieldTime==45);
    g.party[0].shield=0;
    waitForFront(23); // repeated pad resets streak, no second secret reward
    assert(g.orrery.streak==1&&!g.party[0].shield);
    g.wave=30;nextTide();assert(g.orrery.speed==13);
    g.party[0].p={0,9};
    waitForFront(23);nextTide();
    assert(g.orrery.streak==0);
}
static void coop(){
    for(bool shared:{false,true}){
        prepare(2,false,shared);
        g.party[0].p=g.Resonators[0];
        g.party[1].p={3,2};
        for(int n=0;n<730;n++){
            g.secondInput(dt,0,0,0,-1,0,-1,n==673?1:0);
            step();
        }
        assert(g.orrery.outcome[0]==1&&g.orrery.outcome[1]==-2);
    }
    prepare();
    int heroes[]={0,1,2,3};
    g.configureOnline(4,heroes);
    g.opened=3;g.rebuildMap();
    for(int i=0;i<3;i++)g.party[i].p=g.Resonators[i];
    static Simulation other;
    other=g;
    for(int n=0;n<840;n++){
        for(int i=0;i<4;i++){
            const Simulation::PlayerInput input={{},{0,-1},0,-1,0};
            g.queueOnline(i,input,false);
            other.queueOnline(3-i,input,true);
        }
        g.stepOnline(dt);other.stepOnline(dt);
        float a[32],b[32];
        g.snapshotOrrery(a);other.snapshotOrrery(b,3);
        for(int j=0;j<32;j++)assert(a[j]==b[j==7?10:j==10?7:j]);
    }
    assert(g.orrery.streak==3&&g.orrery.fired==7&&g.orrery.outcome[3]==-1);
    for(int i=0;i<4;i++)assert(g.player(i).mana==6);
    for(int id=0;id<4;id++){
        g.start(0,id,1773);g.tickOrrery(dt);
        float a[32];for(auto& q:a)q=42;
        g.snapshotOrrery(a);for(auto q:a)assert(q==0);
    }
}
static void inheritance(){
    prepare(2);
    g.dragon.round=3;g.dragon.state=0;
    g.party[0].p={0,8};g.party[1].p={-2,8};
    g.jumpHeight=.7f;
    waitForFront(8);
    assert(g.surfing(0)&&!g.surfing(1));
    g.clearShardPiles();g.dropShards({0,5.65f},1);g.collectShards();
    assert(g.mana==1&&g.second.mana==0);
    float surf[12];g.snapshotSurfers(surf,1);
    assert(surf[0]==0&&surf[3]>7.99f);
    g.jumpHeight=0;
    auto* target=g.addDead({0,7},0);
    target->hp=target->maxHp=200;
    g.step(dt,{0,-1},{1,0},0,-1,false,false,false,false);
    assert(target->hp==152&&g.party[0].p.z<7.83f);
    g.dragon.round=4;
    auto* next=g.addDead({0,7},0);next->hp=next->maxHp=200;
    g.step(dt,{0,-1},{1,0},0,-1,false,false,false,false);
    assert(next->hp==104);
    g.orrery.surf[0]=.001f;step();assert(!g.surfing(0));
    g.clearShardPiles();g.dropShards({0,5.35f},1);g.collectShards();assert(g.mana==1);
    target->hp=next->hp=0;g.living=0; // isolate the pickup from new loot
    g.dragon.round=5;g.cooldown[3]=8;
    g.ringResonator(0,0);assert(g.cooldown[3]==7);
    g.dragon.hp=0;g.collectShards();assert(g.mana==3);
    prepare();g.dragon.round=4;g.orrery.surf[0]=3;
    g.wound(0,{},1e6f);assert(!g.surfing(0)&&!g.orrery.surf[0]);
}
static void mountedRescue(){
    for(int rider=0;rider<2;rider++){
        prepare(2,false,true);
        g.opened=1;g.rebuildMap();g.switchRide(rider);
        g.wound(rider,g.party[rider].p,1e5f);
        V survivor={-11,-9};g.party[1-rider].p=survivor;
        g.revivePartnerOnClear();
        V q=g.party[rider].p;
        assert(g.mounted(rider)&&g.party[rider].hp>0&&g.accessible(q));
        assert(g.clear(q,q,g.MountedRadius-.001f)&&(q-survivor).length()<3);
    }
}
static void riptide(){
    prepare(2);
    g.opened=1;g.rebuildMap();g.centaur.parked={0,8};
    g.switchRide(1);g.second.jumpHeight=.65f;
    waitForFront(8);
    assert(g.ridingCrest(1)&&!g.ridingCrest(0)&&!g.surfing(1));
    g.second.jumpHeight=0;
    // The edge of the wave can catch a second enemy alongside the rider.
    auto* e=g.addDead({1.68f,7.91f},0);e->hp=e->maxHp=300;
    g.movePlayer(1,dt,{0,-1},{0,-1},0,-1,false,false,false,false,{},false);
    assert(e->hp==204&&g.party[1].p.z<7.8f);
    g.movePlayer(1,dt,{0,-1},{0,-1},0,-1,false,false,false,false,{},false);
    assert(e->hp==204);
    g.switchRide(1);
    assert(!g.ridingCrest(1)&&!g.surfing(1)&&!g.orrery.surf[1]);
    prepare();g.opened=1;g.rebuildMap();g.centaur.parked={0,8};
    g.orrery.surf[0]=7;g.switchRide();
    assert(!g.ridingCrest(0));
    g.jumpHeight=.31f;waitForFront(8);
    assert(g.ridingCrest(0));
    for(int n=0;n<481;n++)step();
    assert(!g.ridingCrest(0)&&g.mounted(0));
}
static void compass(){
    for(int zone=0;zone<4;zone++)for(int hz:{30,60,120})for(int pass=1;pass<=8;pass++){
        prepare();
        const int picks[]={0,1,2,3};
        g.configureOnline(4,picks);g.crossing.depth=zone;
        g.opened=63;g.rebuildMap();
        auto& t=g.orrery;
        t.serial=pass;t.speed=zone?13:8;t.time=0;
        V dir=g.tideHeading();
        assert(absVal(dir.dot(dir)-1)<.0001f);
        for(int i=0;i<4;i++){
            auto& p=g.party[i].p;
            p={float((i&1)?23:-23),float((i&2)?23:-23)};
            assert(p.dot(dir)>g.tideFront());
            g.player(i).jumpHeight=.65f;
        }
        for(int k=0;k<hz*9&&t.serial==pass;k++){
            const float previous=g.tideFront();
            g.tickOrrery(1.f/hz);
            if(t.serial!=pass){
                for(auto& a:g.party)assert(previous>a.p.dot(dir));
                assert(t.crossed==0&&t.time<0);
                break;
            }
            for(int i=0;i<4;i++){
                const V at=g.party[i].p;
                const bool hit=at.dot(dir)<=g.tideFront();
                assert(bool(t.crossed&(1<<i))==hit);
                assert(t.outcome[i]==(hit?-2:0));
                if(!hit){
                    const V tangent={dir.z,-dir.x};
                    assert(absVal(at.dot(tangent))<g.tideExtent()-absVal(at.dot(dir))+.01f||
                           g.tideExtent()==26);
                }
            }
        }
        assert(t.serial==pass+1);
    }
}
static void wellProtection(){
    int count=0;
    for(int hero=0;hero<4;++hero)for(int slot=0;slot<10;++slot){
        const Spell& s=roster[hero].spells[slot];
        if(s.kind!=ward)continue;
        ++count;
        prepare(2);
        g.opened=63;g.rebuildMap();
        g.party[0].p=g.arena().altar;
        g.interact(0,6);
        Actor& a=g.party[1];
        assert(a.shield==100&&a.shieldTime==180);
        a.type=hero;
        g.player(1).gestureSlot=slot;
        g.releaseCast(0,1);
        assert(a.shield==100&&a.shieldTime==180);
        g.wound(1,a.p,80,true);
        g.releaseCast(0,1);
        assert(a.shield==s.power&&a.shieldTime==180);
        g.wound(1,a.p,s.power,true);
        assert(a.shield==0&&a.shieldTime==0);
        g.releaseCast(0,1);
        assert(a.shield==s.power&&a.shieldTime==s.duration);
        assert(g.party[0].shield==100);
    }
    assert(count==3);
}
int main(){
    wellProtection();compass();
    mountedRescue();riptide();
    jumpWindow();protections();reflect();survey();coop();inheritance();
    std::puts("Orrery tide timing, protection, reflections, survey and multiplayer passed");
}
