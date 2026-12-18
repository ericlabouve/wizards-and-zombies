// Accelerate combat by supplying lethal hits and clearing the horde. Never
// set a boss state, a terrain index, the turn counter or either ending.
#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;

static void play(int humans,bool online,int hz){
    static Simulation g;
    const int ids[]={0,1,2,3};
    g.start(0,4,771);
    if(online)g.configureOnline(humans,ids);
    else g.configureParty(humans,false,1,true);
    const auto tick=[&](){
        g.step(1.f/hz,{},{0,-1},0,-1,false,false,false,false);
        assert(!g.over);
    };
    auto wait=[&](auto done,int seconds){
        for(int i=0;i<=seconds*hz&&!done();i++)tick();
        if(!done())std::fprintf(stderr,"After %d s at %d Hz, guardian %d state %d, wave %d horde %d / %d, depth %d tide %.3f newt %d, turn %d, pause %.3f\n",
            seconds,hz,g.dragon.round,g.dragon.state,g.wave,g.living,g.pending,g.crossing.depth,g.crossing.left,g.newt.phase,g.crossing.revolutions,g.pause);
        assert(done());
    };
    auto clear=[&](){
        for(auto& e:g.dead)e={};
        g.living=g.pending=0;
        const int wave=g.wave;
        wait([&]{return g.wave!=wave||g.dragon.round==6;},18);
    };
    for(int turn=0;turn<2;turn++){
        assert(g.crossing.revolutions==turn&&g.crossing.depth==0);
        g.opened=63;g.rebuildMap();g.discoverDragon();
        g.spawn=600;g.invulnerable=600;
        for(int id=1;id<=6;id++){
            if(id==6){
                clear();
                wait([&]{return g.newt.slot>0;},10);
                g.damage(g.dead[g.newt.slot-1],1e7f,true);
                wait([&]{return g.onStrand();},9);
                int first=g.wave;
                clear();clear();clear();
                assert(g.wave==first+2&&g.dragon.round==6);
            }
            wait([&]{return g.dragonTarget();},21);
            assert(g.dragon.round==id&&!g.won);
            assert(g.crossing.depth==(id==1?0:id<4?1:id<6?2:3));
            g.damageDragon(1e7f,true);
            assert(g.dragonsSlain()==id);
            if(id<=2){
                wait([&]{return !g.courtScene()&&!g.descending();},12);
                clear();
            }
            if(id==5)wait([&]{return g.firstLight()==1;},9);
            if(id==6){
                wait([&]{return g.descending();},6);
                assert(g.crossing.destination==(turn?Simulation::Heal:Simulation::Eclipse));
                wait([&]{return !g.descending();},22);
                assert(g.won==bool(turn));
            }
        }
    }
    const int wave=g.wave;
    for(int i=0;i<hz;i++)tick();
    assert(g.won&&g.wave==wave&&g.crossing.revolutions==1);
}
int main(){
    for(int hz=30;hz<=120;hz*=2){
        for(int n=1;n<=4;n++)play(n,true,hz);
        for(int n=1;n<=2;n++)play(n,false,hz);
    }
    puts("18 consecutive two-cycle routes passed, including both Newt kills, the timed entrances and both endings.");
}
