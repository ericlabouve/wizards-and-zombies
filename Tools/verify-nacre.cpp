#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;
static Simulation g;
static void setup(int map=4){
    g.start(0,map,98765);
    g.configureParty(2,false,1,false);
    g.wave=2;g.pending=g.living=0;
    for(auto& e:g.dead)e={};
}
static void step(){
    g.step(1.f/60,{1,0},{1,0},0,-1,false,false,false,false);
}
static void paths(){
    setup();
    for(int mask=0;mask<64;mask++){
        g.opened=mask;
        g.rebuildMap();
        for(const auto& r:g.routes){
            if((mask&r.required)!=r.required)continue;
            for(int i=0;i<7;i++){
                const V a=r.knot[i],b=i?r.knot[i-1]:a;
                if(!g.accessible(a)||!g.clear(a,b,.65f)){
                    fprintf(stderr,"blocked mask=%d path=%d leg=%d\n",mask,r.required,i);
                    assert(false);
                }
            }
        }
        const auto rng=g.seed;
        g.nacre={};g.callNacre();
        assert(g.seed==rng);
        int path=g.nacre.path;
        assert((g.routes[path].required&mask)==g.routes[path].required);
        g.wave+=4;g.callNacre();
        assert(!mask||g.nacre.path!=path);
    }
}
int main(){
    paths();
    for(int i=0;i<4;i++){setup(i);g.callNacre();assert(!g.nacre.serial);}
    setup();g.dragon.state=3;g.callNacre();assert(!g.nacre.serial);
    setup();step();assert(g.whaleScene());
    const V before=g.party[0].p;
    const float time=g.orrery.time;
    int frames=0;
    while(g.whaleScene()&&frames++<500)step();
    assert(frames>=389&&frames<=391&&(before-g.party[0].p).length()==0);
    assert(g.orrery.time==time&&g.pause==9&&g.nacre.trial==22);
    g.castMana=g.second.castMana=14;
    for(int j=0;j<7;j++){
        auto& a=g.party[j%2];
        a.p=g.routes[g.nacre.path].knot[j];
        g.tickNacre(.01f);
        assert(g.nacre.mask==(2<<j)-1);
    }
    assert(g.nacre.chorus==35&&g.castMana==100&&g.second.castMana==100);
    g.castMana=10;step();assert(g.castMana>10.24f&&g.castMana<10.26f);
    g.tickNacre(36);assert(!g.nacre.chorus);
    g.wave+=3;g.callNacre();assert(g.nacre.serial==1);
    g.wave++;g.callNacre();assert(g.nacre.serial==2&&!g.whaleScene());
    g.tickNacre(23);assert(!g.nacre.trial&&!g.nacre.chorus);
    g.start(0,4,2);assert(!g.nacre.serial&&!g.whaleScene());
    puts("Nacre: trails for every gate mask, intermission freeze, two-wizard catches, timeout, renewal and reset passed");
}
