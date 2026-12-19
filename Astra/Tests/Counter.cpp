#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <cmath>
#include "../Relay/wire.inl"
using namespace Night;
static Simulation g;
static unsigned frame;
static void start(int seats=1,int hero=0){
    const int picks[]={0,1,2,3};
    g.start(hero,4,113,true);
    if(seats>1)g.configureOnline(seats,picks);
    else g.configureParty(1,false,1,false);
    for(auto& e:g.dead)e={};
    g.training=true;g.living=0;g.spawn=999;g.pending=1;frame=0;
    for(int i=0;i<seats;i++)g.party[i].p={0,9};
}
static void tick(int flags=0,int who=0){
    if(!g.online){
        g.step(1.f/60,{},{0,-1},0,-1,false,flags&2,false,false,{},false,false,false,flags);
        return;
    }
    unsigned char packet[44]={};
    packet[0]=++frame;
    for(int i=0;i<g.localPlayers;++i)
        FAstraWire::Write(packet+4+10*i,frame,{{},{0,-1},0,-1,i==who?flags:0},i%2==0);
    assert(FAstraWire::Apply(g,packet,4+10*g.localPlayers,frame));
}
static Actor& parry(int who=0,int kind=2){
    auto& enemy=*g.addDead({0,7.5f},kind);
    enemy.hp=enemy.maxHp=1000;
    g.player(who).parryLeft=.2f;
    g.wound(who,enemy.p,32,false,int(&enemy-g.dead));
    assert(g.party[who].hp==100&&enemy.staggerLeft>0);
    return enemy;
}
static int next(int who=0){
    const auto& c=g.player(who).counterChain;
    assert(c.left>0&&c.done<3);
    const int d=c.pattern[c.done];
    assert(d>=1&&d<=4&&(!c.done||d!=c.pattern[c.done-1]));
    return Simulation::counterEdge(d);
}
int main(){
    for(int i=0;i<4;i++){
        start(1,i);
        parry(0,i%2);
        assert(!g.counterActive());
        for(int seats=1;seats<=4;++seats){
            start(seats,i);
            const int who=seats-1,hz=g.online?30:60;
            auto& foe=parry(who);
            const float age=g.age;
            for(int j=0;j<hz;++j)tick();
            assert(std::abs(g.age-age-.25f)<.001f);
            const float original=foe.hp;
            for(int j=0;j<3;j++){
                const float last=foe.hp;
                tick(next(who),who);
                assert(foe.hp<last);
                assert(g.events[0].type==CounterHit&&g.events[0].size==j+1&&g.events[0].who==who);
                tick();
            }
            assert(!g.counterActive());
            assert(std::abs(original-foe.hp-4.5f*g.spell(0,who).power)<.001f);
            start(seats,i);
            parry(who);
            for(int j=0;j<12*hz/5-1;j++)tick();
            assert(g.counterActive());
            tick();tick();assert(!g.counterActive());
        }
    }
    start();
    auto& missed=parry();
    tick(next());
    const float partial=missed.hp;
    tick(Simulation::counterEdge((next()>>10)%4+1));
    assert(!g.counterActive()&&missed.hp==partial&&g.events[0].type==CounterMiss&&g.executionTarget(0)==0);
    start();
    parry();
    tick(32);assert(g.dodgeLeft>0&&!g.counterActive());
    start();
    auto& lethal=parry();
    lethal.hp=.01f;tick(next());
    assert(!g.counterActive()&&!lethal.hp);
    auto& fresh=*g.addDead({0,7},2);
    const float hp=fresh.hp;
    tick(1<<10);assert(fresh.hp==hp);
    start();
    g.placeDragon(1,5);g.dragon.p={0,5};g.dragonPhase(3,5);
    g.court.move=Simulation::Midnight;g.parryLeft=.25f;
    g.wound(0,g.dragon.p,24,false,MaxDead);assert(!g.counterActive());
    g.court.move=Simulation::Hammer;g.parryLeft=.25f;
    g.wound(0,g.dragon.p,24,false,MaxDead);
    const float before=g.dragon.hp;
    for(int j=0;j<3;j++)tick(next());
    assert(g.dragon.hp<before&&!g.counterActive());
    start(2);parry(1);
    tick(2|(15<<10),1);assert(!g.counterActive()&&g.player(1).executeLeft>0);
    // Two defenders share one slowdown. Finishing one sequence cannot
    // release the other player or let another seat drive their pattern.
    start(4);
    parry(0);parry(3);
    const float age=g.age;
    for(int i=0;i<3;++i)tick(next(3),3);
    assert(g.counterActive()&&!g.player(3).counterChain.left&&g.player(0).counterChain.done==0);
    assert(std::abs(g.age-age-.025f)<.001f);
    tick(2|(3<<10),0); // stale chest/door prompt, never an Up flick
    assert(g.counterActive()&&g.player(0).counterChain.done==0);
    for(int i=0;i<3;++i)tick(next());
    assert(!g.counterActive());
    start(2);
    auto& teammateTarget=parry(1);
    g.damage(teammateTarget,10000,true,0);
    assert(!g.counterActive());
    const int stale=Simulation::counterEdge(1);
    auto& replacement=*g.addDead({0,7},2);
    const float full=replacement.hp;
    tick(stale,1);
    assert(replacement.hp==full);
    puts("Arcane counter passed at 60/30 Hz, all schools and seats");
}
