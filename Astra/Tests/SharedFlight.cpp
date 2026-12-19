// clang++ -std=c++17 -O2 Astra/Tests/SharedFlight.cpp -o /tmp/flight && /tmp/flight
#include <initializer_list>
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Stormflight.h"
#include "../Source/Astral/SharedFlight.inl"

using Race=Night::Stormflight;
using Lens=FSharedFlight;
static Race summit(int hero,int partner){
    Night::Simulation game;
    game.start(hero,3,113,true);
    game.configureParty(2,false,partner,true);
    for(int i=0;i<2;i++)game.restoreProgress(Night::totalXPForLevel(2),0,i);
    Race sky;
    sky.start(2,true,&game);
    assert(sky.count==2&&sky.players[0].wizard==hero&&sky.players[1].wizard==partner);
    assert(sky.stage==Race::Portal);
    sky.step(0,nullptr,true);
    assert(sky.stage==Race::Summit);
    sky.step(0,nullptr,true);
    assert(sky.stage==Race::Race);
    return sky;
}

// Match SkyLens' perspective. Account for camera pitch and banking without
// relying on a square viewport or requiring either rider to stay near centre.
static void visible(const Lens& lens,const Race::Rider& p,float aspect){
    const float heading=std::atan(lens.turn);
    const float pitch=std::atan(Lens::Drop*std::cos(heading));
    const float tangent=std::tan(Lens::Field*3.14159265f/360);
    for(float z:{p.y+.5f,p.y+3.15f}){
        const float y=p.x-lens.lateral+lens.range*lens.turn;
        const float depth=lens.range*std::cos(heading)+y*std::sin(heading);
        const float rise=z-lens.height-lens.range*(Lens::Drop+.06f);
        const float forward=depth*std::cos(pitch)-rise*std::sin(pitch);
        const float side=y*std::cos(heading)-lens.range*std::sin(heading);
        const float high=depth*std::sin(pitch)+rise*std::cos(pitch);
        assert(forward>0);
        assert(std::fabs(side)<tangent*forward);
        assert(std::fabs(high)*aspect<tangent*forward);
    }
}
static void edges(){
    Race sky=summit(0,2);
    auto& a=sky.players[0];
    auto& b=sky.players[1];
    for(float aspect:{4.f/3,1.6f,16.f/9,21.f/9,32.f/9}){
        for(float ax:{-9.4f,0.f,9.4f})for(float ay:{0.f,4.f,8.f})
        for(float bx:{-9.4f,0.f,9.4f})for(float by:{0.f,4.f,8.f}){
            a.x=ax;a.y=ay;b.x=bx;b.y=by;
            auto lens=Lens::frame(sky,aspect);
            visible(lens,a,aspect);visible(lens,b,aspect);
        }
    }
}
static void independent(){
    Race sky=summit(0,1);
    auto& a=sky.players[0];
    auto& b=sky.players[1];
    b.cycle(1);
    assert(a.equipped==2&&b.equipped==3);
    Race::Input input[2]{};
    input[0].x=-1;input[0].y=-1;input[0].guard=true;
    input[1].x=1;input[1].y=1;input[1].special=true;
    sky.step(.25f,input);
    assert(a.vx<0&&a.vy<0&&b.vx>0&&b.vy>0);
    assert(a.cooldown[1]>0&&!a.cooldown[3]&&b.cooldown[3]>0&&!b.cooldown[1]);
    Race::Object& bolt=sky.bolts[0];
    bolt.active=true;bolt.warning=1;bolt.aimX=b.x;bolt.aimY=b.y+1.5f;bolt.r=1.55f;
    assert(!Lens::danger(sky,0)&&Lens::danger(sky,1));
    bolt.warning=0;
    assert(Lens::danger(sky,1)); // Keep the alert until the bolt lands.
    bolt.active=false;
    assert(!Lens::danger(sky,1));
    a.x=-9.4f;b.x=9.4f;sky.target.x=0;
    assert(Lens::alignX(sky,0)==1&&Lens::alignX(sky,1)==-1);
    sky.target.y=5;a.y=0;b.y=7;
    assert(Lens::alignY(sky,0)==1&&!Lens::alignY(sky,1));
}
static void watchParty(){
    Race sky;
    for(int seats=2;seats<5;seats++){
        sky.start(seats,false);
        sky.step(0,nullptr,true);
        for(int mask=0;mask<(1<<seats);mask++){
            int count=0;float expected=0;
            for(int i=0;i<seats;i++){
                auto& p=sky.players[i];
                p.hp=(mask&(1<<i))?p.maxHp:0;
                p.speed=38.f+1.5f*i;
                if(p.hp>0){expected+=p.speed;count++;}
            }
            sky.target.penalty=5;
            const float progress=Lens::gain(sky);
            assert(std::fabs(progress-(count?expected/count+5-Race::ChaseSpeed:0.f))<.001f);
            for(int i=0;i<seats;i++){
                const auto seat=Lens::watch(sky,i);
                assert(seat>=0&&seat<seats);
                if(sky.players[i].hp>0||!count)assert(seat==i);
                else assert(sky.players[seat].hp>0);
                assert(seat==Lens::watch(sky,i));
            }
        }
    }
    sky.start(2,false);sky.step(0,nullptr,true);
    for(auto& c:sky.clouds)c={};
    auto& c=sky.clouds[0];const auto& p=sky.players[0];
    c.active=true;c.r=2.35f;c.x=p.x;c.y=p.y+1.5f;
    c.d=30;assert(!Lens::inCloudPath(sky,0));
    c.d=12;assert(Lens::inCloudPath(sky,0)&&!Lens::inCloudPath(sky,1));
    c.d=-2;assert(!Lens::inCloudPath(sky,0));
}
static void warning(){
    using A=Lens::Alert;
    Race sky=summit(0,1);
    for(auto& c:sky.clouds)c={};
    auto& a=sky.players[0];
    auto& b=sky.players[1];
    a.x=9.4f;b.x=-9.4f;
    a.y=b.y=4.f;
    a.speed=24;b.speed=56;sky.turn=0;
    auto& c=sky.clouds[0];
    c.active=true;c.d=32;c.r=2.8f;c.x=a.x;c.y=5.5f;
    assert(Lens::inCloudPath(sky,0));
    assert(Lens::warning(sky,0).cloud);
    assert(Lens::warning(sky,0).advice==A::Left);
    assert(Lens::warning(sky,1).advice==A::Quiet);
    c.x=b.x;
    assert(Lens::warning(sky,1).advice==A::Right);
    b.guard=1;
    assert(Lens::warning(sky,1).advice==A::Quiet);
    b.guard=0;c.active=false;
    a.x=0;
    for(int j=0;j<3;j++){
        auto& bolt=sky.bolts[j];
        bolt.active=true;bolt.fire=true;bolt.r=1.25f;
        bolt.d=22;bolt.warning=.85f;
        bolt.aimY=5.5f;bolt.aimX=(j-1)*3;
    }
    auto shot=Lens::warning(sky,0);
    assert(!shot.cloud&&shot.seconds>1.3f&&shot.seconds<1.35f);
    assert(shot.advice==A::Climb||shot.advice==A::Dive);
    for(auto& bolt:sky.bolts){bolt.d=1.4f;bolt.warning=0;}
    assert(Lens::warning(sky,0).advice==A::Guard);
    a.cooldown[1]=3;
    assert(Lens::warning(sky,0).advice!=A::Guard);
    a.hp=0;
    assert(Lens::warning(sky,0).advice==A::Quiet);
    // Filling both hazard pools to capacity never overflows the predictor.
    a.hp=100;
    for(auto& item:sky.bolts)item=sky.bolts[1];
    for(auto& item:sky.clouds){item=c;item.active=true;}
    assert(Lens::warning(sky,0).advice!=A::Quiet);
}
static void survivor(){
    Race sky=summit(2,3);
    auto& a=sky.players[0];auto& b=sky.players[1];
    a.x=-9.4f;a.y=0;b.x=9.4f;b.y=8;
    constexpr float aspect=16.f/9;
    Lens lens=Lens::frame(sky,aspect);
    const float before=lens.range;
    a.hp=0;
    auto desired=Lens::frame(sky,aspect);
    for(int i=0;i<120;i++){
        lens.follow(desired,1.f/60);
        visible(lens,b,aspect);
    }
    assert(lens.range<before&&lens.lateral>7);
    sky.gap=.01f;
    a.hp=0;
    b.speed=55;
    sky.step(1.f/30,nullptr);
    assert(sky.stage==Race::Aster&&a.hp>0&&b.hp>0);
    lens.follow(Lens::frame(sky,aspect),1.f/60);
    visible(lens,b,aspect);
}
static void campaign(int hero,int partner,float aspect,float dt){
    Race sky=summit(hero,partner);
    Lens lens;
    bool raced=false,battled=false,dragon=false;
    for(int frame=0;frame*dt<450&&sky.stage!=Race::Victory;++frame){
        assert(sky.stage!=Race::Lost&&sky.stage!=Race::Defeat);
        if(!sky.flying()){sky.step(dt,nullptr,true);continue;}
        raced|=sky.stage==Race::Race;battled|=sky.stage==Race::Aster;dragon|=sky.stage==Race::Dragon;
        Race::Input in[2]{};
        for(int i=0;i<2;i++){
            const auto& p=sky.players[i];
            in[i].x=Night::clamp((sky.target.x+(i?1.5f:-1.5f)-p.x)*.48f+sky.turn*.64f,-1,1);
            in[i].y=Night::clamp((sky.target.y-p.y)*.43f,-1,1);
            in[i].guard=Lens::danger(sky,i)&&p.guard==0&&p.cooldown[1]==0;
            in[i].cast=!in[i].guard;
            in[i].special=p.mana>60&&!in[i].guard;
        }
        const auto previous=sky.stage;
        sky.step(dt,in);
        lens.follow(Lens::frame(sky,aspect),dt);
        for(int i=0;i<2;i++){
            const auto& p=sky.players[i];
            visible(lens,p,aspect);
            if(previous==sky.stage&&p.hp>0)
                assert(p.locked==(!Lens::alignX(sky,i)&&!Lens::alignY(sky,i)));
        }
    }
    assert(raced&&battled&&dragon&&sky.stage==Race::Victory);
}
int main(){
    edges();independent();survivor();watchParty();warning();
    for(int i=0;i<4;++i)for(int j=0;j<4;++j)if(i!=j){
        campaign(i,j,1.6f,1.f/30);
        campaign(i,j,16.f/9,1.f/60);
        campaign(i,j,21.f/9,1.f/120);
    }
    std::puts("Shared Stormflight: camera extremes, independent controls, threats and locks, 36 campaigns passed");
}
