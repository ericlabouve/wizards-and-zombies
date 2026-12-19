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
    // Every combination of living CPU slots, including a non-adjacent
    // selection and gaps in the visible row. Test each body independently.
    for(int hero=0;hero<4;++hero)for(int mask=0;mask<8;mask++)for(int host=1;host<=3;host++){
        g.start(hero,4,113,true);
        g.configureParty(1,true,0,false);
        for(int i=1;i<=3;i++){
            g.party[i].hp=(mask&(1<<(i-1)))?23.f*i:0;
            g.party[i].p=g.party[0].p+V{float(i),0};
        }
        assert(!g.canTakeBody(host)&&!g.takeBody(host));
        defeat();
        assert(!g.canTakeBody(-1)&&!g.canTakeBody(0)&&!g.canTakeBody(4)&&!g.takeBody(4));
        const bool eligible=mask&(1<<(host-1));
        assert(g.canTakeBody(host)==eligible);
        const auto choice=g.party[host],last=g.party[3];
        assert(g.takeBody(host)==eligible);
        if(!eligible){assert(g.over&&g.partySize()==4);continue;}
        assert(g.partySize()==3&&g.party[0].type==choice.type);
        assert(g.party[0].hp==choice.hp&&(g.party[0].p-choice.p).length()<.001f);
        if(host<3)assert(g.party[host].type==last.type&&g.party[host].hp==last.hp);
        assert(!g.canTakeBody(host)&&!g.takeBody(host));
    }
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
            const int host=n;
            assert(g.canTakeBody(host)&&!g.takeBody(0));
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
    puts("All 96 survivor selections, three transfers, progress, rewind, no allies and human-only parties passed");
}
