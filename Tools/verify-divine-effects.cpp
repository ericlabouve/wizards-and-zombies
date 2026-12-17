// c++ -std=c++17 Tools/verify-divine-effects.cpp -o .web-build/verify-divine-effects
#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cmath>
#include <cstdio>

using namespace Night;
using Op=Simulation::CreationStep;
static Simulation game;
static float snapshot[3652];
static constexpr float frame=1.f/30;
static void reset(){
    game.start(0,0,123);
    game.configureParty(2,false,1,false);
    game.restoreProgress(totalXPForLevel(19),0);
    game.activeMap.count=0;game.living=0;
    for(auto& e:game.dead)e={};
    game.party[0].p={-2.35f,0};game.party[0].dir={1,0};
    game.party[1].p={0,3};
}
static Actor& zombie(float x,int type=0){
    auto& e=*game.addDead({x,0},type);
    e.hp=e.maxHp=100;
    return e;
}
static void tick(){
    game.prepareDivine(frame);
    game.tickCalls(frame);
    game.advancePacts(frame);
}
static void cast(Op::Op op,int strength=100,int health=0,float life=8){
    assert(game.beginCreation(0,38,life,42,health,100));
    assert(game.creationStep(0,op,1,strength,8));
    game.invoke(0,38);
    assert(game.calls[0].code==38);
    tick();
}
static void reflect(){
    reset();
    auto& e=zombie(1);
    auto& hp=game.party[0].hp;
    const float full=hp;
    cast(Op::Reflect,50);
    cast(Op::Reflect,25);
    game.wound(0,e.p,20,true);
    assert(hp==full-10&&e.hp==90);
    game.wound(0,{25,14},20,true);
    assert(hp==full-30&&e.hp==90);
    game.divineSnapshot(snapshot);
    assert(snapshot[3644]==.5f&&!snapshot[3645]);
    game.dragon.state=3;game.dragon.p={3,0};game.dragon.hp=100;
    game.wound(0,game.dragon.p,22,true);
    assert(game.dragon.hp==89);
    game.prepareDivine(frame);
    assert(!game.reflectStrength[0]);
}
static void convert(){
    reset();
    auto& mine=zombie(1);
    auto& enemy=zombie(2);
    game.player(0).target=0;game.player(0).autoLocked=true;
    cast(Op::Convert,100,0,1);
    assert(mine.pact==1&&enemy.hp==76&&game.living==2);
    assert(!game.targetAlive(0)&&!game.visibleEnemy(game.party[0].p,mine));
    assert(!game.player(0).autoLocked&&game.player(0).target==-1);
    game.damage(mine,200,true);
    assert(mine.hp==100);
    game.divineSnapshot(snapshot);
    assert(snapshot[3600]==1);
    for(int i=0;i<30;i++)tick();
    assert(!mine.pact&&mine.pactRest>0&&game.targetAlive(0));
    assert(!game.kills&&game.living==2);
    reset();
    auto& robot=zombie(1,4);
    auto& climbing=zombie(2);climbing.entrySlot=1;
    cast(Op::Convert);
    assert(!robot.pact&&!climbing.pact);
}
static void raise(){
    reset();
    auto& fallen=zombie(1,2);
    auto& enemy=zombie(2);
    game.damage(fallen,200,true);
    const int xp=game.xp;
    cast(Op::Raise);
    assert(fallen.pact==2&&enemy.hp==64&&game.living==1);
    game.damage(fallen,200,true);
    cast(Op::Raise);
    assert(game.dead[2].hp==0&&game.xp==xp);
    game.divineSnapshot(snapshot);
    assert(snapshot[3600]==2);
    game.party[0].hp=0;
    tick();
    assert(!fallen.hp&&game.living==1&&game.kills==1&&game.xp==xp);
    reset();
    game.damage(zombie(1),200,true);
    game.prepareDivine(21);
    cast(Op::Raise);
    assert(!game.dead[0].hp);
}
static void raiseGuardian(){
    reset();
    cast(Op::Guard,100,120);
    assert(game.interceptDamage(0,140)==20);
    assert(!game.calls[0].code);
    game.divineSnapshot(snapshot);
    assert(snapshot[3648]==42);
    game.prepareDivine(2);
    cast(Op::Raise,50);
    const auto& r=game.creations[4];
    assert(game.calls[4].code==38&&r.resurrected&&r.hp==60);
    assert(r.remaining<6&&r.remaining>5);
    assert(game.interceptDamage(0,100)==40);
    assert(!game.lostGuardians[0].call.code);
    reset();
    cast(Op::Guard,100,40,1);
    game.interceptDamage(0,40);
    game.prepareDivine(2);
    cast(Op::Raise);
    assert(!game.calls[4].code);
}
static void revive(){
    reset();
    auto& ally=game.party[1];
    ally.hp=0;ally.p={0,15};
    cast(Op::Revive,60);
    assert(!ally.hp&&!game.rescueRest[0]);
    ally.p={0,3};
    cast(Op::Revive,60);
    assert(std::abs(ally.hp-70)<.001f&&game.player(1).invulnerable>0);
    ally.hp=0;
    cast(Op::Revive);
    assert(!ally.hp);
    game.prepareDivine(13);
    cast(Op::Revive);
    assert(ally.hp==ally.maxHp);
}
static void fields(){
    reset();
    auto& near=zombie(1);
    auto& hidden=zombie(5);
    auto& far=zombie(-11);
    game.activeMap.walls[game.activeMap.count++]={4,0,.01f,10,2};
    game.dragon.p={3,0};game.dragon.hp=100;game.dragon.state=3;
    cast(Op::SlowTime,100,0,1);
    assert(near.slow==.75f&&hidden.slow==0&&far.slow==0);
    assert(game.dragonSlow==.4f);
    game.divineSnapshot(snapshot);
    assert(snapshot[3600]==-1&&!snapshot[3601]);
    for(int i=0;i<30;i++)tick();
    assert(!game.dragonSlow&&!near.slow);
    cast(Op::Cataclysm);
    for(int i=1;i<15;i++)tick();
    assert(near.hp==40&&hidden.hp==100&&far.hp==100&&game.dragon.hp==40);
    assert(near.slow==.35f&&!game.dragonSlow);
}
static void mirror(){
    reset();
    game.adventure=true;game.dragon.state=3;game.dragon.p={2,0};
    game.mirrorActive=2;
    cast(Op::Cataclysm);
    for(int i=1;i<30;i++)tick();
    int shots=0;
    for(auto& r:game.reflections)if(r.active)++shots;
    assert(shots==2);
}
static void integrated(){
    reset();
    game.spawn=60;
    auto& mine=zombie(1);
    auto& victim=zombie(2);
    victim.hp=victim.maxHp=1000;
    const float start=victim.attack;
    cast(Op::Convert,100,0,1);
    cast(Op::SlowTime,100,0,1);
    game.step(frame,{},{1,0},0,-1,false,false,false,false);
    assert(mine.pact==1&&victim.hp==976);
    assert(std::abs(victim.attack-start+frame*.25f)<.0001f);
    for(int i=0;i<33;i++)game.step(frame,{},{1,0},0,-1,false,false,false,false);
    assert(!mine.pact&&!victim.slow&&victim.hp==952);
    assert(game.living==2&&game.kills==0);
}
int main(){
    reflect();convert();raise();raiseGuardian();revive();fields();mirror();integrated();
    std::puts("Divine effects: reflection, pacts, resurrection, revival, time and terrain passed.");
}
