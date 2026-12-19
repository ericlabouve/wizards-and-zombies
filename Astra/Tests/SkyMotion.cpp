// clang++ -std=c++17 -O2 Astra/Tests/SkyMotion.cpp -o /tmp/sky-motion && /tmp/sky-motion
#include <cassert>
#include <cmath>
#include <cstdio>
#include <initializer_list>
#include "../../Source/Nightward/Stormflight.h"
#include "../Source/Astral/SkyMotion.inl"

using Motion=FStormMotion;
using Course=Night::Stormflight;

static void compare(const Course& race,int rider,bool reduced){
    const Course copy=race;
    const auto pose=Motion::sample(race,rider,reduced);
    const auto twin=Motion::sample(copy,rider,reduced);
    assert(pose.phase==twin.phase&&pose.stride==twin.stride&&pose.stagger==twin.stagger);
    assert(std::fabs(pose.pitch)<20&&std::fabs(pose.roll)<34);
    assert(std::fabs(pose.yaw)<20&&std::fabs(pose.lift)<.17f);
    assert(pose.wind>=0&&pose.wind<=1&&pose.pressure>=0&&pose.pressure<=1);
    assert(pose.surge>=0&&pose.surge<=1&&std::fabs(pose.stagger)<3.37f);
    for(float side:{-1.f,1.f})for(float tuck:{0.f,.5f,1.f}){
        const auto wing=Motion::wing(pose.phase,side,pose.wind,race.players[rider].bank,tuck,pose.surge,reduced);
        assert(std::isfinite(wing.tilt)&&std::isfinite(wing.wrist)&&std::isfinite(wing.fan));
        assert(std::fabs(wing.tilt)<55&&std::fabs(wing.wrist)<20&&std::fabs(wing.fan)<32);
        assert(std::fabs(wing.pitch)<15&&std::fabs(wing.sweep)<130);
        assert(std::fabs(wing.feather)<13);
    }
}
static void overlaps(){
    Course sky;
    for(int n=1;n<=4;n++){
        sky.start(n,false);
        sky.step(0,nullptr,true);
        for(int i=0;i<n;i++){
            sky.players[i].x=sky.players[i].y=0;
        }
        float before=-100,balance=0;
        for(int i=0;i<n;i++){
            const auto pose=Motion::sample(sky,i,false);
            assert(pose.stagger-before>2.23f);
            balance+=pose.stagger;
            before=pose.stagger;
        }
        assert(std::fabs(balance)<.0001f);
        if(n>1){
            sky.players[0].hp=0;
            const auto spectator=Motion::sample(sky,0,false);
            assert(spectator.stagger==0);
            sky.players[1].x=9;
            assert(Motion::sample(sky,1,false).stagger==0);
        }
    }
}
static void transitions(){
    Course sky;
    sky.start(4,true);
    const float dt=1.f/120;
    for(int i=0;i<4;i++){
        float before=0;
        sky.stage=Course::Portal;
        for(int frame=0;frame<=530;frame++){
            sky.age=frame*dt;
            const auto pose=Motion::board(sky,i);
            assert(pose.seated==0&&pose.forward>=before);
            assert(pose.bob>=0&&pose.bob<.06f);
            if(sky.age-i*.113f>1.67f&&sky.age-i*.113f<1.85f)assert(pose.cast>.95f);
            before=pose.forward;
        }
        assert(before>4.2f);
        sky.stage=Course::Summit;
        before=0;
        for(int frame=0;frame<=1200;frame++){
            sky.age=frame*dt;
            const auto pose=Motion::board(sky,i);
            assert(pose.seated>=before&&pose.seated<=1);
            assert(pose.bob>=-.001f&&pose.bob<.28f);
            if(frame>940)assert(pose.seated==1&&pose.forward==0&&pose.across==0);
            before=pose.seated;
        }
        sky.age=10.f;
        const auto summit=Motion::sample(sky,i,false);
        sky.stage=Course::Race;sky.age=0;
        auto racing=Motion::sample(sky,i,false);
        assert(summit.phase==racing.phase&&summit.stride==racing.stride);
        sky.stage=Course::Summon;sky.age=4.5f;
        const auto summoning=Motion::sample(sky,i,false);
        sky.stage=Course::Dragon;sky.age=0;
        const auto battle=Motion::sample(sky,i,false);
        assert(summoning.phase==battle.phase&&summoning.lift==battle.lift);
    }
}
static void light(){
    Course sky;
    sky.start(4,false);
    float previous=Motion::weather(sky);
    assert(previous==0);
    sky.stage=Course::Race;
    for(int i=0;i<=530;i++){
        sky.gap=Course::StartingGap-i;
        float now=Motion::weather(sky);
        assert(now>=previous&&now<.75f);
        previous=now;
    }
    sky.stage=Course::Aster;
    assert(previous==Motion::weather(sky));
    sky.stage=Course::Summon;
    for(int frame=0;frame<=540;frame++){
        sky.age=frame/120.f;
        const float now=Motion::weather(sky);
        assert(now>=previous&&now<=1);
        previous=now;
    }
    assert(previous==1);
    sky.stage=Course::Dragon;
    assert(previous==Motion::weather(sky));
    sky.stage=Course::Crash;
    for(int frame=0;frame<=1080;frame++){
        sky.age=frame/120.f;
        const float now=Motion::weather(sky);
        assert(now<=previous&&now>=0);
        previous=now;
    }
    assert(previous==0);
}
static void summon(){
    auto prev=Motion::call(0);
    for(int frame=0;frame<=540;frame++){
        const float t=frame/120.f;
        const auto v=Motion::call(t);
        assert(v.open>=0&&v.open<=1&&v.cast>=0&&v.cast<=1);
        assert(v.pass>=prev.pass&&v.reach>=prev.reach&&v.depart>=prev.depart);
        if(t<1.25f)assert(!v.reach);
        if(v.reach>.25f&&v.pass<.36f)assert(v.open>.95f);
        if(v.roar>.9f)assert(v.reach==1);
        if(frame==360)assert(v.roar==1&&v.cast==0);
        prev=v;
    }
    assert(prev.open==0&&prev.reach==1&&prev.depart==1&&prev.roar==0);
}
static int flight(int hz){
    Course sky;
    sky.start(4,true);
    Course::Input keys[4]{};
    int poses=0;
    bool charging=false,boost=false;
    const float dt=1.f/hz;
    for(int k=0;k<47*hz;k++){
        for(int index=0;index<4;index++){
            auto& key=keys[index];
            key.x=Night::clamp(sky.turn*2,-1,1);
            key.y=std::sin(.053f*k+index*2);
            key.drift=k%(3*hz)<hz*2;
            key.cast=key.guard=true;
        }
        sky.step(dt,keys);
        for(int index=0;index<4;index++){
            const auto pose=Motion::sample(sky,index,false);
            const auto mild=Motion::sample(sky,index,true);
            compare(sky,index,true);compare(sky,index,false);
            assert(std::fabs(mild.pitch)<=std::fabs(pose.pitch)&&std::fabs(mild.roll)<=std::fabs(pose.roll));
            charging|=pose.pressure>.1f;
            boost|=pose.surge>.1f;
            poses++;
        }
    }
    assert(charging&&boost);
    return poses;
}
int main(){
    overlaps();transitions();summon();light();
    int count=0;
    for(int hz:{15,30,60,90,120})count+=flight(hz);
    std::printf("Stormflight: %d rider poses with synchronized wing beats, four-seat overlap, charging and boost passed.\n",count);
}
