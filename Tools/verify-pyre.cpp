#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <queue>
using namespace Night;

static Simulation g;
static constexpr int summit=1, rise=4, fissure=5, all=63;
static constexpr V vent{0,-2};
static constexpr int southOnly=(1<<summit)|(1<<rise);

// Explore actual collision geometry without using the AI's cached routes or
// region permissions. Any reachable locked tile is a bypass around a seal.
struct Reachable {
    bool visited[73][73]{};
    explicit Reachable(V spawn){
        std::queue<V> pending;
        pending.push(spawn);
        tile(spawn)=true;
        while(!pending.empty()){
            const V p=pending.front();pending.pop();
            assert(g.accessible(p));
            for(V dir:{V{1,0},V{-1,0},V{0,1},V{0,-1}}){
                const V q=p+dir;
                if(!g.inBounds(q)||tile(q)||!g.clear(p,q,.41f))continue;
                tile(q)=true;pending.push(q);
            }
        }
    }
    bool& tile(V p){return visited[int(p.x)+36][int(p.z)+36];}
    bool reaches(V p){
        const V q{std::round(p.x),std::round(p.z)};
        return g.inBounds(p)&&tile(q)&&g.clear(q,p,.41f);
    }
};

// A connected floor alone does not guarantee that the AI rounds obstacles.
static void returnToSpawn(V p,V spawn){
    for(int n=0;n<1800&&(p-spawn).length()>.2f;n++){
        const V dir=g.pursue(p,spawn,&g.partyRoutes[0]);
        p=g.slide(p,dir*.125f);
        assert(g.inBounds(p)&&g.accessible(p));
    }
    assert((p-spawn).length()<=.2f);
}

static void gates(){
    g.start(0,1,302);
    assert(!std::strcmp(g.arena().name,"Mount Pyre")&&g.mapLimit()==36);
    assert(g.arena().roomCount==6&&g.dragon.room==summit&&g.entryCount()==8);
    const V spawn=g.party[0].p;
    assert(spawn.x==0&&spawn.z==32&&(g.dragon.lair-vent).length()==0);
    for(const auto& hero:g.party)assert(g.accessible(hero.p)&&g.clear(hero.p,hero.p,.41f));

    // Every valid purchase adds a bit. Walk masks in increasing order so
    // that each attainable sequence is covered without entering locked rooms.
    bool possible[64]={true};
    unsigned directions[6][7]={};
    for(int mask=0;mask<=all;mask++)if(possible[mask]){
        g.opened=mask;g.rebuildMap();
        Reachable area(spawn);
        assert(area.reaches(g.arena().chest));
        assert(area.reaches(g.arena().altar)==bool(mask&(1<<rise)));
        assert(area.reaches(g.arena().relic)==bool(mask&(1<<summit)));
        assert(area.reaches(g.centaur.parked)==g.centaurVisible());
        for(int i=0;i<g.entryCount();i++){
            const auto site=g.entry(i);
            const V p=site.portal?site.sill:g.entryPoint(site,1.05f,0);
            assert(area.reaches(p)==g.entryActive(i));
            if(g.entryActive(i))returnToSpawn(p,spawn);
        }
        for(int room=0;room<6;room++){
            const auto site=g.dragonSites[1][room];
            const bool open=mask&(1<<room);
            assert(area.reaches(site.nest)==open&&area.reaches(site.portal)==open);
            if(open)returnToSpawn(site.portal,spawn);
            const auto& gate=g.arena().seals[room];
            for(int j=0;j<gate.count;j++){
                const auto gap=gate.holes[j];
                const V center{gap.x,gap.z},axis=gap.vertical?V{1,0}:V{0,1};
                const V a=center+axis*1.5f,b=center-axis*1.5f;
                const bool other=gap.from<0||(mask&(1<<gap.from));
                assert(g.clear(a,b,g.MountedRadius)==(open&&other));
                if(open==other)continue;
                const int dest=open?gap.from:room;
                const V approach=area.reaches(a)?a:b;
                assert(area.reaches(approach)&&g.destination(room,j)==dest);
                g.party[0].p=approach;g.party[0].dir=(center-approach).unit();
                assert(g.aimedEntry()==-1&&g.nearby()==(dest==fissure?13:dest+1));
                const int price=g.arena().seals[dest].cost;
                g.buyDelay=0;g.mana=price-1;g.eventCount=0;
                g.interact();assert(g.opened==mask&&g.mana==price-1);
                ++g.mana;g.interact();
                assert(g.opened==(mask|(1<<dest))&&!g.mana&&!g.blessings);
                assert(g.eventCount==1&&g.events[0].type==Opened&&g.events[0].slot==dest+1);
                assert(g.clear(a,b,g.MountedRadius));
                possible[g.opened]=true;
                directions[room][j]|=open?2:1;
                g.opened=mask;g.rebuildMap();
            }
        }
    }
    assert(possible[all]&&possible[1<<rise]);
    for(int room=0;room<6;room++){
        if(room!=rise)assert(!possible[1<<room]);
        const auto& gate=g.arena().seals[room];
        for(int j=0;j<gate.count;j++){
            const int from=gate.holes[j].from;
            assert(directions[room][j]==(from<0||from==rise?1:3));
        }
    }
}

