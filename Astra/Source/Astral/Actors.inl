// The artist-facing Blender masters use one pivot per articulated section.
// Coordinates in ActorBind are converted to Unreal axes at export time.
float LastCastTime = -1.f;
float LastRayHeading[4]{}, RayLean[4]{};
float CastStride[Night::MaxDead+4] = {};
float CastPace[Night::MaxDead+4] = {};
float CastHeading[Night::MaxDead+4] = {};
float CastStill[Night::MaxDead+4] = {};
int CastLastModel[Night::MaxDead+4] = {};
FVector WandPoint[4] = {};
FVector EnemyCrown[Night::MaxDead] = {};

// The simulated cast drives both views. Finish the striking pose on the
// release tick, then let the elbow and shoulder settle at different speeds.
struct FCastingBeat { float Gather=0, Fire=0, Echo=0; };
FCastingBeat CastingBeat(int who) const
{
    const auto& ps=G.player(who);
    if(ps.executeLeft>0){
        const float u=1-ps.executeLeft/1.15f;
        const float strike=FMath::SmoothStep(.32f,.57f,u);
        return {FMath::SmoothStep(.01f,.27f,u)*(1-strike),strike*(1-FMath::SmoothStep(.63f,1.f,u)),0.f};
    }
    for(int j=DuelVFX.Num()-1;j>=0;--j){
        const auto& beat=DuelVFX[j];
        if(beat.Hit.who!=who||beat.Hit.type!=Night::CounterHit)continue;
        const float phase=(Time-beat.Begin)/beat.Span;
        if(phase<0||phase>=1)continue;
        const float fire=FMath::SmoothStep(0.f,.19f,phase);
        return {1-fire,fire*(1-FMath::SmoothStep(.31f,1.f,phase))*(ReduceMotion?.65f:1.f),0.f};
    }
    const float u=ps.castPhase();
    const float force=ps.gestureSlot==0?.86f+.14f*ChargeForce(ps.shotCharge):1.f;
    const float gain=force*(ReduceMotion?.68f:1.f);
    const float held=ChargePose(ChargeHeld(who));
    if(ps.windup>0){
        const float strike=FMath::SmoothStep(.43f,.98f,u);
        return {FMath::Max(held,gain*FMath::SmoothStep(0.f,.43f,u))*(1-strike),gain*strike,0.f};
    }
    if(ps.recovery>0){
        const float settle=FMath::SmoothStep(.09f,1.f,u);
        return {held*settle,gain*(1-settle),gain*FMath::Sin(PI*u)*(1-u)};
    }
    return {held,FMath::Clamp(G.party[who].casting/.31f,0.f,1.f)*gain,0.f};
}

