// clang++ -std=c++17 -O2 Astra/Tests/CouchFrame.cpp -o .web-build/couch-frame && .web-build/couch-frame
#include "../../Source/Nightward/Simulation.h"
#include "../Source/Astral/CouchFrame.inl"
#include <cassert>
#include <initializer_list>
#include <cmath>
#include <cstdio>
using Night::V;
using Subject=FCouchFrame::Subject;

static float hill(V p){
    const float u=Night::clamp(((p-Night::Simulation::ventCenter).length()-9.f)/26.f,0.f,1.f);
    return 6.f*(1.f-u*u*(3.f-2.f*u));
}

static int poses=0,probes=0;
static float miss=0;
static void verify(const FCouchFrame& cam,const Subject& actor,float tx,float ty){
    // Calculate an independent view projection from actual pitch. Every
    // corner of the expanded wizard must still fit the unobscured region.
    const float angle=FCouchFrame::Pitch*3.14159265f/180.f;
    const float up=std::sin(angle),front=std::cos(angle);
    const V eye={cam.At.x,cam.At.z+front*cam.Range};
    const float h=cam.Floor+up*cam.Range;
    for(float z:{-1.12f,1.12f})for(float x:{-1.12f,1.12f})for(float height:{actor.Feet,actor.Top}){
        const V target=actor.Point+V{x,z};
        const float forward=eye.z-target.z,side=target.x-eye.x;
        const float y=height-h;
        const float depth=forward*front-y*up;
        const float u=side/(tx*depth);
        const float v=(forward*up+y*front)/(ty*depth);
        assert(depth>0);
        assert(std::abs(u)<=FCouchFrame::SafeX+.00001f);
        assert(std::abs(v)<=FCouchFrame::SafeY+.00001f);
        ++poses;
    }
    // Re-derive a cursor ray from the character's projected ground point.
    const float y=actor.Feet-h,forward=eye.z-actor.Point.z;
    const float depth=forward*front-y*up;
    const float px=(actor.Point.x-eye.x)/(tx*depth);
    const float py=(forward*up+y*front)/(ty*depth);
    const V ray={px*tx,-front-py*ty*up};
    V at{};
    assert(FCouchFrame::Ground(eye,h,ray,-up+py*ty*front,at,hill));
    const float error=(at-actor.Point).length();
    miss=Night::high(miss,error);
    assert(error<.001f);
    ++probes;
}
int main(){
    for(float ratio:{9.f/16,1.f,4.f/3,16.f/10,16.f/9,21.f/9,32.f/9}){
        const float tx=std::tan(FCouchFrame::FieldOfView(ratio)*3.14159265f/360.f);
        const float ty=tx/ratio;
        FCouchFrame frame;
        for(int i=0;i<6400;i++){
            const float t=i*.017f;
            const float length=i<20?0.f:36.f;
            const V a{length*std::sin(t),length*std::cos(t*1.3f)};
            V b{-length*std::sin(t*.83f),-length*std::cos(t*1.62f)};
            if(i%77==0)b={36,-36}; // mirror portal
            const float lift=i%230<100?8.f:0.f; // one wizard flying
            Subject pair[]={{a,hill(a),hill(a)+2.63f+lift,lift},
                            {b,hill(b),hill(b)+5.1f,0.f}};
            const int alive=i%400<272?2:1;
            frame.Follow(pair,alive,tx,ty,.115f,.039f,i==0);
            for(int n=0;n<alive;n++)verify(frame,pair[n],tx,ty);
        }
        Subject party[]={{{-36,-36},0,2.63f,0},{{36,36},0,2.63f,0}};
        frame.Follow(party,2,tx,ty,.115f,.039f,true);
        const float wide=frame.Range;
        for(int i=0;i<250;i++)frame.Follow(party+1,1,tx,ty,.115f,.039f,false);
        assert(frame.Range<wide*.7f);
        assert((frame.At-party[1].Point).length()<.001f);
        V bad{};
        assert(!FCouchFrame::Ground(frame.At,19,{1,0},0,bad,hill));
    }
    std::printf("Shared camera framed %d padded corners, %d terrain rays, worst hit error %.4f m\n",
                poses,probes,miss);
}
