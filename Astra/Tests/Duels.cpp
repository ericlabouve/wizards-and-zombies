// clang++ -std=c++17 -O2 Astra/Tests/Duels.cpp -o /tmp/nightward-duels && /tmp/nightward-duels
#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../Relay/wire.inl"
using namespace Night;
static Simulation g;
static bool has(int kind){
    for(int i=0;i<g.eventCount;i++)if(g.events[i].type==kind)return true;
    return false;
}
static void start(int hero,bool native=true){
    g.start(hero,4,4517,native);
    g.configureParty(1,false,1,false);
    for(auto& e:g.dead)e={};
    g.pending=8;g.spawn=500;g.living=0;
    g.party[0].p={0,9};g.party[0].dir={0,-1};
}
static void tick(int hz,int flags=0,V move={},int cast=-1){
    g.step(1.f/hz,move,{0,-1},0,cast,false,flags&2,flags&4,false,{},false,true,false,flags);
}
static Actor& striker(int kind,float windup){
    auto& e=*g.addDead({0,8},kind);
    e.attack=.9f;e.dir={0,1};
    e.mind.victim=0;e.mind.swipeLeft=windup;
    return e;
}
static void escape(int hz,int hero){
    start(hero);
    striker(0,.15f);
    g.castMana=34;
    tick(hz,32,{1,0});
    assert(g.dodges==1&&has(Evade));
    for(int i=1;i<hz/2;i++)tick(hz);
    assert(std::abs(g.party[0].p.x-3.5f)<.01f&&g.party[0].hp==100);
    assert(g.riposte>3&&g.castMana>46&&g.castMana<51);
    tick(hz,0,{},0);
    for(int i=0;i<hz/5;++i)tick(hz);
    assert(!g.riposte);
    tick(hz,32,{-1,0});
    assert(!g.dodges);
    for(int i=0;i<hz/2;++i)tick(hz);
    tick(hz,32,{1,0});
    assert(!g.dodgeLeft&&!has(Evade));
    for(int i=0;i<hz;++i)tick(hz);
    assert(g.dodges==1);
    for(int i=0;i<2*hz;++i)tick(hz);
    assert(g.dodges==2);
    start(hero);
    striker(0,.24f);
    tick(hz,32,{1,0});
    for(int i=0;i<hz/2;++i)tick(hz);
    assert(!g.riposte);
}
static void parry(int hz,int hero,int kind){
    start(hero);
    auto& a=g.party[0];
    auto& e=striker(kind,.18f);
    g.cooldown[1]=3;
    tick(hz,64,{},1);
    while(e.mind.swipeLeft>0)tick(hz,0,{},1);
    assert(a.hp==100&&has(Parry)&&has(Stagger));
    if(kind<2)assert(!g.counterActive()&&e.hp<e.maxHp);
    else assert(g.counterActive());
    assert(e.stun>2&&g.executionTarget(0)==0);
    g.castMana=40;a.hp=60;
    tick(hz,2);
    assert(e.hp==0&&has(Execute)&&g.executeLeft>1);
    assert(g.castMana>=60&&std::abs(a.hp-(kind==2?40.f:75.f))<.1f&&g.kills==1);
    // Holding X to seal a wall cannot silently consume a newly staggered enemy.
    start(hero);
    auto& next=striker(kind,.08f);
    tick(hz,64|2);
    for(int i=0;i<hz;++i)tick(hz,2);
    assert(next.hp>0&&next.staggerLeft>0&&!g.executeLeft);
    tick(hz);
    tick(hz,2);
    assert(next.hp==0&&has(Execute));
    // A mistimed defense press cannot reopen the timing window on hold.
    start(hero);
    g.cooldown[1]=3;
    striker(kind,.33f);
    tick(hz,64,{},1);
    for(int i=0;i<hz/2;++i)tick(hz,0,{},1);
    assert(g.party[0].hp<100);
}
static void boss(int hz){
    start(0);
    g.placeDragon(1,5);g.dragon.p={0,5};g.dragonPhase(3,5);
    tick(hz,4);
    assert(g.autoLocked&&g.target==MaxDead);
    tick(hz,4|(3<<14));assert(g.weakPoint==1);
    g.restoreProgress(totalXPForLevel(19),0);
    g.cast(0,0,0,1.f);
    for(int i=0;i<hz/4;++i)tick(hz,4);
    assert(g.court.brokenMask&2);
    tick(hz,4|(3<<14));assert(g.weakPoint==2);
    g.strainCourt(0,g.dragon.p,1);
    tick(hz,4|(3<<14));assert(g.weakPoint==3);
    for(int i=0;i<3*hz;++i)tick(hz,4);
    assert(g.weakPoint==0);
    g.court.move=Simulation::Hammer;
    const float hp=g.dragon.hp;
    g.parryLeft=.25f;
    g.wound(0,g.dragon.p,24,false,MaxDead);
    assert(has(Parry)&&g.dragon.hp==hp&&g.counterActive());
    g.invulnerable=0;g.parryLeft=.25f;g.court.move=Simulation::Midnight;
    g.wound(0,g.dragon.p,24,false,MaxDead);
    assert(g.party[0].hp<g.party[0].maxHp);
}
static void courtTiming(int hz,int move,float lead,bool success){
    start(0);
    g.placeDragon(1,5);g.dragon.p={0,5};g.dragonPhase(4,lead);
    g.court.move=move;g.court.hand={0,1};g.court.mark[0]=g.party[0].p;
    g.court.marks=1;g.court.radius=3;g.court.width=2;g.court.reach=9;
    const float hp=g.dragon.hp;
    g.cooldown[1]=3;
    tick(hz,64,{},1);
    for(int i=0;i<hz;++i){
        tick(hz,0,{},1);
        if(has(Parry)||has(Hit))break;
    }
    if(success){
        assert(has(Parry)&&g.party[0].hp==100&&g.dragon.hp==hp&&g.counterActive());
        assert(g.court.posture>.49f);
    }else{
        assert(has(Hit)&&g.party[0].hp==76&&g.dragon.hp==hp);
    }
}
static void contestedExecution(){
    start(0);
    int heroes[]={0,1};
    g.configureOnline(2,heroes);
    g.party[0].p={-.6f,9};g.party[1].p={.6f,9};
    auto& victim=striker(2,.25f);
    g.strain(victim,0,1);
    unsigned char packet[24]={1};
    for(int i=0;i<2;i++){
        g.player(i).castMana=45;
        FAstraWire::Write(packet+4+i*10,1,{{},{0,-1},0,-1,2|(15<<10)},true);
    }
    assert(FAstraWire::Apply(g,packet,24,1));
    assert(g.kills==1&&victim.hp==0&&g.executeLeft>1&&!g.second.executeLeft);
    assert(g.castMana>=65&&g.second.castMana<46);
}
static void wings(){
    start(2);
    g.training=true;
    g.placeDragon(4,5);g.dragonPhase(3,5);
    g.dragon.p={0,5};g.court.twin={2,5};
    tick(60,4);
    assert(g.autoLocked&&g.target==MaxDead&&!g.trackingMoon(0));
    tick(60,4|(2<<14));
    assert(g.autoLocked&&g.target==MaxDead&&g.trackingMoon(0));
    tick(60,4|(1<<14));
    assert(g.autoLocked&&g.target==MaxDead&&!g.trackingMoon(0));
}
static void seats(){
    start(0);
    int heroes[]={0,1,2,3};
    g.configureOnline(4,heroes);
    unsigned char packet[44]={1};
    for(int i=0;i<4;i++)
        FAstraWire::Write(packet+4+i*10,1,{{1,0},{1,0},0,-1,i%2?32:64},true);
    assert(FAstraWire::Apply(g,packet,44,1));
    for(int i=0;i<4;i++){
        auto& p=g.player(i);
        assert(i%2?p.dodges==1&&p.dodgeLeft>0:p.parryLeft>0);
    }
    start(0,false);
    tick(60,32|64,{1,0});
    assert(g.parryLeft==0&&g.dodgeLeft==0);
}
int main(){
    for(int hz=30;hz<=60;hz+=30){
        for(int hero=0;hero<4;++hero){
            escape(hz,hero);
            // Backdraft used to blow a parried brute out of reach on the
            // release tick. Exercise each real defensive cast as well.
            start(hero);
            auto& brute=striker(2,.17f);
            brute.p={0,7.19f};
            tick(hz,64,{},1);
            for(int i=1;i<hz/2;++i)tick(hz);
            assert(brute.staggerLeft>0&&g.executionTarget(0)==0);
            tick(hz,2);
            assert(g.executeLeft>0&&brute.hp<=0);
            for(int kind=0;kind<3;++kind)parry(hz,hero,kind);
        }
        boss(hz);
        courtTiming(hz,Simulation::Hammer,.18f,true);
        courtTiming(hz,Simulation::Hammer,.30f,false);
        courtTiming(hz,Simulation::Midnight,.18f,false);
        courtTiming(hz,Simulation::Starfall,.18f,false);
    }
    seats();contestedExecution();wings();
    puts("Dodge, parry timing, posture, execution, held X, weak points and 4-seat controls passed");
}
