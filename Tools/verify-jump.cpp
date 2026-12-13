#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cmath>
#include <cstdio>

using namespace Night;

static Simulation game;

static bool tick(float dt, bool pressed, V move={}) {
    game.step(dt,move,{0,-1},-.12f,-1,pressed,false,false,false);
    for(int i=0;i<game.eventCount;i++)
        if(game.events[i].type==JumpTakeoff)return true;
    return false;
}

static void quietArena() {
    game.start(0,0,457);
    for(auto& enemy:game.dead)enemy={};
    game.living=0;
    game.spawn=100;
}

static void jumpAtRate(int framesPerSecond,bool mounted) {
    quietArena();
    if(mounted){
        game.opened=31;game.rebuildMap();game.party[0].p=game.centaur.parked;
        game.interact();assert(game.centaur.riding);
    }
    const V initial=game.party[0].p;
    const float dt=1.f/framesPerSecond;
    int takeoffs=0;
    float peak=0;
    for(int frame=0;frame<framesPerSecond*2;frame++){
        if(tick(dt,true))++takeoffs;
        peak=high(peak,game.jumpHeight);
        assert(game.jumpHeight>=0);
        assert((game.party[0].p-initial).length()<.001f);
        assert(game.invulnerable==0);
    }
    assert(takeoffs==1&&peak>.88f&&peak<.90f);
    assert(game.jumpHeight==0&&game.jumpVelocity==0);
    assert(!tick(dt,false)&&tick(dt,true));
    assert(!tick(dt,false)&&!tick(dt,true)); // Release and press again in midair.
    assert(game.jumpHeight>0);
    if(mounted)assert(game.nearby()!=10);
    game.wound(0,initial,10);
    assert(game.party[0].hp==90); // Damage still lands during a jump.
}

static void groundRing(bool airborne) {
    game.start(0,3,112);
    game.enterDungeon();
    game.chapter=5;
    game.dragon.p={0,9};game.party[0].p={0,12};
    game.dragon.aim={0,1};
    game.dragonPhase(5,1.35f);
    game.attackKind=1;game.mirrorRest=100;
    // At this distance the expanding band crosses between 0.42s and 0.74s.
    // Launch shortly before its leading edge reaches the player.
    for(int frame=0;frame<62;frame++)tick(1.f/60,airborne&&frame==19);
    assert((game.party[0].hp==game.party[0].maxHp)==airborne);
}

int main() {
    constexpr int rates[]={20,30,60,120};
    for(int rate:rates){
        jumpAtRate(rate,false);jumpAtRate(rate,true);
    }
    quietArena();
    const float from=game.party[0].p.x;
    for(int i=0;i<30;i++)tick(1.f/60,i==0,{1,0});
    assert(std::abs(game.party[0].p.x-from-.5f*5.1f)<.01f);
    groundRing(false);groundRing(true);
    std::puts("Jump arc, release/repress, mounted lift, ordinary travel speed, damage and timed shockwave clearance passed.");
}
