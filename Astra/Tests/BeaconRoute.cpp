// clang++ -std=c++17 -O2 Astra/Tests/BeaconRoute.cpp -o .web-build/chart && .web-build/chart
#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;
using Sim=Simulation;
#include "../Source/Astral/BeaconRoute.inl"
static Sim game;

int main(){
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
