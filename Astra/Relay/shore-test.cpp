// Compare the original enclosed start with the native shore at 10 cm resolution.
#include "../../Source/Nightward/Simulation.h"
#include <cstdio>
#include <cassert>
#include <vector>
using namespace Night;
static Simulation g;
static float area(){
    constexpr int n=461;
    std::vector<unsigned char> seen(n*n);
    std::vector<int> q{320*n+230};
    seen[q[0]]=1;
    for(size_t i=0;i<q.size();++i)for(int d:{1,-1,n,-n}){
        int k=q[i]+d;
        if(k<0||k>=n*n||seen[k]||std::abs(q[i]%n-k%n)>1)continue;
        seen[k]=1;
        V a{(k%n-230)*.1f,(k/n-230)*.1f};
        if(g.clear(a,a,.41f))q.push_back(k);
    }
    return q.size()*.01f;
}
int main(){
    g.start(0,4,113);
    printf("Original area %.1f m2\n",area());
    assert(area()<360);
    for(int seed:{113,771,405}){
        g.start(0,4,seed,true);
        g.configureParty(1,true,1,false);
        assert(area()>720 && g.opened==3 && !g.accessible({0,-16}));
        assert(g.pending+g.living==15);
        printf("Start area %.1f m2\n",area());
        for(int t=1;t<=7200&&!g.over;t++){
            int before=g.pending;
            g.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
            if(before>0&&!g.pending&&g.wave==1)assert(t>=27*60&&t<=30*60);
            if(before>0&&!g.pending)printf("Wave %d released by %.2fs\n",g.wave,t/60.f);
        }
        assert(g.kills>0&&g.characterLevel==1&&g.xp==0);
        printf("Idle %d at 120s: wave %d, %d kills, level %d, %d XP, hp %.2f\n",seed,g.wave,g.kills,g.characterLevel,g.xp,g.party[0].hp);
    }
    g.start(0,4,113,true);
    g.configureParty(1,true,1,false);
    g.cast(1,0); // Supports still get credit for CPU kills.
    g.damage(g.dead[0],1e4,false,1);
    assert(g.xp==20);
    g.assistLeft[0]=0;
    g.damage(g.dead[1],1e4,true,0);
    assert(g.xp==40);
    g.returnToWake();
    assert(g.opened==3&&area()>720&&g.assistLeft[0]==0);
    g.opened=63;g.crossing.depth=3;g.rebuildMap();
    const float strand=area();
    printf("Last Hour contiguous walking area %.1f m2\n",strand);
    assert(strand>720);
    for(int w=1;w<=20;w++){
        g.wave=w;
        assert(g.arrivalInterval()>Night::high(.24f,.8f-w*.06f));
    }
}
