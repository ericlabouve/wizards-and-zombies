// c++ -std=c++17 -O2 Tools/verify-orrery-return.cpp -o .web-build/return
#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>

using namespace Night;
static Simulation g;

static void clearWave(){
    // The whole horde has been defeated. Let the real intermission decide
    // whether to start a new wave or wind the clock backwards.
    for(auto& e:g.dead)e={};
    g.pending=g.living=0;
    g.pause=0;
}

static void check(int hz,int humans,bool online,bool fill,bool shared){
    const int heroes[]={2,3,1,0};
    g.start(2,4,93032);
    if(online)g.configureOnline(humans,heroes);
    else g.configureParty(humans,fill,heroes[1],shared);
    const float firstBoss=g.dragon.maxHp;
    Actor start[4];
    for(int i=0;i<g.partySize();i++)start[i]=g.party[i];
    const auto tick=[&](){g.step(1.f/hz,{},{0,-1},0,-1,false,false,false,false);};
    g.wave=10;
    g.kills=373;
    g.nacre.serial=1;g.nacre.mask=127;g.nacre.chorus=1;
    for(int lap=1;lap<=2;lap++){
        clearWave();
        for(int shore=1;shore<=3;shore++){
            g.openDepth(shore);
            while(g.descending())tick();
            assert(g.crossing.depth==shore);
        }
        g.placeDragon(5,5);g.dragon.hp=0;g.dragon.state=8;
        g.newt.waveDue=g.wave+3;
        const int first=g.wave;
        for(int w=0;w<=2;w++){
            assert(g.wave==first+w);
            if(humans>1)g.party[1].hp=0;
            clearWave();tick();
            assert(g.pause>0&&g.party[humans-1].hp>0);
            for(int i=0;i<10*hz&&g.pause>0;i++)tick();
            assert(!g.descending());
            if(w==2){
                assert(g.dragon.round==6&&g.dragon.state==2);
                for(int n=0;n<hz*6&&g.dragon.state==2;n++)tick();
                assert(g.dragonTarget()&&g.pause==0);
                assert(g.dragon.maxHp==32000*(1+.5f*(humans-1))*(1+.5f*(lap-1)));
                g.dragon.dir={0,1};
                g.windCourtAttack();
                assert(g.court.move==Simulation::Midnight);
                g.dragon.phase=1;
                g.tickCourt(1.f/hz);
                assert(g.dragon.state==5&&g.dragon.duration==3.5f);
                // Isolate the hand movement from damage and the CPU party.
                g.court.hits=15;
                const auto handAt=[&](float phase){
                    g.dragon.phase=phase;
                    g.tickCourt(1.f/hz);
                    return g.court.hand;
                };
                const V out=handAt(.25f);
                assert(absVal(handAt(.5f).dot(g.dragon.aim))<.001f);
                assert((handAt(.75f)-out).length()<.001f);
                g.party[0].p=g.dragon.p+V{0,2.5f};
                g.breakSalt(0,.65f);
                assert(g.dragon.hp==g.dragon.maxHp);
                g.breakSalt(0,1.5f);
                assert(g.dragon.state==6&&g.dragon.hp<g.dragon.maxHp);
                const auto afterSlam=g.dragon.hp;
                g.breakSalt(0,1.5f);
                assert(g.dragon.hp==afterSlam);
                g.damageDragon(1e7f,true);
                assert(g.hourBreaks()&&g.dragonsSlain()==6);
                for(int n=0;n<hz*5&&!g.descending();n++)tick();
                assert(g.descending());
            }
        }
        assert(!g.won&&g.onStrand());
        if(lap==2){
            assert(g.crossing.destination==Simulation::Heal);
            const auto age=g.age;
            int steps=0;
            while(g.descending()&&steps<15*hz){assert(!g.won);tick();++steps;}
            assert(absVal(steps-14*hz)<=1&&g.won&&!g.over&&g.age==age);
            tick();
            assert(g.crossing.depth==3&&g.crossing.revolutions==1&&g.won&&g.age==age);
            break;
        }
        assert(g.crossing.destination==Simulation::Eclipse);
        assert(!g.canInvoke(0));
        for(int i=0;i<humans;i++){
            g.restoreProgress(totalXPForLevel(19)+i,128<< (i%3),i);
            g.player(i).mana=56+i;
            g.player(i).castMana=1;
            g.player(i).powerScale=1.5f+i;
            g.player(i).wardWork=2;
            g.party[i].p={-5,-16};
            g.calls[i].life=5;
            g.ivoryKeys[i]=7+i;
            g.manta[i].left=4;
        }
        g.entryWards[0].hp=1;
        g.blessings=3;g.centaur.riding=true;
        g.zones[1].life=13;
        g.dropShards({3,-14},5);
        assert(g.shardPileCount);
        const auto before=g.age;
        int steps=0;
        while(g.descending()&&steps<21*hz){tick();++steps;}
        assert(absVal(steps-20*hz)<=1&&before==g.age);
        assert(g.crossing.revolutions==lap&&g.crossing.depth==0);
        assert(g.wave==first+3&&g.pending==10+g.wave*5&&g.kills==373);
        assert(g.dragon.state==0&&g.dragon.round==1);
        assert(g.dragon.maxHp==firstBoss*(1+.5f*lap));
        assert(!g.opened&&!g.blessings&&!g.entryWards[0].hp&&!g.centaur.riding);
        assert(!g.zones[1].life&&!g.shardPileCount&&!g.newt.phase&&!g.firstLight());
        assert(g.localPlayers==humans&&g.online==online&&g.sharedCamera==shared&&g.fillParty==fill);
        for(int i=0;i<g.partySize();i++){
            const auto& a=g.party[i];
            assert(a.type==start[i].type&&(a.p-start[i].p).length()==0);
            assert(a.hp==a.maxHp&&a.hp>0&&g.clear(a.p,a.p,.41f));
            if(i>=humans)continue;
            const auto& ps=g.player(i);
            assert(ps.xp==totalXPForLevel(19)+i&&ps.characterLevel==19);
            assert(ps.mana==56+i&&ps.castMana==ps.maxMana&&ps.powerScale==1.5f+i);
            assert(!ps.wardWork&&ps.target==-1&&(ps.learned&896)==(128<<(i%3)));
            assert(!g.calls[i].life&&!g.soaring(i)&&g.ivoryKeys[i]==7+i);
        }
        assert(g.nacre.mask==127&&!g.passageReady());
        g.opened=16;assert(!g.passageReady());
        g.opened=48;assert(g.passageReady());
        const auto health=g.party[0].hp;
        g.invulnerable=0;
        g.wound(0,{0,6},20);
        assert(absVal(health-g.party[0].hp-(20+3*lap))<.01f);
        auto e=g.addDead({3,4},0);
        assert(e&&absVal(e->maxHp-(65+10*g.wave+1.15f*g.wave*g.wave)*(1+.25f*lap))<.01f);
    }
    g.start(0,4,812);
    assert(g.wave==1&&!g.crossing.revolutions&&!g.nacre.mask&&g.dragon.maxHp==3200);
}
int main(){
    for(int hz:{30,60,120}){
        for(int n=1;n<=4;n++)check(hz,n,true,false,false);
        for(bool fill:{true,false}){
            check(hz,1,false,fill,false);
            check(hz,2,false,fill,true);
            check(hz,2,false,fill,false);
        }
    }
    std::puts("One return with preserved inventory and one terminal victory across 30 configurations.");
}