// Per-seat presentation state. The caster still occupies the simulated point,
// even when their boots and the camera lift clear of the sand.
struct FWizardMotion {
    V Last{};
    FVector Travel{},Wake[12]{};
    float Speed=0,Run=0,Air=0,Height=0,Lateral=0,Ahead=0,Wind=0,Sample=0;
};
FWizardMotion WizardMotion[4]{};
float WizardLift(int who)const{
    if(who<0||who>=G.partySize()||G.party[who].hp<=0||Cinema()||G.won||
       (who<G.localPlayers&&(G.mounted(who)||G.surfing(who)||G.soaring(who))))return 0;
    return WizardMotion[who].Height;
}
struct FWizardStyle {
    float Tempo,Step,Stride,Arm,Lean,FloatLean,FreeArm,TrailLeg,Roll;
};
static const FWizardStyle& StyleOf(int model){
    static constexpr FWizardStyle Styles[]={
        {1.f,24,37,23,8,12,42,19,4},       // Elara skates, left arm extended
        {.92f,22,33,30,13,24,13,34,6},     // Orren charges low
        {1.06f,23,40,27,9,8,33,13,5},      // Ivara bounds and reaches up
        {1.10f,26,42,21,15,29,25,39,9}     // Sable dives, one knee drawn in
    };
    return Styles[model&3];
}
void TravelPose(int who,float dt,bool reset,bool blocked,float jump){
    auto& m=WizardMotion[who];
    const auto& a=G.party[who];
    const V delta=a.p-m.Last;
    if(reset||blocked||delta.dot(delta)>2.25f){
        m={};m.Last=a.p;
        return;
    }
    if(dt<=0)return;
    m.Last=a.p;
    const FVector travel(-delta.z,delta.x,0);
    const float metres=travel.Size();
    // Online movement can arrive several simulation ticks at once. Filter
    // distance over time before testing speed or selecting a stride.
    const float follow=1-FMath::Exp(-dt*10);
    m.Speed=FMath::Min(13.f,m.Speed+(metres/dt-m.Speed)*follow);
    if(metres>.0001f)m.Travel+=(travel/metres-m.Travel)*(1-FMath::Exp(-FMath::Max(dt,metres*.14f)*12));
    const float heading=FMath::DegreesToRadians(CastHeading[who]);
    const FVector f(FMath::Cos(heading),FMath::Sin(heading),0);
    m.Ahead=m.Travel|f;
    m.Lateral=m.Travel|(FVector::UpVector^f);
    m.Run=FMath::SmoothStep(2.45f,4.85f,m.Speed);
    const bool flying=who<G.localPlayers?G.player(who).sprinting:m.Speed>(m.Wind>0?5.5f:6.15f);
    const bool glide=flying&&m.Speed>.85f&&a.moving>.07f&&jump<.005f;
    const float previous=m.Height;
    m.Wind=FMath::Clamp(m.Wind+dt*(glide?3.2f:-4.4f),0.f,1.f);
    // Ease out under the rising jump, never stack the two full heights.
    m.Air=FMath::SmoothStep(0.f,1.f,m.Wind)*(1-FMath::SmoothStep(0.f,.42f,jump));
    m.Height=m.Air*(.48f+(ReduceMotion?0.f:.023f*FMath::Sin(4.8f*Time+who)));
    // The visual ascent must stay monotone when jump overtakes levitation.
    // Upward motion takes over the held lift before the floating pose ends.
    if(jump>.005f&&who<G.localPlayers&&G.player(who).jumpVelocity>0)
        m.Height=FMath::Max(m.Height,previous-dt*G.player(who).jumpVelocity*.85f);
    if(m.Air>.001f){
        const FVector position=Pos(a.p);
        if(m.Sample<=0){
            for(auto& pt:m.Wake)pt=position;
            m.Sample=Time;
        }else if(Time-m.Sample>=.031f){
            for(int j=11;j>0;--j)m.Wake[j]=m.Wake[j-1];
            m.Wake[0]=position;
            m.Sample=Time;
        }
    }else m.Sample=0;
}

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
    float Yaw=0,Rise=0;
};
FDrapeMotion Drapes[4]{};
void Dress(int who,int model,float dt,bool reset,bool fallen,bool mounted,float lift,
           const FVector& hip,const FQuat& chest,const FVector& neck,const FQuat& head,
           float clock,float phase,float swing,float cast){
    auto& state=Drapes[who];
    const auto& travel=WizardMotion[who];
    const V pos=G.party[who].p;
    const float yaw=chest.Rotator().Yaw;
    const V step=pos-state.Previous;
    if(reset||fallen||step.dot(step)>2.25f){
        state={};
    }else if(dt>0){
        const float velocity=FMath::Clamp(travel.Speed/5.2f,0.f,1.f);
        const float forward=velocity*FMath::Clamp(travel.Ahead,-.42f,1.f);
        const float side=-velocity*travel.Lateral;
        const float spin=FMath::Clamp(FMath::FindDeltaAngleDegrees(state.Yaw,yaw)/dt,-420.f,420.f);
        const float rise=FMath::Clamp((state.Rise-lift)/dt*.24f,-1.f,1.f);
        const float stream=mounted?.55f:forward+.20f*cast;
        const float air=mounted?.25f:travel.Air;
        static constexpr float rate[]={11.5f,8.7f,10.6f,13.4f};
        state.Coat.Follow(dt,rate[model],.68f,stream,side,rise,spin*.00135f,air,swing);
        state.Hair.Follow(dt,rate[model]*1.48f,.54f,stream,side,rise,spin*.00105f,air,swing);
    }
    state.Previous=pos;state.Yaw=yaw;state.Rise=lift;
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
        const float gain=fallen?0.f:weight[model]*(ReduceMotion?.34f:1.f);
        const float values[]={
            layer.Stream.Value,layer.Side.Value,layer.Lift.Value,
            layer.Twist.Value,layer.Air.Value,layer.Stride.Value,
            clock*(.88f+.057f*model)+(part?1.63f:0.f),phase,gain,
            FMath::Cos(heading),FMath::Sin(heading),FMath::Min(travel.Speed/5.2f,1.f)};
        static_assert(UE_ARRAY_COUNT(values)==FBatch::MotionWidth);
        batch.Motion.Append(values,FBatch::MotionWidth);
    }
}

    inline static const FVector Bind[8][12]={
#include "ActorBind.inl"
    };
    inline static constexpr const char* const Part[8][12]={
        {"A0_0","A0_1","A0_2","A0_3","A0_4","A0_5","A0_6","A0_7","A0_8","A0_9"},
        {"A1_0","A1_1","A1_2","A1_3","A1_4","A1_5","A1_6","A1_7","A1_8","A1_9"},
        {"A2_0","A2_1","A2_2","A2_3","A2_4","A2_5","A2_6","A2_7","A2_8","A2_9"},
        {"A3_0","A3_1","A3_2","A3_3","A3_4","A3_5","A3_6","A3_7","A3_8","A3_9"},
        {"A4_0","A4_1","A4_2","A4_3","A4_4","A4_5","A4_6","A4_7","A4_8","A4_9"},
        {"A5_0","A5_1","A5_2","A5_3","A5_4","A5_5","A5_6","A5_7","A5_8","A5_9"},
        {"A6_0","A6_1","A6_2","A6_3","A6_4","A6_5","A6_6","A6_7","A6_8","A6_9"},
        {"A7_0","A7_1","A7_2","A7_3","A7_4","A7_5","A7_6","A7_7","A7_8","A7_9","A7_10","A7_11"},
    };
    inline static constexpr const char* const Wisp[]={"AWisp0","AWisp1","AWisp2","AWisp3"};
    inline static constexpr const char* const Orbit[]={"AOrbit0","AOrbit1","AOrbit2","AOrbit3"};
    inline static constexpr const char* const Crest[]={"ACrest0","ACrest1","ACrest2"};
    inline static constexpr const char* const EyesOfDead[]={"AEyes0","AEyes1","AEyes2"};
    static FQuat Rotary(double pitch,double yaw=0.,double roll=0.) {
        return FRotator(pitch,yaw,roll).Quaternion();
    };
    void Emit(const char* name,const FVector& p,const FQuat& q,float factor=1.f) {
        Put(name,p,q.Rotator(),FVector(factor));
    };

