// clang++ -std=c++17 -O2 Astra/Tests/Reliquary.cpp -o .web-build/reliquary-test && .web-build/reliquary-test
#include <array>
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Simulation.h"
#include "../Relay/wire.inl"
#include "../Source/Astral/ReliquaryCamera.inl"
using Night::V;
using Game=Night::Simulation;
using Cmd=Game::PlayerInput;
static Game g,peer;
static void frame(unsigned tick,const Cmd* cmd){
    unsigned char bytes[44]={};
    for(int j=0;j<4;j++)bytes[j]=static_cast<unsigned char>(tick>>(8*j));
    for(int i=0;i<g.localPlayers;i++)FAstraWire::Write(bytes+4+10*i,tick,cmd[i],bool(i%2));
    const int size=4+10*g.localPlayers;
    assert(FAstraWire::Apply(g,bytes,size,tick));
    assert(FAstraWire::Apply(peer,bytes,size,tick));
    assert(FAstraWire::Check(g)==FAstraWire::Check(peer));
    assert(g.dialogue==peer.dialogue&&g.chapter==peer.chapter&&g.meadowActive==peer.meadowActive);
}
static void start(int n,int seed){
    const int heroes[]={0,1,2,3};
    g.start(0,3,seed,true);
    if(n>1)g.configureOnline(n,heroes);else g.configureParty(1,false,1,false);
    peer=g;
}
static void camera(){
    start(4,113);g.enterDungeon();g.opened=31;g.rebuildMap();g.enterChapter(5);
    const V sites[]={{16,15},{8.6f,1.15f},{9.7f,16},{21.1f,20.5f},{22.95f,22.95f},{.02f,-4}};
    for(V p:sites){
        g.dragon.p=p;g.dragon.dir={0,-1};g.duelPhase=0;g.dialogue=1;g.won=false;
        for(int i=0;i<4;i++)g.party[i].p=g.travel(p,{i*.62f,3});
        auto validate=[](){
            const auto shot=FReliquaryCamera::frame(g);
            assert(g.inBounds(shot.eye)&&g.clear(shot.target,shot.eye,.13f));
            assert(std::isfinite(shot.look)&&std::isfinite(shot.high)&&std::isfinite(shot.lens));
            if(g.dialogue==8)assert(shot.look>2.9f);
        };
        for(int cue=1;cue<=4;cue++){g.dialogue=cue;validate();}
        g.beginPotion();while(g.duelPhase==1){validate();g.advancePotion(1.f/30);}
        g.beginEscape();while(!g.won){validate();g.advanceEscape(1.f/30);}
    }
}
static void lock(){
    for(int n:{1,2,4}){
        start(n,515);
        for(int i=0;i<n;i++){
            g.party[i].p={-13.f+i*.27f,10.f};
            g.party[i].dir={0,-1};
        }
        g.addDead({-11,4},0);
        for(int mode=0;mode<2;mode++){
            Cmd cmd[4]{};
            for(int i=0;i<n;i++)cmd[i]={{},{0,-1},0,-1,4|(mode?0:256)};
            if(n>1){peer=g;frame(1,cmd);}
            else g.step(1.f/60,{},{0,-1},0,-1,false,false,true,false,{},false,!mode);
            for(int i=0;i<n;i++)assert(g.player(i).autoLocked==!mode);
        }
    }
}
// Every canonical event that drives a clue, recovery, or cinematic must
// survive the actual input loop, including simultaneous use at an open seal.
struct Story {
    int meadow=0,seals=0,rooms=0,clues=0,starts=0,entry=0,victory=0;
    static void once(int& bits,int id,int limit){
        assert(id>=0&&id<limit&&!(bits&(1<<id)));
        bits|=1<<id;
    }
    void scan(){
        for(int j=0;j<g.eventCount;j++){
            const auto& e=g.events[j];
            switch(e.type){
            case Night::MeadowCleared:
                once(meadow,e.slot,4);
                assert(e.size==(e.slot<3?Night::meadowArena.seals[e.slot].cost:0));
                break;
            case Night::MeadowOpened:once(seals,e.slot-1,3);break;
            case Night::AdventureRoom:once(rooms,e.slot,6);break;
            case Night::AdventureClue:once(clues,e.slot,6);break;
            case Night::DuelStart:once(starts,e.slot,2);break;
            case Night::DungeonEntered:entry++;break;
            case Night::AdventureVictory:victory++;break;
            default:break;
            }
        }
    }
    void check()const{
        assert(meadow==15&&seals==7&&rooms==63&&clues==63&&starts==3&&entry==1&&victory==1);
    }
};
static void fellowship(){
    for(int n:{2,3,4}){
        start(n,987);g.meadowStarted=true;g.pending=0;
        for(int i=1;i<n;i++)g.party[i].hp=0;
        const int before=g.player(0).mana;
        g.finishEncounter();g.finishEncounter();
        assert(g.player(0).mana==before+Night::meadowArena.seals[0].cost);
        for(int i=1;i<n;i++)assert(g.party[i].hp==g.party[i].maxHp);
        g.enterDungeon();g.opened=31;g.rebuildMap();g.enterChapter(5);
        g.party[1].p=g.arena().altar;g.player(1).buyDelay=0;
        assert(g.nearby(1)==6);
        g.interact(1,6);
        for(int i=0;i<n;i++)assert(g.party[i].shield==100&&g.party[i].shieldTime>0);
        g.party[1].p=g.arena().relic;g.player(1).buyDelay=0;
        assert(g.nearby(1)==7);
        const float power=g.player(0).powerScale;
        g.interact(1,7);g.player(1).buyDelay=0;g.interact(1,7);
        for(int i=0;i<n;i++)assert(g.player(i).powerScale==power+.5f);
        for(int phase:{0,2}){
            g.duelPhase=phase;g.dragonPhase(3,10);g.mirrorWindup=.01f;g.mirrorActive=0;
            assert(!g.reflectSpell(0,0,999));
            g.advanceMirror(.1f);assert(g.mirrorActive>0);
            for(int i=0;i<n;i++){
                g.party[i].p=g.dragon.p+V{float(i)*.8f,-2};
                g.party[i].shield=0;g.party[i].hp=100;g.player(i).invulnerable=0;
                assert(g.reflectSpell(i,0,999));
            }
            // The last human sidesteps after the spell has been launched.
            g.party[n-1].p.z-=1.25f;
            g.advanceMirror(.25f);
            for(int i=0;i<n;i++)assert(g.party[i].hp==100);
            g.advanceMirror(.75f);
            for(int i=0;i<n;i++)assert(g.party[i].hp==(i==n-1?100:phase==2?64:72));
            assert(g.reflectSpell(0,0,999));
            if(phase==0)g.beginPotion();else g.beginEscape();
            assert(g.mirrorActive==0);
            for(const auto& shot:g.reflections)assert(!shot.active);
        }
    }
}
// Each seat travels to the next seal using the same collision detours as
// hostile actors. Use only normal control frames, including racing purchases,
// stale dialogue acknowledgements and releases of charged primary attacks.
static void party(int n,int seed){
    start(n,seed);
    unsigned used=0,rooms=0;Story story;
    int held[4]={};
    bool dog=false,sentinel=false,potion=false,portal=false;
    for(unsigned tick=1;tick<30*330&&!g.won&&!g.over;tick++){
        Cmd cmd[4]{};
        for(int i=0;i<n;i++){
            auto& in=cmd[i];
            const auto& hero=g.party[i];
            const V p=hero.p;
            in.slot=-1;in.facing=hero.dir;
            if(g.dialogue){
                potion|=g.duelPhase==1;portal|=g.duelPhase==3;
                if(!g.storyMoving()){
                    if(i==n-1&&tick%5==0){in.flags=0xc000;in.slot=g.dialogue-1;}
                    else if(i==0){in.flags=0xc000;in.slot=g.dialogue-2;}
                    else in.flags=16;
                }
                continue;
            }
            const int chapter=g.meadowActive?g.meadowStage:g.chapter;
            const int near=g.nearby(i);
            const bool last=g.meadowActive?chapter==3:chapter==5;
            const int wanted=last?(g.meadowActive?11:8):chapter+1;
            V goal=g.meadowActive?Night::meadowEntrance:g.dragon.p;
            if(!last){
                const auto& hole=g.arena().seals[chapter].holes[0];
                const V centre={hole.x,hole.z},region={g.arena().regions[chapter].x,g.arena().regions[chapter].z};
                goal=centre+(centre-region).unit()*1.68f;
            }
            if(near==wanted&&!g.encounterLeft()&&!g.awaitingRoom){
                if(!(tick%4))in.flags=2|((near+1)<<10);
                continue;
            }
            if(g.meadowActive&&!g.meadowStarted&&!chapter)goal={-13,9};
            else if((g.meadowActive&&!g.meadowStarted)||g.awaitingRoom){
                const auto& region=g.arena().regions[chapter-1];
                const auto& hole=g.arena().seals[chapter-1].holes[0];
                const V centre={hole.x,hole.z};
                goal=centre+(V{region.x,region.z}-centre).unit()*2.4f;
            }
            float best=1000;
            V target{};
            for(const auto& enemy:g.dead)if(enemy.hp>0){
                dog|=enemy.type==3;sentinel|=enemy.type==4;
                const float dist=(enemy.p-p).length()+(g.clear(p,enemy.p)?0:50);
                if(dist<best){target=enemy.p;best=dist;}
            }
            if(g.dragonTarget()&&best>2){target=g.dragon.p;best=(p-target).length();}
            if(best<1000){
                goal=target;
                if(g.clear(p,target)){
                    in.facing=(target-p).unit();in.flags=4|256;
                    if(g.dragonTarget()&&g.mirrorActive>0){
                        in.move={in.facing.z,-in.facing.x};held[i]=0;
                    }else if(++held[i]<(g.dragonTarget()?37:7))in.flags|=16;
                    else{in.slot=0;held[i]=0;}
                    if(best>11)in.move=in.facing;
                    continue;
                }
            }
            if((goal-p).length()>.33f){
                in.move=g.pursue(p,goal);
                in.facing=in.move;in.flags=8;
            }
        }
        if(n==1){
            const auto& c=cmd[0];
            if(g.dialogue&&c.slot>=0){g.eventCount=0;g.advanceDialogue();story.scan();}
            else for(int j=0;j<2;j++){
                g.step(1.f/60,c.move,c.facing,0,j?-1:c.slot,false,!j&&(c.flags&2),c.flags&4,c.flags&8,{},false,c.flags&256,c.flags&16,c.flags);
                story.scan();
            }
        }else{frame(tick,cmd);story.scan();}
        if(g.meadowActive)used|=unsigned(1<<g.meadowStage);
        else rooms|=unsigned(1<<g.chapter);
    }
    if(!g.won)std::fprintf(stderr,
        "n%d seed%d meadow%d:%d chap%d alive%d spawn%d opened%d boss%.1f state%d pos%.1f,%.1f hp%.1f\n",n,seed,g.meadowActive,g.meadowStage,g.chapter,g.living,g.pending,g.opened,g.dragon.hp,g.dragon.state,g.party[0].p.x,g.party[0].p.z,g.party[0].hp);
    assert(g.won&&(n==1||peer.won)&&!g.over&&used==15&&rooms==63&&dog&&sentinel&&potion&&portal);
    story.check();
}
int main(){
    camera();fellowship();
    for(int count=1;count<=4;count++)for(int seed:{113,867,7891})party(count,seed);
    lock();
    puts("Reliquary: native camera, lock modes, party routes, Aster, potion, and portal passed.");
}
