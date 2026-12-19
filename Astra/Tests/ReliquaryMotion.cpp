#include <cassert>
#include <cstdio>
#include <cmath>
#include <initializer_list>
#include "../../Source/Nightward/Simulation.h"
#include "../Source/Astral/ReliquaryMotion.inl"

using Motion=FReliquaryMotion;
static void exercise(int kind,int rate){
    Motion m;
    Night::V p={};
    float v=kind==3?3.15f:kind==4?1.05f:2.38f;
    float stride=kind==3?1.24f:kind==4?1.18f:1.39f;
    m.tick(kind,13,0,p,0,0,0);
    float dt=1.f/rate,last=0;
    int contacts=0;
    const int frames=rate*6;
    for(int i=1;i<=frames;i++){
        p.z-=v*dt;
        m.tick(kind,13,i*dt,p,0,1,0);
        const auto step=m.plant(0,stride,.14f);
        const auto diagonal=m.plant(.5f,stride,.14f);
        assert(step.up>=0&&step.up<=.14f);
        if(!step.up){
            if(!contacts&&i>rate)++contacts;
            if(i>rate&&last!=0)assert(std::fabs(last+p.z-step.offset)<.002f);
            last=-p.z+step.offset;
            if(diagonal.up>0)++contacts;
        }else last=0;
    }
    assert(contacts>rate);
    assert(m.pace>.94f&&m.drive>.94f);
    float recoil=0,spin=0;
    for(int j=1;j<rate*2;j++){
        const float t=j*dt;
        if(t<.2)p.z+=dt*5.3f;
        m.tick(kind,13,(frames+j)*dt,p,170,0,j<=3?.14f:0,t<.2f?1:0);
        recoil=Night::high(recoil,m.hit);spin=Night::high(spin,std::fabs(m.twist.x));
        assert(std::fabs(m.hit)<.3f&&std::fabs(m.tail.x)<32.f&&std::fabs(m.angle)<=1);
    }
    assert(recoil>.06f&&spin>1&&m.pace<.01f&&std::fabs(m.twist.x)<.1f);
    assert(std::fabs(m.yaw-170)<.05f&&std::fabs(m.hit)<.001f);
    const auto held=m.phase;
    m.tick(kind,13,m.last,p,-18,1,.14f);
    assert(m.phase==held);
    m.tick(kind,13,0,{21,7},0,0,0);
    assert(!m.pace&&!m.hit&&!m.twist.x);
}
int main(){
    for(int rate:{30,60,90,120}){
        exercise(1,rate);exercise(3,rate);exercise(4,rate);
    }
    assert(Motion::difference(-179,179)==2);
    std::puts("Reliquary motion: world-space contacts, knockback, turning inertia, spring decay, pause and reset passed");
}
