// clang++ -O2 -std=c++17 Tools/verify-orrery-escape.cpp -o .web-build/escape
// A runner at half health, no casts, ward, jumping or CPU companions.
// --native also measures the late salt wave with a timed jump at the tide.
// --native-all runs each path in both directions at native horde capacity.
// Seeds 99–110 rotate the tide. Require every packed lap to finish alive
// and report recovery separately, since a brute can intercept the return.
// Spawn the pack behind the runner, then leave its pursuit to normal AI.
#include "../Source/Nightward/Simulation.h"
#include <cstdio>
#include <vector>
#include <cstring>
#include <algorithm>
using namespace Night;
static Simulation g;
struct Path {
    int depth, mask;
    const char* name;
    std::vector<V> points;
    bool nativeRecovery=false;
};
const Path routes[]={
    {0,0,"Salt Wake",{{0,9},{-3.5f,9},{-4,7},{-3.5f,0},{-3,-4},{3,-3.8f},{7.7f,-3.8f},{9.2f,-2},{9.2f,2},{7,5},{6,10},{2,11}}},
    {0,18,"Quay loop",{{0,16},{0,18},{4,19.5f},{15,19.5f},{17,16},{17,4},{15,0},{10,.5f},{9.45f,3},{7.5f,4.5f},{2,6},{0,9}}},
    {1,32,"Inverted Sea",{{0,9},{0,0},{1,-9},{0,-16},{2,-19},{7,-19},{8,-14},{8,-5},{9,3},{6,5},{3,9}}},
    // Keep the same start, both departure bearings and gate mask as the
    // short Inverted Sea path. After the Crown, pass the Pearl Arcade dial
    // on its outer side and return along the closed Manta Quay seawall.
    {1,32,"Inverted Sea via Pearl Arcade",{{0,9},{0,0},{1,-9},{0,-16},{2,-19},{7,-19},{8,-14},{8,-5},
        {9,0},{17,0},{19,3},{19,8},{14,11},{8,11},{3,9}},true},
    {2,63,"Dead Engine",{{-12,9},{-16,8},{-18,5},{-18,-7},{-14,-11},{-7,-12},{0,-11},{1,-6},{1,7},{-2,11},{-8,11}}},
    {3,63,"Astra's World",{{-13,9},{-17,6},{-19,0},{-18,-4},{-14,-6},{-8,-6},{4,-5},{13,0},{15,8},{14,11},{10,12},{-8,12}}}
};
int main(int argc,char** argv){
    const bool sweep=argc>1&&std::strcmp(argv[1],"--sweep")==0;
    const bool chart=argc>1&&std::strcmp(argv[1],"--chart")==0;
    const bool allShores=argc>1&&std::strcmp(argv[1],"--native-all")==0;
    const bool native=allShores||(argc>1&&std::strcmp(argv[1],"--native")==0);
    int failures=0;
    for(const auto& route:routes)for(int direction=0;direction<(allShores?2:1);direction++){
        if(route.nativeRecovery&&!allShores)continue;
        if(native&&!allShores&&route.depth!=3)continue;
        auto points=route.points;
        const int wave=3+4*route.depth,level=1+3*route.depth;
        int pack=12;
        if(allShores){
            g.start(0,4,99,true);
            g.crossing.depth=route.depth;
            pack=g.waveCapacity();
            if(direction)std::reverse(points.begin()+1,points.end());
            printf("%s, %s, wave %d, level %d\n",route.name,direction?"reverse":"forward",wave,level);
        }
        for(int n:{0,pack,44}){
          if(native&&n==44)continue;
          int laps=0,healed=0,hits=0;
          const int trials=(sweep||native)&&n?12:1;
          for(int seed=0;seed<trials;seed++){
            g.start(0,4,99+seed,native);
            g.configureParty(1,false,1,false);
            // Keep the native side beaches open even in the early laps.
            g.opened=route.mask|(allShores?g.opened:0);
            g.crossing.depth=route.depth;
            g.rebuildMap();
            if(chart){
                printf("%s\n",route.name);
                for(V p:points)printf("%.2f,%.2f ",p.x,p.z);
                puts("");
                for(int z=-96;z<96;z++){
                    for(int x=-96;x<96;x++){
                        const V p={(x+.5f)/4,(z+.5f)/4};
                        putchar(!g.accessible(p)?' ':g.clear(p,p,.41f)?'.':'#');
                    }
                    puts("");
                }
                break;
            }
            g.pause=0;g.spawn=600;g.pending=18;g.invulnerable=0;
            for(auto& e:g.dead)e={};
            g.living=0;
            if(native&&route.depth>0){
                // Isolate the horde after defeating the previous guardian.
                if(route.depth==3)g.crossing.landingWave=13;
                g.placeDragon(2*route.depth-1,5);g.dragon.state=8;g.dragon.hp=0;
            }
            if(n==44||native)g.restoreProgress(totalXPForLevel(allShores?level:10),0);
            const float start=g.party[0].hp=g.party[0].maxHp/2;
            g.wave=allShores?wave:(n==44||native?15:3);
            if(allShores){
                // Match arrival on the new shore and let tickOrrery move the tide.
                g.orrery.serial=seed+1;
                g.orrery.time=-4;
                g.orrery.speed=low(13,8+.45f*(g.wave-1));
            }
            g.party[0].p=points.front();
            const V dir=(points[1]-points[0]).unit(),side={dir.z,-dir.x};
            for(int i=0;i<160&&g.living<n;i++){
                const V p=points[0]-dir*(3.25f+float(i/7)*.81f)+side*(float(i%7-3)*.84f);
                if(g.accessible(p)&&g.clear(p,p,.44f))g.noticeCaster(*g.addDead(p,native?(i==0?2:i%2):i%3),0);
            }
            if(g.living!=n){printf("spawn %d of %d\n",g.living,n);return 2;}
            float length=0,clearance=5;
            for(size_t i=0;i<points.size();i++){
                const V a=points[i],b=points[(i+1)%points.size()];
                length+=(b-a).length();
                if(n)continue;
                if(!g.clear(a,b,.41f)||!g.accessible(a)){
                    printf("%s obstructed leg %zu %.1f %.1f -> %.1f %.1f\n",route.name,i,a.x,a.z,b.x,b.z);
                    failures++;
                }
                while(clearance>0&&!g.clear(a,b,clearance))clearance-=.01f;
            }
            size_t next=1;
            int tick=0;
            float damage=0;
            auto& a=g.party[0];
            while(next<=points.size()&&a.hp>0&&tick<1800){
                const V delta=points[next%points.size()]-a.p;
                if(delta.length()<.14f){next++;continue;}
                const V dir=delta.unit();
                const float hp=a.hp;
                bool jump=false;
                if(native&&g.orrery.time>0&&!(g.orrery.crossed&1)){
                    const V normal=g.tideHeading();
                    const float gap=a.p.dot(normal)-g.tideFront();
                    jump=gap>0&&gap<.22f*(g.orrery.speed-normal.dot(dir)*7);
                }
                g.step(1.f/60,dir,dir,0,-1,jump,false,false,true);
                damage+=std::max(0.f,hp-a.hp);
                tick++;
            }
            if(next>points.size())laps++;
            else if(allShores)printf("Incomplete lap, seed %d, waypoint %zu, HP %.1f\n",99+seed,next,a.hp);
            if(a.hp>start)healed++;
            if(damage>0)hits++;
            if(n==0&&(clearance<1.2f||a.hp<=start))failures++;
            if(sweep||(native&&n))continue;
            printf("%s, pack %d, %.1fm, %.2fs, %.1f HP left, %.1f lost, completed %zu/%zu",route.name,n,length,tick/60.f,a.hp,damage,next-1,points.size());
            if(!n)printf(", margin %.2fm",clearance-.41);
            puts("");
          }
          if(chart)break;
          // A crowd can legitimately cut off a runner. Report the spread
          // separately from the invariant that each path is traversable.
          if(sweep||native)printf("%s x %d, %d/%d laps, %d healed, %d hit\n",route.name,n,laps,trials,healed,hits);
          if(!laps)failures++;
          // Require net healing on the dedicated recovery loops. Preserve
          // the shorter Inverted Sea lap as a separate pressure comparison.
          if(native && n && (laps<trials||((!allShores||route.nativeRecovery)&&healed<trials)))failures++;
          if(allShores&&n&&healed<trials/2)printf("Low recovery on %s %s, %d/%d healed\n",
              route.name,direction?"reverse":"forward",healed,trials);
        }
    }
    return failures!=0;
}
