#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>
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
static Actor& parry(int who=0,int kind=2,int hp=450){
    auto& enemy=*g.addDead({0,7.5f},kind);
    enemy.hp=enemy.maxHp=hp;
    g.player(who).parryLeft=.2f;
    g.wound(who,enemy.p,32,false,int(&enemy-g.dead));
    assert(g.party[who].hp==100&&enemy.staggerLeft>0);
    return enemy;
}
static int next(int who=0){
    const auto& c=g.player(who).counterChain;
    assert(c.left>0&&c.done<c.count);
    const int d=c.pattern[c.done];
    assert(d>=1&&d<=4&&(!c.done||d!=c.pattern[c.done-1]));
    return Simulation::counterEdge(d);
}
static void waitBeat(int who=0,float early=0){
    const float dt=g.online?1.f/30:1.f/60;
    while(g.untilCounterBeat(who)>early+dt)tick();
    assert(g.player(who).counterChain.left>0);
}
// Check every possible stopping point, including the final beat, with
// an active shield. A defender cannot clear the debt by cancelling.
static void fractions(int seats,int count,int hits){
    start(seats);
    const int who=seats-1;
    if(count<5)parry(who,2,count==4?700:450);
    else{
        g.placeDragon(1,5);g.dragon.p={0,5};g.dragonPhase(3,5);
        g.dragon.round=count==6?6:1;
        g.court.move=Simulation::Hammer;g.player(who).parryLeft=.25f;
        g.wound(who,g.dragon.p,32,false,MaxDead);
    }
    auto& hero=g.party[who];
    hero.shield=65;hero.shieldTime=6;
    assert(g.player(who).counterChain.count==count);
    const float original=count<5?g.dead[0].hp:g.dragon.hp;
    for(int j=0;j<hits;++j){
        waitBeat(who);tick(next(who),who);
        assert(hero.hp==100);
    }
    if(hits<count){
        waitBeat(who);tick(Simulation::counterEdge((next(who)>>10)%4+1),who);
        const auto& miss=g.events[0];
        assert(miss.type==CounterMiss&&miss.slot==hits&&miss.combo==count&&miss.who==who);
        assert(std::abs(miss.size-32.f*(count-hits)/count)<.001f);
    }
    // Player regeneration is 2 HP/s, including the settling tick.
    const float regen=hits<count?2.f*Simulation::CounterSpeed/(g.online?30:60):0;
    const float expected=100-32.f*(count-hits)/count+regen;
    assert(!g.counterActive()&&std::abs(hero.hp-expected)<.001f&&hero.shield==65);
    assert(((count<5?g.dead[0].hp:g.dragon.hp)<original)==(hits>0));
    tick();
    assert(std::abs(hero.hp-expected-regen/Simulation::CounterSpeed)<.001f);
    for(int i=0;i<who;++i)assert(g.party[i].hp==100);
}
int main(){
    for(int seats : {1,4})for(int n=3;n<=6;++n)
        for(int h=0;h<=n;++h)fractions(seats,n,h);
    start();
    g.crossing.revolutions=1;
    parry(0,2,700);
    for(int j=0;j<2;++j){waitBeat();tick(next());}
    tick(32);
    assert(std::abs(g.party[0].hp-81.6f)<.01f);
    start();
    parry();
    waitBeat();tick(next());
    g.party[0].hp=10;
    tick(2);
    assert(g.party[0].hp==0&&!g.counterActive()&&!g.executeLeft);
    for(int i=0;i<4;i++){
        start(1,i);
        auto& weak=parry(0,i%2);
        assert(!g.counterActive()&&weak.hp<weak.maxHp);
        for(int seats=1;seats<=4;++seats){
            start(seats,i);
            const int who=seats-1,hz=g.online?30:60;
            auto& foe=parry(who);
            const float age=g.age;
            const int prep=hz*4/5;
            for(int j=0;j<prep;++j)tick();
            assert(std::abs(g.age-age-.20f)<.001f);
            assert(std::abs(g.untilCounterBeat(who)-.05f)<.001f);
            const float original=foe.hp;
            for(int j=0;j<3;j++){
                const float last=foe.hp;
                waitBeat(who);tick(next(who),who);
                const float elapsed=(g.age-age)/Simulation::CounterSpeed;
                assert(std::abs(elapsed-(.85f+.35f*j))<=1.f/hz+.001f);
                assert(foe.hp<last);
                assert(g.events[0].type==CounterHit&&g.events[0].size==j+1&&g.events[0].who==who);
                tick();
            }
            assert(!g.counterActive());
            assert(std::abs(original-foe.hp-4.5f*g.spell(0,who).power)<.001f);
            start(seats,i);
            parry(who);
            for(int j=0;j<prep;++j)tick();
            assert(g.counterActive());
            for(int j=0;j<hz/2;++j)tick();
            assert(!g.counterActive()&&g.party[who].hp>=68&&g.party[who].hp<69);
        }
    }
    start();
    auto& early=parry();
    tick(next()); // Correct direction outside the timing gate.
    assert(!g.counterActive()&&early.hp==450&&std::abs(g.party[0].hp-68)<.01f&&g.events[0].type==CounterMiss);
    start();
    auto& tough=parry(0,2,600);
    assert(g.counterChain.count==4);
    for(int j=0;j<4;j++){
        waitBeat(0,j%2?.13f:-.12f);
        tick(next());
        assert(g.events[0].type==CounterHit&&g.events[0].combo==4);
    }
    assert(!g.counterActive()&&std::abs(600-tough.hp-5.55f*g.spell(0).power)<.001f);
    start();
    auto& missed=parry();
    waitBeat();tick(next());
    const float partial=missed.hp;
    waitBeat();tick(Simulation::counterEdge((next()>>10)%4+1));
    assert(!g.counterActive()&&missed.hp==partial&&g.events[0].type==CounterMiss&&g.executionTarget(0)==0);
    start();
    parry();
    tick(32);assert(g.dodgeLeft>0&&!g.counterActive()&&std::abs(g.party[0].hp-68)<.01f);
    start();
    auto& lethal=parry();
    lethal.hp=.01f;waitBeat();tick(next());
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
    assert(g.counterChain.count==5);
    for(int j=0;j<5;j++){waitBeat();tick(next());}
    assert(g.dragon.hp<before&&!g.counterActive());
    g.dragon.round=6;
    g.parryLeft=.25f;
    g.wound(0,g.dragon.p,24,false,MaxDead);
    assert(g.counterChain.count==6);
    for(int j=0;j<6;j++){waitBeat();tick(next());}
    assert(g.dragon.hp<before&&!g.counterActive());
    start(2);parry(1);
    tick(2|(15<<10),1);assert(!g.counterActive()&&g.player(1).executeLeft>0);
    // Two defenders share one slowdown. Finishing one sequence cannot
    // release the other player or let another seat drive their pattern.
    start(4);
    parry(0,2,700);parry(3);
    const float age=g.age;
    tick(2|(3<<10),0); // stale chest/door prompt, never an Up flick
    assert(g.counterActive()&&g.player(0).counterChain.done==0);
    for(int i=0;i<3;++i){
        waitBeat(3);tick(next(3),3);
        assert(g.counterChain.done==i);
        tick(next());
    }
    assert(g.counterActive()&&!g.player(3).counterChain.left&&g.counterChain.done==3);
    assert(std::abs(g.age-age-frame/120.f)<.001f);
    waitBeat();tick(next());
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
