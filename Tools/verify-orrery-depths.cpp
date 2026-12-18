#include "../Source/Nightward/Simulation.h"
#include <cstdio>
#include <cassert>
#include <initializer_list>

using namespace Night;
static Simulation g;

static void travel(){
    for(int seats:{1,2,3,4}){
        g.start(0,4,25254);
        const int ids[]={0,1,2,3};
        if(seats>2)g.configureOnline(seats,ids);
        else g.configureParty(seats,false,1,false);
        g.opened=32;g.rebuildMap();
        g.nacre.mask=17;
        for(int z=1;z<=3;z++){
            const V q=z==1?V{-4.4f,5}:z==2?V{10.2f,4}:V{12.5f,-7.1f};
            for(int i=0;i<seats;i++)g.party[i].p=q;
            g.orrery.chart=19;
            g.orrery.serial=13;g.orrery.crossed=15;g.orrery.fired=2;
            g.orrery.streak=2;g.orrery.lastPads=16;g.orrery.flash[1]=1;
            for(auto& outcome:g.orrery.outcome)outcome=3;
            g.calls[0].life=25;g.calls[0].position=q;
            g.dropShards(q,7);
            const int last=g.shardPileCount-1;
            auto& e=*g.addDead(q,0);
            const float hp=e.hp;const int wave=g.wave;
            const float worldTime=g.age;
            const auto rev=g.shardRevision;
            g.openDepth(z);
            assert(g.descending());
            for(int i=0;i<150;i++)g.step(1.f/30,{0,1},{-1,0},0,0,true,true,false,true);
            assert(g.crossing.depth==z-1&&g.crossing.left>0);
            assert(e.hp==hp&&g.calls[0].life==25&&g.wave==wave);
            for(int i=0;i<seats;i++)assert((g.party[i].p-q).length()==0);
            for(int i=0;i<12&&g.descending();i++)g.step(1.f/30,{},{0,1},0,-1,false,false,false,false);
            assert(!g.descending()&&g.crossing.depth==z);
            assert(g.age==worldTime);
            assert(g.nacre.mask==17&&g.orrery.chart==19);
            assert(g.orrery.serial==14&&g.orrery.time==-4&&g.orrery.speed>=8);
            assert(!g.orrery.fired&&!g.orrery.crossed&&g.orrery.lastPads==2&&g.orrery.streak==2);
            for(auto outcome:g.orrery.outcome)assert(!outcome);
            for(float light:g.orrery.flash)assert(!light);
            assert(g.opened==(z==1?32:63));
            assert(g.shardRevision>rev);
            for(int i=0;i<seats;i++)assert(g.shardViewRevision[i]==g.shardRevision);
            for(V p:{g.party[0].p,e.p,g.calls[0].position,g.shardPiles[last].p}){
                assert(g.inBounds(p)&&g.accessible(p)&&g.clear(p,p,.65f));
                assert((p-q).length()>0);
            }
            g.openDepth(z);assert(!g.descending());
        }
    }
    for(int map:{0,1,2,3,4}){
        g.start(0,map,82);
        assert(!g.crossing.depth&&!g.descending());
        if(map!=4){g.openDepth(1);assert(!g.descending());}
    }
}

// Traverse only the physical walls. A check against accessible at each
// visited point catches any bypass on the end of a disappearing partition.
static void checkBorders(){
    constexpr int edge=185,mid=edge/2;
    bool seen[edge*edge]={};
    int queue[edge*edge],end=0;
    queue[end++]=mid*(edge+1);
    seen[queue[0]]=true;
    for(int at=0;at<end;at++){
        const int k=queue[at],x=k%edge,y=k/edge;
        const V p{.25f*(x-mid),.25f*(y-mid)};
        if(!g.accessible(p)){
            fprintf(stderr,"Breach in depth %d, mask %d at %.2f %.2f\n",g.crossing.depth,g.opened,p.x,p.z);
            assert(false);
        }
        for(int delta:{-1,1,-edge,edge}){
            if((x==0&&delta==-1)||(x==edge-1&&delta==1))continue;
            const int next=k+delta;
            if(next<0||next>=edge*edge||seen[next])continue;
            const V q{.25f*(next%edge-mid),.25f*(next/edge-mid)};
            if(g.clear(p,q,.4f)){
                queue[end++]=next;
                seen[next]=true;
            }
        }
    }
    // Check paths to every room independently. Synthetic masks can leave
    // a room open with no legal approach. The lower sea adds a Crown shortcut.
    for(int slot=0;slot<7;slot++){
        bool reachable=!slot||(g.opened&(1<<(slot-1)));
        if(slot==3&&!(g.opened&(1|32)))reachable=false;
        if(slot==4&&!(g.opened&2)&&!(g.crossing.depth&&g.opened&32))reachable=false;
        for(const V p:{g.Pearls[slot],g.Resonators[slot]}){
            const int x=int(p.x*4+mid+.5f),y=int(p.z*4+mid+.5f);
            assert(g.dragonRegion(p)==slot-1);
            assert(seen[y*edge+x]==reachable);
        }
    }
    // The two free crossings appear only after the first descent.
    if((g.opened&17)==17)assert(g.clear({-16,11},{-16,13},.41f)==(g.crossing.depth>0));
    if((g.opened&40)==40)assert(g.clear({9,-15},{11,-15},.41f)==(g.crossing.depth>0));
}
int main(){
    travel();
    g.start(0,4,95);
    for(int z=0;z<=3;z++){
        g.crossing.depth=z;
        for(int mask=z==0?0:z==1?32:63;mask<=63;mask++){
            g.opened=mask;g.rebuildMap();
            checkBorders();
            assert(g.arena().count<=64&&g.arena().count*4<=g.CornerCapacity);
            for(int j=0;j<7;j++){
                const auto p=g.Pearls[j];
                assert(g.clear(p,p,g.PearlReach));
                const auto r=g.Resonators[j];assert(g.clear(r,r,.65f));
            }
            for(int i=0;i<6;i++){
                const auto site=g.entry(i);
                for(float lane:{-.85f,0.f,.85f}){
                    const V p=g.entryPoint(site,1.05f,lane);
                    assert(g.clear(p,p,.42f));
                }
                if(z>=2)continue;
                const auto& gate=g.arena().seals[i];
                for(int j=0;j<gate.count;j++){
                    const auto& gap=gate.holes[j];
                    V p={gap.x,gap.z},normal=gap.vertical?V{1,0}:V{0,1};
                    assert(g.clear(p-normal,p+normal,.41f)==!g.sealed(i,j));
                }
                const auto lair=g.dragonSites[4][i];
                assert(g.clear(lair.nest,lair.nest,1.15f)&&g.clear(lair.portal,lair.portal,.42f));
            }
            assert(g.clear(g.arena().chest,g.arena().chest,.65f));
            assert(g.clear(g.arena().altar,g.arena().altar,.65f));
            assert(g.clear(g.arena().relic,g.arena().relic,.65f));
        }
        float longest=0;
        for(int x=-92;x<=92;x++)for(int y=-92;y<=92;y++){
            const V p{x*.25f,y*.25f};
            const auto q=g.mantaLanding(p);
            assert(g.accessible(q)&&g.clear(q,q,.65f));
            longest=high(longest,(p-q).length());
        }
        printf("Depth %d · farthest correction %.2f m\n",z,longest);
        assert(longest<=8.1f);
    }
    puts("Three crossings, 1-4 players, 98 layouts, all pickups, landings and restart passed");
}
