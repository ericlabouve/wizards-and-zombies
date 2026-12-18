#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>

using namespace Night;
static Simulation g;
static void setup(int who,int map=0,bool shared=false){
    g.start(0,map,4214);
    g.configureParty(who+1,false,1,shared);
    for(auto& e:g.dead)e={};
    g.living=0;g.pending=1;g.spawn=120;
    g.centaur.parked={0,9};
    if(who)g.party[0].p={3,9};
    g.switchRide(who);
}
static Actor& enemy(V p,int type=0){
    Actor& e=*g.addDead(p,type);
    e.attack=5;e.speed=0;
    return e;
}
static void run(int who,V move,float dt=1.f/60){
    // Aim across the path. Hits must follow the centaur, not the wand.
    if(who)g.secondInput(dt,move.x,move.z,1,0,0,-1,0);
    g.step(dt,who?V{}:move,{1,0},0,-1,false,false,false,false);
}
static void crowd(int who,int map,int hz){
    setup(who,map,hz==60);
    auto& left=enemy({-.55f,7});
    auto& right=enemy({.55f,7});
    auto& brute=enemy({0,5},2);
    auto& far=enemy({2.5f,6});
    auto& behind=enemy({0,9.75f});
    int impacts=0;
    for(int i=0;i<hz;i++){
        run(who,{0,-1},1.f/hz);
        for(int j=0;j<g.eventCount;j++)if(g.events[j].type==Impact){
            assert(g.events[j].who==who);
            ++impacts;
        }
    }
    assert(impacts==3&&far.hp==far.maxHp&&behind.hp==behind.maxHp);
    assert(absVal(left.maxHp-left.hp-48)<.01f&&absVal(right.maxHp-right.hp-48)<.01f);
    assert(absVal(brute.maxHp-brute.hp-48)<.01f);
    assert(left.p.x<-2.6f&&right.p.x>2.6f&&left.p.z<5.2f&&right.p.z<5.2f);
    assert(absVal((brute.p-V{0,5}).length()-1.65f)<.01f);
    assert(g.party[who].hp==100);
}
int main(){
    for(int who=0;who<2;who++){
        for(int map=0;map<=4;map++){
            if(map==3)continue;
            crowd(who,map,30);crowd(who,map,60);crowd(who,map,120);
        }
        setup(who);
        auto& still=enemy({0,8.3f});
        for(int i=0;i<60;i++)run(who,{});
        run(who,{0,-.1f});
        assert(still.hp==still.maxHp);
        g.centaur.riding=false;
        for(int i=0;i<20;i++)run(who,{0,-1});
        assert(still.hp==still.maxHp);
        setup(who);
        auto& victim=enemy({0,8},2);
        victim.hp=60;
        g.player(who).powerScale=1.5f;
        run(who,{0,-1});
        assert(g.kills==1&&g.living==0&&g.player(who).xp==40);
        assert(g.shardPileCount==1&&g.shardPiles[0].mask&&g.shardPiles[0].orbMask);
        assert(g.events[0].type==Impact&&g.events[0].who==who);

        setup(who);
        auto& near=enemy({0,8});
        run(who,{0,-1});
        // Simulate a blocked push. A second frame of contact must not hit again.
        near.p={0,8};
        run(who,{0,-1});
        assert(absVal(near.maxHp-near.hp-48)<.01f);
        // After separating, a new charge can finish this target.
        for(int i=0;i<60;i++)run(who,{0,1});
        for(int i=0;i<100;i++)run(who,(near.p-g.party[who].p).unit());
        assert(g.kills==1);
    }
    // A real closed gate prevents knockback from pushing a zombie through.
    setup(0);
    g.party[0].p={0,-1.5f};
    auto& pinned=enemy({0,-2.5f});
    for(int i=0;i<90;i++)run(0,{0,-1});
    assert(pinned.hp<pinned.maxHp&&pinned.p.z>=-3.f&&g.clear(pinned.p,pinned.p,.4f));
    // Even with a short contact distance, the rider must not hit through a wall.
    setup(0);
    g.activeMap.walls[g.activeMap.count++]={0,8,.1f,.1f,3};
    auto& blocked=enemy({0,7.5f},2);
    for(int i=0;i<20;i++)run(0,{0,-1});
    assert(blocked.hp==blocked.maxHp);
    // Climbing enemies remain on their entrance animation.
    setup(0);
    auto& climbing=enemy({0,8.2f});
    climbing.entrySlot=1;climbing.stun=2;
    run(0,{0,-1});
    assert(climbing.hp==climbing.maxHp&&climbing.p.z==8.2f);
    std::puts("Centaur stampede passed for both riders, four arenas and 30/60/120 Hz.");
}
