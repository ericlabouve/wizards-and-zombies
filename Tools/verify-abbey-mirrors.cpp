#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>

using namespace Night;
static Simulation g;

static void prepare(int mask,int map=0){
    g.start(2,map,859);
    g.configureParty(2,false,1,true);
    for(auto& e:g.dead)e={};
    g.living=0;g.pending=1;g.spawn=120;g.opened=mask;g.rebuildMap();
}
static void walk(int who,V dir){
    g.secondInput(.04f,who?dir.x:0,who?dir.z:0,1,0,0,-1,8);
    g.step(.04f,who?V{}:dir,{1,0},0,-1,false,false,false,true);
}
static int crossings(){
    int n=0;
    for(int j=0;j<g.eventCount;j++)if(g.events[j].type==BlinkTravel&&g.events[j].slot==-1)++n;
    return n;
}
int main(){
    for(int i=0;i<4;i++){
        const auto& from=g.AbbeyPairs[i];
        const auto& to=g.AbbeyPairs[i^1];
        const V toward=from.inward*-1,across={toward.z,-toward.x};
        const int mask=(1<<from.room)|(1<<to.room);
        prepare(1<<from.room);
        g.party[0].p=from.center+from.inward*.36f;
        for(int n=0;n<6;n++){
            walk(0,toward);
            const float gap=(g.party[0].p-from.center).dot(from.inward);
            assert(!crossings()&&gap>.16f&&gap<.18f);
        }
        g.opened=mask;g.rebuildMap();
        walk(0,{});assert(!crossings());
        walk(0,toward);assert(crossings()==1);
        assert((g.party[0].p-to.center).length()<2);

        for(int who:{0,1})for(bool ride:{false,true})for(float lane:{-1.6f,0.f,1.6f}){
            prepare(mask);g.centaur.riding=ride;g.mountOwner=who;
            g.party[who].p=from.center+from.inward*.14f+across*lane;
            const V other=g.party[1-who].p;
            walk(who,toward);
            const V arrival=g.party[who].p;
            assert(crossings()==1&&g.clear(arrival,arrival,ride?.64f:.41f));
            assert((arrival-to.center).dot(to.inward)>1&&g.accessible(arrival));
            assert((other-g.party[1-who].p).length()<.01f);
            for(int j=0;j<8;j++){walk(who,{});assert(!crossings());}
            walk(who,toward);assert(!crossings());
        }
        prepare(mask);
        g.party[0].p=from.center+from.inward*.14f+across*2.1f;
        walk(0,toward);assert(!crossings());

        prepare(mask);
        g.party[0].p=from.center+from.inward*.14f;
        g.party[1].p=to.center+to.inward*1.55f;
        walk(0,toward);assert(crossings()==1&&(g.party[0].p-g.party[1].p).length()>1);
    }
    prepare(31);
    g.party[0].p={-22.5f,7};g.party[1].p={22.5f,10};
    g.secondInput(.04f,1,0,1,0,0,-1,0);
    g.step(.04f,{-1,0},{-1,0},0,-1,false,false,false,false);
    assert(crossings()==2&&g.party[0].p.x>20&&g.party[1].p.x<-20);
    for(int map:{0,1,2}){
        prepare(31,map);g.training=map==0;
        g.party[0].p={-22.5f,7};walk(0,{-1,0});assert(!crossings());
    }
    std::puts("Abbey mirrors passed: both locks, four directions, co-op, mounted exits, edge and idle cases");
}
