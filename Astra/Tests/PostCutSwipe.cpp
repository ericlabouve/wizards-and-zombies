// From the repository root, run
// clang++ -std=c++17 -O2 Astra/Tests/PostCutSwipe.cpp -o /tmp/swipe && /tmp/swipe
// A deterministic interruption of a real melee swing. Freeze in the
// guardian intro, then sprint directly out of reach from the very first
// controllable tick. Also check undisturbed combats as positive controls.
#include "../../Source/Nightward/Simulation.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../Relay/wire.inl"
using namespace Night;
static Simulation g;

static int run(int seats,int who,int hz,int kind,bool cut,bool sprint){
    const float dt=1.f/hz;
    constexpr int picks[]={0,1,2,3};
    g.start(0,4,9911,true);
    if(seats>1)g.configureOnline(seats,picks);
    else g.configureParty(1,false,1,false);
    for(auto& e:g.dead)e={};
    g.spawn=500;g.pending=8;g.living=0;
    g.opened=63;g.rebuildMap();g.discoverDragon();
    auto& a=g.party[who];
    a.p={0,9};
    for(int i=0;i<seats;++i)if(i!=who)g.party[i].p={float(4+2*i),9};
    auto* e=g.addDead({-.85f,9},kind);
    assert(e&&g.clear(e->p,{2,9},.41f));
    e->attack=0;e->mind.victim=who;e->mind.check=1;
    unsigned frame=0;
    auto tick=[&](bool flee){
        const V move=flee?V{1,0}:V{};
        if(g.online){
            unsigned char bytes[44]={};
            ++frame;
            for(int j=0;j<4;++j)bytes[j]=(frame>>(j*8))&255;
            for(int i=0;i<seats;++i)
                FAstraWire::Write(bytes+4+i*10,frame,{i==who?move:V{},{1,0},0,-1,i==who&&flee?8:0},true);
            const bool applied=FAstraWire::Apply(g,bytes,4+10*seats,frame);
            assert(applied);
        }else g.step(dt,move,{1,0},0,-1,false,false,false,flee);
    };
    // The native wake delay ends one tick before the swipe.
    const int ticks=int(std::ceil(Simulation::SwipeWindup*hz));
    if(cut)g.advanceDragon(g.dragon.duration-(ticks-.5f)*dt);
    tick(false);
    assert(e->mind.swipeLeft>0);
    if(cut){
        for(int i=1;i<ticks;++i)tick(false);
        assert(g.courtScene());
        int count=0;
        while(g.courtScene()&&count++<6*hz)tick(sprint);
        assert(!g.courtScene()&&g.dragon.state==3&&a.hp==a.maxHp);
        assert(a.p.x==0);
    }
    const int duration=cut&&!sprint?5:2;
    for(int i=1;i<=hz*duration;++i){
        tick(sprint);
        if(a.hp<a.maxHp)return i;
    }
    return 0;
}
// Check an actual departure as well. The second guardian returns to
// combat without the terrain crossing granted by the first.
static void departure(bool native){
    constexpr int picks[]={0,1,2};
    g.start(0,4,9911,native);
    g.configureOnline(3,picks);
    g.placeDragon(2,3);
    g.dragonPhase(3,.5f);
    g.damageDragon(1.e6f,true);
    assert(g.dragon.state==9);
    g.player(1).invulnerable=1.4f;
    g.party[2].hp=0;
    int limit=6*30;
    while(g.courtScene()&&limit-- > 0)g.stepOnline(1.f/30.f);
    assert(!g.courtScene()&&!g.descending());
    assert(g.player(0).invulnerable==(native?.45f:0.f));
    assert(g.player(1).invulnerable==1.4f);
    assert(g.player(2).invulnerable==0);
}

int main(){
    departure(false);
    departure(true);
    int failures=0;
    for(int seats=1;seats<=4;++seats)for(int who=0;who<seats;++who)for(int type=0;type<=1;++type){
        const int hz=seats==1?60:30;
        const int idle=run(seats,who,hz,type,false,false);
        const int evade=run(seats,who,hz,type,false,true);
        const int still=run(seats,who,hz,type,true,false);
        assert(still>=3*hz); // A fresh reveal grants three seconds to find an exit.
        const int resume=run(seats,who,hz,type,true,true);
        assert(idle>=Simulation::SwipeWindup*hz&&evade==0);
        std::printf("%dHz P%d/%d type %d | normal hit %.0f ms | sprint safe | after intro %s (hit tick %d)\n",
            hz,who+1,seats,type,1000.*idle/hz,resume?"DAMAGED":"safe",resume);
        failures+=resume!=0;
    }
    return failures?1:0;
}
