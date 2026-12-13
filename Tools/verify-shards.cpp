#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;

static Simulation game;
static int drops(){int total=0;for(int i=0;i<game.shardPileCount;++i)for(unsigned m=game.shardPiles[i].mask;m;m>>=1)total+=m&1;return total;}
static int orbs(int who=0){
    int total=0;
    for(int i=0;i<game.shardPileCount;++i){
        const auto& p=game.shardPiles[i];
        for(unsigned bits=who?p.secondOrbMask:p.orbMask;bits;bits>>=1)total+=bits&1;
    }
    return total;
}
static void tick(){game.step(.01f,{},{0,-1},0,-1,false,false,false,false);}
int main(){
    game.start(0,0,1914);
    for(auto& e:game.dead)e={};
    game.living=0;game.pending=10;game.spawn=1e4;
    const V spot={0,7};
    for(int type=0;type<3;++type){
        int high=0;
        for(int n=0;n<1000;++n){
            game.clearShardPiles();game.addDead(spot,type);
            const int balance=game.mana;
            game.damage(game.dead[0],1e6,n%2==0,1);
            const int count=drops(),minimum=type==2?4:0;
            assert(count==minimum||count==minimum+1);
            high+=count-minimum;assert(game.mana==balance&&orbs()==count);
        }
        assert(high>430&&high<570);
    }
    game.clearShardPiles();game.mana=0;
    game.party[0].p={0,10};game.party[1].p=spot;game.dropShards(spot,5);
    tick();assert(game.mana==0&&drops()==5);
    game.party[0].p={0,7.94f};
    tick();assert(game.mana>0&&game.mana<5&&game.mana+drops()==5);
    game.centaur.riding=true;game.party[0].p=spot;tick();
    assert(game.mana==5&&!drops()&&orbs()==5);
    game.castMana=game.maxMana-2;game.collectShards();
    assert(game.castMana==game.maxMana&&orbs()==3);
    game.castMana=0;game.collectShards();
    assert(game.castMana==3&&!game.shardPileCount&&game.mana==5);
    game.castMana=game.maxMana;
    game.party[0].p={0,10};
    game.dropShards(spot,4);game.age+=179.8f;tick();
    assert(drops()==4);
    game.age+=.25f;game.party[0].p=spot;tick();
    assert(!drops()&&!orbs()&&game.mana==5);
    int freq[3]={};
    for(int i=0;i<3000;i++)++freq[game.lootRoll(3)];
    for(int n:freq)assert(n>885&&n<1115);
    // A foe defeated in a gallery leaves its loot within reach of the arena.
    for(int map=0;map<3;++map){
        game.start(0,map,563);game.opened=(1<<game.arena().roomCount)-1;game.rebuildMap();
        for(int i=0;i<game.entryCount();++i)if(!game.entry(i).portal){
            auto& enemy=game.dead[0];
            enemy={};enemy.hp=1;enemy.type=2;enemy.entrySlot=i+1;enemy.entryLane=.65f;
            enemy.p=game.entryPoint(game.entry(i),-2,enemy.entryLane);
            const V landing=game.entryLootSpot(enemy);
            game.damage(enemy,100,true);
            assert(drops()>=4&&game.shardPileCount==1);
            assert(game.accessible(landing)&&game.clear(landing,landing,.42f));
            game.party[0].p=landing;game.castMana=0;game.collectShards();assert(!drops()&&!orbs());
        }
    }
    // All three dungeon enemy types use the same 50/50 mana roll. Check
    // both sources of direct story income and each human's independent pickup.
    constexpr int dungeonEnemies[]={0,3,4};
    for(int type:dungeonEnemies){
        game.start(0,3,5);game.configureParty(2,false,1,true);game.enterDungeon();
        const V p=game.party[0].p;
        game.party[1].p=p;
        int total=0;
        for(int n=0;n<1000;++n){
            const bool personal=n%2==0;
            const int reward=type==0?0:personal?65:35;
            const int balance=game.mana;
            auto& monster=*game.addDead(p,type);
            game.damage(monster,1e6f,personal,1);
            assert(game.mana==balance+reward&&game.second.mana==game.mana);
            const int count=orbs();
            assert(count<=1&&orbs(1)==count&&drops()==(type==0?count:0));
            total+=count;
            game.castMana=0;game.second.castMana=game.second.maxMana;
            game.collectShards();
            assert(game.castMana==count&&!orbs()&&orbs(1)==count);
            game.second.castMana=0;game.collectShards();
            assert(game.second.castMana==count&&!game.shardPileCount);
        }
        assert(total>430&&total<570);
    }
    game.dropShards(spot,12);game.start(0,2,563);
    assert(!drops()&&!orbs()&&!orbs(1)&&game.mana==0);
    std::puts("Shard drops passed: common/brute odds, dungeon orb balance, source ownership, proximity, individual collection, mount, expiry, reset and dragon RNG.");
}
