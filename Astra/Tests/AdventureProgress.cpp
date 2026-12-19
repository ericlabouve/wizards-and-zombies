// clang++ -std=c++17 -O2 Astra/Tests/AdventureProgress.cpp -o /tmp/progress && /tmp/progress
#include <cassert>
#include <cmath>
#include <cstdio>
#include <initializer_list>
#include "../../Source/Nightward/Stormflight.h"
#include "../Source/Astral/AdventureProgress.inl"
#include "../Source/Astral/LastDrawSimulation.inl"
#include "../Relay/sky-wire.inl"

using Game=Night::Simulation;
static Game game;
static constexpr int roster[]={1,0,3,2};
static void begin(bool online,int count){
    game.start(roster[0],3,129,true);
    if(online)game.configureOnline(count,roster);
    else game.configureParty(count,false,roster[1],count==2);
    assert(game.adventure&&game.localPlayers==count);
}
static unsigned campaign(bool online,int count){
    begin(online,count);
    FAdventureProgress carry;
    carry.apply(game,1);
    int xp[4]{},learned[4]{};
    for(int i=0;i<count;i++){
        assert(game.player(i).xp==0&&game.player(i).learned==7);
        xp[i]=i==1?0:Night::totalXPForLevel(6+i)+33;
        game.restoreProgress(xp[i],1<<(7+i%3),i);
        learned[i]=game.player(i).learned;
        game.party[i].hp=0;
        game.player(i).castMana=1;
        game.player(i).buyDelay=9;
    }
    unsigned state=0;
    for(int chapter=2;chapter<=4;chapter++){
        carry.carry(game,chapter);
        begin(online,count);
        carry.apply(game,chapter);
        assert(!carry.count&&!carry.chapter);
        for(int i=0;i<count;i++){
            const auto& p=game.player(i);
            assert(p.xp==(i==1?Night::totalXPForLevel(chapter):xp[i]));
            assert((p.learned&learned[i])==learned[i]);
            assert(p.maxMana==p.castMana&&game.party[i].hp==game.party[i].maxHp);
            assert(p.buyDelay<9);
        }
        if(chapter==2){
            Night::Stormflight race;
            race.start(count,true,&game);
            for(int i=0;i<count;i++){
                const auto& p=race.players[i];
                assert(p.level==game.player(i).characterLevel&&p.learned==game.player(i).learned);
                assert(p.wizard==roster[i]&&p.maxMana==game.player(i).maxMana);
            }
            state^=FSkyWire::Check(race);
        }else{
            FLastDraw draw;
            draw.startParty(chapter==4,122,game);
            for(int i=0;i<count;i++){
                const auto& w=draw.wizardAt(i);
                assert(w.health==game.party[i].maxHp&&w.capacity==game.player(i).maxMana);
                assert(w.attack==Night::primaryAttackAtLevel(game.player(i).characterLevel));
            }
            state^=draw.digest();
        }
    }
    // Retrying or launching from the menu bypasses this one-shot handoff.
    for(int chapter=1;chapter<=4;chapter++){
        begin(online,count);
        carry.apply(game,chapter);
        for(int i=0;i<count;i++){
            assert(game.player(i).characterLevel==chapter);
            assert(!(game.player(i).learned&896));
        }
    }
    return state;
}
int main(){
    for(int i=1;i<=2;i++)campaign(false,i);
    for(int i=2;i<=4;i++){
        const auto state=campaign(true,i);
        for(int replay=0;replay<5;replay++)assert(campaign(true,i)==state);
    }
    std::puts("Adventure progress retained through Stormflight and Last Draw for solo, couch, parties and replay. Fresh chapter defaults passed.");
}
