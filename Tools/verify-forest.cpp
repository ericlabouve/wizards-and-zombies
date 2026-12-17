// clang++ -std=c++17 -O2 Tools/verify-forest.cpp -o .web-build/check-forest
#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;
static Simulation g;
static float output[8192];
static constexpr int first=Simulation::FirstKeeper;
int main(){
    V spawn{};int changed=0;
    for(int s=1;s<=50;s++){
        g.start(0,2,s);
        assert(g.keeperCount==3&&!g.forestMovie());
        assert(g.accessible(g.trees[0].p));
        assert(!g.accessible(g.trees[1].p)&&!g.accessible(g.trees[2].p));
        assert(g.dragonRegion(g.trees[1].p)!=g.dragonRegion(g.trees[2].p));
        int room[3];
        for(int i=0;i<3;i++){
            const auto& k=g.trees[i];
            assert(k.hp==6210&&g.clear(k.p,k.p,.7f));
            room[i]=g.dragonRegion(k.p);
        }
        if((spawn-g.trees[0].p).length()>.1f)changed++;
        spawn=g.trees[0].p;
        for(int f=0;f<1200;f++){
            g.tickForest(1.f/30);
            for(int i=0;i<3;i++){
                const auto p=g.trees[i].p;
                assert(room[i]==g.dragonRegion(p));
                assert(g.clear(p,p,.4f));
            }
        }
        assert((g.trees[0].p-spawn).length()>.1f);
    }
    assert(changed>45);
    // Movement snapshots carry metres per second, independent of the
    // number of simulation ticks contained in one render frame.
    for(float dt=.05f;dt>.008f;dt*=.5f){
        g.start(0,2,226);auto& k=g.trees[0];
        k.p={0,0};k.dir={0,1};k.turn=2;
        g.tickForest(dt);g.forestSnapshot(output);
        assert(output[3120]>.719f&&output[3120]<.721f);
    }
    g.start(0,2,226);
    g.configureParty(2,false,3,true);
    g.living=0;for(auto& e:g.dead)e={};
    auto& w=g.trees[0];
    w.p={0,0};w.dir={0,1};g.party[0].p={0,1};g.party[1].p={1,1};
    auto* zombie=g.addDead({0,1},0);
    assert(g.aim({0,-4},{0,1},0,false)==first);
    for(int i=0;i<40;i++)g.tickForest(.025f);
    g.forestSnapshot(output);assert(output[3126]==1);
    assert(!w.hostile&&g.party[0].hp==100&&g.party[1].hp==100&&zombie->hp<=0&&!g.living);
    g.damageTree(first,42,true,1);
    assert(w.shield>4&&w.hp==6168&&!g.treeHostile(first));
    g.damageTree(first,999,true,1);
    assert(w.hp==6168);
    for(int i=0;i<45;i++)g.tickForest(.1f);
    g.damageTree(first,217,true,1);
    assert(g.treeHostile(first)&&w.aggressor==1);
    for(int i=0;i<22;i++)g.tickForest(.1f);
    assert(g.party[1].hp<100&&g.party[0].hp==100);
    for(int i=0;i<3;i++){
        if(i){
            g.damageTree(first+i,34,true);
            assert(g.trees[i].shield>4);
            for(int j=0;j<45;j++)g.tickForest(.1f);
        }
        g.damageTree(first+i,9999,true);
        assert(!g.treeTarget(first+i));
        assert(g.keeperCount==2-i);
    }
    auto& elder=g.trees[3];
    assert(g.forestMovie()&&g.grovePhase==g.Sapling&&g.treeTarget(first+3));
    assert(g.accessible(elder.p)&&g.clear(elder.p,elder.p,1.25f));
    g.damageTree(first+3,99999,true);
    assert( elder.vinesBlock>0&&elder.hp==18630);
    for(int i=0;i<2999;i++)g.tickForest(.1f);
    g.forestSnapshot(output);
    assert(output[3100]==1&&output[3104]<.2f&&!g.forestMovie());
    g.tickForest(.15f);
    assert(g.forestMovie()&&g.grovePhase==g.Uprooting);
    for(int i=0;i<53;i++)g.tickForest(.1f);
    assert(g.treeHostile(first+3)&&!g.forestMovie());
    g.party[0].p=elder.p+V{2,0};
    for(int i=0;i<32;i++)g.tickForest(.1f);
    assert(g.party[0].hp<100);
    g.forestSnapshot(output);assert(output[3186]==1);
    const int priorXP=g.xp;
    g.damageTree(first+3,99999,true);
    assert(g.xp==priorXP+4000);
    assert(g.grovePhase==g.Stilled&&!g.treeTarget(first+3));
    g.start(1,0,99);g.forestSnapshot(output);
    assert(!g.treeTarget(first)&&!output[3108]);
    puts("Forest guardian room boundaries, warnings, combat, 300-second ritual and giant passed");
}
