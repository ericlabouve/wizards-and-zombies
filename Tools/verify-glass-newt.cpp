#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>
using namespace Night;
static Simulation g;

static void begin(int seats=1){
    g.start(0,4,67);
    g.localPlayers=seats;g.fillParty=false;
    g.opened=63;g.crossing.depth=2;g.rebuildMap();
    g.wave=11;g.living=0;
    for(auto& e:g.dead)e={};
    g.orrery.time=-8;g.orrery.serial=1;g.orrery.speed=8;
    g.placeDragon(5,5);g.dragonPhase(8,1);
    g.nextWave();
    assert(g.newt.phase==g.Sounding&&g.newt.waveDue==15);
    for(int k=0;k<seats;k++){
        auto& p=g.party[k];
        p.maxHp=p.hp=500;p.p={0,7};
        g.player(k).invulnerable=0;g.player(k).powerScale=1;
    }
}
static void until(int next,float dt){
    for(int k=0;g.newt.phase!=next&&k<1000;k++){
        for(int i=0;i<g.localPlayers;i++)g.player(i).invulnerable=decay(g.player(i).invulnerable,dt);
        g.tickNewt(dt);
    }
    assert(g.newt.phase==next);
}
static void avoid(int dodge,int rate){
    begin();
    const float dt=1.f/rate;
    auto& p=g.party[0];
    if(dodge==3)p.p=g.Resonators[0];
    until(g.Ripple,dt);
    const V mark=g.newt.point;
    auto* walker=g.addDead(mark+V{.02f,.88f},0);
    if(dodge==1)p.p.x+=4;
    if(dodge==2)g.jumpHeight=.4f;
    until(g.Breach,dt);
    assert(!walker->hp&&g.living==1&&g.kills==1);
    assert(p.hp==(dodge?500:424));
    auto& e=g.dead[g.newt.slot-1];
    assert(g.glassBody(e)&&!g.regent(e)&&!g.bellBraced(e));
    assert(g.targetAlive(g.newt.slot-1));
    g.damage(e,10,true);
    const float hp=e.hp;
    assert(hp==e.maxHp-(dodge==3?20:10));
    until(g.Beached,dt);
    assert((e.p-mark).length()>2.3f&&e.p.z<mark.z&&g.clear(mark,e.p,.36f));
    g.target=g.newt.slot-1;g.autoLocked=true;
    if(dodge!=3){
        p.p=e.p+V{0,2};
        until(g.Snap,dt);
        assert(g.snapThreat(p.p));
        if(dodge==1)p.p.x+=4;
        if(dodge==2)e.stun=1;
    }
    until(g.Plunge,dt);
    assert(p.hp==(dodge?500:319));
    assert(g.target==-1&&!g.autoLocked&&g.living==0&&!e.hp&&!g.newt.slot);
    assert(g.newt.life==hp);
    until(g.Breach,dt);
    assert(g.dead[g.newt.slot-1].hp==hp);
}
static void fourSeats(){
    begin(4);
    auto& n=g.newt;
    g.party[0].hp=0;
    until(g.Ripple,.02f);
    assert(n.victim==1);
    g.party[0].hp=100;
    g.party[3].p={0,12};
    g.second.jumpHeight=.5f;
    until(g.Breach,.02f);
    assert(g.party[0].hp==24&&g.party[1].hp==500&&g.party[2].hp==424&&g.party[3].hp==500);
    g.damage(g.dead[n.slot-1],999999,true,3);
    assert(n.phase==g.Shatter&&g.living==0&&g.kills==1&&!n.slot);
    for(int k:g.ivoryKeys)assert(k==1);
    auto* fresh=g.addDead({0,2},2);
    assert(!g.glassBody(*fresh));
    until(g.Gone,.02f);
    assert(fresh->hp==fresh->maxHp);
    g.nextWave();assert(!n.phase);
    g.nextWave();assert(!n.phase);
    g.nextWave();assert(n.phase==g.Sounding);
}
static void reflected(){
    begin();
    g.newt.life=1;
    g.reflectStrength[0]=1;
    until(g.Shatter,.02f);
    assert(!g.newt.slot&&!g.living&&g.kills==1&&g.party[0].hp==500);
    begin();
    until(g.Snap,.02f);
    g.dead[g.newt.slot-1].hp=1;
    g.reflectStrength[0]=1;
    until(g.Shatter,.02f);
    assert(!g.newt.slot&&!g.living&&g.kills==1&&g.party[0].hp==424);
}
static void slotPressure(){
    begin();
    for(int i=0;i<MaxDead;i++)assert(g.addDead({-15,3},0));
    for(int i=0;i<600;i++)g.tickNewt(.01f);
    assert(g.newt.phase==g.Ripple&&!g.newt.slot);
    g.damage(g.dead[4],10000,true);
    g.tickNewt(.01f);
    assert(g.newt.slot==5&&g.living==MaxDead&&g.newt.phase==g.Breach);
    begin();
    g.pending=0;
    for(int i=0;i<320;i++)g.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
    assert(g.wave==12&&g.pause==0&&g.living==1&&g.newt.phase==g.Breach);
    g.damage(g.dead[g.newt.slot-1],999999,true);
    g.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
    assert(g.wave==12&&g.pause==9);
}
static void crash(int hz){
    begin(2);
    const float dt=1.f/hz;
    until(g.Beached,dt);
    g.damage(g.dead[g.newt.slot-1],99999,true,1);
    until(g.Gone,dt);
    assert(g.descending()&&g.crossing.destination==3);
    float age=g.age;
    for(int tick=0;tick<6*hz&&g.descending();tick++)
        g.step(dt,{1,0},{1,0},0,0,true,true,false,true);
    assert(!g.descending()&&g.onStrand()&&g.age==age&&g.ivoryKeys[1]==1);
    g.wave=15;g.wakeNewt();
    until(g.Beached,dt);
    g.damage(g.dead[g.newt.slot-1],99999,true,0);
    until(g.Gone,dt);
    assert(!g.descending()&&g.ivoryKeys[0]==2);

    // A press above the flats releases one impact. Holding the first
    // press, jumping on another map or tapping too low must not trigger it.
    for(int trial=0;trial<5;trial++){
        g.crossing.depth=trial==3?2:3;g.rebuildMap();
        g.party[1].p={0,7};
        auto& ps=g.player(1);
        ps.jumpVelocity=ps.jumpHeight=0;ps.jumpHeld=false;ps.powerScale=1;
        auto& e=*g.addDead({0,8},0);e.hp=e.maxHp=500;
        int breaks=0;
        float top=0;
        for(int i=0;i<2*hz;i++){
            g.eventCount=0;
            const bool jump=i==0||trial==1||i==(trial==2?2:trial==4?hz/10:hz/2);
            g.movePlayer(1,dt,{},{0,1},0,-1,jump,false,false,false,{},false);
            top=high(top,ps.jumpHeight);
            for(int j=0;j<g.eventCount;j++)if(g.events[j].type==SaltBreak)++breaks;
        }
        assert(!ps.jumpHeight&&breaks==(trial==0||trial==4));
        if(!trial)assert(e.hp==428&&e.stun>0);
        else if(trial==4)assert(e.hp<500&&e.hp>490&&!e.stun);
        else assert(e.hp==500);
        if(trial==1)assert(top>1.6f);
        if(trial==3)assert(top<1.f);
        e={};g.living--;
    }
}
static void remains(){
    begin();
    const V p={12.5f,-7.1f};
    g.party[0].p=p;
    g.damage(*g.addDead(p,0),999999,true);
    g.openDepth(3);g.arriveBelow();
    assert(!g.clear(p,p,.41f));
    auto a=g.party[0].p;
    assert(g.clear(a,g.fallen[0].p));
    V aim={};
    g.recruit(0,true,a,10,1,12,aim);
    assert(g.dead[0].pact==2);
}
int main(){
    remains();
    for(int hz:{30,60,120})crash(hz);
    g.start(0,4,76);
    g.nextWave();assert(!g.newt.phase);
    for(int hz:{30,60,120})for(int k=0;k<4;k++)avoid(k,hz);
    fourSeats();reflected();slotPressure();
    for(int map=0;map<4;map++){
        g.start(0,map,181);g.dragon.state=8;g.dragon.round=5;g.nextWave();
        assert(!g.newt.phase);
    }
    puts("Glass Newt: breach, lure, stagger, dodge, bite, reflection, co-op, reuse and wave continuity passed");
}
