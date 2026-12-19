// clang++ -std=c++17 -O2 Astra/Tests/Economy.cpp -o .web-build/economy && .web-build/economy
#include <array>
#include <cassert>
#include <cstdio>
#include <cmath>
#include <numeric>
#include "../../Source/Nightward/Simulation.h"
using namespace Night;
static Simulation game;

static void transactions(){
    game.start(0,4,113);
    assert(game.opened==0 && game.arena().seals[5].cost==75);
    game.start(0,4,113,true);
    assert(game.dragon.room==5 && game.opened==3);
    // Visit the three optional destinations first, then the main seal.
    const V approach[]={{-17.25f,-8.75f},{16,-2.75f},{0,12},{0,-5}};
    int total=0;
    for(int i=2;i<6;i++){
        const auto price=game.arena().seals[i].cost;
        total+=price;
        game.party[0].p=approach[i-2];
        game.buyDelay=0;
        const int id=i==5?13:i+1;
        assert(game.nearby()==id && price==Simulation::ShoreCost[i] && price>0);
        const int before=game.opened;
        game.mana=price-1;
        game.interact();
        assert(game.opened==before && game.mana==price-1);
        ++game.mana;
        game.interact();
        assert(game.opened==(before|(1<<i)) && game.mana==0);
    }
    assert(game.opened==63 && total==30);
    game.mana=total;
    game.returnToWake();
    assert(game.opened==3 && game.mana==total && game.arena().seals[5].cost==14);
}

// CPU kills give a personal drop even without assist XP. In multiplayer,
// collecting one seat's copy leaves the other player's copy intact.
static void drops(){
    game.start(0,4,113,true);
    game.configureParty(2,false,1,false);
    game.party[1].p={-5,2};
    auto& enemy=game.dead[0];
    enemy={};enemy.type=2;enemy.hp=1;enemy.p=game.party[0].p;
    game.participate(1);
    game.damage(enemy,1,false);
    game.collectShards();
    assert(game.xp==0 && game.player(1).xp==40);
    assert((game.mana==4||game.mana==5) && game.player(1).mana==0);
    game.party[1].p=game.party[0].p;
    game.collectShards();
    assert(game.player(1).mana==game.mana);
}

// Exact discrete payout distribution. A pickup succeeds or fails for the
// entire pile, independent of its size. Fold totals >= 30 into the last bin.
struct Earnings {
    std::array<double,31> odds{1};
    double mean=0;
    void add(int base,double chance){
        auto prev=odds;
        odds.fill(0);
        for(int i=0;i<=30;i++){
            odds[i]+=prev[i]*(1-chance);
            for(int drop:{base,base+1})odds[i+drop>=30?30:i+drop]+=prev[i]*chance*.5;
        }
        mean+=chance*(base+.5);
    }
    double afford(int cost)const{return std::accumulate(odds.begin()+cost,odds.end(),0.);}
};

