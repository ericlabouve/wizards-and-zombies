// Native horde regressions. Use actual pathfinding and the shore's collision map.
#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;
static Simulation g;
static void prepare(int depth,int seats=1){
    g.start(0,4,113,true);
    g.configureParty(seats,false,1,false);
    g.wave=15;
    g.opened=63;
    g.crossing.depth=depth;
    g.rebuildMap();
    g.pending=1;
    g.living=0;
    for(auto& e:g.dead)e={};
    g.invulnerable=600;
    g.party[0].p={0,5};
}
int main(){
    for(int depth=0;depth<4;depth++){
        prepare(depth);
        const float r=depth==3?5.f:6.f;
        auto& e=*g.addDead({0,5-r-.25f},0);
        assert(g.clear(e.p,g.party[0].p)&&e.speed<=1.86f);
        g.party[0].moving=g.party[0].casting=1;
        // Time, sight, noise and repeated ranged damage do not pull a pack.
        e.mind.notice=0;
        for(int i=0;i<30;i++){
            g.readHordeAttention(e);g.damage(e,.1f,true);
            assert(e.mind.victim<0);
        }
        e.p.z+=.5f; g.readHordeAttention(e); assert(e.mind.victim==0);
        e.p.z-=.5f; g.readHordeAttention(e); assert(e.mind.victim==0);
        e.p.z-=2.f; g.readHordeAttention(e); assert(e.mind.victim==-1);
        e.p={0,3};
        g.activeMap.walls[g.activeMap.count++]={0,4,2,.2f,2};
        g.readHordeAttention(e);assert(e.mind.victim<0);
        // End-of-wave routing must bring them all the way around a wall.
        g.pending=0;
        g.buildRoutes();
        for(int i=0;i<900&&e.casting<=0;i++)g.shamble(e,1.f/60);
        assert(e.casting>0);
    }
    for(int dodge=0;dodge<=2;dodge++){
        prepare(3);
        g.invulnerable=0;
        auto& z=*g.addDead({0,4},0);
        z.attack=z.mind.check=0;
        g.shamble(z,.02f);
        assert(z.mind.swipeLeft>0&&g.party[0].hp==100);
        if(dodge==1)g.party[0].p={0,3};
        if(dodge==2)z.stun=.1f;
        for(int t=0;t<22;t++)g.shamble(z,.02f);
        assert(g.party[0].hp==(dodge?100:76));
    }
    prepare(3,2);
    auto& e=*g.addDead({0,-5},1);
    g.party[1].p={0,-4};
    g.readHordeAttention(e);assert(e.mind.victim==1);
    g.party[1].hp=0;g.shamble(e,.02f);assert(e.mind.victim==-1);
    prepare(3);
    for(int i=0;i<5;i++){
        auto& z=*g.addDead({float(i-2),2},0);
        g.readHordeAttention(z);
        assert((z.mind.victim==0)==(i<3));
    }
    g.pending=0;
    assert(!g.finishingWave());
    g.damage(g.dead[0],1e6,true);
    assert(g.finishingWave());
    for(auto& z:g.dead)if(z.hp>0){g.readHordeAttention(z);assert(z.mind.victim==0);}
    for(int depth=0;depth<4;depth++){
        prepare(depth);
        g.pending=85;g.spawn=.01f;
        const int cap=depth<2?16:12;
        for(int i=0;i<60*15;i++)g.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
        assert(g.living==cap&&g.living+g.pending==85);
        g.damage(g.dead[0],1e6,true);
        for(int i=0;i<60;i++)g.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
        assert(g.living==cap&&g.living+g.pending==84);
    }
    // Clear a late salt wave all the way into the real Last Hour transition.
    prepare(3);
    g.crossing.landingWave=g.wave-2;
    g.placeDragon(5,5);g.dragon.state=8;g.dragon.hp=0;
    g.pending=85;g.spawn=.1f;
    int released=0,heavies=0;
    for(int tick=0;tick<60*115&&g.dragon.round!=6;++tick){
        g.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
        assert(g.living<=12);
        for(auto& z:g.dead)if(z.hp>0){
            ++released;
            heavies+=z.type==2;
            g.damage(z,1e6,true);
        }
    }
    assert(released==85&&heavies==6);
    assert(!g.pending&&!g.living&&g.dragon.round==6);
    puts("Proximity, pursuit, dodging, cap, final four and boss handoff passed");
}
