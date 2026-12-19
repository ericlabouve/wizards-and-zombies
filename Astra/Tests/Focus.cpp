// clang++ -std=c++17 -O2 Astra/Tests/Focus.cpp -o .web-build/focus && .web-build/focus
#include <cassert>
#include <cstdio>
#include <cmath>
#include "../../Source/Nightward/Simulation.h"
#include "../Relay/wire.inl"
using namespace Night;
static Simulation g;
static unsigned frame;
static void reset(int seats,bool native=true){
    const int picks[]={0,1,2,3};
    g.start(0,4,113,native);
    if(seats>1)g.configureOnline(seats,picks);
    else g.configureParty(1,false,1,false);
    for(auto& e:g.dead)e={};
    g.training=true;g.living=0;g.pending=1;g.spawn=999;frame=0;
    for(int i=0;i<seats;i++)g.party[i].p={0,9};
}
static void tick(int who,bool third,bool focus,bool enabled,int slot=-1){
    ++frame;
    if(g.online){
        unsigned char bytes[44]={};
        for(int j=0;j<4;j++)bytes[j]=(frame>>(j*8))&255;
        for(int i=0;i<g.localPlayers;i++){
            const int flags=(focus?4:0)|(enabled?256:0);
            FAstraWire::Write(bytes+4+i*10,frame,{{},{0,-1},.2f,i==who?slot:-1,i==who?flags:0},i==who?third:!third);
        }
        assert(FAstraWire::Apply(g,bytes,4+10*g.localPlayers,frame));
    }else g.step(1.f/60,{}, {0,-1},.2f,slot,false,false,focus,false,{},false,enabled);
}
static void encounter(int seats,int who,bool third,int boss){
    reset(seats);
    float* hp;
    if(boss){
        g.opened=63;g.rebuildMap();g.placeDragon(boss,5);
        g.dragon.p=g.dragon.lair={-2.6f,2.5f};g.dragon.dir={0,1};g.dragonPhase(3,30.f);
        if(boss==4)g.court.twin={1.2f,3};
        hp=&g.dragon.hp;
    }else{
        auto* e=g.addDead({2.6f,3.8f},2);
        assert(e);e->hp=e->maxHp=4096;hp=&e->hp;
    }
    const float before=*hp;
    auto& ps=g.player(who);
    tick(who,third,false,true);
    assert(!ps.autoLocked);
    tick(who,third,true,false);
    assert(!ps.autoLocked);
    tick(who,third,true,true,0);
    assert(ps.autoLocked&&ps.target==(boss?MaxDead:0));
    const V facing=g.party[who].dir;
    const V wanted=((boss==4?g.court.twin:g.targetPoint(ps.target))-g.party[who].p).unit();
    assert(facing.dot(wanted)>.99f);
    for(int j=0;j<g.localPlayers;j++)if(j!=who)assert(!g.player(j).autoLocked);
    for(int n=0;n<10;n++)tick(who,third,true,true);
    assert(*hp<before);
    tick(who,third,false,true);
    assert(!ps.autoLocked);
}
int main(){
    for(int seats=1;seats<=4;seats++)for(int who=0;who<seats;who++)
        for(int third=0;third<2;third++)for(int boss=0;boss<=6;boss++)
            encounter(seats,who,third,boss);
    // A nearby enemy behind the wizard should never spin the native camera.
    reset(1);
    g.addDead({0,10},0);assert(g.lockTarget(0)==-1);
    auto* side=g.addDead({3,7},0);
    auto* front=g.addDead({0,3},0);
    assert(g.lockTarget(0)==int(front-g.dead));
    tick(0,true,true,true);
    side->p={0,7};
    assert(g.lockTarget(0)==int(front-g.dead)); // no switching when an enemy crosses the lock
    front->p={0,-45};assert(g.lockTarget(0)==int(side-g.dead));
    g.activeMap.walls[g.activeMap.count++]={0,8,3,.2f,5};
    assert(g.lockTarget(0)==-1);
    reset(1,false);
    g.addDead({0,10},0);assert(g.lockTarget(0)==0); // browser overhead unchanged
    reset(1);
    g.opened=63;g.rebuildMap();g.placeDragon(4,5);
    g.dragon.p={3,4};g.court.twin={0,4};g.court.move=Simulation::Shears;
    g.dragon.state=4;
    assert(g.lockTarget(0)==MaxDead);
    assert((g.focusPoint(0,MaxDead)-g.court.twin).length()<.01f);
    puts("140 perspective/seat/target encounters plus retention, occlusion, twins and browser checks passed");
}
