#include <initializer_list>
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Simulation.h"
#include "../Relay/wire.inl"
using namespace Night;

static Simulation g;
static unsigned frame;
static void reset(int seats=1,int hero=0){
    const int picks[]={0,1,2,3};
    g.start(hero,4,113,true);
    if(seats>1)g.configureOnline(seats,picks);
    else g.configureParty(1,false,1,false);
    for(auto& e:g.dead)e={};
    g.training=true;g.living=0;g.spawn=999;g.pending=1;frame=0;
    for(int i=0;i<seats;i++)g.party[i].p={0,9};
}
static void tick(int who,V face,bool held,int slot=-1,bool focus=true){
    ++frame;
    if(g.online){
        unsigned char packet[44]={};
        packet[0]=frame;
        for(int i=0;i<g.localPlayers;i++)
            FAstraWire::Write(packet+4+i*10,frame,{{},face,0,i==who?slot:-1,
                i==who?256|(focus?4:0)|(held?16:0):0},i%2==0);
        assert(FAstraWire::Apply(g,packet,44,frame));
    }else g.step(1.f/60,{},face,0,slot,false,false,focus,false,{},false,true,held);
}
static int resolve(int who){
    for(int i=0;i<15;++i){
        tick(who,{1,0},false,-1,false);
        int hits=0,releases=0;
        for(int j=0;j<g.eventCount;++j){
            hits+=g.events[j].type==SplitBeam;
            releases+=g.events[j].type==Release;
        }
        if(releases){assert(releases==1);return hits;}
    }
    assert(false);return 0;
}
static void group(int seats,int hero,bool recycle){
    reset(seats,hero);
    const int who=seats>1?hero:0;
    auto& p=g.player(who);
    for(int x=-1;x<=1;++x){
        auto& e=*g.addDead({x*2.f,2},0);
        e.hp=e.maxHp=5000;
    }
    for(int i=0;i<30;++i)tick(who,{float(i/10-1)*2,-7},true);
    assert(p.marks==7);
    for(int i=0;i<seats;++i)if(i!=who)assert(!g.player(i).marks);
    const float charge=p.primaryCharge;
    const float power=g.spell(0,who).power*g.primaryMultiplier(who,charge);
    tick(who,{2,-7},false,0);
    assert(p.shotMarks==7&&!p.marks&&p.castMana==p.maxMana-g.primaryCost(charge));
    if(recycle){
        g.damage(g.dead[0],10000,true);
        auto* next=g.addDead({-2,2},0);
        assert(next==g.dead);next->hp=5000;
        g.dead[1].p={0,-40};
    }
    assert(resolve(who)==(recycle?1:3));
    for(int i=0;i<3;++i){
        const float want=recycle?(i==2?power:0):power/3;
        assert(std::abs(5000-g.dead[i].hp-want)<.002f);
    }
}
static void boss(bool core,bool twins){
    reset();
    g.opened=63;g.rebuildMap();g.placeDragon(twins?4:1,5);g.dragonPhase(3,30);
    g.dragon.p={0,2};if(twins)g.court.twin={3,2};
    if(core){g.court.brokenMask=2;g.court.staggerLeft=2;}
    for(int i=0;i<30;i++)tick(0,{twins&&i>14?3.f:0.f,-7},true);
    const float hp=g.dragon.hp;
    const float power=g.spell(0).power*g.primaryMultiplier(0,g.primaryCharge);
    tick(0,{0,-1},false,0);
    assert(resolve(0)==(twins?6:3));
    assert(std::abs(hp-g.dragon.hp-power*(core?4.65f:3.5f)/3)<.01f);
    assert((g.court.strain[0]>0)==!core&&g.court.strain[1]>0);
}
int main(){
    reset();
    auto& e=*g.addDead({4,3},0);
    tick(0,{0,-1},true);assert(!g.autoLocked&&!g.marks);
    tick(0,{4,-6},true);assert(g.autoLocked&&g.marks==1);
    tick(0,{-1,0},false);assert(!g.autoLocked&&!g.marks);
    assert(g.lockTarget(0)==-1);
    g.party[0].dir={0,-1};e.p={0,2};assert(g.lockTarget(0,1.4f)==-1);
    tick(0,{0,-1},true);assert(g.marks==1);
    g.activeMap.walls[g.activeMap.count++]={0,6,3,.2f,5};
    tick(0,{0,-1},true);assert(!g.marks);
    for(int h=0;h<4;++h)for(int seats:{1,4})for(int recycle=0;recycle<2;++recycle)
        group(seats,h,recycle);
    reset();
    g.opened=63;g.rebuildMap();g.placeDragon(1,5);g.dragonPhase(3,30);
    g.dragon.p={0,2};
    auto& z=*g.addDead({1,2},0);z.hp=z.maxHp=5000;
    for(int i=0;i<30;++i)tick(0,{i<15?0.f:1.f,-7},true);
    assert(g.markCount(g.marks)==4);
    const float power=g.spell(0).power*g.primaryMultiplier(0,g.primaryCharge);
    tick(0,{1,-7},false,0,false);
    assert(resolve(0)==4&&std::abs(5000-z.hp-power/4)<.002f);
    boss(false,false);boss(true,false);boss(false,true);
    puts("Volley cones, visibility, cancellation, seat isolation, cost, splits, slot reuse, sockets and twins passed");
}
