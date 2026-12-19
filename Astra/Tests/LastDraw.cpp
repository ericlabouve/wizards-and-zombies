// clang++ -std=c++17 -O2 Astra/Tests/LastDraw.cpp -o .web-build/last-draw && .web-build/last-draw
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Simulation.h"
#include "../Source/Astral/LastDrawSimulation.inl"
using D=FLastDraw;
static void course(int fps){
    const float dt=1.f/fps;
    D d;d.start(false,0,120,120,1.5f);
    D::Command input;
    auto advance=[&](float t){for(int i=0;i<int(t*fps);i++)d.step(dt,input);};
    advance(40);assert(d.stage==D::Ready);
    input.hold=true;d.step(dt,input);assert(d.stage==D::Hold);
    input.hold=false;d.step(dt,input);assert(d.stage==D::Miss&&d.miss==1);
    advance(2);input.hold=true;advance(5);assert(d.stage==D::Miss&&d.miss==2);
    input.hold=false;advance(2);input.hold=true;
    d.step(dt,input);advance(d.delay+.08f);input.hold=false;
    d.step(dt,input);assert(d.stage==D::Reward&&d.tokens==3);
    advance(3);input.press=true;d.step(dt,input);input.press=false;advance(10.2f);
    assert(d.stage==D::Miss&&d.rivalTaps==60);
    advance(2);input.press=true;d.step(dt,input);
    for(int i=1;i<=fps*10+1;i++){input.press=(i%(fps/7)==0);d.step(dt,input);}
    assert(d.stage==D::Reward&&d.tokens==6);input.press=false;advance(3);
    input.press=true;d.step(dt,input);input.press=false;advance(19.5f);
    assert(d.stage==D::Miss&&d.miss==4);advance(2);
    input.press=true;d.step(dt,input);input.press=false;
    while(d.stage==D::Inhale)d.step(dt,input);
    while(d.stage==D::Tunnel){
        input.move.x=(d.tunnel(float(d.age)+dt)-d.player.x)/(dt*7.2f);
        d.step(dt,input);
    }
    assert(d.stage==D::Reward&&d.tokens==9);
    input={};advance(9);assert(d.stage==D::DuelReady);
    input.hold=input.press=true;d.step(dt,input);assert(d.stage==D::Duel);
    input.press=false;advance(1.95f);input.hold=false;input.infuse=true;d.step(dt,input);
    assert(d.tokens==8&&d.charge==0&&d.spell==1);
    input={};advance(100);assert(d.stage==D::Fallen&&d.tokens==9);
    input.press=true;d.step(dt,input);input.press=false;
    assert(d.stage==D::Duel&&d.health==d.maximum&&d.tokens==9);
    d.shades[0].life=0;d.step(dt,input);assert(d.stage==D::Split);
    advance(4);assert(d.stage==D::Duel&&d.shades[1].life==1435);
    advance(7);assert(d.minions[2].hp&&d.minions[3].hp);
    for(auto& e:d.shades)e.life=0;
    d.step(dt,input);assert(d.stage==D::Gloves);advance(7);
    input.left=true;d.step(dt,input);input={};advance(127);
    assert(d.stage==D::BoxingMiss&&d.theirs==300);advance(2);
    input.left=input.right=true;
    for(int i=0;i<150;i++)d.step(dt,input);
    assert(d.stage==D::Knockout&&d.punches==300);input={};advance(13);
    assert(d.stage==D::Trail);
    for(int i=0;i<3;i++)for(int j=0;j<fps*3&&!(d.mask&(1<<i));j++){
        input.move=(D::traces[i]-d.player).unit();d.step(dt,input);
    }
    assert(d.stage==D::End&&d.mask==7);
    d.start(true,42,120,120,1.5f);advance(5);assert(d.stage==D::Trail&&d.mask==0);
}
// Play both phases using only legal inputs. Repeat with varying shot drift
// to detect unwinnable changes to the enemy health, cadence and spread.
static void fullDuel(int seed){
    D d;d.start(false,seed,120,120,1.5f);
    d.banked=6;d.draw=2;d.set(D::Duel);
    for(int n=0;n<60*120&&d.stage!=D::Gloves;n++){
        D::Command input;
        const float t=n/60.f;
        input.move={std::sin(t),std::cos(t*.91f)};
        float best=100;
        for(const auto& s:d.shades)if(s.life>0){
            const auto v=s.p-d.player;
            if(v.length()<best){input.aim=v.unit();best=v.length();}
        }
        input.hold=d.charge<.94f;
        input.infuse=true;
        d.step(1.f/60,input);
        assert(d.stage!=D::Fallen);
    }
    assert(d.stage==D::Gloves&&d.phase==2);
}
int main(){
    for(int seed=0;seed<30;seed++)fullDuel(seed);
    course(30);course(60);course(120);
    D d;d.start(false,113,120,120,1.5f);d.set(D::Duel);
    d.fire({0,-1},{0,-1},26,270,1);d.collide(d.bolts[0],.16f);
    assert(d.shades[0].life==3830);
    d.charge=1;d.wound(22);assert(d.health==76);
    d.hit=0;d.guard=1;d.wound(22);assert(d.health==76);
    puts("Last Draw: timings, losses, checkpoints, duel, split, boxing, trail and damage pass.");
}
