#include "../Source/Nightward/GripGesture.h"
#include <cassert>
#include <chrono>
#include <cstdio>
#include <cmath>
using namespace Night;
int main(){
    Simulation g{};
    const float tier[]={1,1.7f,2.65f,3.75f,5};
    for(int wave=1;wave<=100;wave++)for(int type=0;type<3;type++){
        g.start(0,0,42);g.wave=wave;g.living=0;
        for(auto& e:g.dead)e={};
        g.addDead({0,0},type);
        auto& e=g.dead[0];float cap=tier[wave>=13?4:(wave-1)/3]*(type==2?.9f:1.f);
        assert(e.speed>=.779f*cap&&e.speed<=cap*1.0001f);
        e.mind.victim=0;e.mind.check=1;
        g.shamble(e,.02f);
        assert(std::abs(e.p.length()-.02f*e.speed)<.001f);
    }
    g.start(0,0,123);
    for(auto& e:g.dead)e={};
    g.living=0;g.addDead({0,2.6f},0);
    const auto targetHp=g.dead[0].hp;
    g.step(.01f,{0,0},{0,-1},-.12f,0,false,false,false,false);
    assert(g.castStage()==1&&g.dead[0].hp==targetHp);
    for(int i=0;i<6;i++)g.step(.01f,{0,0},{0,-1},-.12f,-1,false,false,false,false);
    assert(g.castStage()==1&&g.dead[0].hp==targetHp);
    for(int i=0;i<6;i++)g.step(.01f,{0,0},{0,-1},-.12f,-1,false,false,false,false);
    assert(g.castStage()==2&&g.dead[0].hp<targetHp);
    // Team haste must shorten both an ally's movement and attack intervals.
    g.start(0,0,21);
    g.party[1].p={0,7};g.party[1].boost=1;g.party[1].attack=5;
    const V allyStart=g.party[1].p;
    g.allyAI(1,.02f);
    const float baseline=(g.party[1].p-allyStart).length();
    assert(baseline>.01f);
    g.party[1].p=allyStart;g.party[1].boost=1.8f;g.party[1].boostTime=2;
    g.step(.02f,{0,0},{0,-1},-.1f,-1,false,false,false,false);
    assert(std::abs((g.party[1].p-allyStart).length()-baseline*1.8f)<.001f);
    assert(std::abs(g.party[1].attack-(5-.02f*1.8f))<.001f);
    unsigned spells=0,gates=0;
    for(int m=0;m<3;m++)for(int hero=0;hero<4;hero++){
        g.start(hero,m,10);
        assert(g.opened==0 && g.learned==7 && g.living==6 && g.wave==1);
        assert(g.dragon.round==1 && g.arena().seals[g.dragon.room].cost==250);
        for(int i=0;i<151;i++){
            auto& e=g.dead[0];
            if(e.hp<=0)g.addDead({0,1},0);
            g.damage(e,10000,true);
        }
        assert(g.learned==127 && g.characterLevel==8 && g.xp==3020 && g.mana==0);
        // Fund this purchase test independently of the floor collection tests.
        g.mana=1600;
        for(const auto& gate:g.arena().seals)g.mana+=gate.cost;
        g.party[0].p=g.arena().chest;
        int before=g.xp;
        for(int n=0;n<3;n++){int mask=g.learned;g.buyDelay=0;g.interact();assert(g.learned!=mask);}
        assert(g.learned==1023 && g.xp==before);
        g.buyDelay=0;g.interact();assert(g.powerScale>1.1f);
        for(int n=0;n<g.arena().roomCount;n++){
            bool success=false;
            for(int row=0;row<g.arena().roomCount&&!success;row++)for(int j=0;j<g.arena().seals[row].count&&!success;j++){
                const auto& q=g.arena().seals[row].holes[j];
                if(q.from>=0 && !(g.opened&(1<<q.from)) && !(g.opened&(1<<row)))continue;
                if(!g.sealed(row,j))continue;
                V side=q.vertical?V{1.25f,0}:V{0,1.25f};
                V p={q.x,q.z};g.party[0].p=p+side;
                if(!g.accessible(g.party[0].p))g.party[0].p=p-side;
                assert(g.accessible(g.party[0].p));
                const int room=g.destination(row,j);
                assert(g.nearby()==(room==5?13:room+1));
                const int mana=g.mana,price=g.arena().seals[room].cost;
                g.mana=price-1;g.buyDelay=0;auto mask=g.opened;g.interact();assert(g.opened==mask);
                g.mana=mana;g.interact();
                assert(g.opened==(mask|(1<<room)) && g.mana==mana-price && g.xp==before);
                gates++;success=true;
            }
            assert(success);
        }
        assert(g.opened==(1<<g.arena().roomCount)-1);
        g.party[0].p=g.arena().altar;g.buyDelay=0;g.interact();assert(g.blessings==1);
        g.party[0].p=g.arena().relic;g.buyDelay=0;g.interact();assert(g.blessings==3);
        g.party[0].p={0,9};g.party[0].dir={0,-1};
        for(int slot=0;slot<10;slot++){
            g.lock=0;g.eventCount=0;g.cooldown[slot]=0;g.castMana=g.maxMana;
            for(auto& e:g.dead)e={};
            g.living=0;
            for(int i=0;i<5;i++)g.addDead({(i-2)*.5f,5.f},0);
            g.target=2;g.cast(slot,-.1f);
            assert(g.cooldown[slot]>0&&g.eventCount==1&&g.events[0].type==Gather);
            assert(g.castStage()==1 && g.castPhase()==0);
            float oldHealth=g.dead[2].hp;
            g.cast(slot,0);
            assert(g.dead[2].hp==oldHealth && g.eventCount==1);
            g.windup=.000001f;
            const HandPose releaseHands[]={gripGesture(g,0),gripGesture(g,1)};
            g.releaseCast(-.1f);
            for(int side=0;side<2;side++){
                auto pose=gripGesture(g,side),beforeRelease=releaseHands[side];
                assert(std::abs(pose.x-beforeRelease.x)<.0001f);
                assert(std::abs(pose.y-beforeRelease.y)<.0001f);
                assert(std::abs(pose.roll-beforeRelease.roll)<.0001f);
                assert(std::abs(pose.x)+std::abs(pose.y)>.008f);
            }
            assert(g.castStage()==2 && g.events[1].type==Release);
            spells++;
        }
        g.start(hero,m,42);int ticks=0;
        while(g.wave==1&&ticks++<6000){g.invulnerable=1;g.step(1.f/60,{0,0},{0,-1},-.12f,0,false,false,false,false);}
        assert(g.wave==2 && g.kills==15);
        for(auto& enemy:g.dead)enemy={};
        g.living=0;g.pending=0;g.party[0].hp=.1f;g.party[0].shield=0;g.invulnerable=0;
        for(int i=1;i<4;i++)g.party[i].attack=10;
        g.addDead(g.party[0].p,2);g.dead[0].attack=0;
        for(int i=0;i<120 && !g.over;i++)g.step(1.f/60,{0,0},{0,-1},-.12f,-1,false,false,false,false);
        assert(g.over);
    }
    std::printf("%u spell executions, %u gate purchases, all 12 hero/map combinations passed.\n",spells,gates);
}
