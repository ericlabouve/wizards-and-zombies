// Build with c++ -std=c++17 Tools/verify-program.cpp -o .web-build/verify-program
#include "../Web/bridge.cpp"
#include <cassert>
#include <cmath>
#include <cstdio>

using Op=Simulation::CreationStep;
static constexpr float dt=1.f/30;
static void reset(int map=0){
    beginRun(0,map,734);
    configureParty(1,0,0,0);
    game.restoreProgress(totalXPForLevel(19),0);
    for(auto& enemy:game.dead)enemy={};
    game.living=0;game.activeMap.count=0;
    game.party[0].p={-2.35f,0};game.party[0].dir={1,0};
}
static Actor& enemy(float x,float z){
    auto& e=game.dead[game.living++];
    e.p={x,z};e.hp=e.maxHp=100;
    return e;
}
static void one(int op,float strength=100,float radius=6){
    assert(beginCreation(0,38,12));
    assert(creationStep(0,op,1,strength,radius));
    invoke(0,38);
    game.tickCalls(dt);
}
static void manaCost(){
    reset();
    game.castMana=10;
    invoke(0,37);invoke(0,0);
    assert(game.castMana==10);
    assert(beginCreation(0,38,4.2f,0,0,20)&&creationStep(0,Op::Wait,1,1,1));
    invoke(0,38);
    assert(!game.calls[0].code&&!game.calls[0].cooldown&&game.castMana==10);
    game.castMana=20;
    invoke(0,38);
    assert(game.calls[0].code==38&&game.castMana==0);
    reset();
    game.castMana=19;
    invoke(0,1);
    assert(game.castMana==19&&!game.calls[0].code);
    invoke(0,3);
    assert(game.castMana==4&&game.calls[0].code==3);
}
static void validation(){
    reset();
    assert(!beginCreation(-1,38,4)&&!beginCreation(1,38,4));
    assert(!beginCreation(0,37,4)&&!beginCreation(0,118,4));
    assert(!beginCreation(0,38,NAN)&&!beginCreation(0,38,120.1f));
    assert(!creationStep(0,0,1,1,2));
    for(int i=0;i<5;i++){
        assert(beginCreation(0,38,4));
        assert(creationStep(0,Op::Dash,.1f,100,18));
        assert(!creationStep(0,i==0?24:0,i==1?.02f:1,i==2?INFINITY:20,i==3?NAN:i==4?.2f:3));
        invoke(0,38);
        assert(!game.calls[0].code);
    }
    assert(beginCreation(0,117,30));
    for(int i=0;i<16;i++)assert(creationStep(0,Op::Guard,8,0,.25f));
    assert(!creationStep(0,Op::Guard,1,0,1));
    invoke(0,117);assert(!game.calls[0].code);
}
static void movement(){
    reset();enemy(6,0);one(Op::Seek,100,7);
    assert(game.calls[0].position.x>0);
    reset();one(Op::Guard,100,1);assert(game.calls[0].position.x<0);
    reset();one(Op::Orbit);assert(game.calls[0].position.z>0);
    reset();one(Op::Wait);assert(game.calls[0].position.z>1.6f);
    reset();game.activeMap.walls[game.activeMap.count++]={-1.1f,.95f,.5f,.5f,2};
    one(Op::Wait);assert(game.calls[0].position.z<-1.6f);
    // A thin wall spans the path of the fastest legal dash.
    reset();game.activeMap.walls[game.activeMap.count++]={2,0,.01f,10,2};
    one(Op::Dash,100,18);
    for(int i=0;i<30;i++)game.tickCalls(dt);
    assert(game.calls[0].position.x>1&&game.calls[0].position.x<2);
}
static void effects(){
    reset();
    auto& near=enemy(2,0);auto& far=enemy(5,0);auto& behind=enemy(8,0);
    game.activeMap.walls[game.activeMap.count++]={7,0,.01f,10,2};
    one(Op::Chain,100,12);
    assert(near.hp<far.hp&&far.hp<100&&behind.hp==100);
    reset();enemy(1,1);enemy(1,2);one(Op::StrikeTarget);
    assert(near.hp<100&&far.hp==100);
    reset();enemy(1,1);enemy(1,2);one(Op::Burst);
    assert(near.hp<100&&far.hp<100);
    reset();enemy(1,0);one(Op::Frost);assert(near.stun>0);
    reset();enemy(4,0);one(Op::Pull);assert(near.p.x>0&&near.p.x<1);
    reset();enemy(4,0);one(Op::Push);assert(near.p.x>4);
    reset();enemy(1,0);one(Op::MarkTarget);assert(near.amp>1&&near.hex>0);
    reset();enemy(14,0);enemy(15,0);one(Op::Rain,75,3);
    assert(near.hp<100&&far.hp<100&&game.creations[0].target.x==14);
    reset(2);
    for(auto& tree:game.trees){tree.p={1,0};tree.hp=100;tree.warned=true;}
    game.trees[1].hostile=true;game.dragon.p={2,0};game.dragon.hp=100;
    one(Op::Burst);assert(game.trees[0].hp==100&&game.trees[1].hp<100&&game.dragon.hp==100);
    reset();game.dragon.state=3;game.dragon.hp=100;game.dragon.p={2,0};
    one(Op::StrikeTarget);assert(game.dragon.hp<100);
}
static void timedNova(){
    for(int scenario=0;scenario<3;++scenario)for(int repeats=0;repeats<2;++repeats){
        reset();
        const bool walks=scenario==1,hasEarlierEffect=scenario==2;
        auto& near=enemy(walks?11:1,1);
        auto& far=enemy(24,2);
        assert(beginCreation(0,38,repeats?9.f:3.8f));
        if(walks){
            assert(creationStep(0,Op::Wait,.5f,0,1));
            assert(creationStep(0,Op::Dash,1.15f,0,4.6f));
            assert(creationStep(0,Op::Wait,1.35f,0,1));
        }else if(hasEarlierEffect){
            assert(creationStep(0,Op::Shield,1,100,6));
            assert(creationStep(0,Op::Wait,2,0,1));
        }else assert(creationStep(0,Op::Wait,3,0,1));
        assert(creationStep(0,Op::Burst,.8f,100,8));
        invoke(0,38);
        for(int i=0;i<89;i++)game.tickCalls(dt);
        assert(near.hp==100&&far.hp==100);
        for(int i=0;i<2;i++)game.tickCalls(dt);
        assert(near.hp==((repeats||hasEarlierEffect)?68:4)&&far.hp==100);
        for(int i=0;i<28;i++)game.tickCalls(dt);
        assert(near.hp==((repeats||hasEarlierEffect)?68:4)&&far.hp==100);
    }
}
static void timeline(){
    reset();game.party[0].hp=30;
    assert(beginCreation(0,40,1));
    assert(creationStep(0,Op::Heal,.2f,100,4));
    assert(creationStep(0,Op::Shield,.2f,100,4));
    invoke(0,40);
    game.tickCalls(dt);const float healed=game.party[0].hp;
    assert(healed>30&&game.calls[0].flash>0);
    // A second cast with the same ID must leave the first program running.
    assert(beginCreation(0,40,3));
    assert(creationStep(0,Op::Dash,.5f,100,10));
    invoke(0,40);
    assert(game.calls[4].code==40&&game.calls[0].code==40);
    for(int i=0;i<5;i++)game.tickCalls(dt);
    assert(game.party[0].hp==healed&&game.party[0].shield==0);
    game.tickCalls(dt);assert(game.party[0].shield>0);
    for(int i=0;i<6;i++)game.tickCalls(dt);
    assert(game.party[0].hp>healed);
    for(int i=0;i<20;i++)game.tickCalls(dt);
    assert(!game.calls[4].code&&game.calls[0].code==40&&!game.calls[0].cooldown);
    // An effect scheduled inside the final simulation tick still fires.
    reset();game.party[0].hp=30;
    assert(beginCreation(0,38,1));
    assert(creationStep(0,Op::Wait,.98f,0,1));
    assert(creationStep(0,Op::Heal,.2f,100,4));
    invoke(0,38);
    for(int i=0;i<30;i++)game.tickCalls(dt);
    assert(game.party[0].hp>30&&!game.calls[0].code);
}
static void guardian(){
    reset();
    auto& hero=game.party[0];
    assert(!beginCreation(0,38,5,1,3001));
    assert(beginCreation(0,38,5,1,100)&&creationStep(0,Op::Guard,1,80,1));
    invoke(0,38);
    game.wound(0,{1,0},65,true);
    assert(hero.hp==hero.maxHp&&game.creations[0].hp==35);
    hero.p={-10,0};
    game.wound(0,{1,0},10,true);
    assert(hero.hp==hero.maxHp-10&&game.creations[0].hp==35);
    hero.p={-2.35f,0};
    game.wound(0,{1,0},40);
    assert(hero.hp==hero.maxHp-15&&!game.calls[0].code);
}
static void eruptionAndWard(){
    reset();
    auto& ally=game.party[0];
    auto& target=enemy(.5f,0);
    target.hp=target.maxHp=10000;
    game.castMana=100;
    assert(beginCreation(0,38,120,101,0,50)&&creationStep(0,Op::Barrier,1,100,8));
    invoke(0,38);
    assert(game.castMana==50);
    game.wound(0,{0,0},1000);
    assert(ally.hp==ally.maxHp);
    assert(beginCreation(0,38,120,102,0,50)&&creationStep(0,Op::Burst,.5f,100,16));
    invoke(0,38);
    assert(game.castMana==0);
    assert(beginCreation(0,39,1)&&creationStep(0,Op::Wait,1,0,1));
    invoke(0,39);
    assert(game.calls[0].code==38&&game.calls[4].code==38&&!game.calls[5].code);
    ally.p={-1,0};
    game.tickCalls(dt);
    assert(target.p.x>.5f&&target.hp==9968&&game.calls[4].position.x==-1);
    const float* view=snapshot();
    assert(view[8192]==1&&view[8202]==101&&view[3564]==102);
    for(int i=1;i<3599;i++)game.tickCalls(dt);
    game.wound(0,{0,0},1000,true);
    assert(ally.hp==ally.maxHp&&game.calls[0].code&&game.calls[4].code);
    game.tickCalls(dt);
    assert(!game.calls[0].code&&!game.calls[4].code);
    assert(target.hp==10000-240*32);
    game.wound(0,{0,0},10);
    assert(ally.hp==ally.maxHp-10);
}
static void views(){
    reset();onlineParty(4,0,1,2,3,2);
    for(int i=0;i<4;i++){
        game.restoreProgress(totalXPForLevel(3),0,i);
        assert(beginCreation(i,41+i,15,0,0,20));
        assert(creationStep(i,Op::Wait,1,10+i,2));
        const float before=game.player(i).castMana;
        invoke(i,41+i);
        assert(game.player(i).castMana==before-20);
    }
    const float* d=onlineTick(dt);
    for(int i=0;i<4;i++){
        const int actor=i==0?2:i==2?0:i;
        const int p=3540+6*i;
        assert(d[3500+10*i]==41+actor);
        assert(d[p]==Op::Wait&&d[p+1]>0&&d[p+4]==10+actor&&d[p+5]==2);
    }
}
int main(){
    manaCost();validation();movement();effects();timeline();timedNova();guardian();eruptionAndWard();views();
    std::puts("Creation validation, base commands, gate collision, targeting, expiry and four-seat view mapping passed.");
}
