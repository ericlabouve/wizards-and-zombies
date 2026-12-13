#pragma once
#include "Simulation.h"

namespace Night {
// Per-hand translation in artwork-height units and counterclockwise wrist roll.
struct HandPose { float x,y,roll; };
struct HandStroke { HandPose gather,release; };
inline HandPose blendHand(HandPose a,HandPose b,float t) {
    t=clamp(t,0,1);t=t*t*(3-2*t);
    return {a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.roll+(b.roll-a.roll)*t};
}
inline HandPose gripGesture(const Simulation& game,int side,int who=0) {
    const auto& ps=game.player(who);
    if(!ps.castStage())return {};
    const Kind kind=game.spell(ps.gestureSlot,who).kind;
    // Each pair describes the focus hand and the wand hand.
    static constexpr HandStroke strokes[][2]={
        {{{.044f,.045f,-.10f},{.013f,.013f,.06f}},{{.06f,-.048f,-.22f},{-.105f,.105f,.18f}}},
        {{{.105f,.100f,-.18f},{.145f,.145f,-.30f}},{{-.055f,.095f,.30f},{.006f,.114f,-.14f}}},
        {{{.085f,.075f,-.19f},{-.028f,.065f,.18f}},{{-.115f,.089f,.35f},{.071f,.087f,-.37f}}},
        {{{.104f,.08f,-.18f},{.055f,.14f,.21f}},{{.03f,.17f,-.32f},{-.12f,-.025f,.34f}}},
        {{{.04f,.125f,.24f},{.135f,.081f,-.31f}},{{-.112f,.10f,.36f},{-.017f,.045f,-.19f}}},
        {{{.117f,.048f,-.30f},{-.07f,.024f,.22f}},{{-.147f,.074f,.39f},{.065f,.018f,-.26f}}}
    };
    int family=0;
    switch(kind){
    case ward:case heal:case sanctuary:case haste:family=1;break;
    case cone:case repel:case nova:family=2;break;
    case meteor:case storm:family=3;break;
    case freeze:case vortex:case curse:family=4;break;
    case sentry:family=5;break;
    default:break;
    }
    // A descending plant, a two-handed summons and a cross-body cut have
    // different leads even when their combat rules share an area type.
    const int signature=10*game.party[who].type+ps.gestureSlot;
    switch(signature){
    case 9:case 38: family=1;break;
    case 12:case 17: family=0;break;
    case 16:case 19:case 29:case 37: family=4;break;
    case 31:case 39: family=5;break;
    default:break;
    }
    const HandStroke& stroke=strokes[family][side];
    const float phase=ps.castPhase();
    HandPose result;
    if(ps.castStage()==1){
        const float turn=side?.71f:.60f;
        result=phase<turn?blendHand({},stroke.gather,phase/turn):
            blendHand(stroke.gather,stroke.release,(phase-turn)/(1-turn));
    }else{
        const HandPose follow={stroke.release.x*1.13f,stroke.release.y*1.10f,stroke.release.roll*1.23f};
        const float turn=side?.18f:.26f;
        result=phase<turn?blendHand(stroke.release,follow,phase/turn):blendHand(follow,{},(phase-turn)/(1-turn));
    }
    // Both ends of each stroke have zero velocity. The offhand cups the charge
    // while the tip describes the spell before committing to the release.
    if(ps.castStage()==1){
        const float t=phase, arc=16.f*t*t*(1.f-t)*(1.f-t);
        const float lead=2.f*t-1.f;
        switch(family){
        case 1: result.x+=(side?-.053f:.044f)*arc*lead;result.y+=.041f*arc;break;
        case 2: result.y+=(side?.072f:-.024f)*arc;break;
        case 3: result.x+=(side?.043f:-.026f)*arc;result.y+=.049f*arc;break;
        case 4: result.x+=(side?.058f:-.033f)*arc*lead;result.roll+=(side?.17f:-.09f)*arc;break;
        case 5: result.y+=(side?-.041f:.056f)*arc*lead;break;
        default:result.y+=(side?.015f:.008f)*arc;break;
        }
    }
    if(ps.castStage()==1&&ps.gestureSlot>=7){
        const float t=phase, lift=16*t*t*(1-t)*(1-t);
        result.y+=lift*(side?.026f:.035f);
        result.roll+=lift*(side?-.08f:.08f);
    }
    const float strength=ps.gestureSlot==0?.78f:ps.gestureSlot>=7?1.14f:1.f;
    return {result.x*strength,result.y*strength,result.roll*strength};
}
}
