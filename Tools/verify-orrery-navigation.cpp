#include "../Source/Nightward/Simulation.h"
#include <cstdio>
using namespace Night;
static Simulation g;

int main(int argc,char** argv){
    g.start(0,4,99);
    g.configureParty(1,false,1,false);
    // Isolate route choice, with no crest to suppress a guardian's attacks.
    g.orrery.time=-40;
    int reachable=0,failed=0;
    for(int mask=32;mask<=63;mask++){
        const bool partial=mask!=32&&mask!=63;
        if(argc<2&&partial)continue;
        g.opened=mask;
        g.rebuildMap();
        for(int stage=1;stage<=5;stage++)for(int room=0;room<=5;room++){
            if(!(mask&(1<<room)))continue;
            if(stage!=2&&stage!=3&&room!=5)continue;
            const int stride=partial?2:1;
            for(int x=-23;x<=23;x+=stride)for(int z=-23;z<=23;z+=stride){
                const V p={float(x),float(z)};
                if(!g.accessible(p)||!g.clear(p,p,.41f))continue;
                ++reachable;
                g.party[0].p=p;
                g.placeDragon(stage,room);g.dragonPhase(3,.4f);
                int stuck=0;
                for(int i=0;i<1450&&g.dragon.state==3;i++){
                    const V prior=g.dragon.p;
                    g.advanceDragon(1.f/30);
                    if((g.dragon.p-prior).length()<.00001f)stuck++;else stuck=0;
                    if(stuck>40)break;
                }
                if(g.dragon.state==3&&failed++<12)
                    printf("mask=%d stage=%d room=%d goal (%d,%d) blocked at %.3f %.3f visible %d dist %.3f\n",mask,stage,room,x,z,g.dragon.p.x,g.dragon.p.z,g.clear(g.dragon.p,p,.04f), (g.dragon.p-p).length());
            }
        }
    }
    printf("Guardian navigation failures %d / %d\n",failed,reachable);
    return failed!=0;
}
