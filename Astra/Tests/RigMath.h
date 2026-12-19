#pragma once
// Exercise the shipping IK against the exported pivots without a renderer.
// Small stand-ins below reproduce the Unreal rotation conventions in metres.
#include "../../Source/Nightward/Simulation.h"
#include <algorithm>
#include <cassert>
#include <cmath>
#include <cstdio>
constexpr float PI=3.14159265359f;
struct FMath {
    static float Exp(float x){return std::exp(x);}
    static float FindDeltaAngleDegrees(float a,float b){return std::remainder(b-a,360.f);}
    static float Square(float x){return x*x;}
    static float Fmod(float x,float y){return std::fmod(x,y);}
    static float SmoothStep(float a,float b,float v){
        const float t=Clamp((v-a)/(b-a),0.f,1.f);
        return t*t*(3-2*t);
    }
    static float Sin(float a){return std::sin(a);}
    static float Cos(float a){return std::cos(a);}
    static float Acos(float a){return std::acos(a);}
    static float Abs(float a){return std::abs(a);}
    static float Sqrt(float a){return std::sqrt(a);}
    static float Frac(float a){return a-std::trunc(a);}
    static float Min(float a,float b){return std::min(a,b);}
    static float Max(float a,float b){return std::max(a,b);}
    static float Atan2(float y,float x){return std::atan2(y,x);}
    static float RadiansToDegrees(float x){return x*180.f/PI;}
    static float Clamp(float x,float a,float b){return std::clamp(x,a,b);}
};
struct FVector {
    double X,Y,Z;
    FVector(double x=0,double y=0,double z=0):X(x),Y(y),Z(z){}
    double Dot(FVector p)const{return X*p.X+Y*p.Y+Z*p.Z;}
    double Size()const{return std::sqrt(Dot(*this));}
    static const FVector ZeroVector;
    FVector operator+(FVector p)const{return {X+p.X,Y+p.Y,Z+p.Z};}
    FVector operator-(FVector p)const{return {X-p.X,Y-p.Y,Z-p.Z};}
    FVector operator*(double s)const{return {X*s,Y*s,Z*s};}
};
inline const FVector FVector::ZeroVector{};
using FVector2D=FVector;
struct FQuat {
    FVector x{1,0,0},y{0,1,0},z{0,0,1};
    FVector GetForwardVector()const{return x;}
    FVector UnrotateVector(FVector p)const{return {p.Dot(x),p.Dot(y),p.Dot(z)};}
    FVector RotateVector(FVector p)const{return x*p.X+y*p.Y+z*p.Z;}
    FQuat operator*(const FQuat& other)const{
        return {RotateVector(other.x),RotateVector(other.y),RotateVector(other.z)};
    }
};
inline FQuat Rotary(double pitch,double yaw=0,double roll=0){
    const double p=pitch*PI/180,y=yaw*PI/180,r=roll*PI/180;
    const FQuat turn{{cos(y),sin(y),0},{-sin(y),cos(y),0},{0,0,1}};
    const FQuat tilt{{cos(p),0,sin(p)},{0,1,0},{-sin(p),0,cos(p)}};
    const FQuat bank{{1,0,0},{0,cos(r),-sin(r)},{0,sin(r),cos(r)}};
    return turn*tilt*bank;
}
