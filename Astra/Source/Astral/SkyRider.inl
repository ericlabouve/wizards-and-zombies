#include "SkyMotion.inl"
// The saddle follows the rigid mount exactly. The rider absorbs that motion
// at the stirrups, waist, shoulders and finally neck, each at its own rate.
// These springs drive the same pose for both local and remote riders.
struct FRiderMotion {
    FFollowSpring Bank,Climb,Drive,Boost,Turn,Slip;
    float Clock=-1,Cast=0,SinceCast=1;
};
FRiderMotion RiderMotion[4]{};

struct FRiderPose {
    FCastingBeat Cast;
    FStormMotion::Seat Board{};
    float Lean=0,Twist=0,Roll=0,Look=0,Level=0;
    float Bounce=0,Knee=0,Heels=0,Grip=0,Bank=0,Drive=0,Surge=0;
    float Shield=0,Special=0;
};

FRiderPose RideSky(int index,int model,float dt,bool reset){
    auto& m=RiderMotion[index];
    const auto& p=Sky.players[index];
    if(reset||m.Clock<0||Time<m.Clock||Time-m.Clock>.25f)m={};
    m.Clock=Time;
    const bool launch=Sky.stage==FFlight::Summit;
    const float airborne=launch?FMath::SmoothStep(7.5f,10.f,Sky.age):
        Sky.stage==FFlight::Portal||Sky.stage==FFlight::Crash||Sky.stage==FFlight::Victory?0.f:1.f;
    const float effort=airborne*FMath::Clamp(p.speed/FFlight::CruiseSpeed,.46f,1.18f);
    const float turbo=airborne*FMath::SmoothStep(0.f,.18f,p.turbo);
    const float drift=airborne*FMath::SmoothStep(.01f,.46f,p.drift);
    const float sway=ReduceMotion?.32f:1.f;
    const auto stroke=FStormMotion::sample(Sky,index,ReduceMotion);
    const float beat=stroke.phase;
    const float rise=airborne*FMath::Sin(beat-.79f)*sway;
    const float landing=airborne*FMath::Sin(beat-.09f)*sway;
    const float buffet=airborne*FMath::Sin(beat*1.61f+.56f*model)*sway;
    const float tilt=FMath::Clamp(p.vy*.125f,-1.f,1.f);
    const float turn=Sky.stage==FFlight::Race?Sky.turn:
        FMath::Clamp((Sky.target.x-p.x)/FMath::Max(3.f,Sky.target.d)*2,-1.f,1.f);
    static constexpr float response[]={11.f,9.5f,12.f,14.f};
    const float rate=response[model];
    const int samples=FMath::Max(1,FMath::CeilToInt(dt*120));
    const float h=dt/samples;
    for(int i=0;i<samples;i++){
        m.Bank.Step(airborne*p.bank,rate,.75f,h);
        m.Climb.Step(airborne*tilt,rate,.69f,h);
        m.Drive.Step(effort,12.f,.83f,h);
        m.Boost.Step(turbo,rate*1.22f,.65f,h);
        m.Turn.Step(airborne*turn,rate*1.56f,.83f,h);
        m.Slip.Step(airborne*FMath::Clamp(p.vx/14.f,-1.f,1.f),rate*.79f,.82f,h);
    }
    // Spells in flight fire immediately. Catch the event once and use a
    // quick wrist snap followed by a softer return, even at relay rates.
    if(p.cast>m.Cast+.001f)m.SinceCast=0;
    else m.SinceCast=FMath::Min(1.f,m.SinceCast+dt);
    m.Cast=p.cast;
    const float u=m.SinceCast;
    const float release=FMath::SmoothStep(0.f,.067f,u);
    const float power=ReduceMotion?.74f:1.f;
    FRiderPose pose;
    pose.Cast.Fire=power*release*(1-FMath::SmoothStep(.079f,.251f,u));
    pose.Cast.Echo=power*FMath::SmoothStep(.09f,.21f,u)*(1-FMath::SmoothStep(.21f,.34f,u));
    pose.Shield=FMath::SmoothStep(.8f,1.49f,p.guard)*airborne;
    pose.Special=(p.lastSlot>1?pose.Cast.Fire:0);
    const float flinch=FMath::SmoothStep(.37f,.68f,p.hit)*sway;
    const float bank=m.Bank.Value*sway;
    const float velocity=m.Drive.Value;
    const float surge=m.Boost.Value*sway;
    const float lean[]={10.f,14.f,9.f,16.f};
    pose.Lean=-lean[model]*velocity-7.f*surge-4.f*m.Climb.Value*sway+
        2.4f*rise-1.3f*buffet+flinch*9.f+pose.Special*5.f+4.f*pose.Shield;
    pose.Twist=bank*(7.f+6.f*drift)-m.Slip.Value*5.f*sway+2.f*buffet;
    // Riders bank into a drift but keep their gaze on the road.
    pose.Roll=(6.f+7.f*drift)*bank+1.8f*rise-2.f*m.Slip.Value*sway;
    pose.Look=m.Turn.Value*16.f*sway-bank*5.f+1.7f*buffet;
    pose.Level=-bank*17.f-1.2f*rise;
    // The hips stay seated as the mount rises. Unweight the saddle at the
    // catch and absorb the power stroke through the knees and heels.
    const float stand=drift*std::fabs(bank);
    pose.Bounce=.013f*landing+.014f*surge+.007f*velocity+.024f*stand;
    pose.Knee=2.1f*landing+2.7f*surge+4.f*stand;
    pose.Heels=3.f*rise-5.f*surge-2.f*buffet-3.6f*stand;
    pose.Grip=rise*3.f+1.6f*buffet;
    pose.Drive=velocity;pose.Surge=surge;pose.Bank=bank;
    pose.Board=FStormMotion::board(Sky,index);
    pose.Lean+=pose.Board.lean;
    pose.Twist+=pose.Board.turn;
    pose.Bounce+=pose.Board.bob;
    pose.Cast.Fire=FMath::Max(pose.Cast.Fire,pose.Board.cast);
    return pose;
}
