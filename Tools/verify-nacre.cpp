#include "../Source/Nightward/Simulation.h"
#include <initializer_list>
#include <cassert>
#include <cstdio>
using namespace Night;
static Simulation g;
static void setup(int map=4){
    g.start(0,map,98765);
    g.configureParty(1,false,1,false);
    g.wave=2;g.pending=g.living=0;
    for(auto& e:g.dead)e={};
}
static void step(){
    g.step(1.f/60,{1,0},{1,0},0,-1,false,false,false,false);
}
static void beginHunt(){
    const auto seed=g.seed;
    g.callNacre();
    assert(g.seed==seed&&g.whaleScene());
    g.nacre.introduction=0;
}
static void snapshot(){
    float out[20];
    g.snapshotNacre(out);
    if(!g.nacre.serial){
        for(float v:out)assert(v==0);
        return;
    }
    assert(out[0]==1&&out[1]==g.nacre.introduction&&out[19]==2);
    assert(out[2]==(g.nacre.mask!=127)&&out[3]==g.nacre.mask&&out[4]==(g.nacre.mask==127));
    for(int i=0;i<7;i++)assert(out[5+2*i]==g.Pearls[i].x&&out[6+2*i]==g.Pearls[i].z);
}

// Use the arena's visibility graph to measure a real approach from spawn.
// Two northern rooms can be isolated by synthetic gate masks.
static float distanceFromSpawn(V goal){
    V start={0,9};
    if(g.clear(start,goal,.41f))return (goal-start).length();
    float best=1e6f;
    const int count=g.arena().count*4;
    for(int i=0;i<count;i++){
        V a=g.corners[i];
        if(!g.inBounds(a)||!g.clear(start,a,.41f))continue;
        for(int j=0;j<count;j++){
            V b=g.corners[j];
            if(g.paths[i][j]>=best||!g.inBounds(b)||!g.clear(goal,b,.41f))continue;
            best=low(best,(a-start).length()+g.paths[i][j]+(goal-b).length());
        }
    }
    return best;
}
static void locations(){
    setup();
    float longest=0;
    for(int mask=0;mask<64;mask++){
        g.opened=mask;g.rebuildMap();g.nacre={};beginHunt();
        for(int j=0;j<7;j++){
            const V p=g.Pearls[j];
            const bool open=j==0||(mask&(1<<(j-1)));
            assert(g.dragonRegion(p)==j-1&&g.accessible(p)==open);
            assert(g.clear(p,p,g.PearlReach));
            const bool westDoor=(mask&1)||(mask&32),eastDoor=(mask&2)||(mask&32);
            const bool isolated=(j==3&&!westDoor)||(j==4&&!eastDoor);
            const float distance=distanceFromSpawn(p);
            if(open&&!isolated){
                assert(distance<60);
                longest=high(longest,distance);
            }else assert(distance>=1e6f);

            // Forcing a position behind a closed seal must not grant credit.
            g.party[0].p=p;g.tickNacre(.016f);
            assert(bool(g.nacre.mask&(1<<j))==open);
            if(!open)continue;
            assert((p-V{0,21}).length()>4+g.PearlReach);
            for(const auto& dial:g.Resonators)assert((p-dial).length()>g.PearlReach+g.ResonatorRadius);
            for(const auto& site:g.dragonSites[4]){
                assert((p-site.nest).length()>4&&(p-site.portal).length()>4);
            }
            // The pickup area must not share the Use prompt for a chest,
            // relic, ward, gate, altar or the parked centaur.
            for(int x=-6;x<=6;x++)for(int z=-6;z<=6;z++){
                V delta=V{float(x),float(z)}*(g.PearlReach/6);
                if(delta.length()>g.PearlReach)continue;
                auto& a=g.party[0];
                a.p=p+delta;
                assert(g.inBounds(a.p)&&g.nearby()==-1);
                for(int k=0;k<g.entryCount();k++){
                    a.dir=g.entry(k).inward*-1;
                    assert(g.aimedEntry()<0);
                }
            }
        }
        assert(g.nacre.mask==1+2*mask);snapshot();
    }
    printf("64 seal masks, longest reachable approach %.1f m\n",longest);
}
static void walk(){
    setup();beginHunt();g.party[0].boost=1;
    int frames=0;
    for(int j:{0,1,3,6,4,2,5}){
        if(j){g.opened|=1<<(j-1);g.rebuildMap();}
        for(int k=0;k<1200&&!(g.nacre.mask&(1<<j));k++){
            const V start=g.party[0].p;
            const V move=g.pursue(start,g.Pearls[j],&g.partyRoutes[0]);
            g.movePlayer(0,1.f/60,move,move,0,-1,false,false,false,false,{},false);
            g.tickNacre(1.f/60);frames++;
        }
        assert(g.nacre.mask&(1<<j));
        g.tickNacre(600);g.wave+=4;g.callNacre();snapshot();
    }
    assert(g.nacre.mask==127&&g.nacre.chorus==1&&!g.nacre.trial&&!g.whaleScene());
    printf("Solo walk %.1f seconds, with ten-minute waits between discoveries\n",frames/60.f);
}
static void pickup(){
    setup();g.configureParty(1,true,1,false);
    g.party[1].p=g.Pearls[0]; // An AI companion cannot discover the pearl.
    g.party[0].p=g.Pearls[0];
    g.callNacre();g.tickNacre(.016f);assert(!g.nacre.mask);
    g.nacre.introduction=0;
    g.party[0].p=g.Pearls[0]-V{g.PearlReach+.01f,0};
    g.tickNacre(.016f);assert(!g.nacre.mask);
    g.party[0].p=g.Pearls[0]-V{g.PearlReach-.01f,0};
    g.tickNacre(.016f);assert(g.nacre.mask==1);
    g.tickNacre(3600);g.wave=21;g.callNacre();snapshot();
    assert(g.nacre.mask==1&&!g.whaleScene());
}
static void party(int size){
    setup();
    int heroes[]={0,1,2,3};
    if(size==2)g.configureParty(2,false,1,false);
    else g.configureOnline(size,heroes);
    g.opened=63;g.rebuildMap();beginHunt();
    for(int i=0;i<size;i++)g.player(i).castMana=14;
    g.party[1].p=g.Pearls[5];g.party[1].hp=0;
    g.tickNacre(.01f);assert(!g.nacre.mask);
    g.party[1].hp=100;
    for(int j=0;j<7;j+=size){
        for(int i=0;i<size&&j+i<7;i++)g.party[i].p=g.Pearls[(5+j+i)%7];
        g.tickNacre(.01f);snapshot();
    }
    assert(g.nacre.mask==127&&g.nacre.chorus==1&&!g.nacre.trial);
    for(int i=0;i<size;i++)assert(g.player(i).castMana==14);
}
int main(){
    for(int i=0;i<4;i++){setup(i);g.callNacre();assert(!g.nacre.serial);snapshot();}
    setup();g.training=true;g.callNacre();assert(!g.nacre.serial);
    setup();g.wave=1;g.callNacre();assert(!g.nacre.serial);
    setup();g.dragon.state=3;g.callNacre();assert(!g.nacre.serial);
    setup();step();assert(g.whaleScene());snapshot();
    const V before=g.party[0].p;
    const float time=g.orrery.time;
    int frames=0;
    while(g.whaleScene()&&frames++<500)step();
    assert(frames>=389&&frames<=391&&(before-g.party[0].p).length()==0);
    assert(g.orrery.time==time&&g.pause==9&&g.nacre.trial==1&&!g.nacre.mask);
    locations();walk();pickup();party(2);party(4);
    g.start(0,4,2);assert(!g.nacre.serial&&!g.whaleScene());snapshot();
    puts("Nacre: single passage, hidden pearls, shared discoveries, permanent completion and reset passed");
}
