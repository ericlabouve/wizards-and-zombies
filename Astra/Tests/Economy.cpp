// clang++ -std=c++17 -O2 Astra/Tests/Economy.cpp -o .web-build/economy && .web-build/economy
#include <array>
#include <cassert>
#include <cstdio>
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
static void breakers(){
    for(int lap=0;lap<2;++lap)for(int serial=1;serial<=8;++serial){
        game.start(0,4,113,true);
        game.crossing.revolutions=lap;
        auto& sea=game.orrery;
        sea.serial=serial;
        sea.speed=8;
        sea.time=3.25f;
        auto& caster=game.party[0];
        caster.p={4,5};
        const float hp=caster.hp;
        assert(game.tideHeading().z==-1);
        game.tickOrrery(.016f);
        assert(sea.outcome[0]==-3 && caster.hp==hp && caster.p.x==4 && caster.p.z==5);
    }
}
int main(){breakers();transactions();drops();payouts();guardians();}
