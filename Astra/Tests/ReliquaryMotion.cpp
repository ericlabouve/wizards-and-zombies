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
#include "../Source/Astral/ReliquaryRipples.inl"
static void exerciseContact(int rate){
    FReliquaryRipples r;
    for(auto span:r.brook)assert(r.weight(span.p,-1)>.99f);
    assert(r.weight({1,-3},-1)==0);
    for(int j=0;j<8;j++){
        const auto& patch=r.hollows[j];
        assert(r.weight(patch.p,j)>.99f&&r.weight(patch.p+patch.axis,j)==0);
        const auto contact=patch.p;
        r.tick(j,0,contact,false,false);
        for(int i=1;i<=rate;i++)r.tick(j,float(i)/rate,contact+Night::V{1.04f*i/rate,0},false,false);
        assert(r.cursor==2*j+1&&r.wakes[2*j].patch==j);
        r.tick(j,1.05f,contact,true,false);
        r.tick(j,1.10f,contact,true,false);
        assert(r.cursor==2*j+1);
        r.tick(j,1.16f,contact,false,false);
        assert(r.cursor==2*j+2&&r.wakes[2*j+1].amount>1.f);
        r.tick(j,1.16f,contact,false,false);
        r.tick(j,.14f,contact+Night::V{1.23f,0},false,false);
        assert(r.cursor==2*j+2);
    }
}
static void exerciseWind(int rate){
    Motion m;
    for(int i=0;i<3*rate;i++){
        const float t=float(i)/rate;
        m.tick(2,0,t,{0,0},t>.55f?130:0,0,0,0,1,0);
        assert(m.hair[0].drag.x>=-11.f&&m.hair[1].drag.x>=-11.f);
        if(i==rate)assert(m.hair[1].shear.x>m.hair[0].shear.x);
    }
    assert(std::fabs(m.hair[1].drag.x+7)<.01f);
    m.tick(1,0,3,{0,0},0,0,0);
    assert(!m.hair[0].drag.x&&!m.hair[1].shear.x);
}
int main(){
    for(int rate:{30,60,90,120}){
        exerciseWind(rate);exerciseContact(rate);exercise(1,rate);exercise(3,rate);exercise(4,rate);
    }
    assert(Motion::difference(-179,179)==2);
    std::puts("Reliquary motion: water and world-space contacts, knockback, turning inertia, spring decay, pause and reset passed");
}
