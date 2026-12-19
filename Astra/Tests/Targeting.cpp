// clang++ -std=c++17 -O2 Astra/Tests/Targeting.cpp -o .web-build/targeting && .web-build/targeting
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Simulation.h"
using namespace Night;
static Simulation g;
static void reset(int lap=0,int hero=0,int boss=0){
    g.start(hero,4,113,true);
    g.configureParty(1,false,1,false);
    g.opened=63;
    g.crossing.revolutions=lap;
    g.rebuildMap();
    g.training=true;
    g.learned=1023;
    g.party[0].p={0,9};
    g.party[0].dir={0,-1};
    if(boss){
        g.placeDragon(boss,5);
        g.dragonPhase(3,5);
        g.dragon.p={0,5};
        if(boss==4)g.court.twin={-8,5};
    }
}
static void tick(V facing={0,-1},int slot=-1,bool focus=true){
    g.step(1.f/60,{},facing,0,slot,false,false,focus,false,{},false,true);
}
// Move a guardian during preparation. The lock, event endpoint and HP
// change must agree even if another target crosses the wizard's sight.
static void moving(int lap,int hero,int slot,int boss,bool moon){
    reset(lap,hero,boss);
    const auto kind=g.spell(slot).kind;
    auto& enemy=moon?g.court.twin:g.dragon.p;
    if(moon)g.dragon.p={-8,5};
    const float before=g.dragon.hp;
    const float moonBefore=g.court.moonHp;
    for(int i=0;i<135;++i){
        enemy={.8f*std::sin(i*.1f),5.f+.3f*std::cos(i*.18f)};
        tick(i?V{.25f,-1}:V{0,-1},i?-1:slot);
        assert(g.autoLocked&&g.target==MaxDead);
        assert((g.focusPoint(0,g.target)-enemy).length()<.001f);
        assert(g.party[0].dir.dot((enemy-g.party[0].p).unit())>.999f);
        for(int j=0;j<g.eventCount;++j)if(g.events[j].type==Release&&kind!=sentry)
            assert((g.events[j].b-enemy).length()<.001f);
    }
    if(kind==curse)assert(g.dragon.hex>0);
    else if(kind!=haste&&kind!=heal&&kind!=ward&&kind!=sanctuary){
        if(g.dragon.hp>=before||(moon&&g.court.moonHp>=moonBefore)){
            std::fprintf(stderr,"Failed %s lap %d guardian %d moon %d\n",g.spell(slot).name,lap,boss,moon);
            assert(false);
        }
    }
}
static void priority(int lap){
    reset(lap,0,2);
    g.activeMap.count=0; // isolate focus at maximum range
    auto* e=g.addDead({0,7},0);
    g.dragon.p={0,-26};
    tick();
    assert(g.target==MaxDead);
    e->p={3,9};
    tick({1,0},-1,false);
    tick({1,0});
    assert(g.target==int(e-g.dead));
    g.damage(*e,1e5f,true);
    assert(!g.autoLocked);
    g.addDead({1,9},0); // same slot, completely different foe
    tick();
    assert(g.target==MaxDead);
    reset(lap,2,4);
    g.activeMap.count=0;
    g.court.twin={0,-28};
    g.dragon.p={2,-26};
    tick();
    assert(g.target==MaxDead&&!g.trackingMoon(0));
    g.court.twin={0,-26};
    g.dragon.p={0,-28};
    const float hp=g.court.moonHp;
    tick({0,-1},0);
    assert(g.target==MaxDead&&g.trackingMoon(0));
    for(int i=0;i<12;i++)tick();
    assert(g.court.moonHp<hp);
    g.dragon.p={0,12};
    g.court.twin={0,-28};
    tick();
    assert(!g.autoLocked); // never snap to the other wing behind us
    reset(lap,0,4);
    tick({0,-1},0);
    g.damageDragon(1e6f,true,0,-1,true);
    assert(g.target==MaxDead&&g.autoLocked);
    const float sun=g.dragon.hp;
    for(int i=0;i<12;i++)tick({.25f,-1});
    assert(g.dragon.hp<sun);
}
static void miniboss(int lap,bool glass){
    reset(lap);
    if(glass){
        g.newt.point={0,4};
        g.newt.capacity=g.newt.life=3000;
        g.breachGlass();
    }else{
        g.wave=4;g.pending=30;
        auto* e=g.addDead({0,4},2);
        g.appointRegent(*e);
    }
    const int id=(glass?g.newt.slot:g.ink.slot)-1;
    assert(id>=0);
    g.addDead({0,7},0);
    const float before=g.dead[id].hp;
    for(int i=0;i<15;i++){
        if(glass)g.tickNewt(1.f/60);
        else g.dead[id].p.x+=.1f;
        tick({0,-1},i?-1:0);
        assert(g.target==id&&g.autoLocked);
    }
    assert(g.dead[id].hp<before);
    if(glass)g.submergeNewt();
    else g.damage(g.dead[id],1e6f,true);
    tick();
    assert(g.target!=id&&g.autoLocked);
}
static void melee(int lap){
    reset(lap,3,1);
    g.dragon.p={0,8};
    tick({0,-1},1);
    g.dragon.p=g.party[0].p;
    for(int i=0;i<25;i++)tick();
    assert(g.dragon.hp<g.dragon.maxHp);
    reset(lap,3,1);
    g.dragon.p={0,-1};
    tick({0,-1},1);
    for(int i=0;i<25;i++)tick();
    assert(g.autoLocked&&g.dragon.hp==g.dragon.maxHp); // Claw is not a ranged bolt
}
static void relics(){
    reset();
    const int picks[]={0,1,2,3};
    g.configureOnline(4,picks);
    for(int lap=0;lap<2;lap++){
        g.opened=3;g.rebuildMap();
        g.party[0].p=g.arena().relic;
        assert(g.nearby()!=7);
        g.opened|=4;g.rebuildMap();
        assert(g.nearby()==7);
        g.interact();
        assert(g.blessings&2);
        g.buyDelay=0;g.interact();
        for(int i=0;i<4;++i)assert(g.player(i).powerScale==1.5f+lap*.5f);
        g.party[0].p=g.arena().altar;
        assert(g.nearby()!=6);
        g.opened|=8;g.rebuildMap();
        assert(g.nearby()==6);
        g.interact();
        for(auto& a:g.party)assert(a.shield==100&&a.shieldTime==180);
        if(!lap)g.returnToWake();
    }
}
int main(){
    relics();
    for(int lap=0;lap<2;lap++){
        priority(lap);melee(lap);
        miniboss(lap,true);miniboss(lap,false);
        for(int boss=1;boss<=6;boss++)for(int hero=0;hero<4;hero++)for(int slot=0;slot<10;slot++){
            moving(lap,hero,slot,boss,false);
            if(boss==4)moving(lap,hero,slot,boss,true);
        }
    }
    puts("560 moving spell/guardian/lap casts plus contact, reacquisition, mini-boss and party relic checks passed.");
}
