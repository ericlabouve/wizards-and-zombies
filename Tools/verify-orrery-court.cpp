#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <initializer_list>
using namespace Night;
static Simulation g;
static void begin(int seats=1){
    g.start(0,4,9911);
    constexpr int picks[]={0,1,2,3};
    if(seats>2)g.configureOnline(seats,picks);
    else g.configureParty(seats,false,1,false);
    assert(g.arena().roomCount==6&&g.dragon.room==5);
    g.spawn=500;g.pending=8;g.living=0;
    for(auto& e:g.dead)e={};
}
static void access(){
    begin();
    assert(g.clear(g.party[0].p,g.arena().chest,.4f));
    for(int mask=0;mask<64;mask++){
        g.opened=mask;g.rebuildMap();
        assert(g.arena().count<64);
        for(int j=0;j<6;j++){
            const auto& gate=g.arena().seals[j];
            for(int k=0;k<gate.count;k++){
                const auto& gap=gate.holes[k];
                const V p{gap.x,gap.z},dir=gap.vertical?V{1,0}:V{0,1};
                assert(g.clear(p-dir,p+dir,.41f)==!g.sealed(j,k));
            }
            if(!(mask&(1<<j)))continue;
            g.placeDragon(1,j);
            const V portal=g.entry(g.entryCount()-1).sill;
            assert(g.inLair(g.dragon.p)&&g.inLair(portal));
            assert(g.clear(portal,portal,.55f)&&g.clear(g.dragon.p,g.dragon.p,1.25f));
            g.relocateDragon();
            assert(g.dragon.room!=j&&(mask==63||!(mask&(1<<g.dragon.room))));
        }
    }
    begin();g.party[0].p={0,-5};
    g.mana=74;assert(g.nearby()==13);
    g.interact();assert(!g.opened);
    g.mana=75;g.interact();assert(g.opened==32&&g.mana==0);
}
static void sequence(int seats){
    begin(seats);
    auto& d=g.dragon;
    float hp=0;
    g.opened=32;g.rebuildMap();g.discoverDragon();
    for(int i=1;i<=5;i++){
        assert(d.round==i&&d.maxHp>hp);hp=d.maxHp;
        if(i<=3){
            g.opened|=1<<d.room;g.rebuildMap();g.discoverDragon();
            assert(d.state==1);g.advanceDragon(3.01f);
        }
        if(i<=3){assert(d.state==2);g.advanceDragon(d.duration);}
        assert(d.state==3&&g.dragonTarget());
        g.damageDragon(1000000,true);
        assert(g.dragonsSlain()==i);
        if(i<=2){
            for(int j=0;j<250&&d.state==9;j++)g.advanceDragon(.02f);
            assert(d.state==10);
            if(i==1){
                assert(g.descending()&&g.crossing.destination==1);
                for(int j=0;j<270&&g.descending();j++)g.step(.02f,{},{0,1},0,-1,false,false,false,false);
                assert(!g.descending()&&g.crossing.depth==1);
            }
            g.nextWave();
        }else{
            assert(d.state==7);g.advanceDragon(i==5?2.2f:d.duration);
            if(i==5){
                assert(g.daybreakScene()&&g.firstLight()>.3f&&g.firstLight()<.4f);
                assert(!g.canInvoke(0));
                const auto at=g.party[0].p;
                const int living=g.living,pending=g.pending,loot=g.shardPileCount;
                const float now=g.age,wait=g.orrery.time;
                g.spawn=.01f;
                for(int j=0;j<250&&g.daybreakScene();j++)
                    g.step(.02f,{1,0},{0,1},0,0,true,false,false,false);
                assert(g.living==living&&g.pending==pending&&g.spawn==.01f&&g.age==now&&g.orrery.time==wait);
                assert((g.party[0].p-at).length()==0&&g.shardPileCount>loot&&g.invulnerable>1);
                assert(d.state==8&&g.firstLight()==1&&!g.daybreakScene());break;
            }
            assert(g.courtScene());
            if(i==3){
                assert(g.descending()&&g.crossing.destination==2);
                for(int j=0;j<270&&g.descending();j++)g.step(.02f,{},{0,1},0,-1,false,false,false,false);
                assert(!g.descending()&&g.crossing.depth==2&&g.opened==63&&d.state==12&&d.round==4);
            }
            const auto here=g.party[0].p;
            for(int j=0;j<540&&g.courtScene();j++)
                g.step(.02f,{1,0},{0,1},0,0,false,false,false,false);
            assert(!g.courtScene()&&d.room==5&&d.height==0&&(g.party[0].p-here).length()==0);
        }
    }
    for(int i=0;i<seats;i++)assert(g.player(i).xp>=totalXPForLevel(19));
    g.nextWave();assert(d.state==8&&g.dragonsSlain()==5);
}
static void partyLife(){
    const float life[]={3200,4200,9200,15750,24000};
    for(int n=1;n<=4;n++){
        begin(n);
        for(int r=1;r<=5;r++){
            if(r>1)g.placeDragon(r,5);
            const float expected=life[r-1]*(1+(n-1)*(r==1?.75f:.5f));
            assert(g.dragon.hp==expected&&g.dragon.maxHp==expected);
            g.dragonPhase(3,1);
            g.damageDragon(100,true);
            g.party[n-1].hp=0;
            assert(g.dragon.maxHp==expected&&g.dragon.hp==expected-100);
            g.party[n-1].hp=100;
        }
    }
    begin();g.configureParty(1,true,0,false);
    assert(g.dragon.hp==3200);
    g.configureParty(2,true,1,true);
    assert(g.dragon.hp==5600);
    g.party[0].p={0,-9};
    g.opened=63;g.rebuildMap();
    g.dragonPhase(3,.1f);
    g.orrery.speed=8;g.orrery.time=.1f;
    g.orrery.serial=1;
    g.advanceDragon(.2f);
    assert(g.dragon.state==3);
    g.orrery.crossed=3;
    g.advanceDragon(.1f);
    assert(g.dragon.state==4);
}
static void footing(){
    begin(4);g.opened=63;g.rebuildMap();
    for(int stage=1;stage<=5;stage++)for(int j=0;j<5;j++){
        g.placeDragon(stage,5);g.court.serial=j;
        for(int i=0;i<4;i++){
            g.party[i].hp=100;
            g.party[i].p={float(i),-9};
            assert(g.courtFooting(i)==0);
        }
        g.windCourtAttack();
        const int m=g.court.move;
        for(int i=0;i<4;i++){
            auto& a=g.party[i];
            for(const V p:{V{0,-9},V{6,-9},g.Resonators[6],V{0,4}}){
                a.p=p;
                if(m==Simulation::Toll||m==Simulation::Shears)assert(!g.courtFooting(i));
                else if(m==Simulation::Midnight||m==Simulation::Meridian)
                    assert(g.courtFooting(i)==(g.resonatorAt(p)>=0?1:0));
                else assert(g.courtFooting(i)==(g.courtContact(i,0)?-1:1));
            }
            a.hp=0;assert(!g.courtFooting(i));
        }
    }
}
static void moves(int stage,int serial,bool dodge){
    begin();g.opened=63;g.rebuildMap();
    g.placeDragon(stage,5);g.court.serial=serial;
    auto& a=g.party[0];a.p={0,-9};a.hp=a.maxHp=500;
    g.windCourtAttack();
    const int move=g.court.move;
    assert(g.dragon.state==4);
    g.advanceDragon(g.dragon.duration+.01f);assert(g.dragon.state==5&&a.hp==500);
    if(dodge){
        if(move==Simulation::Toll||move==Simulation::Shears)g.jumpHeight=.6f;
        else if(move==Simulation::Midnight||move==Simulation::Meridian)a.p=g.Resonators[6];
        else if(move==Simulation::Sunbreak)a.p.z=-5;
        else if(move==Simulation::Moonfall)a.p.z=-13;
        else a.p.x=4.1f;
    }
    for(int j=0;j<180&&g.dragon.state==5;j++)g.advanceDragon(.02f);
    assert(g.dragon.state==3);
    assert(a.hp==(dodge?500:stage==1?476:stage==2?464:stage==3?446:stage==4?424:388));
}
// These pockets once let a wizard fire back forever. The short-range
// guardians must keep seeking a route beyond their own weapon reach.
static void pursuit(){
    begin();
    for(int mask:{32,63}){
        g.opened=mask;g.rebuildMap();
        for(V p:{V{-8,8},V{7,12},V{13,-22},V{-13,-22},V{0,21},V{-21,-15}}){
            if(!g.accessible(p)||!g.clear(p,p,.41f))continue;
            for(int stage=1;stage<=5;stage++){
                g.orrery.time=-40;g.party[0].p=p;
                g.placeDragon(stage,5);g.dragonPhase(3,.4f);
                for(int i=0;i<1450&&g.dragon.state==3;i++)g.advanceDragon(1.f/30);
                assert(g.dragon.state==4);
            }
        }
    }
}
static void lethalReflection(){
    begin();g.opened=63;g.rebuildMap();
    g.placeDragon(1,5);
    g.windCourtAttack();g.advanceDragon(g.dragon.duration+.01f);
    auto& d=g.dragon;
    d.hp=6;g.reflectStrength[0]=1;g.party[0].p={0,-5.8f};
    d.elapsed=d.duration-.01f;
    g.advanceDragon(1.f/60);
    const int reward=g.xp;
    assert(!g.dragonTarget()&&d.state==9&&reward>0);
    g.damageDragon(39,true);
    assert(g.xp==reward);
}
static void toll(){
    for(int hz:{30,60,120})for(int stage:{1,2,5})for(float dist:{.5f,2.f,5.f,9.9f,13.f,18.9f}){
        begin(4);
        g.crossing.depth=stage==1?0:stage==2?1:2;
        g.opened=63;g.rebuildMap();g.placeDragon(stage,5);
        auto& d=g.dragon;
        for(auto& a:g.party){a.p=d.p+V{0,dist};a.hp=a.maxHp=500;}
        g.court.serial=stage==1?0:2;
        g.windCourtAttack();
        assert(g.court.move==Simulation::Toll);
        g.party[2].hp=0;g.party[3].p=d.p+V{0,21};
        int delay=-1;
        for(int j=0;j<4*hz&&d.state>=4&&d.state<=5;++j){
            assert(!g.courtJumpDue(2)&&!g.courtJumpDue(3));
            if(delay<0&&g.courtJumpDue(0))delay=hz/4;
            if(delay>0)--delay;
            g.movePlayer(0,1.f/hz,{},{0,-1},0,-1,delay==0,false,false,false,{},false);
            g.advanceDragon(1.f/hz);
        }
        assert(d.state==3&&g.party[0].hp==500);
        assert((delay==0)==(dist<=g.court.reach));
        assert((g.party[1].hp<500)==(delay==0));
    }
}
static void shears(){
    for(int hz:{30,60,120})for(int serial:{0,3}){
        begin(4);
        g.crossing.depth=2;g.opened=63;g.rebuildMap();g.placeDragon(4,5);
        auto& d=g.dragon;
        auto& c=g.court;
        const V p={0,-8.5f};
        for(auto& a:g.party){a.p=p;a.hp=a.maxHp=500;}
        c.serial=serial;
        g.windCourtAttack();
        assert(g.twinsApart());
        assert((d.p-c.twin).length()>=3.29f);
        assert(g.clear(d.p,c.twin,.39f));
        assert(std::abs((p-c.twin).length()-(p-d.p).length())<.001f);
        assert(g.moonInSight(p,(c.twin-p).unit())&&!g.moonInSight(p,(d.p-p).unit()));
        // Either twin accepts a direct cast. A blast covering both bodies
        // can only reduce the shared life bar once.
        for(const V body:{d.p,c.twin}){
            auto& hero=g.party[0];hero.dir=(body-p).unit();
            g.target=g.aim(p,hero.dir,0,false);
            assert(g.target==MaxDead);
            g.eventCount=0;g.gestureSlot=0;
            float hp=d.hp;
            g.releaseCast(0);
            assert(d.hp<hp);
            assert(g.events[0].type==Release&&(g.events[0].b-body).length()<.01f);
        }
        Spell wide=g.spell(0);wide.radius=14;
        const float before=d.hp;
        g.splash(p,wide,12);
        assert(d.hp==before-12);
        g.advanceDragon(d.duration+.01f);
        assert(d.state==5);
        // Same player positions, one timed jump, one already in the air and a
        // fourth wizard behind them. Only the grounded target gets hit.
        g.party[3].p={0,-20};
        const float dt=1.f/hz;
        for(int j=0;j<2*hz&&d.state==5;++j){
            g.movePlayer(1,dt,{},{0,-1},0,-1,g.jumpShears(1),false,false,false,{},false);
            g.player(2).jumpHeight=.5f;
            assert(!g.jumpShears(2)&&!g.jumpShears(3));
            g.advanceDragon(dt);
        }
        assert(d.state==3&&!g.twinsApart());
        assert(g.party[0].hp==424&&g.party[1].hp==500&&g.party[2].hp==500&&g.party[3].hp==500);
        c.serial=0;g.party[0].p=d.p+V{0,1};
        g.windCourtAttack();
        assert(c.move==Simulation::Meridian);
    }
}
static void finalBlow(){
    // The win event used to be swallowed by a wave due on the same frame.
    for(int reserve:{0,40}){
        begin(2);
        g.wave=12;g.pending=reserve;g.spawn=.01f;g.pause=reserve?0:.03f;
        g.crossing.depth=2;g.opened=63;g.rebuildMap();
        g.placeDragon(5,5);g.dragonPhase(3,1);g.dragon.hp=1;
        g.party[0].p=g.dragon.p+V{0,1};g.party[1].hp=0;
        g.windup=.001f;g.gestureSlot=0;
        const auto step=[](){g.step(1.f/30,{},{0,-1},0,-1,false,false,false,false);};
        step();
        assert(g.daybreakScene()&&g.wave==12&&g.pending==reserve&&!g.living);
        bool victory=false;
        for(int i=0;i<g.eventCount;i++){
            assert(g.events[i].type!=Round);
            if(g.events[i].type==DragonSlain)victory=true;
        }
        assert(victory);
        for(int j=0;j<210&&g.daybreakScene();j++)step();
        assert(g.firstLight()==1&&!g.living&&g.pending==reserve&&g.wave==12);
        step();
        if(reserve)assert(g.wave==12&&g.living==1&&g.pending==reserve-1);
        else assert(g.wave==13&&g.party[1].hp>0);
        begin();assert(g.firstLight()==0);
    }
}
int main(){
    finalBlow();
    toll();shears();footing();partyLife();
    lethalReflection();pursuit();access();for(int seats:{1,2,4})sequence(seats);
    for(int stage:{1,2,3,4,5})for(int i=0;i<5;i++)for(bool dodge:{false,true})moves(stage,i,dodge);
    puts("Orrery: 64 seal masks, five guardians, nine attacks with counterplay and continued waves passed");
}
