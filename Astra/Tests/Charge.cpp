// clang++ -std=c++17 -O2 Astra/Tests/Charge.cpp -o .web-build/charge && .web-build/charge
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Simulation.h"
#include "../Relay/wire.inl"
using namespace Night;

static Simulation g;
static unsigned frame;
static void reset(int seats,int hero,bool native=true){
    const int picks[]={0,1,2,3};
    g.start(hero,4,113,native);
    if(seats>1)g.configureOnline(seats,picks);
    else g.configureParty(1,false,1,false);
    for(auto& e:g.dead)e={};
    g.training=true;g.pending=g.living=0;frame=0;
    for(int i=0;i<seats;i++)g.party[i].p={0,9};
}
static bool tick(int who,int slot=-1,bool held=false){
    ++frame;
    if(g.online){
        unsigned char bytes[44]={};
        for(int j=0;j<4;j++)bytes[j]=(frame>>(j*8))&255;
        for(int i=0;i<g.localPlayers;i++)
            FAstraWire::Write(bytes+4+i*10,frame,{{},{0,-1},0,i==who?slot:-1,i==who&&held?16:0},true);
        assert(FAstraWire::Apply(g,bytes,4+10*g.localPlayers,frame));
    }else g.step(1.f/60,{}, {0,-1},0,slot,false,false,false,false,{},false,false,held);
    for(int k=0;k<g.eventCount;k++)if(g.events[k].type==Release&&g.events[k].who==who)return true;
    return false;
}
static void shot(int seats,int hero,int seconds,int level){
    reset(seats,hero);
    const int who=seats>1?hero:0,hz=g.online?30:60;
    auto& ps=g.player(who);
    ps.characterLevel=level;
    auto* e=g.addDead({0,6},0);
    assert(e);e->hp=e->maxHp=4096;
    for(int n=0;n<seconds*hz;n++)assert(!tick(who,-1,true));
    const float elapsed=low(seconds,5);
    assert(std::fabs(ps.primaryCharge-elapsed)<.0001f);
    assert(ps.castMana==100&&ps.windup==0);
    for(int i=0;i<seats;i++)if(i!=who)assert(g.player(i).primaryCharge==0);
    tick(who,0);
    assert(ps.primaryCharge==0&&ps.windup>0&&ps.castMana==100-g.primaryCost(elapsed));
    int hits=0;
    for(int n=0;n<hz;n++){
        if(tick(who)){
            hits++;
            assert(std::fabs(ps.shotCharge-elapsed)<.0001f);
        }
    }
    assert(hits==1&&ps.shotCharge==0);
    const float expected=g.spell(0,who).power*primaryAttackAtLevel(level)*g.primaryMultiplier(who,elapsed);
    assert(std::fabs(4096-e->hp-expected)<.005f);
}
static void rate(int seats,int hero){
    reset(seats,hero);
    const int who=seats>1?hero:0,hz=g.online?30:60;
    unsigned last=0;
    for(int n=0;n<3*hz;n++)if(tick(who,0)){
        if(last)assert(std::fabs(float(hz)/(frame-last)-g.primaryRate(who))<.0001f);
        last=frame;
    }
    assert(last);
    std::printf("%dHz %s %.3f shots/s, 1s %.2fx, 2s %.2fx, 5s %.2fx\n",hz,roster[hero].name,
        g.primaryRate(who),g.primaryMultiplier(who,1),g.primaryMultiplier(who,2),g.primaryMultiplier(who,5));
}
int main(){
    for(int seats=1;seats<=4;seats++)for(int hero=0;hero<(seats==1?4:seats);hero++){
        rate(seats,hero);
        for(int seconds=0;seconds<=6;seconds++){
            shot(seats,hero,seconds,1);
            shot(seats,hero,seconds,5);
        }
    }
    reset(1,0);
    for(int k=0;k<60;k++)tick(0,-1,true);
    tick(0); // no release event, e.g. lost connection
    assert(!g.primaryCharge&&!g.windup&&g.castMana==100);
    for(int k=0;k<60;k++)tick(0,-1,true);
    tick(0,2); // combined buttons take precedence
    assert(!g.primaryCharge&&!g.shotCharge&&g.gestureSlot==2);
    reset(1,0);
    for(int k=0;k<120;k++)tick(0,-1,true);
    g.castMana=6;tick(0,0);
    assert(g.shotCharge==1&&g.castMana>=0&&g.castMana<1);
    reset(1,0);
    g.cooldown[0]=.08f;tick(0,0);
    for(int k=0;k<5;k++)tick(0);
    assert(g.windup>0&&g.bufferLeft==0);
    reset(1,0);
    tick(0,-1,true);g.wound(0,{},1000);
    assert(!g.primaryCharge&&!g.shotCharge);
    reset(1,0,false);
    for(int k=0;k<60;k++)tick(0,-1,true);
    assert(g.primaryCharge==0);
    tick(0,0);
    assert(g.shotCharge==0&&g.castMana==97);
    std::puts("Charge tests passed");
}