static void eruption(int round,int hz){
    g.start(0,1,913);g.configureParty(2,true,1,false);
    g.opened=all;g.rebuildMap();
    for(auto& e:g.dead)e={};
    g.living=0;
    auto& enemy=*g.addDead(vent+V{0,2},0);
    const V from=enemy.p;
    g.placeDragon(round,fissure);g.dragonPhase(3,.2f);
    g.damageDragon(1e6f,true);g.advanceDragon(2.11f);
    auto& d=g.dragon;
    assert(g.volcanoMovie()&&d.state==11&&g.hordeFleeing()==(round==4));
    g.party[0].p=vent;g.party[1].p=vent+V{0,-1};
    g.party[2].p=vent+V{-1,0};g.party[3].p=g.arena().chest;
    g.mountOwner=1;g.centaur.riding=true;
    for(int i=0;i<2;i++){
        auto& ps=g.player(i);
        ps.windup=ps.jumpHeight=ps.jumpVelocity=1;ps.target=MaxDead;ps.autoLocked=true;
    }
    int arrival=0,landed=0,wake=0;
    float peak=0;
    const int pending=g.pending;
    for(int t=0;t<7*hz&&g.volcanoMovie();t++){
        g.step(1.f/hz,{1,0},{1,0},0,0,true,true,true,true);
        for(int i=0;i<g.eventCount;i++){
            arrival+=g.events[i].type==MotherArrival;
            landed+=g.events[i].type==MotherLanded;
            wake+=g.events[i].type==DragonWake;
        }
        assert(!g.dragonTarget()&&g.mounted(1)&&g.pending==pending);
        assert((g.party[3].p-g.arena().chest).length()==0);
        for(int i=0;i<2;i++){
            const auto& ps=g.player(i);
            assert(!ps.windup&&!ps.jumpHeight&&!ps.jumpVelocity&&ps.target<0&&!ps.autoLocked);
        }
        if(round==3)assert((enemy.p-from).length()==0);
        if(d.state==12){
            assert(d.room==summit&&d.round==round+1&&(d.p-vent).length()<=(round==3?0.f:7.61f));
            if(d.elapsed==0)assert(d.height==-6*d.scale);
            peak=high(peak,d.height);
            for(const auto& a:g.party)assert((a.p-vent).length()>=9.49f&&g.clear(a.p,a.p,.41f));
        }
    }
    assert(arrival==1&&landed==1&&wake==1&&peak>2.5f*d.scale);
    assert(d.state==2&&std::abs(d.height)<.001f&&!g.volcanoMovie());
    if(round==4)assert(!g.fearedRoom(enemy.p));
    const V before=g.party[0].p;
    g.step(1.f/hz,{1,0},{1,0},0,-1,false,false,false,false);
    assert(g.party[0].p.x>before.x);
}
static void evacuation(){
    g.start(0,1,72);g.configureParty(2,true,1,false);
    for(auto& e:g.dead)e={};
    g.pending=g.living=0;
    g.centaur.riding=true;g.mountOwner=1;
    const V remote=g.arena().chest,downed=vent+V{1,1};
    g.party[2].p=remote;
    g.party[3].p=downed;g.party[3].hp=0;
    for(int mask:{southOnly,22,26,27,54,all}){
        g.opened=mask;g.rebuildMap();
        // Sweep the central floor in half-metre increments, including the
        // vent itself, all four corners, and the edges of open gateways.
        for(int x=-24;x<=24;x++)for(int z=-24;z<=24;z++){
            const V start=vent+V{.5f*x,.5f*z};
            if(g.dragonRegion(start)!=summit||!g.clear(start,start,.41f))continue;
            g.party[0].p=start;
            g.party[1].p=g.clear(start,start,g.MountedRadius)?start:vent;
            g.craterOpen=false;g.nextBoulder=0;for(auto& rock:g.boulders)rock={};
            g.party[2].p=remote;g.party[3].p=downed;
            g.placeDragon(4,summit);
            g.dragonPhase(11,2.15f);
            for(int frame=0;frame<180&&g.volcanoMovie();frame++)
                g.step(1.f/30,{},{0,1},0,-1,false,false,false,false);
            assert(g.dragon.round==5&&g.dragon.state==2);
            for(int i=0;i<2;i++){
                const V p=g.party[i].p;
                if(g.dragonRegion(p)==summit)std::fprintf(stderr,"stuck starting %.2f %.2f at %.2f %.2f mask %d rider %d\n",start.x,start.z,p.x,p.z,mask,i);
                assert(g.dragonRegion(p)!=summit&&g.accessible(p)&&g.clear(p,p,i?.63f:.40f));
                if(mask==southOnly)assert(g.dragonRegion(p)==rise);
            }
            assert((g.party[2].p-remote).length()==0&&(g.party[3].p-g.rimSafe(downed,.85f)).length()<.001f);
        }
    }
}
static void craterFight(int hz){
    g.start(0,1,2468);g.configureParty(2,false,1,false);
    g.opened=all;g.rebuildMap();
    const V death={-23,-8};
    g.placeDragon(4,1);g.dragon.p=death;g.dragonPhase(3,.2f);
    g.damageDragon(1e6,true);g.advanceDragon(2.11f);
    assert((g.dragon.p-death).length()==0&&g.hordeFleeing());
    g.advanceDragon(2.16f);assert(g.craterOpen&&!g.accessible(vent));
    g.advanceDragon(3.61f);
    assert(!g.hordeFleeing()&&g.accessible(g.dragon.p));
    for(auto dir:g.bearings){
        const V start=vent+dir*7;
        assert((g.travel(start,dir*-9.f)-vent).length()>g.craterRadius);
    }
    const V target={0,6};
    auto& hero=g.party[0];
    hero.p=target;g.party[1].p={-5,6};
    g.invulnerable=0;g.nextBoulder=10;
    // Defeating Big Mamma awards XP before the first boulder lands.
    const float before=hero.hp,allyBefore=g.party[1].hp;
    assert(before==hero.maxHp&&allyBefore==g.party[1].maxHp);
    g.boulders[0]={target,0,1,1.5f};
    for(int i=0;i<hz-1;i++)g.advanceEruption(1.f/hz);
    assert(hero.hp==before);
    for(int i=0;i<hz;i++)g.advanceEruption(1.f/hz);
    assert(hero.hp==before-22&&(hero.p-target).length()>2&&g.party[1].hp==allyBefore);
    assert(!g.boulders[0].flight);
    // Two successive close attacks use distinct tells, then a flanking pass.
    hero.p={2,5.6f};hero.shield=500;g.invulnerable=0;
    g.advanceDragon(1.7f);g.advanceDragon(.4f);
    assert(g.dragon.state==13);
    g.advanceDragon(.9f);g.invulnerable=0;g.advanceDragon(.45f);
    assert(g.dragon.state==14&&g.dragonTarget());
    const auto shield=hero.shield;
    g.advanceDragon(.6f);assert(hero.shield==shield);
    g.advanceDragon(.3f);assert(hero.shield<shield&&(hero.p-g.dragon.p).length()>4);
    g.advanceDragon(.5f);g.advanceDragon(.4f);
    assert(g.dragon.state==15);
    g.advanceDragon(g.dragon.duration*.5f);assert(g.dragon.height>5);
    g.advanceDragon(g.dragon.duration);
    assert(g.dragon.state==3&&g.dragon.height==0&&g.accessible(g.dragon.p));
    g.start(0,1,2468);assert(!g.craterOpen&&!g.boulders[0].flight);
}
int main(){
    for(int hz:{30,60,120})craterFight(hz);
    g.start(0,1,42);g.raisedTerrain=true;
    assert(g.terrainRise(vent)==6.f&&g.terrainRise({0,34})==0.f);
    g.opened=all;g.rebuildMap();
    for(auto& e:g.dead)e={};
    g.living=0;
    const V uphill={0,8},trail={0,29};
    const float slope=(g.terrainRise(uphill)-g.terrainRise(trail))/(trail.z-uphill.z);
    assert(g.addDead(uphill,0));
    assert(g.aim(trail,{0,-1},slope,false)==0);
    g.dead[0].p=trail;
    assert(g.aim(uphill,{0,1},-slope,false)==0);
    g.configureParty(2,true,1,true);
    assert(g.terrainRise(vent)==0.f);
    gates();
    evacuation();
    for(int round:{3,4})for(int hz:{30,60,120})eruption(round,hz);
    std::puts("Mount Pyre passed all gate routes, mounted clearance, co-op evacuation, both eruptions, falling rocks, crater collision, tail whip and flight at 30/60/120 Hz.");
}
