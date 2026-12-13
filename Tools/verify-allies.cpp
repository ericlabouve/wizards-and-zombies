#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
using namespace Night;

static Simulation g;
static constexpr float dt=1.f/60;
static void reset(int humans=1,bool fill=true){
    g.start(0,0,177);
    g.configureParty(humans,fill,1,false);
    for(auto& enemy:g.dead)enemy={};
    g.living=0;g.pending=1;g.spawn=1000;
    g.activeMap.count=0;
    for(int i=0;i<g.partySize();i++){
        auto& a=g.party[i];a.attack=0;a.boost=1;
    }
}

int main(){
    // Keep one CPU at each player's side even after the humans split up.
    reset(2);
    g.party[0].p={-12,0};g.party[1].p={12,0};
    g.party[2].p=g.party[3].p={0,0};
    for(int n=0;n<160;n++){g.allyAI(2,dt);g.allyAI(3,dt);}
    assert(g.party[2].p.x< -6&&g.party[3].p.x>6);
    g.party[0].hp=0;
    const float start=g.party[2].p.x;
    g.allyAI(2,dt);
    assert(g.party[2].p.x>start);

    // A walker reaching P2 is more urgent than an unengaged closer target.
    reset(2);
    g.party[0].p={-8,0};g.party[1].p={10,0};g.party[2].p={0,0};
    auto& distracted=*g.addDead({4,0},0);
    auto& attacking=*g.addDead({10,1},0);
    g.allyAI(2,dt);
    assert(attacking.hp<attacking.maxHp&&distracted.hp==distracted.maxHp);
    assert(g.party[2].attack<1.2f);
    // A wall must stop even a high-priority shot.
    g.activeMap.walls[g.activeMap.count++]={7,0,.5f,20,3};
    g.party[2].attack=0;
    g.allyAI(2,dt);
    assert(distracted.hp<distracted.maxHp);

    // A wounded CPU retreats under pressure while continuing to cast.
    reset();
    auto& caster=g.party[1];
    caster.p={0,0};caster.hp=30;
    g.party[0].p={3.6f,.45f};
    auto& brute=*g.addDead({0,-2.2f},2);
    g.allyAI(1,dt);
    assert(caster.casting>0&&caster.dir.z<-.9f);
    for(int n=0;n<34;n++)g.allyAI(1,dt);
    assert((caster.p-brute.p).length()>4&&brute.hp<brute.maxHp);

    // Move sideways out of an inhaling dragon's telegraphed breath.
    reset();
    g.dragon.p={0,-7};g.dragon.aim={0,1};g.dragon.state=4;g.dragon.breathLength=12;
    caster.p={0,0};g.party[0].p={3.6f,.45f};
    assert(g.inFire(caster.p));
    for(int n=0;n<60;n++)g.allyAI(1,dt);
    assert(!g.inFire(caster.p)&&g.dragon.hp<g.dragon.maxHp);

    reset(2,false);
    auto& target=*g.addDead({0,8},0);
    for(int i=0;i<4;i++)g.allyAI(i,dt);
    assert(target.hp==target.maxHp);
    std::puts("CPU escorts, triage, visibility, retreat, dragon evasion and disabled allies passed.");
}
