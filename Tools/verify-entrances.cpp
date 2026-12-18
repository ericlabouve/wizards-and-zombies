#include "../Source/Nightward/Simulation.h"
#include <initializer_list>
#include <cassert>
#include <cstdio>

using namespace Night;
static void emptyWave(Simulation& s){
    for(auto& e:s.dead)e={};
    s.living=s.pending=0;
    for(int i=1;i<4;i++)s.party[i].attack=999;
}
static void tick(Simulation& s,bool hold=false){
    s.step(.02f,{0,0},s.party[0].dir,0,-1,false,false,false,false,{},hold);
}
int main(){
    for(int map=0;map<=4;map++){
        if(map==3)continue;
        Simulation s{};s.start(0,map,17);
        const int all=(1<<s.arena().roomCount)-1, portal=s.entryCount()-1;
        assert(s.entryCount()==(map==1?8:7)&&s.living==6);
        for(auto& e:s.dead)if(e.hp>0)assert(e.entryPhase==1&&e.entrySlot&&e.entrySlot<=2);
        for(int mask=0;mask<=all;mask++){
            s.opened=mask;s.rebuildMap();
            assert(s.arena().count*4<=s.CornerCapacity);
            for(int i=0;i<s.entryCount();i++){
                const auto& site=s.entry(i);
                assert(s.entryActive(i)==(site.region<0||(mask&(1<<site.region))));
                if(!s.entryActive(i))continue;
                if(site.portal){
                    assert((site.sill-s.dragon.lair).length()<(map==1?11.f:map==4?7.5f:5.f)&&s.inLair(site.sill));
                    assert(s.clear(site.sill,site.sill,.41f));
                    continue;
                }
                for(float lane:{-.85f,0.f,.85f}){
                    const V landing=s.entryPoint(site,1.05f,lane);
                    assert(s.accessible(landing)&&s.clear(landing,landing,.42f));
                }
                s.party[0].p=s.entryPoint(site,1.4f,0);
                s.party[0].dir=site.inward*-1;
                assert(s.wardSite()==i);
                const V stopped=s.travel(s.party[0].p,site.inward*-2.5f);
                assert((stopped-site.sill).dot(site.inward)>.39f);
            }
        }
        // Every entrance to a locked room is purchasable from its open
        // neighbour while facing the gate, even when a sill is nearby.
        for(int row=0;row<s.arena().roomCount;row++){
            for(int hole=0;hole<arenas[map].seals[row].count;hole++){
                s.opened=all^(1<<row);s.rebuildMap();s.buyDelay=0;
                const auto gap=arenas[map].seals[row].holes[hole];
                const V normal=gap.vertical?V{1,0}:V{0,1};
                const V center={gap.x,gap.z};
                V pos=center+normal*1.45f;
                if(!s.accessible(pos))pos=center-normal*1.45f;
                assert(s.accessible(pos)&&s.clear(pos,pos,.41f));
                s.party[0].p=pos;s.party[0].dir=(center-pos).unit();
                assert(s.aimedEntry()==-1&&s.nearby()==(row==5?13:row+1));
                s.mana=arenas[map].seals[row].cost;
                s.step(.02f,{},s.party[0].dir,0,-1,false,true,false,false,{},true);
                assert(s.opened==all&&s.mana==0);
            }
        }
        // Warding keeps this fixture stationary for over half a minute
        // with all gates open. The roaming dragon can now reach every sill.
        s.invulnerable=60;
        for(int i=0;i<portal;i++){
            emptyWave(s);
            const auto& site=s.entry(i);
            s.party[0].p=s.entryPoint(site,1.5f,0);
            s.party[0].dir=site.inward*-1;
            assert(s.spawnAtEntry(i,0,1,0));
            auto& e=s.dead[0];
            assert(s.aim(s.party[0].p,(e.p-s.party[0].p).unit(),0,false)==0);
            const auto hp=e.hp;
            s.step(.02f,{0,0},s.party[0].dir,0,0,false,false,false,false);
            for(int k=0;k<12;k++)tick(s);
            assert(e.entryPhase==1&&e.hp<hp); // Real spell lands before the sill.
            e.stun=10;
            for(int k=0;k<100;k++)tick(s,true);
            assert(s.wardWork>.5f&&s.entryWards[i].hp==0);
            tick(s);assert(s.wardWork==0);
            for(int k=0;k<174;k++)tick(s,true);
            assert(s.entryWards[i].hp==0);
            for(int k=0;k<3;k++)tick(s,true);
            assert(s.entryWards[i].hp==1&&s.wardWork==0&&s.wardSite()<0&&s.aimedEntry()==i);
            e.stun=0;
            bool claw=false,damaged=false,climbed=false,aboveSill=false;
            for(int k=0;k<1600&&e.entrySlot;k++){
                s.shamble(e,.02f);
                if(s.entryWards[i].hp>0)assert(e.entryPhase!=3);
                claw|=e.entryPhase==2;
                damaged|=s.entryWards[i].hp>0&&s.entryWards[i].hp<1;
                climbed|=e.entryPhase==3;
                aboveSill|=e.entryLift>1.1f;
            }
            assert(claw&&damaged&&climbed&&aboveSill&&!e.entrySlot);
            assert(e.entryLift==0&&s.clear(e.p,e.p,.42f));
        }
        emptyWave(s);s.party[0].p=s.entry(portal).sill;
        assert(s.spawnAtEntry(portal,2,1,0)&&s.dead[0].entrySlot==0&&s.wardSite()<0);
    }
    Simulation solo{};solo.start(0,3,11);assert(solo.entryCount()==0&&solo.wardSite()==-1);
    std::puts("Layout, approach, spell targeting, wall channel, claws, vault and lair portal passed for all four survival maps.");
}
