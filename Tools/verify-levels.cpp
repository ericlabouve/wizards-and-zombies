#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <initializer_list>
#include <cmath>
#include <cstdio>
using namespace Night;
static bool near(float a,float b){return std::abs(a-b)<.003f;}
static void checkPrimaryAttack(){
    Simulation g{};
    constexpr float hits[]={1,1,1.5f,1.5f,2,2,2.5f,2.5f,3,3,3.5f,3.5f,4};
    for(int h=0;h<4;h++)for(int who:{0,1})for(int level=1;level<=13;level++){
        g.start(who?(h+1)%4:h,0,88);
        g.configureParty(2,false,who?h:(h+1)%4,true);
        g.restoreProgress(totalXPForLevel(level),0,who);
        assert(g.player(1-who).characterLevel==1);
        for(auto& e:g.dead)e={};
        auto& a=g.party[who];
        auto& ps=g.player(who);
        auto& target=g.dead[0];
        target.p=a.p+V{0,-2};target.hp=1000;
        a.hp=50;
        ps.target=0;
        g.cast(0,0,who);assert(ps.windup>0);
        g.releaseCast(0,who);
        const float base=roster[h].spells[0].power;
        assert(near(1000-target.hp,base*hits[level-1]));
        if(h==3)assert(near(a.hp,50+base*.16f));
        // The same primary applies to the guardian, with independent chest and curse bonuses.
        target.hp=0;
        g.dragon.p=target.p;g.dragon.hp=2000;g.dragonPhase(3,10);
        g.dragon.hex=1;g.dragon.amp=1.5f;ps.powerScale=1.15f;
        ps.target=MaxDead;ps.cooldown[0]=ps.lock=0;
        g.cast(0,0,who);assert(ps.windup>0);
        g.releaseCast(0,who);
        assert(near(2000-g.dragon.hp,base*hits[level-1]*1.15f*1.5f));
    }
    // First victim levels Orren or Ivara to 3. The same cast still hits
    // the second victim for the previous base power.
    for(int h:{1,2}){
        g.start(h,0,88);g.restoreProgress(totalXPForLevel(3)-20,0);
        for(auto& e:g.dead)e={};
        g.dead[0].p={0,7};g.dead[0].hp=1;
        g.dead[1].p={0,6};g.dead[1].hp=500;
        g.target=0;g.cast(0,0);g.releaseCast(0);
        assert(g.characterLevel==3&&near(500-g.dead[1].hp,g.spell(0).power));
    }
    g.start(0,0,88);g.restoreProgress(totalXPForLevel(13),0);
    for(auto& e:g.dead)e={};
    g.dead[0].p={0,7};g.dead[0].hp=500;
    g.target=0;g.cast(3,0);g.releaseCast(0);
    assert(near(500-g.dead[0].hp,g.spell(3).power));
}
static void checkEndlessXP(){
    Simulation g{};
    g.start(0,0,19);
    const int roster[]={0,1,2,3};
    g.configureOnline(4,roster);
    for(int type=0;type<3;type++){
        auto& enemy=*g.addDead({0,1},type);
        g.damage(enemy,10000,true,3);
        constexpr int expected[]={20,50,90};
        for(int i=0;i<4;i++)assert(g.player(i).xp==expected[type]);
    }
    // Each wizard receives their own shortfall. No floor should erase XP
    // already earned, replace chest spells, or resurrect a downed wizard.
    const int targets[]={6,10,13,17,19},rewards[]={250,500,1000,2000,4000};
    for(int stage=0;stage<5;stage++){
        const int floor=totalXPForLevel(targets[stage]);
        g.restoreProgress(floor-20,128,1);
        g.restoreProgress(floor+100,256,2);
        g.restoreProgress(0,512,3);g.party[3].hp=0;
        g.placeDragon(stage+1,0);g.dragonPhase(3,1);
        g.damageDragon(1e6f,true,0);
        assert(g.xp==floor&&g.characterLevel==targets[stage]);
        assert(g.second.xp==floor-20+rewards[stage]&&(g.second.learned&128));
        assert(g.player(2).xp==floor+100+rewards[stage]&&(g.player(2).learned&256));
        assert(g.player(3).xp==floor&&!g.party[3].hp&&(g.player(3).learned&512));
        g.damageDragon(1e6f,true,0);
        assert(g.xp==floor);
    }
}
int main(){
    checkPrimaryAttack();
    checkEndlessXP();
    Simulation g{};
    const int costs[]={200,300,450,675,1013,1519,2278,3417,5126,7689,11533,17300};
    for(int h=0;h<4;h++)for(int m:{0,3}){
        g.start(h,m,88);
        assert(g.characterLevel==1&&g.learned==7&&g.party[0].hp==100&&g.castMana==100);
        int expectedXP=0,mask=7;
        for(int price:costs){
            const int level=g.characterLevel;
            assert(g.nextLevelXP==price&&g.levelXP==0&&levelForXP(expectedXP)==level);
            const float previousCap=g.party[0].maxHp;
            g.party[0].hp=31;g.castMana=7;
            g.grantXP(price-1);
            assert(g.characterLevel==level&&g.levelXP==price-1&&g.party[0].hp==31&&g.castMana==7);
            g.eventCount=0;g.grantXP(1);expectedXP+=price;
            const int next=level+1;
            assert(g.events[0].type==LevelUp&&g.events[0].slot==next);
            assert(near(g.events[0].size,primaryAttackAtLevel(next)));
            if(next<=8 && next%2==0){
                int slot=2+next/2;mask|=1<<slot;
                assert(g.eventCount==2&&g.events[1].type==Learned&&g.events[1].slot==slot);
            }else assert(g.eventCount==1);
            assert(g.learned==mask&&g.xp==expectedXP&&g.characterLevel==next);
            assert(near(g.maxMana,previousCap*(next%2?1.2f:1.f)));
            assert(g.party[0].hp==g.party[0].maxHp&&g.castMana==g.maxMana&&g.maxMana==g.party[0].maxHp);
        }
        assert(g.characterLevel==13&&g.nextLevelXP==25949&&g.learned==127&&near(g.maxMana,298.5984f));
        g.grantXP(200000);
        assert(g.characterLevel==levelForXP(251500)&&g.nextLevelXP>0&&g.learned==127);
        g.restoreProgress(2706,1<<9);
        assert(g.characterLevel==6&&g.learned==(63|512)&&g.levelXP==68);
        assert(g.party[0].hp==g.maxMana&&near(g.maxMana,144));
        g.restoreProgress(-4,-1);
        assert(g.characterLevel==1&&g.learned==7&&g.xp==0);
        g.restoreProgress(2147483640,896);g.grantXP(200);
        assert(g.xp==2147483647&&g.characterLevel==39&&g.learned==1023);
        assert(!g.nextLevelXP&&!g.levelXP&&near(primaryAttackAtLevel(g.characterLevel),10.5f));
    }
    // Both players can cross level 9 independently without unlocking rare
    // spells. The same totals must restore exactly, even above float precision.
    g.start(0,3,88);g.configureParty(2,false,1,true);
    g.restoreProgress(14977,128);g.restoreSecondProgress(22666,512);
    g.grantXP(1);
    assert(g.characterLevel==10&&g.learned==(127|128)&&g.nextLevelXP==7689);
    assert(g.second.characterLevel==11&&g.second.learned==(127|512)&&g.second.nextLevelXP==11533);
    for(int level=10;level<=MaxCharacterLevel;level++){
        const int threshold=totalXPForLevel(level);
        assert(levelForXP(threshold-1)==level-1&&levelForXP(threshold)==level);
        g.restoreProgress(threshold-1,0);g.restoreSecondProgress(threshold-1,256);
        g.eventCount=0;g.grantXP(1);
        assert(g.eventCount==2&&g.events[0].type==LevelUp&&g.events[1].type==LevelUp);
        assert(g.characterLevel==level&&g.second.characterLevel==level);
        assert(g.learned==127&&g.second.learned==(127|256));
        g.restoreProgress(threshold,0);g.restoreSecondProgress(threshold,256);
        assert(g.characterLevel==level&&g.second.characterLevel==level);
        assert(g.learned==127&&g.second.learned==(127|256));
        assert(g.levelXP==0&&g.second.levelXP==0);
    }
    g.start(0,0,42);
    for(int i=0;i<10;i++){
        if(g.dead[0].hp<=0)g.addDead({0,1},0);
        g.damage(g.dead[0],9000,i%2==0);
        assert(g.characterLevel==(i<9?1:2));
    }
    assert(g.kills==10&&g.xp==200&&g.learned==15);
    g.start(2,3,44);g.awaitingRoom=true;g.chapter=1;
    auto& lead=g.party[0];lead.hp=55;lead.returnTime=15;g.castMana=27;
    for(int i=0;i<40;i++)g.step(.025f,{},{0,-1},0,-1,false,false,false,false);
    assert(near(lead.hp,57)&&near(g.castMana,32));
    g.castMana=2;g.cast(0,0);
    assert(g.windup==0&&g.cooldown[0]==0&&g.castMana==2);
    g.castMana=3;g.cast(0,0);assert(g.windup>0&&g.castMana==0);
    const float afterCast=g.castMana;g.cast(0,0);assert(g.castMana==afterCast);
    g.start(1,0,46);g.restoreProgress(499,0);g.grantXP(1200);
    assert(g.characterLevel==5&&near(g.maxMana,144)&&g.learned==31);
    g.party[0].hp=141;g.party[0].p=g.arena().altar;g.opened=31;g.rebuildMap();g.interact();
    assert(near(g.party[0].hp,144));
    std::puts("Four wizards, both modes, odd-level primary attack gains for both players, ten-kill first level, XP thresholds through the save limit, full refills, growing capacities, HP and mana regeneration, cast costs, chest masks and profile restoration passed.");
}