static void payouts(){
    game.start(0,4,113,true);
    Earnings team,own;
    int xp=0;
    for(game.wave=1;game.wave<=5;game.wave++){
        const int count=Simulation::waveBudget(game.wave);
        int brute=0;
        for(game.pending=count;game.pending>0;game.pending--){
            const bool heavy=game.heavyArrival();
            brute+=heavy;
            xp+=heavy?40:20;
            team.add(heavy?4:0,.8);
            own.add(heavy?4:0,.4);
        }
        std::printf("W%d %d mobs (%d heavy), XP %d–%d, L%d–%d, shards %.1f / %.1f. Crown %.1f%% / %.1f%%, all %.1f%% / %.1f%%\n",
            game.wave,count,brute,xp/2,xp,levelForXP(xp/2),levelForXP(xp),team.mean,own.mean,
            team.afford(14)*100,own.afford(14)*100,team.afford(30)*100,own.afford(30)*100);
        if(game.wave==1)assert(team.afford(4)>.9);
        if(game.wave==2)assert(team.afford(14)>.9);
        if(game.wave==3)assert(team.afford(30)>.7);
        if(game.wave==5)assert(own.afford(30)>.7);
    }
}
static void guardians(){
    game.start(0,4,113,true);
    game.restoreProgress(totalXPForLevel(3),0);
    for(int n=1;n<=6;n++){
        game.placeDragon(n,5);
        const int level=game.characterLevel;
        const float health=game.dragon.hp;
        game.grantDragonVictoryXP();
        std::printf("G%d %.0f HP, enter L%d (%.0f HP/mana, %.1fx primary), leave L%d\n",
            n,health,level,capacityAtLevel(level),primaryAttackAtLevel(level),game.characterLevel);
    }
    assert(game.characterLevel==20);
}
static void grounded(){
    for(int lap=0;lap<2;++lap)for(int depth=0;depth<4;++depth){
        game.start(0,4,113,true);
        game.crossing.revolutions=lap;game.crossing.depth=depth;
        game.opened=63;game.rebuildMap();
        auto& hero=game.party[0];
        const auto start=hero.p;
        const float hp=hero.hp;
        const int before=game.mana;
        auto& dial=game.orrery;
        for(int i=0;i<60*90;i++)game.tickOrrery(1.f/60);
        assert(dial.speed==0&&dial.crossed==0&&game.mana==before);
        assert(hero.hp==hp&&(hero.p-start).length()==0);
        // Walk onto each plate. No jump, clock cue or hold is required.
        for(int j=0;j<7;j++){
            hero.p=Simulation::Resonators[j];
            if(j)game.tickOrrery(Simulation::DialRecharge);
            else game.tickOrrery(.016f);
            assert((dial.chart&(1<<j))&&dial.crossed==1);
            const int earned=game.mana;
            game.tickOrrery(.016f);
            assert(game.mana==earned);
        }
        assert(dial.chart==127&&hero.shield==100&&game.mana>before);
        // A diver retains ordinary attacks, never emits an expanding ring.
        auto* heavy=game.addDead(hero.p+V{0,2},2);
        assert(heavy&&game.divers[0].slot>0);
        for(int i=0;i<600;i++){
            game.tickBellDivers(.033f);
            assert(!game.bellBraced(*heavy)&&!game.readOrrery(0).bell);
        }
        assert(hero.hp==hp);
    }
}
static void sharedDials(){
    game.start(0,4,113,true);
    const int picks[]={0,1,2,3};
    game.configureOnline(4,picks);
    auto& dial=game.orrery;
    for(auto& hero:game.party)hero.p=Simulation::Resonators[0];
    game.tickOrrery(.016f);
    // Nobody spends a turn on another wizard's already lit dial.
    assert(dial.fired==1&&dial.crossed==1);
    for(int i=0;i<4;++i)assert(game.player(i).mana==1);
    game.party[1].p=Simulation::Resonators[1];
    game.party[2].p=Simulation::Resonators[2];
    game.party[3].p=Simulation::Resonators[3]; // still behind its gate
    game.tickOrrery(.016f);
    assert(dial.fired==7&&dial.crossed==7);
    for(int i=0;i<4;++i)assert(game.player(i).mana==6);
    game.opened|=4;game.rebuildMap();
    game.tickOrrery(.016f);
    assert(dial.fired==15&&dial.crossed==15);
    for(int i=0;i<4;++i)assert(game.player(i).mana==10);
    game.crossing.destination=1;game.arriveBelow();
    game.tickOrrery(.016f);
    assert(dial.chart==15&&dial.fired==15&&dial.speed==0);
    for(int i=0;i<4;++i)assert(game.player(i).mana==10);
}
static void optionalSlam(){
    game.start(0,4,113,true);
    game.configureParty(1,false,1,false);
    game.opened=63;game.crossing.depth=3;game.rebuildMap();
    const V p=game.party[0].p;
    auto* e=game.addDead(p+V{.9f,0},0);
    const float hp=e->hp;
    game.eventCount=0;
    for(int i=0;i<60;++i)
        game.movePlayer(0,1.f/60,{},{0,-1},0,-1,i==0||i==31,false,false,false,{},false);
    assert(game.jumpHeight==0&&e->hp<hp);
    int launches=0,slams=0;
    for(int j=0;j<game.eventCount;++j){
        launches+=game.events[j].type==JumpTakeoff;
        slams+=game.events[j].type==SaltBreak;
    }
    assert(launches==1&&slams==1);
}
static void dodgeOnFoot(){
    // For each guardian there must be a path off every telegraphed strike
    // using only walking speed, including when holding focus.
    for(int lap=0;lap<2;++lap)for(int boss=1;boss<=6;++boss){
        game.start(0,4,113,true);
        game.crossing.revolutions=lap;game.opened=63;game.rebuildMap();
        game.configureParty(1,false,1,false);
        game.placeDragon(boss,5);
        auto& d=game.dragon;
        auto& c=game.court;
        auto& hero=game.party[0];
        const V here={0,9};
        d.p={0,3};d.dir={0,1};
        if(boss==4)game.court.twin={4,4};
        for(int attack=0;attack<6;++attack){
            hero.p=here;
            game.windCourtAttack();
            assert(d.state==4&&c.move!=game.Toll&&!game.courtJumpDue(0));
            assert(game.courtFooting(0)==-1);
            const float step=(d.duration-.25f)*3.3f;
            for(int i=0;i<16;i++){
                const float angle=i*.39269908f;
                const V goal=here+V{std::sin(angle),std::cos(angle)}*step;
                if(!game.clear(here,goal,.41f))continue;
                hero.p=goal;
                if(game.courtFooting(0)==1)break;
            }
            assert(game.courtFooting(0)==1);
            const float hp=hero.hp;
            for(int i=0;i<360&&(d.state==4||d.state==5);i++){
                assert(!game.courtJumpDue(0)&&!game.jumpShears(0));
                assert(game.courtFooting(0)==1);
                game.advanceDragon(1.f/60);
            }
            assert(d.state==3&&hero.hp==hp);
        }
    }
}
int main(){
    grounded();sharedDials();optionalSlam();dodgeOnFoot();
    transactions();drops();payouts();guardians();
}
