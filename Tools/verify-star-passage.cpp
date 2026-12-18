#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;
static Simulation g;
static constexpr float dt=1.f/60;
static constexpr V south{0,1};
static void setup(int seats=1){
    g.start(0,4,1048575);
    if(seats==4){
        const int heroes[]={0,1,2,3};
        g.configureOnline(4,heroes);
    }else g.configureParty(seats,false,1,false);
    for(auto& e:g.dead)e={};
    g.eventCount=0;g.wave=7;g.living=0;g.pending=1;g.spawn=1000;
    g.opened=63;g.rebuildMap();
    g.dragon.state=8;g.dragon.hp=0;
    g.orrery.serial=1;g.orrery.time=-100;g.orrery.speed=8;
    g.nacre.serial=1;g.nacre.mask=127;g.nacre.chorus=1;
    for(int i=0;i<seats;i++)g.party[i].boost=1;
}
static void move(int who,V dir={},bool jump=false,bool cast=false){
    g.movePlayer(who,dt,dir,south,0,cast?0:-1,jump,cast,false,false,{},cast);
}
static void cross(int who=0,float x=0,bool jump=false){
    g.party[who].p={x,g.PassageZ-.04f};
    move(who,south,jump);
}
static void gate(){
    setup();
    g.nacre.chorus=0;g.nacre.mask=63;cross();assert(!g.soaring(0));
    g.nacre.chorus=1;g.nacre.mask=127;
    move(0);move(0,south);assert(!g.soaring(0));
    move(0,{0,-1});move(0,{0,-1});assert(!g.soaring(0));
    g.party[0].p={1.72f,22};move(0,{-1,0});assert(!g.soaring(0));
    cross(0,1.71f);assert(!g.soaring(0));
    // A diagonal crosses inside the arch but finishes outside and vice versa.
    g.party[0].p={1.72f,g.PassageZ-.01f};move(0,{-.8f,.6f});
    assert(!g.soaring(0));
    g.party[0].p={1.68f,g.PassageZ-.01f};move(0,{.8f,.6f});
    assert(g.soaring(0)&&g.party[0].p.x>g.PassageHalfWidth);
    setup();g.training=true;cross();assert(!g.soaring(0));
    g.training=false;g.centaur.riding=true;cross();assert(!g.soaring(0));
    g.centaur.riding=false;
    g.windup=.1f;g.wardTarget=1;g.wardWork=.6f;
    g.orrery.surf[0]=6;g.jumpHeight=.5f;g.jumpVelocity=1;
    cross(0,-1.7f,true);assert(g.soaring(0));
    assert(g.party[0].p.z==-g.PassageZ);
    assert(!g.windup&&!g.wardWork&&!g.jumpHeight&&!g.jumpVelocity&&!g.surfing(0));
    g.centaur.parked=g.party[0].p;
    g.invoke(0,37);
    for(int k=0;k<60;k++)move(0,{},true,true);
    assert(!g.calls[0].channel&&!g.mounted(0)&&!g.windup&&!g.cooldown[0]&&g.nearby()<0);
    assert(g.manta[0].left>10); // Jump held on entry must not auto-dive.
}
static void flight(float tick){
    setup();cross();
    int frames=0,light=0,landed=0;
    while(g.soaring(0)&&frames++<1600){
        const V steer=frames*tick<=1?V{1,0}:south;
        g.step(tick,steer,south,0,-1,false,false,false,false);
        if(frames*tick>3&&frames*tick<3.5f)assert(g.party[0].p.x>11&&g.party[0].p.z>0);
        float out[32];g.snapshotPassage(out);
        assert(out[0]==g.manta[0].left&&out[1]>=0&&out[1]<=8);
        if(out[0]>1&&out[0]<11)assert(out[1]==8);
        for(int k=8;k<32;k++)assert(out[k]==0);
        for(int k=0;k<g.eventCount;k++){
            const auto& e=g.events[k];
            if(e.type!=Strike)continue;
            assert(e.who==0&&e.slot==0);
            if(e.size>8){assert(out[3]==1&&out[7]==1);landed++;}
            else{assert(out[4]==1);light++;}
        }
    }
    assert(light==9&&landed==1&&absVal(frames*tick-12)<=tick+.0001f);
    assert(!g.soaring(0)&&g.manta[0].cooldown==48&&g.inBounds(g.party[0].p));
    for(int i=0;i<47*60;i++)move(0);
    cross();assert(!g.soaring(0));
    for(int i=0;i<61;i++)move(0);
    assert(!g.soaring(0)&&!g.manta[0].cooldown);
    cross();assert(g.soaring(0));
}
static void landing(){
    setup();
    float farthest=0;
    for(int x=-92;x<=92;x++)for(int z=-92;z<=92;z++){
        V p={x*.25f,z*.25f},q=g.mantaLanding(p);
        assert(g.inBounds(q)&&g.accessible(q)&&g.clear(q,q,g.MountedRadius));
        farthest=high(farthest,(p-q).length());
    }
    printf("Maximum landing adjustment on quarter-metre grid %.2f m\n",farthest);
    assert(farthest<4.1f);
    cross();
    for(int i=0;i<90;i++)move(0);
    g.party[0].p={-5.8f,1.1f}; // Six metre pillar under the rider.
    move(0);
    V safe=g.manta[0].landing;
    const float hp=g.party[0].hp;
    g.wound(0,{},14);assert(g.party[0].hp==hp);
    for(int i=0;i<36&&g.soaring(0);i++){
        move(0,south,true);
        if(g.mantaLift(g.manta[0].left)<=6)assert((g.party[0].p-safe).length()<.01f);
    }
    assert(!g.soaring(0)&&g.manta[0].burst>0&&g.manta[0].charge<.2f);
    assert(g.clear(safe,safe,.41f)&&!g.jumpHeight);
    g.wound(0,{},14);assert(g.party[0].hp<hp);
}
static void tide(){
    setup(2);cross(1);
    g.party[1].p={0,2};g.party[0].p={3,2};
    g.orrery.time=3.5f;
    g.tickOrrery(dt);
    assert(g.orrery.crossed==3&&!g.orrery.fired&&!g.orrery.chart);
    assert(g.party[0].hp<g.party[0].maxHp&&g.party[1].hp==g.party[1].maxHp);
    assert(!g.surfing(1)&&g.soaring(1));
    assert(g.orrery.outcome[1]==-4);
}
static void strikes(){
    setup(2);cross(1);
    const int xp=g.xp;
    // Vertical light reaches both sides of a wall. It always spares a
    // pact ally and a zombie still climbing through an entry.
    g.party[1].p={10,0};
    auto& left=*g.addDead({9,0},0);left.hp=1;
    auto& right=*g.addDead({11,0},0);right.hp=1;
    auto& pact=*g.addDead({9,-1},0);pact.pact=1;
    auto& breach=*g.addDead({12,0},0);breach.entrySlot=1;
    for(int i=0;i<60;i++)move(1);
    assert(!left.hp&&!right.hp&&pact.hp==pact.maxHp&&breach.hp==breach.maxHp);
    assert(g.kills==2&&g.living==2&&g.xp==xp+40&&g.second.xp==g.xp);
    g.party[1].p={0,1};
    move(1);
    auto& near=*g.addDead({2,1},0);
    auto& behind=*g.addDead({7.8f,1},0);
    g.dragon.state=3;g.dragon.p={-2,1};g.dragon.hp=5000;
    for(int i=0;i<36&&g.soaring(1);i++)move(1,{},true);
    assert(!near.hp&&behind.hp==behind.maxHp&&g.dragon.hp<5000);
    assert(g.events[0].type==Strike&&g.events[0].who==1&&g.kills==3);
}
static void network(){
    setup(4);
    for(int i=0;i<4;i++){
        g.party[i].p={i*.8f-1.2f,g.PassageZ-.04f};
        g.queueOnline(i,{south,south,0,-1,0},false);
    }
    g.stepOnline(dt);
    for(int i=0;i<4;i++)assert(g.soaring(i));
    for(int frame=0;frame<120;frame++){
        g.queueOnline(2,{{},south,0,-1,frame==60?1:0},false);
        g.stepOnline(dt);
    }
    assert(!g.soaring(2)&&g.soaring(0)&&g.soaring(1)&&g.soaring(3));
    float a[32],b[32];g.snapshotPassage(a);g.snapshotPassage(b,2);
    assert(b[2]>47&&b[3]>0&&a[0]>9);
    for(int i=0;i<32;i++)assert(b[i]==a[i<8?i+16:i>=16&&i<24?i-16:i]);
    g.start(0,4,99);g.snapshotPassage(b);
    for(float v:b)assert(v==0);
}
int main(){
    gate();flight(1.f/30);flight(1.f/60);flight(1.f/120);landing();tide();strikes();network();
    std::puts("Star Passage gate, charge, flight, strikes, dives, cooldown and co-op passed");
}
