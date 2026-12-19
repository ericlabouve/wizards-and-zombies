// clang++ -std=c++17 -O2 Astra/Tests/BeaconRoute.cpp -o .web-build/chart && .web-build/chart
#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;
using Sim=Simulation;
#include "../Source/Astral/BeaconRoute.inl"
static Sim game;

static void adventure(){
    game.start(0,3,113,true);
    int routes=0;
    auto follow=[&](int goal){
        assert(goal>=0||FGoldenTrail::StoryGoal(game)==goal);
        auto path=[&](V p){
            FGoldenTrail trail;
            trail.Gate=goal;trail.Mask=game.opened;
            trail.Find(game,p,goal);
            if(trail.Count<2)std::fprintf(stderr,"No route for %d from %.2f %.2f in %s %d\n",goal,p.x,p.z,
                game.meadowActive?"meadow":"dungeon",game.meadowActive?game.meadowStage:game.chapter);
            assert(trail.Count>=2&&trail.StoryRoute(game)==(goal<0));
            for(int i=1;i<trail.Count;i++)
                assert(game.clear(trail.Point[i-1],trail.Point[i],.409f));
            routes++;
            return trail.Point[trail.Count-1];
        };
        for(float x=-22;x<=22;x+=4)for(float z=-22;z<=22;z+=4){
            const V p{x,z};
            if(game.accessible(p)&&game.clear(p,p,.41f))path(p);
        }
        auto& who=game.party[0];
        who.p=path(who.p);
        if(goal>=0)assert(game.nearby()==goal+1);
    };
    follow(FGoldenTrail::LeaveCamp);
    game.advanceMeadow(0);assert(game.meadowStarted);
    for(int i=0;i<3;i++){
        game.pending=0;game.finishEncounter();
        follow(i);game.player(0).buyDelay=0;game.interact(0,i+1);
        follow(FGoldenTrail::BeyondSeal);
        game.advanceMeadow(0);assert(game.meadowStarted);
    }
    game.pending=0;game.finishEncounter();
    follow(FGoldenTrail::CaveMouth);
    assert(game.nearby()==11);
    game.player(0).buyDelay=0;game.interact(0,11);
    assert(!game.meadowActive&&game.chapter==0);
    for(int i=0;i<5;i++){
        game.pending=0;game.finishEncounter();
        follow(i);game.player(0).buyDelay=0;game.interact(0,i+1);
        follow(FGoldenTrail::BeyondSeal);
        game.advanceAdventure(0);assert(!game.awaitingRoom);
    }
    game.pending=0;game.finishEncounter();
    follow(FGoldenTrail::SpeakToAster);assert(game.nearby()==8);
    game.player(0).buyDelay=0;game.interact(0,8);
    assert(game.dialogue&&FGoldenTrail::StoryGoal(game)==-1);
    printf("Drowned Reliquary: %d routes to camp exit, seals, threshold crossings, cave and Aster.\n",routes);
}
int main(){
    adventure();
    for(int ground=0;ground<3;++ground){
        game.start(0,ground,113,true);
        assert(game.nativeCombat&&!game.nativeShore);
        assert(game.raisedTerrain==(ground==1));
        const int final=game.dragon.room;
        int locks=0;
        while(!(game.opened&(1<<final))){
            const int next=FGoldenTrail::NextSeal(game,final);
            assert(next>=0&&next<game.arena().roomCount&&++locks<=6);
            FGoldenTrail trail;
            trail.Find(game,game.party[0].p,next);
            assert(trail.Count>=2);
            game.party[0].p=trail.Point[trail.Count-1];
            assert(game.nearby()==(next==5?13:next+1));
            game.opened|=1<<next;game.rebuildMap();
        }
        printf("Ground %d reaches dragon in %d purchases.\n",ground,locks);
    }
    game.start(0,4,113,true);
    FGoldenTrail route;
    int checked[2]={};
    // Both opening beaches are free. Every other gate can be the next
    // guardian room. Verify approaches on both sides of the sea change.
    for(int depth=0;depth<2;++depth)for(int mask=3;mask<63;mask+=4){
        game.crossing.depth=depth;game.opened=mask;
        game.rebuildMap();
        for(int gate=2;gate<6;gate++){
            if(mask&(1<<gate))continue;
            for(int mounted=0;mounted<2;mounted++){
                const float radius=mounted?Sim::MountedRadius:.41f;
                for(float x=-22;x<=22;x+=4)for(float z=-22;z<=22;z+=4){
                    const V from{x,z};
                    if(!game.accessible(from)||!game.clear(from,from,radius))continue;
                    route.Find(game,from,gate,radius);
                    assert(route.Count>=2);
                    for(int i=1;i<route.Count;i++)
                        assert(game.clear(route.Point[i-1],route.Point[i],radius-.001f));
                    game.party[0].p=route.Point[route.Count-1];
                    assert(game.nearby()==(gate==5?13:gate+1));
                    ++checked[mounted];
                }
            }
        }
    }
    printf("Reached the correct lock over %d walking and %d mounted routes.\n",checked[0],checked[1]);
}
