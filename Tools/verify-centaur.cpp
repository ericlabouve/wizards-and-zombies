#include "../Source/Nightward/Simulation.h"
#include <algorithm>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <queue>
#include <vector>

using namespace Night;

static bool close(V a,V b,float tolerance=.02f){return (a-b).length()<tolerance;}

// Half-metre grid in the playable bounds. An edge must accommodate the whole
// rider, including diagonal corners. This catches a home pinned behind scenery.
static std::vector<V> route(const Simulation& game,V from,V to,float radius){
    const int limit=int(game.mapLimit()),side=4*limit+1;
    using Cell=std::pair<int,int>;
    auto grid=[limit](V p){return Cell{int(std::round((p.x+limit)*2)),int(std::round((p.z+limit)*2))};};
    auto point=[limit](Cell c){return V{c.first*.5f-limit,c.second*.5f-limit};};
    auto index=[side](Cell c){return c.first+c.second*side;};
    const Cell start=grid(from),end=grid(to);
    std::vector<int> previous(side*side,-1);
    std::queue<Cell> pending;
    previous[index(start)]=index(start);pending.push(start);
    while(!pending.empty()&&previous[index(end)]<0){
        Cell c=pending.front();pending.pop();
        for(const auto offset:{Cell{1,0},{-1,0},{0,1},{0,-1},{1,1},{-1,1},{1,-1},{-1,-1}}){
            Cell n{c.first+offset.first,c.second+offset.second};
            if(n.first<0||n.second<0||n.first>=side||n.second>=side)continue;
            if(previous[index(n)]>=0||!game.clear(point(c),point(n),radius))continue;
            previous[index(n)]=index(c);pending.push(n);
        }
    }
    if(previous[index(end)]<0)return {};
    std::vector<V> path={to};
    for(int node=index(end);node!=index(start);node=previous[node])path.push_back(point({node%side,node/side}));
    std::reverse(path.begin(),path.end());
    return path;
}
static void walk(Simulation& game,const std::vector<V>& path){
    assert(!path.empty());
    for(V goal:path){
        int tries=0;
        while(!close(goal,game.party[0].p,.012f)){
            const V delta=goal-game.party[0].p;
            const float speed=game.centaur.riding?9.f:5.1f;
            game.step(std::min(.025f,delta.length()/speed),delta.unit(),{0,-1},-.1f,-1,false,false,false,false);
            assert(++tries<80);
        }
    }
}
static void use(Simulation& game){
    game.step(.02f,{},{0,-1},0,-1,false,true,false,false);
}
int main(){
    Simulation game{};
    for(int m=0;m<3;m++){
        game.start(m,m,256);
        for(auto& e:game.dead)e={};
        game.pending=game.living=0;game.pause=9000;
        const auto site=Simulation::CentaurSites[m];
        const V start=game.party[0].p;
        assert(!game.centaurVisible()&&!game.centaur.discovered&&!game.centaur.riding);
        assert(!game.accessible(site.home)&&route(game,start,site.home,.42f).empty());
        assert(close(site.home,game.centaurPosition()));
        if(m==1){
            // Basalt Rise is the route from spawn to the Sulfur Steps gate.
            const auto& rise=game.arena().seals[4];
            const auto opening=rise.holes[0];
            walk(game,route(game,start,{opening.x,opening.z+1.4f},.45f));
            assert(game.nearby()==5);
            game.mana=rise.cost;use(game);
            assert(game.opened==(1<<4)&&!game.centaurVisible());
        }
        const auto gate=game.arena().seals[site.region];
        const auto hole=gate.holes[0];
        V door={hole.x,hole.z},axis=hole.vertical?V{1,0}:V{0,1};
        V threshold=door+axis*1.4f;
        if(!game.accessible(threshold))threshold=door-axis*1.4f;
        walk(game,route(game,game.party[0].p,threshold,.45f));
        assert(game.nearby()==site.region+1&&!game.centaurVisible());
        game.mana=gate.cost;
        use(game);
        assert(game.centaurVisible()&&game.mana==0&&!game.centaur.discovered);
        walk(game,route(game,threshold,site.home,.68f));
        assert(game.nearby()==9);
        use(game);
        assert(game.centaur.riding&&game.centaur.discovered&&close(game.centaurPosition(),site.home)&&game.nearby()==10);
        assert(game.events[0].type==CentaurRide&&game.events[0].slot==1);
        use(game);assert(game.centaur.riding); // held/repeated action inside interaction debounce
        // Reach the central ward normally, through the gate and around its scenery.
        const auto outward=route(game,site.home,start,.70f),inward=route(game,start,site.home,.70f);
        for(int i=0;i<3;i++){walk(game,outward);walk(game,inward);}
        walk(game,outward);
        assert(close(game.centaurPosition(),start));
        auto together=[&](){
            for(int i=1;i<4;i++){
                if((game.party[i].p-start).length()>5.25f||!game.clear(start,game.party[i].p,.39f))return false;
            }
            return true;
        };
        int regroupTicks=0;
        while(!together()&&regroupTicks<160){
            game.step(.025f,{},{0,-1},0,-1,false,false,false,false);regroupTicks++;
        }
        assert(together());
        std::printf("%s: squad regrouped in %.2fs after seven mounted gate crossings.\n",arenas[m].name,regroupTicks*.025f);
        const V direction={1,0};
        game.step(.05f,direction,{0,-1},0,-1,false,false,false,false);
        assert(close(game.party[0].p,start+direction*.45f,.001f)&&close(game.centaur.dir,direction,.001f));
        assert(close(game.party[0].dir,{0,-1}));
        V pos=game.party[0].p;
        game.step(.05f,direction,{0,-1},0,-1,false,false,false,true);
        assert(close(game.party[0].p,pos+direction*.45f,.001f));
        pos=game.party[0].p;
        game.step(.05f,direction,{0,-1},0,-1,false,false,true,false);
        assert(close(game.party[0].p,pos+direction*.27f,.001f));
        const V parked=game.party[0].p;
        use(game);
        assert(!game.centaur.riding&&game.centaur.discovered&&close(game.centaurPosition(),parked));
        assert((game.party[0].p-parked).length()>.9f&&game.nearby()==9);
        assert(game.events[0].type==CentaurRide&&game.events[0].slot==0);
        for(int i=0;i<25;i++)game.step(.02f,{},{0,-1},0,-1,false,false,false,false);
        use(game);assert(game.centaur.riding&&close(game.party[0].p,parked));
        // Existing objects must retain interaction priority from the saddle.
        const V chest=game.arena().chest;
        walk(game,route(game,game.party[0].p,chest,.70f));
        assert(game.nearby()==0);game.mana=400;use(game);
        assert(game.centaur.riding&&(game.learned&896)!=0&&game.mana==0);
        bool found=false;
        for(int region=0;region<game.arena().roomCount&&!found;region++){
            const auto gateToTest=game.arena().seals[region];
            for(int j=0;j<gateToTest.count&&!found;j++){
                auto opening=gateToTest.holes[j];
                V d=opening.vertical?V{1.4f,0}:V{0,1.4f},center{opening.x,opening.z};
                for(V p:{center+d,center-d}){
                    if(!game.accessible(p))continue;
                    auto path=route(game,game.party[0].p,p,.70f);
                    if(path.empty())continue;
                    walk(game,path);
                    int id=game.nearby();
                    if(id!=13&&(id<=0||id>5))continue;
                    const int room=id==13?5:id-1;
                    while(game.buyDelay>0)game.step(.02f,{},{0,-1},0,-1,false,false,false,false);
                    // A mounted, hasted gallop, including a jump, must stop at a closed seal.
                    const V normal=(center-p).unit();
                    game.party[0].boost=1.8f;game.party[0].boostTime=4;
                    for(int k=0;k<45;k++)
                        game.step(.025f,normal,normal,0,-1,k==25,false,false,false);
                    assert((center-game.party[0].p).dot(normal)>.98f&&game.nearby()==id);
                    game.mana=game.arena().seals[room].cost;use(game);
                    assert(game.centaur.riding&&(game.opened&(1<<room))&&game.mana==0);
                    found=true;break;
                }
            }
        }
        assert(found);
        game.start(m,m,34);assert(!game.centaur.riding&&!game.centaur.discovered&&!game.centaurVisible());
        std::printf("%s: reached hidden %s mount and rode back through the paid gate.\n",arenas[m].name,gate.name);
    }
    game.start(0,0,42);game.opened=31;game.rebuildMap();
    game.party[0].p=game.centaur.parked;game.interact();assert(game.centaur.riding);
    const V player={0,9},direct={0,-1};
    game.party[0].p=player;
    for(auto& e:game.dead)e={};
    game.living=0;game.pending=0;game.pause=9000;
    for(auto& ally:game.party)ally.attack=30;
    // A pair of close zombies straddles the rider's feet and the eye line.
    // Each perspective must pick the one under the crosshair.
    for(const auto ray:{AimRay{{.45f,0},{0,-1},2.30f,-.18f},
                        AimRay{{1.10f,4.55f},V{-.0843f,-.9964f}.unit(),3.12f,-.23f}}){
        const float depth=(5.f+ray.offset.z)/-ray.dir.z;
        const V underReticle=player+ray.offset+ray.dir*depth;
        for(auto& e:game.dead)e={};
        game.living=0;game.addDead(player+direct*5,0);game.addDead(underReticle,0);
        assert(game.aim(player,direct,-.18f,true)==0);
        assert(game.aim(player,direct,-.18f,true,ray)==1);
        game.lock=game.windup=game.recovery=game.cooldown[0]=0;
        game.castMana=game.maxMana;
        const float before=game.dead[1].hp;
        game.step(.01f,{},direct,-.18f,0,false,false,true,false,ray);
        assert(game.target==1&&game.castStage()==1);
        for(int k=0;k<16;k++)game.step(.01f,{},direct,-.18f,-1,false,false,true,false,ray);
        assert(game.dead[1].hp<before&&game.dead[0].hp==game.dead[0].maxHp&&game.centaur.riding);
        game.centaur.riding=false;
        assert(game.aim(player,direct,-.18f,true,ray)==0);
        game.centaur.riding=true;
    }
    // Ground-directed spells use the same eye line even when no enemy is targeted.
    for(auto& e:game.dead)e={};
    game.living=0;game.restoreProgress(20000,896);
    game.party[0].p=player;game.lock=game.recovery=game.windup=0;
    AimRay ground={{.45f,0},direct,2.3f,-.46f};
    game.step(.01f,{},direct,-.43f,4,false,false,true,false,ground);
    for(int i=0;i<100&&!game.zones[0].life;i++)game.step(.01f,{},direct,-.43f,-1,false,false,true,false,ground);
    assert(game.zones[0].life>0&&close(game.zones[0].p,player+V{.45f,-5.f}));

    // Sable can cast Wraith Claw from the saddle without moving.
    game.start(3,0,304);game.opened=1<<2;game.rebuildMap();
    game.party[0].p=game.centaur.parked;use(game);assert(game.centaur.riding);
    game.party[0].p={0,-1.8f};
    game.step(.02f,{},direct,0,1,false,false,false,false);
    bool clawed=false;
    for(int i=0;i<80&&!clawed;i++){
        game.step(.02f,{},direct,0,-1,false,false,false,false);
        for(int j=0;j<game.eventCount;j++)if(game.events[j].type==Beam&&game.events[j].who==0&&game.events[j].slot==1)clawed=true;
    }
    assert(game.invulnerable>.5f);
    assert(clawed&&absVal(game.party[0].p.z+1.8f)<.01f&&game.centaur.riding);
    assert(close(game.centaurPosition(),game.party[0].p));
    // A parked guide behind a wall cannot be mounted through the masonry.
    game.centaur.riding=false;game.centaur.parked={6,-4.7f};game.party[0].p={6,-2.9f};
    assert((game.centaur.parked-game.party[0].p).length()<2.4f&&!game.clear(game.party[0].p,game.centaur.parked));
    assert(game.nearby()!=9);
    game.start(0,3,512);game.opened=31;game.rebuildMap();
    assert(!game.centaurVisible()&&!game.centaur.riding&&!game.centaur.discovered);
    for(const auto& site:Simulation::CentaurSites){
        game.party[0].p=site.home;assert(game.nearby()!=9&&game.nearby()!=10);
    }
}
