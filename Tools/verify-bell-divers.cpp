#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;
static Simulation g,peer;
static constexpr float dt=1.f/60;
static void prepare(int humans=1,int wave=1){
    g.start(0,4,771);
    g.configureParty(humans,false,1,false);
    for(auto& e:g.dead)e={};
    g.wave=wave;
    g.living=0;g.pending=1;g.spawn=10000;
}
static void step(bool jump=false){
    g.step(dt,{},g.party[0].dir,0,-1,jump,false,false,false);
}
static auto& diver(){return g.divers[0];}
static Actor& summon(V here={0,4}){
    auto* e=g.addDead(here,2);
    assert(e&&diver().slot==1&&g.living==1);
    return *e;
}
static void warning(){
    for(int n=0;n<90;n++){
        step();
        if(diver().phase==g.BellDraw)return;
    }
    assert(false&&"no warning");
}
static void firstWave(){
    g.start(0,4,88);
    g.configureParty(1,false,1,false);
    g.invulnerable=10;
    for(int i=0;i<360;i++){
        step();
        if(!diver().slot)continue;
        const auto& e=g.dead[diver().slot-1];
        assert(e.type==2&&e.hp==181&&e.entrySlot&&g.pending+g.living==15);
        assert(!g.bellBraced(e));
        return;
    }
    assert(false&&"first wave did not introduce the diver");
}
static void regularImpact(){
    prepare();
    auto& e=summon();
    warning();
    const V locked=e.p;
    const float until=g.BellWindup+(g.party[0].p-locked).length()*g.BellTravel/g.BellRadius;
    int ticks=0;
    while(g.party[0].hp==100&&ticks<180){
        step();ticks++;
        assert((locked-e.p).length()==0&&g.bellBraced(e));
    }
    assert(absVal(ticks*dt-until)<dt+.001f);
    assert(g.party[0].hp==86.5f&&g.party[0].p.z>10.6f);
    assert(diver().crossed==1);
    for(int n=0;n<57;n++)step();
    assert(g.party[0].hp>=86.5f&&!g.bellBraced(e));
}
static void counterplay(){
    for(int caseId=0;caseId<5;caseId++){
        prepare();
        auto& e=summon();warning();
        const float eta=g.BellWindup+(g.party[0].p-e.p).length()*g.BellTravel/g.BellRadius;
        if(caseId==0)e.stun=.7f;
        if(caseId==1)g.party[0].p={0,13.2f};
        if(caseId==2){
            auto& pos=g.party[0].p;
            pos={-7.1f,.82f}; // west column, clear of the east shoal
            assert((pos-e.p).length()<g.BellRadius&&g.clear(pos,pos,.4f)&&!g.clear(e.p,pos));
        }
        if(caseId==3){g.party[0].shield=20;g.party[0].shieldTime=10;}
        if(caseId==4)assert(g.resonatorAt(g.party[0].p)<0);
        for(int i=0;i<175;i++)step(caseId==4&&i==int((eta-.3f)/dt));
        assert(g.party[0].hp==100&&diver().phase==g.BellHunt);
        if(caseId==3)assert(g.party[0].shield<20&&g.party[0].p.z==9);
    }
}
static void dialJump(int wave){
    prepare(1,wave);
    g.party[0].p=g.Resonators[0];
    auto& e=summon({0,7});
    warning();
    const float eta=g.BellWindup+(g.party[0].p-e.p).length()*g.BellTravel/g.BellRadius;
    for(int n=0;n<180&&diver().phase!=g.BellReturn;n++)step(n==int((eta-.33f)/dt));
    assert(diver().phase==g.BellReturn&&e.hp==e.maxHp&&g.party[0].hp==100);
    for(int i=0;i<26;i++)step();
    if(wave==1){
        assert(g.living==0&&g.kills==1&&g.xp==40&&e.hp==0&&g.shardPileCount==1);
        assert((g.shardPiles[0].mask&15)==15);
    }else assert(e.stun>1.5f&&e.hp>0&&e.hp<e.maxHp*.5f);
}
static void interrupts(){
    for(int cause=0;cause<6;cause++){
        prepare();
        auto& e=summon();
        warning();
        if(cause==0)g.damage(e,500,true,0);
        if(cause==1){e.pact=1;e.pactOwner=0;}
        if(cause==2)e.mind.shoveLeft=.15f;
        if(cause==3)e.p=e.p+V{1,0};
        if(cause==4){g.dragon.state=11;g.dragon.round=4;}
        if(cause==5){g.dragon.state=4;g.dragon.p={0,3};}
        g.tickBellDivers(dt);
        assert(diver().phase==g.BellHunt&&!g.bellBraced(e));
    }
    prepare();
    auto& e=summon();
    warning();g.damage(e,500,true,0);
    auto* replacement=g.addDead({0,3},0);
    assert(replacement==&e&&!diver().slot&&!g.bellBraced(*replacement));
}
static void crowd(){
    prepare(1,6);
    for(int i=0;i<5;i++)g.addDead({float(i),5},2);
    for(int n=0;n<1200;n++){
        int active=0;
        g.invulnerable=1;
        g.tickBellDivers(dt);
        for(auto& b:g.divers){
            assert(b.slot>=1&&b.slot<=3);
            if(b.phase!=g.BellHunt)++active;
        }
        assert(active<=1);
    }
    prepare();
    summon();g.tickOrrery(dt);g.orrery.time=-.5f;
    assert(!g.bellNearTide({0,19})&&g.bellNearTide({0,4}));
    for(int n=0;n<258;n++){
        g.tickOrrery(dt);g.tickBellDivers(dt);
        assert(diver().phase==g.BellHunt);
    }
}
static void splitAndShared(){
    for(int mode=0;mode<2;mode++){
        prepare(2);
        g.setSharedCamera(mode==1);
        g.party[0].p={6,7};
        g.party[1].p=g.Resonators[0];
        summon({0,7});diver().cooldown=0;
        for(int n=0;n<180;n++){
            g.secondInput(dt,0,0,0,-1,0,-1,n==118?1:0);
            step();
        }
        assert(g.kills==1&&g.xp==40&&g.second.xp==40);
        assert(g.party[0].hp==100&&g.party[1].hp==100);
    }
}
static void coOp(){
    prepare();
    const int heroes[]={0,1,2,3};
    g.configureOnline(4,heroes);
    summon({0,7});
    g.party[0].p={5,7};g.party[1].p={0,2};
    g.party[2].p={0,12};g.party[3].p={-5,7};
    // Hold the center exactly equidistant for an order-independent catch.
    diver().cooldown=0;
    peer=g;
    bool reversed=false;
    for(int n=0;n<185;n++){
        for(int i=0;i<4;i++){
            const int j=3-i;
            g.queueOnline(i,{{},{0,-1},0,-1,i==1&&n==120?1:0},false);
            peer.queueOnline(j,{{},{0,-1},0,-1,j==1&&n==120?1:0},true);
        }
        g.stepOnline(dt);peer.stepOnline(dt);
        float left[32],right[32];
        g.snapshotBellDivers(left);peer.snapshotBellDivers(right);
        for(int i=0;i<32;i++)assert(left[i]==right[i]);
        for(int i=0;i<4;i++)assert(g.party[i].hp==100&&peer.party[i].hp==100);
        reversed|=diver().phase==g.BellReturn;
    }
    assert(reversed&&g.kills==1&&g.kills==peer.kills);
}
static void existingMaps(){
    for(int map=0;map<4;map++){
        g.start(0,map,888);
        g.addDead({0,5},2);
        g.tickBellDivers(dt);
        float d[32];
        for(auto& v:d)v=42;
        g.snapshotBellDivers(d);
        for(auto v:d)assert(v==0);
    }
}
int main(){
    firstWave();regularImpact();counterplay();dialJump(1);dialJump(8);
    interrupts();crowd();splitAndShared();coOp();existingMaps();
    std::puts("Bell Diver spawning, brace, toll, evasion, reversal, loot and online replay passed");
}
