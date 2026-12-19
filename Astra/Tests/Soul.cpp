#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Simulation.h"
using namespace Night;
static Simulation g;
static void defeat(){
    g.invulnerable=0;
    g.wound(0,{0,3},10000);
    assert(g.over&&!g.hasSurvivor());
}
int main(){
    for(int hero=0;hero<4;++hero){
        g.start(hero,4,113,true);
        g.configureParty(1,true,0,false);
        g.restoreProgress(1450,512);
        g.mana=37;g.castMana=39;g.wave=6;
        const int original=g.learned;
        int bodies=1<<hero;
        for(int n=3;n>0;--n){
            g.party[1].p=g.party[0].p+V{.4f,0};
            g.party[1].hp=54;
            g.zones[0].life=100;
            assert(g.soulHost()<0);
            defeat();
            const int host=g.soulHost();
            assert(host>0&&!g.takeBody(0));
            const auto body=g.party[host];
            const int oldType=g.party[0].type;
            assert(g.takeBody(host)&&!g.over&&g.hasSurvivor());
            assert(g.partySize()==n&&g.party[0].type==body.type&&g.party[0].type!=oldType);
            assert((g.party[0].p-body.p).length()<.0001f);
            assert(std::abs(g.party[0].hp/g.party[0].maxHp-body.hp/body.maxHp)<.001f);
            assert(g.learned==original&&g.mana==37&&g.castMana==39&&g.xp==1450&&g.wave==6);
            assert(!g.zones[0].life&&!g.takeBody(host));
            assert(!(bodies&(1<<body.type)));bodies|=1<<body.type;
            g.wound(0,{},10000);assert(!g.over);
        }
        assert(bodies==15);
        g.returnToWake();assert(g.partySize()==1);
        defeat();assert(g.soulHost()==-1);
    }
    g.start(0,4,113,true);g.configureParty(1,false,1,false);
    defeat();assert(g.soulHost()==-1);
    g.start(0,4,113,true);
    g.party[1].hp=g.party[2].hp=g.party[3].hp=0;
    defeat();assert(g.soulHost()==-1);
    g.start(0,4,113,true);
    int picks[]={0,1};g.configureOnline(2,picks);
    g.wound(0,{},10000);assert(!g.over&&g.soulHost()==-1);
    g.wound(1,{},10000);assert(g.over&&!g.takeBody(1));
    g.start(0,4,113,false);defeat();assert(g.soulHost()==-1);
    puts("All four schools, three transfers, progress, rewind, no allies and human-only parties passed");
}
