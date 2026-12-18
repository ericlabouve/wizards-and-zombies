#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>
using namespace Night;
static Simulation g,peer;
static Actor& setup(){
    g.start(0,4,82);
    g.configureParty(1,false,1,false);
    g.wave=4;g.pending=26;g.living=0;g.spawn=400;
    for(auto& e:g.dead)e={};
    auto& a=*g.addDead({0,1},2);
    assert(g.regent(a)&&g.ink.slot==1&&!g.divers[0].slot);
    g.ink.cooldown=0;
    return a;
}
static void testLane(int mode,int rate){
    auto& crab=setup();
    auto& walker=*g.addDead({0,6},0);
    auto& heavy=*g.addDead({.3f,5},2);
    auto& safe=*g.addDead({0,17},0);
    assert(g.divers[0].slot==3);
    const float dt=1.f/rate;
    g.tickRegent(dt);
    assert(g.ink.phase==g.Inscribe&&g.inkContact(walker.p));
    assert(!g.inkContact(safe.p)&&g.ink.length<13);
    if(mode==1)g.party[0].p.x=1.5f;
    if(mode==2)crab.stun=.1f;
    for(int i=0;i<rate*2;i++)g.tickRegent(dt);
    assert(g.party[0].hp==(mode?100:66));
    assert((walker.hp>0)==(mode==2)&&safe.hp==safe.maxHp);
    assert(heavy.hp>0&&(heavy.hp<heavy.maxHp)==(mode!=2));
    for(int i=0;i<rate/2;i++)g.tickRegent(dt);
    if(mode==2)return;
    assert(g.ink.phase==g.Unbound);
    const float before=crab.hp;
    g.damage(crab,11,true);
    assert(crab.hp==before-22);
    for(int i=0;i<rate*2;i++)g.tickRegent(dt);
    assert(g.ink.phase==g.Scuttle);
    g.damage(crab,99999,true);
    auto& fresh=*g.addDead({0,5},2);
    assert(!g.ink.slot&&!g.regent(fresh)&&g.divers[1].slot==1);
}
static void replay(){
    setup();
    int choices[]={0,1,2,3};
    g.configureOnline(4,choices);
    g.party[0].p={0,9};g.party[1].p={0,11};
    g.party[2].p={4,9};g.party[3].p={-4,9};
    peer=g;
    for(int tick=0;tick<180;tick++){
        for(int i=0;i<4;i++){
            g.queueOnline(i,{{},{0,-1},0,-1,0},false);
            peer.queueOnline(3-i,{{},{0,-1},0,-1,0},true);
        }
        g.stepOnline(1.f/60);peer.stepOnline(1.f/60);
        float a[12],b[12];
        g.snapshotRegent(a);peer.snapshotRegent(b);
        for(int j=0;j<12;j++)assert(a[j]==b[j]);
        for(int j=0;j<4;j++)assert(g.party[j].hp==peer.party[j].hp);
    }
    assert(g.party[0].hp<100&&g.party[1].hp<100&&g.party[2].hp==100&&g.party[3].hp==100);
}
static void keys(){
    auto& a=setup();
    g.configureParty(2,false,1,false);
    g.damage(a,100000,true);
    assert(g.ivoryKeys[0]==1&&g.ivoryKeys[1]==1);
    for(int i:{1,0}){
        auto& ps=g.player(i);ps.mana=41;ps.buyDelay=0;
        g.party[i].p={0,0};
        g.draw(i);assert(g.ivoryKeys[i]==1);
        g.party[i].p=g.arena().chest;
        g.draw(i);
        assert(!g.ivoryKeys[i]&&ps.mana==41&&(ps.learned&896));
        const int learned=ps.learned;
        ps.buyDelay=0;g.draw(i);assert(ps.learned==learned);
        ps.mana=400;g.draw(i);assert(ps.learned!=learned&&!ps.mana);
    }
    g.start(0,4,99);assert(!g.ivoryKeys[0]&&!g.ivoryKeys[1]);
}
int main(){
    keys();
    for(int i=0;i<3;i++)for(int hz=30;hz<=120;hz*=2)testLane(i,hz);
    replay();
    for(int i=0;i<5;i++){
        g.start(0,i,72);g.wave=4;g.pending=26;
        g.addDead({0,1},2);assert((g.ink.slot!=0)==(i==4));
    }
    std::puts("Ink Regent timing, bait, walls, interrupt, shell, slot reuse and four-seat replay passed");
}