void Actors(){
    const float dt=FMath::Clamp(Time-LastCastTime,0.f,.1f);
    const bool fresh=LastCastTime<0.f||Time<LastCastTime;
    LastCastTime=Time;

    DrawHordeFalls();
    // Rowan's gallop has a short contact phase, then the leading foreleg
    // folds before the opposing hind leg extends. The rider follows the saddle.
    float saddleBob=0.f;
    const bool passage=Passage();
    if(!passage&&(G.centaurVisible()||G.centaur.riding)){
        const bool ridden=G.centaur.riding&&G.mountOwner>=0&&G.mountOwner<G.partySize();
        const auto where=G.centaurPosition();
        const float pace=ridden?G.party[G.mountOwner].moving:0.f;
        const float stride=G.age*13.1f;
        const float sway=FMath::Sin(stride);
        saddleBob=pace*(.039f+.047f*sway);
        const FVector* b=Bind[7];
        const FQuat facing=Rotary(0,Yaw(G.centaur.dir));
        const FVector foot=Pos(where,saddleBob+(ridden?G.player(G.mountOwner).jumpHeight:0.f));
        const auto pivot=[&](int j){return foot+facing.RotateVector(b[j]);};
        const FQuat chest=Rotary(-3.-pace*(3.+3.*sway),0,pace*2.*FMath::Cos(stride));
        const float glance=FMath::Clamp(FMath::FindDeltaAngleDegrees(Yaw(G.centaur.dir),Yaw(G.party[0].p-where)),-34.f,34.f);
        Emit(Part[7][0],pivot(0),facing);
        Emit(Part[7][3],pivot(3),facing*chest);
        Emit(Part[7][1],pivot(3)+facing.RotateVector(chest.RotateVector(b[1]-b[3])),
             facing*Rotary(FMath::Sin(Time*1.6f)*3.f,(ridden?0.f:glance)+FMath::Sin(Time*.9f)*4.f));
        Emit(Part[7][2],pivot(2),facing*Rotary(-12.*pace,10.*FMath::Sin(Time*2.f),4.*sway*pace));
        for(int k=0;k<4;k++){
            const int j=4+2*k;
            const float cycle=stride+(k<2?.09f:2.89f)+(k%2?.86f:0.f);
            const float drive=FMath::Sin(cycle)*pace;
            const float lift=FMath::Max(0.f,FMath::Cos(cycle))*pace;
            const float bend=k<2?1.f:-1.f;
            const FQuat upper=Rotary(24.*drive+12.*lift*bend);
            const FQuat lower=Rotary(16.*drive-39.*lift*bend);
            const FVector knee=pivot(j)+facing.RotateVector(upper.RotateVector(b[j+1]-b[j]));
            Emit(Part[7][j],pivot(j),facing*upper);
            Emit(Part[7][j+1],knee,facing*lower);
        }
    }

    for(int index=0;index<4+Night::MaxDead;index++){
        const bool walker=index>=4;
        if(passage&&walker)break;
        const int slot=index-4;
        if((!walker&&index>=G.partySize())||(walker&&(G.dead[slot].hp<=0||Mini(slot)))){
            CastLastModel[index]=0;
            if(!walker)WizardMotion[index]=FWizardMotion{};
            continue;
        }
        const Night::Actor& a=walker?G.dead[slot]:G.party[index];
        const int model=walker?4+FMath::Clamp(a.type,0,2):FMath::Clamp(a.type,0,3);
        const bool brute=model==6, runner=model==5, fallen=a.hp<=0;
        const bool human=!walker&&index<G.localPlayers;
        const bool riding=!passage&&human&&G.mounted(index),soaring=passage?G.crossing.destination!=1:human&&G.soaring(index),surf=!passage&&human&&G.surfing(index);
        const float jump=human?G.player(index).jumpHeight:0.f;

        const float aim=passage?0.f:Yaw(a.dir);
        const float seed=index*2.39784f;
        const float variation=FMath::Sin(seed*7.74f);
        const float scale=walker?(brute?1.48f:runner?.92f:1.f)*(1.f+.033f*variation):1.f;
        const bool switched=fresh||CastLastModel[index]!=model+1;
        if(switched){
            CastLastModel[index]=model+1;
            CastStride[index]=seed;
            CastStill[index]=Time+seed;
            CastPace[index]=0;
            CastHeading[index]=aim;
        }
        const bool iced=walker&&a.stun>0.f;
        const float stepTime=iced||fallen?0.f:dt;
        CastHeading[index]+=FMath::FindDeltaAngleDegrees(CastHeading[index],aim)*
            (human?1.f:1.f-FMath::Exp(-stepTime*14.f));
        CastStill[index]+=stepTime;
        const float anim=CastStill[index];
        if(!walker)TravelPose(index,dt,switched,riding||soaring||surf||fallen||Cinema()||Menu||G.over,jump);
        static const FWizardMotion stationary{};
        const auto& motion=walker?stationary:WizardMotion[index];
        const auto& style=StyleOf(model);
        const float air=motion.Air;
        const float run=motion.Run;
        const float lift=walker?a.entryLift:jump+(soaring?Night::Simulation::mantaLift(G.manta[index].left):G.riderLift(index))+motion.Height;
        const float effort=walker?(fallen?0.f:a.moving):FMath::SmoothStep(.08f,1.85f,motion.Speed);
        CastPace[index]+=(effort-CastPace[index])*(1.f-FMath::Exp(-stepTime*16.f));
        const float pace=fallen||riding||soaring||surf||passage?0.f:CastPace[index]*(1-air)*(1-FMath::SmoothStep(0.f,.32f,jump));
        const float cadence=walker?((runner?11.4f:brute?5.8f:6.7f)+.47f*variation)*(.2f+.8f*pace):
            (6.6f+run*4.4f)*style.Tempo*pace;
        CastStride[index]+=stepTime*cadence;
        const float phase=CastStride[index];
        const float swing=FMath::Sin(phase)*pace;
        const float pass=FMath::Cos(phase)*pace;
        const float breath=FMath::Sin(anim*(brute?2.7f:2.1f));
        const float effortHit=FMath::Clamp(a.hurt*7.4f,0.f,1.f);
        const float release=fallen?0.f:FMath::Clamp(a.casting/(walker?.38f:.31f),0.f,1.f);
        const float dodge=human?FMath::Sin(PI*G.player(index).dodgeLeft/Sim::DodgeDuration):0.f;
        const float guard=human?FMath::SmoothStep(0.f,.13f,G.player(index).parryLeft):0.f;
        const FCastingBeat beat=walker||fallen||passage?FCastingBeat{}:
            human?CastingBeat(index):FCastingBeat{0.f,release,0.f};
        const float charge=beat.Gather;
        const float brace=!riding&&!soaring&&!surf&&jump<.01f&&air<.005f?
            (1-pace)*(charge+beat.Fire)*(model==1?15.f:9.f):0.f;
        const float climb=walker&&a.entryPhase==3?FMath::Sin(PI*a.entryT):0.f;
        const float jumpKnee=passage&&soaring?.26f:FMath::Clamp(jump*1.45f,0.f,1.f);
        const float strideYaw=riding?Yaw(G.centaur.dir):CastHeading[index];
        const FQuat facing=Rotary(fallen?-89:0,strideYaw);
        const FVector* b=Bind[model];

        if((human||passage)&&(!soaring||fresh||passage)){LastRayHeading[index]=aim;RayLean[index]=0.f;}
        if(soaring||surf){
            const float flare=soaring?G.manta[index].burst:0.f;
            const float flap=FMath::Sin(Time*(soaring?3.87f:5.f)+seed);
            const float span=soaring?1.36f:.88f;
            const FVector rayBase=passage?PassageRider(index)-FVector(0,0,.066*span):Pos(a.p,lift-jump-.115f*span);
            const float steer=soaring?FMath::Clamp(FMath::FindDeltaAngleDegrees(LastRayHeading[index],aim),-5.f,5.f):0.f;
            LastRayHeading[index]=aim;
            RayLean[index]=FMath::FInterpTo(RayLean[index],FMath::Clamp(steer*.07f/FMath::Max(dt,.008f),-14.f,14.f),dt,5.f);
            const FQuat body=facing*Rotary(1.7f*flap,0,2.6f*flap+RayLean[index]);
            Emit("ARay",rayBase,body,span);
            // Wing roots stay seated. Banking on a turn lifts the outside wing
            // and the whiplike tail follows a fraction of a beat later.
            const float bank=soaring?flap*19.f+flare*12.f:flap*6.f;
            const float lag=FMath::Sin(Time*(soaring?3.87f:5.f)+seed-1.13f);
            const float dip=soaring?lag*4.7f:lag*2.f;
            Emit("ARayR",rayBase,body*Rotary(dip,0,bank),span);
            Emit("ARayL",rayBase,body*Rotary(dip,0,-bank),span);
            Emit("ARayTail",rayBase,body*Rotary(lag*6.,FMath::Sin(anim*2.8f)*8.),span);
        }
        if(index==Eyes&&!fallen){
            WandPoint[index]=Pos(a.p,lift+1.41f)+facing.RotateVector(FVector(.48,.23,0));
            continue;
        }

        bool diver=false;
        float toll=0;
        if(brute){
            for(const auto& shell:G.divers)if(shell.slot==slot+1){
                diver=true;
                toll=shell.phase==Night::Simulation::BellDraw?FMath::Clamp(shell.elapsed/Night::Simulation::BellWindup,0.f,1.f):
                    shell.phase==Night::Simulation::BellHunt?0.f:1.f;
            }
        }
        if(walker){
            const auto& reaction=HordeHits[slot];
            const float elapsed=Time-reaction.Start;
            const float strength=elapsed<0||elapsed>.38f?0.f:reaction.Power*
                (1.f-FMath::SmoothStep(.055f,.38f,elapsed))*FMath::SmoothStep(0.f,.055f,elapsed);
            const FVector impulse=facing.UnrotateVector(reaction.Travel);
            const FVector2D dir(impulse.X,impulse.Y);
            const FVector2D contact=dir*(-FMath::Sqrt(1.f-reaction.Offset*reaction.Offset))+
                FVector2D(-dir.Y,dir.X)*reaction.Offset;
            auto& rig=HordeLast[slot];
            rig.Model=model;rig.Scale=scale;rig.Diver=diver;
            rig.SetAt=Time;rig.Facing=facing;
            HordePose(slot,model,a,facing,scale,pace,phase,anim,variation,climb,diver,toll,
                strength,dir,reaction.Height,contact);
            continue;
        }
        // Use the actual authored boot positions on the support leg. Correct
        // the body as one unit rather than sliding the foot through the floor.
        FQuat thigh[2],shin[2];
        FVector knee[2];
        double sole=10.;
        for(int k=0;k<2;k++){
            const float side=k?1.f:-1.f;
            const int j=6+k*2;
            const float fold=FMath::Max(0.f,side*pass);
            const float tuck=(k?23.f:44.f)*jumpKnee;
            const float reach=(style.Step+(style.Stride-style.Step)*run)*motion.Ahead;
            const float cross=side*swing*motion.Lateral*(19+run*5);
            const float drift=air*(2.6f*FMath::Sin(3.2f*anim+side)+(k?(model==3?24.f:8.f):-6.f));
            const float high=riding?51.f:side*swing*reach+tuck+fold*(14+run*6)+brace+
                drift-air*motion.Ahead*style.TrailLeg;
            const float low=riding?-24.f:high-fold*(42.f+run*26)-1.37f*tuck-
                2*brace-air*(k?33:17);
            const float slip=air*motion.Lateral*29-cross;
            thigh[k]=Rotary(high,0,riding?side*39.f:slip+air*side*6);
            shin[k]=Rotary(low,0,riding?-side*4.f:slip+air*side*3);
            knee[k]=b[j]+thigh[k].RotateVector(b[j+1]-b[j]);
            for(double edge:{-.053,.121}){
                const FVector contact=knee[k]+shin[k].RotateVector(FVector(edge,0,-b[j+1].Z));
                const FVector world=facing.RotateVector(contact)*scale;
                const Night::V probe={a.p.x+float(world.Y),a.p.z-float(world.X)};
                const float floorDelta=pace<.05f?0.f:FMath::Clamp(Height(probe)-Height(a.p),-.13f,.13f);
                sole=FMath::Min(sole,world.Z-floorDelta);
            }
        }
        const double rise=fallen?.21:riding?1.515+saddleBob-b[0].Z+jump:
            lift+(jump>.005f||climb>.05f?0.:FMath::Clamp(-sole,-.27,.14)*(1-air))+.004*breath;
        const FVector base=passage?PassageRider(index):Pos(a.p,float(rise)+(fallen?float(b[0].Z):0.f))-(fallen?facing.RotateVector(b[0])+FVector(0,0,b[0].Z):FVector::ZeroVector);
        auto at=[&](const FVector& relative){return base+facing.RotateVector(relative*scale);};
        const float lean=-dodge*29.f+guard*10.f-motion.Ahead*((3.5f+(style.Lean-3.5f)*run)*pace+air*style.FloatLean)*(1-.65f*beat.Fire)
            +(model==2?-5.f:8.f)*charge-(model==1?14.f:7.f)*beat.Fire+4.f*beat.Echo-(riding?6.f:passage&&soaring?14.f+3.f*breath:0.f);
        const float twist=riding?FMath::Clamp(FMath::FindDeltaAngleDegrees(strideYaw,aim),-77.f,77.f):0.f;
        const float castTurn=guard*27.f-dodge*23.f+(model==3?27.f:13.f)*charge-(model==3?28.f:model==2?5.f:14.f)*beat.Fire;
        const FQuat torso=Rotary(lean+effortHit*8.+.75*breath,twist+castTurn-swing*(5.f+run*4.f)+motion.Lateral*(air*12.f+pace*6.f),
            pass*(1.6+1.5*run)+motion.Lateral*style.Roll*(pace+air*1.7f)+
            air*1.8*FMath::Sin(anim*3.1)+(model==3?9.:3.)*(charge-beat.Fire));
        const FQuat chest=facing*torso;
        auto upper=[&](int j){return at(b[0]+torso.RotateVector(b[j]-b[0]));};
        const FQuat head=chest*Rotary(-lean*.61+breath*1.25+effortHit*4.,-castTurn*.72+FMath::Sin(anim*1.2f)*2.f,
            breath*.8);
        const FVector headPoint=upper(1);
        Dress(index,model,dt,switched,fallen,riding||surf||soaring,lift,at(b[0]),chest,
            headPoint,head,anim,phase,swing,beat.Fire);
        for(int k=0;k<2;k++){
            const int leg=6+2*k;
            Emit(Part[model][leg],at(b[leg]),facing*thigh[k],scale);
            const FVector joint=at(knee[k]);
            const FQuat calf=facing*shin[k];
            Emit(Part[model][leg+1],joint,calf,scale);
            // The boots end 12–21 cm below the knee. Reuse the tapered
            // trouser mesh inside each boot so a lifted skirt never exposes
            // the space between the knee cap and the leather cuff.
            static constexpr float inseam[]={.51f,.48f,.58f,.48f};
            Put(Part[model][leg],joint,calf.Rotator(),FVector(.68,.64,inseam[model]));
            const int j=2+2*k;
            const float side=k?-1.f:1.f;
            // Shoulder elevation, elbow bend, outward roll and sweep (degrees).
            // Wand and free hand each have two authored poses per school.
            struct FJointCue { float Raise, Bend, Out, Sweep; };
            static constexpr FJointCue cues[4][2][2]={
                // Elara lifts the crystal overhead and fans the off hand wide.
                {{{96,-18,18,-5},{79,-48,8,0}},{{20,41,32,-18},{58,24,57,-33}}},
                // Orren braces the rear elbow and drives through the shot.
                {{{-18,86,34,18},{87,-49,5,2}},{{55,49,9,22},{12,18,27,-12}}},
                // Ivara draws low and raises both palms together.
                {{{-8,31,34,16},{77,-14,17,-8}},{{-5,26,40,-14},{75,42,18,-11}}},
                // Sable winds outwards, then cuts across the body.
                {{{48,13,40,12},{76,-47,10,-11}},{{28,52,9,26},{-6,24,49,-26}}}
            };
            const FJointCue& pre=cues[model&3][k][0];
            const FJointCue& hit=cues[model&3][k][1];
            const float rest=1-charge-beat.Fire;
            const float pump=(12.f+(style.Arm-12.f)*run)*swing*side*motion.Ahead;
            const float wing=air*(k?style.FreeArm:9.f);
            const float sail=air*(model==2?25.f:model==1?12.f:model==3?-21.f:-8.f);
            const float shoulder=rest*(16.f+pump+sail+breath*1.8f+air*(k?-11.f:9.f))+charge*pre.Raise+beat.Fire*hit.Raise-beat.Echo*10;
            const float elbow=rest*(44.f+breath*3.f+pace*run*14.f+5.f*pass*side-air*(k?19.f:9.f))+charge*pre.Bend+beat.Fire*hit.Bend+beat.Echo*(k?13:30);
            const float spread=rest*(4.2f+wing+pace*run*6.f)+charge*pre.Out+beat.Fire*hit.Out+(soaring?22.f:0.f);
            const float sweep=charge*pre.Sweep+beat.Fire*hit.Sweep+rest*(side*wing*.4f-9.f*motion.Lateral*swing);
            const float liftArm=(k?guard*68.f:0.f)+(k?-12.f:26.f)*dodge;
            const FQuat arm=chest*Rotary(shoulder+liftArm,sweep+guard*22.f,-side*(spread+26.f*dodge));
            const FQuat hand=arm*Rotary(elbow,side*(k?6.f:1.f),side*spread*.31f);
            const FVector armTop=upper(j);
            const FVector wristBase=armTop+arm.RotateVector((b[j+1]-b[j])*scale);
            Emit(Part[model][j],armTop,arm,scale);
            Emit(Part[model][j+1],wristBase,hand,scale);
            if(!walker){
                const FVector tip=wristBase+hand.RotateVector(b[10+k]-b[j+1]);
                if(!k)WandPoint[index]=tip;
                if(!fallen)Emit(k?Orbit[model]:Wisp[model],tip,hand*Rotary(anim*27,anim*99,charge*231),
                    (k?1.f:.8f)+charge*.29f+release*.21f);
            }
        }
    }
}
