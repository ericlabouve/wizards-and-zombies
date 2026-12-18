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
        assert(d.state==2);g.advanceDragon(1.7f);
        assert(d.state==3&&g.dragonTarget());
        g.damageDragon(1000000,true);
        assert(g.dragonsSlain()==i);
        if(i<=2){
            for(int j=0;j<180;j++)g.advanceDragon(.02f);
            assert(d.state==10);
            if(i==1){
                assert(g.descending()&&g.crossing.destination==1);
                for(int j=0;j<270&&g.descending();j++)g.step(.02f,{},{0,1},0,-1,false,false,false,false);
                assert(!g.descending()&&g.crossing.depth==1);
            }
            g.nextWave();
        }else{
            assert(d.state==7);g.advanceDragon(2.2f);
            if(i==5){assert(d.state==8);break;}
            assert(g.courtScene());
            if(i==3){
                assert(g.descending()&&g.crossing.destination==2);
                for(int j=0;j<270&&g.descending();j++)g.step(.02f,{},{0,1},0,-1,false,false,false,false);
                assert(!g.descending()&&g.crossing.depth==2&&g.opened==63&&d.state==12&&d.round==4);
            }
            const auto here=g.party[0].p;
            for(int j=0;j<260&&g.courtScene();j++)
                g.step(.02f,{1,0},{0,1},0,0,false,false,false,false);
            assert(!g.courtScene()&&d.room==5&&d.height==0&&(g.party[0].p-here).length()==0);
        }
    }
    for(int i=0;i<seats;i++)assert(g.player(i).xp>=totalXPForLevel(19));
    g.nextWave();assert(d.state==8&&g.dragonsSlain()==5);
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
        if(move==Simulation::Toll)g.jumpHeight=.6f;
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
int main(){
    lethalReflection();pursuit();access();for(int seats:{1,2,4})sequence(seats);
    for(int stage:{1,2,3,4,5})for(int i=0;i<5;i++)for(bool dodge:{false,true})moves(stage,i,dodge);
    puts("Orrery: 64 seal masks, five guardians, eight attacks with counterplay and continued waves passed");
}
