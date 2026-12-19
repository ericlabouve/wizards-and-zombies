// Shoulder and belt stay attached to the animated skeleton. Separate spring
// chains carry their motion down the garment and out through the hair tips.
// Everything here uses the presentation clock, never simulation or net state.
struct FFollowSpring {
    float Value=0,Velocity=0;
    void Step(float goal,float rate,float damping,float dt){
        Velocity+=(rate*rate*(goal-Value)-2*damping*rate*Velocity)*dt;
        Value+=Velocity*dt;
    }
};
struct FTrailingLayer {
    FFollowSpring Stream,Side,Lift,Twist,Air,Stride;
    void Follow(float dt,float rate,float drag,float speed,float side,float rise,float turn,float lift,float swing){
        // Substep the heavily damped end of each chain even on slow frames.
        int steps=FMath::Max(1,FMath::CeilToInt(dt*120));
        float h=dt/steps;
        for(int i=0;i<steps;i++){
            Stream.Step(speed,rate,drag,h);
            Side.Step(side,rate,drag,h);
            Lift.Step(rise,rate*1.25f,drag,h);
            Twist.Step(turn,rate*1.15f,drag,h);
            Air.Step(lift,rate*.91f,drag,h);
            Stride.Step(swing,rate*1.35f,drag,h);
        }
    }
};
struct FDrapeMotion {
    FTrailingLayer Coat,Hair;
    V Previous{};
    float Yaw=0,Rise=0,LastClock=-1;
    // Keep the ripples continuous as the gait changes. Sampling clock times
    // a variable frequency would make every longer run snap at transitions.
    float Weave=0,Locks=0,Pressure=0,Running=0,Charge=0,Release=0;
};
FDrapeMotion Drapes[4]{};
#include "Tresses.inl"
void Dress(int who,int model,float dt,bool reset,bool fallen,bool mounted,float lift,
           const FVector& hip,const FQuat& chest,const FVector& neck,const FQuat& head,
           float clock,float phase,float swing,float cast){
    auto& state=Drapes[who];
    const auto& travel=WizardMotion[who];
    const V pos=G.party[who].p;
    const float yaw=chest.Rotator().Yaw;
    const V step=pos-state.Previous;
    const float altitude=InSky()?float(SkyFeet[who].Z):lift;
    const bool first=reset||fallen||step.dot(step)>2.25f||state.LastClock<0||
        clock<state.LastClock||clock-state.LastClock>.25f;
    if(first){
        state={};
        state.Weave=clock*(.88f+.057f*model);
        state.Locks=state.Weave+1.63f;
    }else if(dt>0){
        const float velocity=FMath::Clamp(travel.Speed/5.2f,0.f,1.f);
        const float spin=FMath::Clamp(FMath::FindDeltaAngleDegrees(state.Yaw,yaw)/dt,-420.f,420.f);
        const float rise=FMath::Clamp((state.Rise-altitude)/dt*.24f,-1.f,1.f);
        const float seed=clock+who*1.81f+model*2.37f;
        // Different bands of movement travel down the two layers. The long
        // coat responds to direction and deceleration. Hair catches the
        // smaller, quicker changes near the shoulders.
        const float breeze=.58f*FMath::Sin(1.64f*seed)+.31f*FMath::Sin(3.81f*seed+.67f)
            +.11f*FMath::Sin(7.32f*seed);
        float forward=velocity*FMath::Clamp(travel.Ahead,-.42f,1.f);
        float side=-velocity*travel.Lateral;
        float air=travel.Air;
        float wind=velocity, rhythm=swing;
        if(mounted){
            if(InSky()){
                const auto& pilot=Sky.players[who];
                const auto stroke=FStormMotion::sample(Sky,who,ReduceMotion);
                const float flying=stroke.wind;
                // Each mount has its own altitude, wing phase and slip.
                // A bank pulls the loose edge outside the turn. Brief
                // low-pressure pulses chase the downstroke through the hem.
                const float beat=stroke.phase;
                const float buffet=FMath::Sin(beat-.95f);
                const float pitch=FMath::Clamp(pilot.vy*.125f,-1.f,1.f);
                const float slip=FMath::Clamp(pilot.vx/14.f,-1.f,1.f);
                const float bank=FMath::Clamp(pilot.bank,-1.f,1.f);
                const float turbo=FMath::SmoothStep(0.f,.26f,pilot.turbo);
                const float speed=FMath::Clamp(pilot.speed/FFlight::CruiseSpeed,.47f,1.21f);
                wind=flying*FMath::Min(speed,1.f);
                forward=flying*(.77f*speed+.13f*turbo+.071f*buffet);
                air=flying*(.33f+.36f*speed+.088f*turbo-.105f*pitch+.094f*buffet);
                side=flying*(-bank*.459f-slip*.36f+.071f*FMath::Sin(beat-.41f));
                rhythm=wind*(.68f*buffet+.22f*FMath::Sin(stroke.stride-.21f)+.2f*slip);
            }else if(G.mounted(who)){
                // Follow Rowan's gallop, but let a parked rider's cloak settle.
                wind=FMath::Clamp(G.party[who].moving,0.f,1.f);
                forward=wind*.78f;air=.15f+wind*.34f;
                rhythm=.72f*wind*FMath::Sin(G.age*13.1f-.72f);
            }else{
                // A manta's crest rises first, rider and robes follow.
                const bool surf=who<G.localPlayers&&G.surfing(who);
                const float burst=who<G.localPlayers?FMath::Clamp(G.manta[who].burst,0.f,1.f):0.f;
                wind=surf?.52f:.82f+.18f*burst;
                forward=wind*.84f;air=surf?.34f:.71f;
                side=FMath::Clamp(-RayLean[who]*.033f,-.47f,.47f);
                rhythm=.62f*FMath::Sin(Time*(surf?5.f:3.87f)+who*2.39784f-.61f);
            }
        }
        // Charge draws the hem up a little, then discharge pushes the fabric
        // back. Both envelopes keep energy after a one-frame input ends.
        const float held=InSky()?0.f:ChargePose(ChargeHeld(who));
        state.Charge+=(held-state.Charge)*(1-FMath::Exp(-dt*7.6f));
        state.Release=FMath::Max(state.Release*FMath::Exp(-dt*9.3f),
            cast*(.19f+.81f*state.Charge));
        const float spell=state.Charge,release=state.Release;
        const float brake=FMath::Clamp(state.Running-wind,-.6f,.8f);
        state.Running+=(wind-state.Running)*(1-FMath::Exp(-dt*6.5f));
        const float pressure=FMath::Min(1.f,wind+.57f*spell+.45f*release);
        state.Pressure+=(pressure-state.Pressure)*(1-FMath::Exp(-dt*8.f));
        const float pulse=FMath::Sin(seed*5.7f+.7f*model);
        const float gust=breeze*(.092f+.079f*wind+.07f*air);
        const float stream=FMath::Clamp(forward+gust-.66f*brake+
            spell*(.27f+.12f*pulse)+release*.51f,-.37f,1.06f);
        const float liftWind=FMath::Clamp(air+spell*(.21f+.063f*pulse)+.19f*release,0.f,1.f);
        const float cross=FMath::Clamp(side+gust+.21f*spell*FMath::Cos(seed*4.f),-.92f,.92f);
        const float flex=rhythm+spell*.41f*pulse+brake*.58f+
            .18f*FMath::Sin(phase-.48f)*wind*(1.f-air);
        const float tension=FMath::Clamp(rise+.41f*release+.32f*spell*pulse,-1.f,1.f);
        static constexpr float rate[]={11.5f,8.7f,10.6f,13.4f};
        state.Coat.Follow(dt,rate[model],.71f,stream,cross,tension,spin*.00121f,liftWind,flex);
        // Ivara's two front braids sit over her collar. They can swing across
        // it but a backwards displacement would bury them in her chest. Short
        // beard tips on Orren carry less wind than Elara's free rear locks.
        const float rear=model==2?-.20f:model==1?.36f:1.f;
        state.Hair.Follow(dt,rate[model]*1.48f,.59f,stream*rear,
            cross*.94f+gust,tension+.18f*pulse*wind,spin*.00121f,liftWind*rear,
            flex+.31f*breeze+.26f*FMath::Sin(seed*4.3f));
        const float frequency=.88f+.057f*model;
        state.Weave+=dt*frequency*(1+.32f*state.Pressure+.13f*spell);
        state.Locks+=dt*frequency*(1.12f+.43f*state.Pressure+.14f*air);
    }
    MoveLocks(who,model,neck,head,chest,clock,dt,first,fallen);
    state.Previous=pos;state.Yaw=yaw;state.Rise=altitude;state.LastClock=clock;
    for(int part=0;part<2;part++){
        const auto& layer=part?state.Hair:state.Coat;
        const FQuat& rotation=part?head:chest;
        const FVector& pivot=part?neck:hip;
        const char* name=Part[model][part];
        Emit(name,pivot,rotation);
        if(!Drape[model])continue;
        auto& batch=Batches.FindChecked(FName(name));
        const float heading=FMath::DegreesToRadians(float(rotation.Rotator().Yaw));
        static constexpr float weight[]={1.f,.78f,.94f,1.07f};
        static constexpr float locks[]={1.07f,.89f,1.06f,1.08f};
        const float gain=(fallen||(part&&BaselineHair))?0.f:(part?locks[model]:weight[model])*(ReduceMotion?.34f:1.f);
        const float values[]={
            FMath::Clamp(layer.Stream.Value,-.45f,1.12f),
            FMath::Clamp(layer.Side.Value,-1.f,1.f),
            FMath::Clamp(layer.Lift.Value,-1.f,1.f),
            FMath::Clamp(layer.Twist.Value,-.51f,.51f),
            FMath::Clamp(layer.Air.Value,-.21f,1.f),
            FMath::Clamp(layer.Stride.Value,-1.12f,1.12f),
            part?state.Locks:state.Weave,phase,gain,
            FMath::Cos(heading),FMath::Sin(heading),state.Pressure};
        static_assert(UE_ARRAY_COUNT(values)==FBatch::MotionWidth);
        batch.Motion.Append(values,FBatch::MotionWidth);
    }
}
