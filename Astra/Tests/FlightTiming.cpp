// c++ -std=c++20 -O2 Astra/Tests/FlightTiming.cpp -o .web-build/flight-timing && .web-build/flight-timing
#include <cassert>
#include <cstdio>
#include "../../Source/Nightward/Stormflight.h"
#include <initializer_list>

using Flight=Night::Stormflight;
static Flight sky;
static void prepare(Flight::Stage stage){
    sky.start(4,false);
    sky.step(0,nullptr,true);
    sky.stage=stage;
    sky.target.hp=sky.target.maxHp=50000;
    for(int i=0;i<sky.count;i++){
        auto& rider=sky.players[i];
        rider.wizard=i;
        rider.learned=1023;
        rider.x=.5f*i;
        rider.y=3.f;
        rider.speed=46;
    }
}
static void castAll(int slot,float dt){
    prepare(Flight::Dragon);
    Flight::Input commands[4]{};
    for(auto& cmd:commands)cmd.slot=slot;
    sky.step(dt,commands);
    for(int i=0;i<4;i++){
        const auto& p=sky.players[i];
        const auto kind=p.spell(slot).kind;
        const bool instant=kind==Night::heal||kind==Night::haste||kind==Night::sanctuary;
        assert(p.lastSlot==slot&&p.cast>0);
        assert(instant==(p.effectAt[slot]>0));
        if(kind==Night::ward)assert(p.shieldTime>0);
    }
    for(int i=0;i<60;i++)sky.step(dt,nullptr);
    for(const auto& p:sky.players){
        for(int k=0;k<10;k++){
            // Wards use their actual remaining shield time.
            assert((p.effectAt[k]>0)==(k==slot&&p.spell(slot).kind!=Night::ward));
        }
    }
}
static void overlap(){
    prepare(Flight::Aster);
    auto& p=sky.players[2];
    // A sentry round, two different spells and a miss in the same tick.
    p.sentry={true,21,8,1.04,1.10,.9,.01};
    for(int i=0;i<3;i++){
        auto& shot=sky.shots[i];
        shot.active=true;shot.tracking=i<2;
        shot.player=2;shot.slot=2+i;shot.d=21.95f;
    }
    sky.step(1.f/60,nullptr);
    assert(p.impactIndex==3);
    assert(p.effectAt[2]==sky.time&&p.effectAt[3]==sky.time&&p.effectAt[8]==sky.time);
    assert(!p.effectAt[4]);
    for(int i:{0,1,3})for(float stamp:sky.players[i].effectAt)assert(!stamp);
    // The new opponent cannot inherit the previous opponent's lingering magic.
    prepare(Flight::Race);
    sky.gap=.001f;
    sky.players[0].effectAt[8]=.001f;
    sky.step(1.f/30,nullptr);
    assert(sky.stage==Flight::Aster);
    for(const auto& rider:sky.players)for(float stamp:rider.effectAt)assert(!stamp);
}
int main(){
    for(int hz:{30,60})for(int slot=0;slot<10;slot++)castAll(slot,1.f/hz);
    overlap();
    std::puts("All 40 Stormflight spells at 30 and 60 Hz, concurrent hits, misses and stage reset passed.");
}
