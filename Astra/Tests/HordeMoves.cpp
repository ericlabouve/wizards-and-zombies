// clang++ -std=c++17 -O2 Astra/Tests/HordeMoves.cpp -o .web-build/horde && .web-build/horde
#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cmath>
#include <cstdio>
using namespace Night;
static Simulation g;

static Actor& setup(int kind,bool native=true){
    g.start(0,4,4517,native);
    g.configureParty(1,false,1,false);
    g.pending=8;g.spawn=500;g.living=0;g.invulnerable=0;
    for(auto& e:g.dead)e={};
    g.party[0].p={0,9};
    auto& e=*g.addDead({0,8},kind);
    e.mind.victim=0;e.mind.check=1;e.attack=0;
    return e;
}
static void exercise(int kind,int hz){
    const float dt=1.f/hz;
    auto tick=[&](Actor& e){
        g.invulnerable=g.invulnerable>dt?g.invulnerable-dt:0;
        g.shamble(e,dt);
    };
    auto land=[&](Actor& e){
        const float delay=Simulation::swipeWindup(e);
        assert(e.mind.swipeLeft==delay);
        const float hp=g.party[0].hp;
        const V facing=e.dir;
        int frames=0;
        while(e.mind.swipeLeft>0){
            ++frames;assert(frames<=hz&&g.party[0].hp==hp);
            tick(e);
            assert(facing.dot(e.dir)>.99f&&e.p.x==0&&e.p.z==8);
        }
        assert(frames*dt>=delay-.0001f&&frames*dt<=delay+dt+.0001f);
    };
    auto recover=[&](Actor& e){
        assert(e.casting==Simulation::SwipeRecovery);
        int frames=0;
        while(e.casting>0){tick(e);++frames;assert(frames<hz);}
    };
    auto& enemy=setup(kind);
    tick(enemy);
    land(enemy);
    const float damage=100-g.party[0].hp;
    assert(damage>0&&enemy.mind.followup);
    recover(enemy);
    assert(enemy.mind.combo&&!enemy.mind.followup);
    land(enemy);
    assert(std::fabs(100-g.party[0].hp-1.65f*damage)<.001f);
    recover(enemy);
    assert(!enemy.mind.combo&&!enemy.mind.swipeLeft&&enemy.attack>0);
    if(kind==0){
        for(int i=0;i<hz&&!enemy.mind.swipeLeft;i++)tick(enemy);
        land(enemy);
        assert(!enemy.mind.followup); // second walker sequence is a single rake
    }
    // An attack already advertised cannot pivot onto or through a wizard.
    auto& miss=setup(kind);
    tick(miss);g.party[0].p={0,7};
    land(miss);
    assert(!miss.mind.followup&&g.party[0].hp==100);
    // Escaping during the backswing stops the combo.
    auto& flee=setup(kind);
    tick(flee);land(flee);g.party[0].p={0,12};recover(flee);
    assert(!flee.mind.followup&&!flee.mind.swipeLeft);
    // A stun/knockback cancels either recovery or the return warning.
    for(int i=0;i<2;i++){
        auto& e=setup(kind);
        tick(e);land(e);
        if(i){recover(e);e.mind.shoveLeft=.25f;}
        else e.stun=.25f;
        tick(e);
        assert(!e.mind.followup&&!e.mind.swipeLeft&&!e.casting);
    }
    // A new target cannot redirect the return even if it casts mid-swing.
    auto& fixed=setup(kind);
    g.configureParty(2,false,1,false);
    g.party[1].p={.7f,8};
    tick(fixed);land(fixed);g.noticeCaster(fixed,1);
    assert(fixed.mind.victim==0);
    recover(fixed);g.party[0].p={0,7};land(fixed);
    assert(std::fabs(100-g.party[0].hp-damage)<.001f&&g.party[1].hp==100);
    // A timely parry also stops a committed second hit.
    auto& parry=setup(kind);
    tick(parry);land(parry);recover(parry);
    while(parry.mind.swipeLeft>.15f)tick(parry);
    g.parryLeft=.2f;
    for(int i=0;i<hz/4;i++)tick(parry);
    assert(parry.staggerLeft>0&&!parry.mind.followup&&!parry.mind.swipeLeft);
    assert(std::fabs(100-g.party[0].hp-damage)<.001f);
    auto& legacy=setup(kind,false);
    tick(legacy);
    assert(g.party[0].hp<100&&!legacy.mind.swipeLeft&&!legacy.mind.followup);
}
static void contacts(){
    auto& e=setup(0);
    e.hp=e.maxHp=250;
    g.party[0].dir={0,-1};
    g.target=0;g.gestureSlot=0;
    g.releaseCast(-.11f,0);
    assert(g.contactMask==1&&g.contacts[0].travel.z<-.99f);
    const float head=g.contacts[0].height;
    g.contactMask=0;g.releaseCast(-.34f,0);
    assert(g.contacts[0].height<head-.4f);
    g.contactMask=0;g.autoLocked=true;
    g.releaseCast(-.34f,0);
    assert(g.contacts[0].height==.68f&&g.contacts[0].offset==0);
    // Competing sources on a tick use the strongest impact. Death wins
    // regardless of impulse and cannot be lost to a full effects queue.
    g.eventCount=MaxEvents;
    g.damage(e,44,true,0,{1,0},.43f,.6f);
    g.damage(e,2,true,0,{-1,0});
    assert(g.contacts[0].travel.x==1&&g.contacts[0].offset==.6f);
    g.damage(e,500,true,0,{-1,0});
    assert(g.contacts[0].fatal&&g.contacts[0].travel.x==-1);
    auto& next=*g.addDead({0,7},2);
    assert(&next==&e&&g.contacts[0].type==0&&g.contacts[0].ground.z==8);
    g.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
    assert(!g.contactMask);
    auto& finish=setup(2);
    g.finishDuel(0,0);
    assert(finish.hp==0&&g.contacts[0].fatal&&g.contacts[0].execution);
    auto& old=setup(0,false);
    g.damage(old,1,true,0);
    assert(g.contactMask==0);
}
int main(){
    contacts();
    for(int hz=30;hz<=60;hz+=30)for(int kind=0;kind<3;kind++)exercise(kind,hz);
    std::puts("Horde strike timing, recovery, evasion, interruption and legacy paths passed at 30 and 60 Hz");
}
