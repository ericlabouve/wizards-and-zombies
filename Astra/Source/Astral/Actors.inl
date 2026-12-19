// The artist-facing Blender masters use one pivot per articulated section.
// Coordinates in ActorBind are converted to Unreal axes at export time.
#include "HeroPortraits.inl"
#include "HeroExpression.inl"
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
#include "WizardSteps.inl"
struct FWizardMotion {
    V Last{};
    float Clock=0,Course=0,Brake=0,Turn=0,Touch=0,Jump=0;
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
    const float elapsed=G.age-m.Clock;
    if(reset||blocked||delta.dot(delta)>2.25f||elapsed<0.f||elapsed>.28f){
        m={};m.Last=a.p;m.Course=CastHeading[who];m.Clock=G.age;m.Jump=jump;
        return;
    }
    if(dt<=0||elapsed<=0)return;
    dt=elapsed;
    const float turn=FMath::FindDeltaAngleDegrees(m.Course,CastHeading[who]);
    m.Course=CastHeading[who];m.Clock=G.age;
    m.Turn+=(FMath::Clamp(turn/(330.f*dt),-1.f,1.f)-m.Turn)*(1-FMath::Exp(-dt*9));
    const float impact=m.Jump>.001f&&jump<.001f?1.f:0.f;
    m.Jump=jump;
    const float oldSpeed=m.Speed;
    m.Last=a.p;
    const FVector travel(-delta.z,delta.x,0);
    const float metres=travel.Size();
    // Online movement can arrive several simulation ticks at once. Filter
    // distance over time before testing speed or selecting a stride.
    const float follow=1-FMath::Exp(-dt*14);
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
    const float prevAir=m.Air;
    m.Wind=FMath::Clamp(m.Wind+dt*(glide?3.2f:-4.4f),0.f,1.f);
    // Ease out under the rising jump, never stack the two full heights.
    m.Air=FMath::SmoothStep(0.f,1.f,m.Wind)*(1-FMath::SmoothStep(0.f,.42f,jump));
    m.Height=m.Air*(.48f+(ReduceMotion?0.f:.023f*FMath::Sin(4.8f*Time+who)));
    // The visual ascent must stay monotone when jump overtakes levitation.
    // Upward motion takes over the held lift before the floating pose ends.
    if(jump>.005f&&who<G.localPlayers&&G.player(who).jumpVelocity>0)
        m.Height=FMath::Max(m.Height,previous-dt*G.player(who).jumpVelocity*.85f);
    m.Brake=FMath::Clamp(m.Brake*FMath::Exp(-dt*7.6f)+(oldSpeed-m.Speed)/5.2f,0.f,1.f);
    m.Touch=FMath::Clamp(m.Touch*FMath::Exp(-dt*11)+impact+FMath::Max(0.f,prevAir-m.Air)*1.34f,0.f,1.f);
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

#include "GarmentWind.inl"
#include "SleeveWind.inl"
#include "SkyRider.inl"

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

#include "VoiceAura.inl"
#include "WizardGait.inl"
#include "HordeTravel.inl"
#include "CentaurPass.inl"

void Actors(){
    const float dt=FMath::Clamp(Time-LastCastTime,0.f,.1f);
    const bool fresh=LastCastTime<0.f||Time<LastCastTime;
    LastCastTime=Time;

    if(SBPanickedCast()){SBFleeingCast();return;}
    DrawHordeFalls();
    const bool passage=Passage();
    const float saddleBob=CentaurPass(fresh,dt);
    for(int index=0;index<4+Night::MaxDead;index++){
        const bool walker=index>=4;
        if(passage&&walker)break;
        const int slot=index-4;
        if((!walker&&(index>=G.partySize()||(InSky()&&(index>=Sky.count||G.party[index].hp<=0))))||(walker&&(G.dead[slot].hp<=0||Mini(slot)||(G.adventure&&AdventureFoe(slot))))){
            CastLastModel[index]=0;
            if(!walker)WizardMotion[index]=FWizardMotion{};
            continue;
        }
        const Night::Actor& a=walker?G.dead[slot]:G.party[index];
        const int model=walker?4+FMath::Clamp(a.type,0,2):FMath::Clamp(a.type,0,3);
        const bool brute=model==6, runner=model==5, fallen=a.hp<=0;
        const bool human=!walker&&index<G.localPlayers;
        const bool riding=!passage&&human&&(G.mounted(index)||InSky()),soaring=passage?G.crossing.destination!=1:human&&G.soaring(index),surf=!passage&&human&&G.surfing(index);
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
        if(walker){
            const FQuat facing=Rotary(0,CastHeading[index]);
            TrackHorde(slot,a,switched,dt,CastHeading[index],facing,seed,scale,variation);
            const float climb=a.entryPhase==3?FMath::Sin(PI*a.entryT):0.f;
            bool diver=false;
            float toll=0;
            if(brute){
                for(const auto& shell:G.divers)if(shell.slot==slot+1){
                    diver=true;
                    toll=shell.phase==Night::Simulation::BellDraw?FMath::Clamp(shell.elapsed/Night::Simulation::BellWindup,0.f,1.f):
                        shell.phase==Night::Simulation::BellHunt?0.f:1.f;
                }
            }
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
            HordePose(slot,model,a,facing,scale,anim,variation,climb,diver,toll,
                strength,dir,reaction.Height,contact);
            continue;
        }
        TravelPose(index,dt,switched,riding||soaring||surf||fallen||Cinema()||Menu||G.over,jump);
        const auto& motion=WizardMotion[index];
        const auto& style=StyleOf(model);
        const float chant=index==Seat?ChantMix:0.f;
        if(chant>0)PaintChant(Pos(a.p,jump));
        const float air=FMath::Lerp(motion.Air,1.f,chant);
        const float run=motion.Run;
        const float floatHeight=chant>0?FMath::Lerp(motion.Height,ChantHeight(),chant):motion.Height;
        const float lift=jump+(soaring?Night::Simulation::mantaLift(G.manta[index].left):G.riderLift(index))+floatHeight;
        const float effort=FMath::SmoothStep(.08f,1.85f,motion.Speed);
        CastPace[index]+=(effort-CastPace[index])*(1.f-FMath::Exp(-stepTime*16.f));
        const float pace=fallen||riding||soaring||surf||passage?0.f:CastPace[index]*(1-air)*(1-FMath::SmoothStep(0.f,.32f,jump));
        const auto gait=FWizardSteps::Fit(motion.Speed,run,motion.Lateral,style.Tempo);
        CastStride[index]+=stepTime*gait.Frequency*(1-air)*(1-FMath::SmoothStep(0.f,.32f,jump));
        if(CastStride[index]>2*PI)CastStride[index]-=2*PI;
        const float phase=CastStride[index];
        const float swing=FMath::Sin(phase)*pace;
        const float pass=FMath::Cos(phase)*pace;
        const float breath=FMath::Sin(anim*2.1f);
        const float effortHit=FMath::Clamp(a.hurt*7.4f,0.f,1.f);
        const float release=fallen?0.f:FMath::Clamp(a.casting/.31f,0.f,1.f);
        const float dodge=human?FMath::Sin(PI*G.player(index).dodgeLeft/Sim::DodgeDuration):0.f;
        const float guard=human?FMath::SmoothStep(0.f,.13f,G.player(index).parryLeft):0.f;
        const bool flight=InSky();
        const FRiderPose rider=flight?RideSky(index,model,dt,switched):FRiderPose{};
        const FCastingBeat beat=fallen||passage?FCastingBeat{}:flight?rider.Cast:
            human?CastingBeat(index):FCastingBeat{0.f,release,0.f};
        const float charge=beat.Gather;
        const float brace=!riding&&!soaring&&!surf&&jump<.01f&&air<.005f?
            (1-pace)*(charge+beat.Fire)*(model==1?15.f:9.f):0.f;
        const float jumpKnee=passage&&soaring?.26f:FMath::Clamp(jump*1.45f,0.f,1.f);
        const float strideYaw=InSky()?SkyRotations[index].Yaw:riding?Rowan.Heading:CastHeading[index];
        const FQuat facing=InSky()?SkyRotations[index].Quaternion():Rotary(fallen?-89:0,strideYaw);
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

        // Keep the airborne poses and the two-person camera independent
        // of the foot solve. A gentle blend lets the heels leave the ground
        // before the skirt starts flying, and return under the moving hip.
        const float plant=fallen||riding||soaring||surf||passage||InDraw()?0.f:
            (1-air)*(1-FMath::SmoothStep(0.f,.24f,jump));
        FWizardFooting footing;
        if(plant>0)footing=WizardFooting(index,model,facing,b,gait,phase,pace,run,breath,brace,dodge);
        FQuat thigh[2],shin[2],shoe[2];
        FVector knee[2];
        for(int k=0;k<2;k++){
            const float side=k?1.f:-1.f;
            const int j=6+k*2;
            if(plant>=1.f){
                thigh[k]=footing.Upper[k];shin[k]=footing.Lower[k];shoe[k]=footing.Shoe[k];
                knee[k]=b[j]+thigh[k].RotateVector(b[j+1]-b[j]);
                continue;
            }
            const float fold=FMath::Max(0.f,side*pass);
            const float tuck=(k?23.f:44.f)*jumpKnee;
            const float reach=(style.Step+(style.Stride-style.Step)*run)*motion.Ahead;
            const float cross=side*swing*motion.Lateral*(19+run*5);
            const float drift=air*(2.6f*FMath::Sin(3.2f*anim+side)+(k?(model==3?24.f:8.f):-6.f));
            const float high=riding?51.f+rider.Knee+side*rider.Bank*3.6f:side*swing*reach+tuck+fold*(14+run*6)+brace+
                drift-air*motion.Ahead*style.TrailLeg;
            const float low=riding?-24.f+rider.Heels+side*rider.Bank*4.8f:high-fold*(42.f+run*26)-1.37f*tuck-
                2*brace-air*(k?33:17);
            if(flight&&rider.Board.seated<1.f){
                const float blend=rider.Board.seated;
                const float step=side*rider.Board.walk;
                const float swingLeg=step*31;
                const float flex=FMath::Max(0.f,step)*42.f;
                thigh[k]=Rotary(FMath::Lerp(swingLeg,high,blend),0,side*39.f*blend);
                shin[k]=Rotary(FMath::Lerp(swingLeg-flex,low,blend),0,-side*4.f*blend);
                shoe[k]=shin[k]*Rotary(11.f*blend);
                knee[k]=b[j]+thigh[k].RotateVector(b[j+1]-b[j]);
                continue;
            }
            const float slip=air*motion.Lateral*29-cross;
            thigh[k]=Rotary(high,0,riding?side*39.f:slip+air*side*6);
            shin[k]=Rotary(low,0,riding?-side*4.f:slip+air*side*3);
            shoe[k]=shin[k]*Rotary(riding?11.f:air*11.f+8.f*jumpKnee);
            if(plant>0){
                thigh[k]=FQuat::Slerp(thigh[k],footing.Upper[k],plant);
                shin[k]=FQuat::Slerp(shin[k],footing.Lower[k],plant);
                shoe[k]=FQuat::Slerp(shoe[k],footing.Shoe[k],plant);
            }
            knee[k]=b[j]+thigh[k].RotateVector(b[j+1]-b[j]);
        }
        const double rise=fallen?.21:riding?1.515+saddleBob-b[0].Z+jump:
            lift+.004*breath*(1-plant);
        FVector base=InSky()?SkyFeet[index]+facing.RotateVector(FVector(rider.Board.forward,rider.Board.across,(1.52-b[0].Z)*rider.Board.seated+rider.Bounce)):passage?PassageRider(index):Pos(a.p,float(rise)+(fallen?float(b[0].Z):0.f))-(fallen?facing.RotateVector(b[0])+FVector(0,0,b[0].Z):FVector::ZeroVector);
        if(plant>0)base+=facing.RotateVector(footing.Offset*plant);
        auto at=[&](const FVector& relative){return base+facing.RotateVector(relative*scale);};
        const float settle=ReduceMotion?.45f:1.f;
        const float bank=settle*motion.Turn*(pace+air*.83f);
        const float brake=settle*motion.Brake;
        const float lean=rider.Lean+brake*motion.Ahead*8.f-motion.Touch*5.2f-dodge*29.f+guard*10.f-motion.Ahead*((3.5f+(style.Lean-3.5f)*run)*pace+air*style.FloatLean)*(1-.65f*beat.Fire)
            +(model==2?-5.f:8.f)*charge-(model==1?14.f:7.f)*beat.Fire+4.f*beat.Echo-(riding?6.f:passage&&soaring?14.f+3.f*breath:0.f);
        const float twist=flight?rider.Twist:riding?FMath::Clamp(FMath::FindDeltaAngleDegrees(strideYaw,aim),-77.f,77.f):0.f;
        const float castTurn=guard*27.f-dodge*23.f+(model==3?27.f:13.f)*charge-(model==3?28.f:model==2?5.f:14.f)*beat.Fire;
        FQuat torso=Rotary(lean+effortHit*8.+.75*breath,twist+castTurn-bank*7.f-swing*(5.f+run*4.f)+motion.Lateral*(air*12.f+pace*6.f),
            rider.Roll+bank*5.3f-brake*motion.Lateral*4.f+pass*(1.6+1.5*run)+motion.Lateral*style.Roll*(pace+air*1.7f)+
            air*1.8*FMath::Sin(anim*3.1)+(model==3?9.:3.)*(charge-beat.Fire));
        if(chant>0)torso=FQuat::Slerp(torso,Rotary(5.f+breath),chant);
        if(human&&InDraw())torso=DrawHeroTurn(torso,false,index);
        const FQuat chest=facing*torso;
        auto upper=[&](int j){return at(b[0]+torso.RotateVector(b[j]-b[0]));};
        FQuat head=chest*Rotary(-lean*.61+breath*1.25+effortHit*4.,-castTurn*.72+FMath::Sin(anim*1.2f)*2.f+rider.Look+bank*10.f,
            breath*.8+rider.Level);
        if(chant>0)head=FQuat::Slerp(head,chest*Rotary(24.f+breath),chant);
        if(human&&InDraw())head=DrawHeroTurn(head,true,index);
        const FVector headPoint=upper(1);
        FaceReaction(index,model,switched,fallen,dt,anim,effortHit,charge,headPoint,head);
        if(PortraitStudy.Active&&index==0){PortraitStudy.Pivot=headPoint;PortraitStudy.Facing=head;}
        Dress(index,model,dt,switched,fallen,riding||surf||soaring,lift,at(b[0]),chest,
            headPoint,head,anim,phase,swing,beat.Fire);
        for(int k=0;k<2;k++){
            const int leg=6+2*k;
            Emit(Part[model][leg],at(b[leg]),facing*thigh[k],scale);
            const FVector joint=at(knee[k]);
            const FQuat calf=facing*shin[k];
            Emit(Part[model][leg+1],joint,calf,scale);
            static constexpr const char* soles[4][2]={
                {"AShoe0_0","AShoe0_1"},{"AShoe1_0","AShoe1_1"},
                {"AShoe2_0","AShoe2_1"},{"AShoe3_0","AShoe3_1"}};
            const FVector ankle=joint+calf.RotateVector(FVector(0,0,AnkleHeight-b[leg+1].Z)*scale);
            Emit(soles[model][k],ankle,facing*shoe[k],scale);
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
            const float wing=air*(k?style.FreeArm:9.f)+
                brake*(k?15.f:8.f)+FMath::Abs(bank)*6.f+motion.Touch*(k?8.f:5.f);
            const float sail=air*(model==2?25.f:model==1?12.f:model==3?-21.f:-8.f);
            // The free arm reaches down to the mane. Keep that contact
            // through the wand strike, and let go for a ward or major cast.
            const float rein=flight&&k?1.f-rider.Shield:0.f;
            const float grip=rein*(1-rider.Special);
            const float held=flight?((k?30.f:17.f)+rider.Grip+4.f*rider.Surge)*rider.Board.seated
                -side*22.f*rider.Board.walk:0.f;
            const float shoulder=rest*(held+16.f+pump+sail+breath*1.8f+air*(k?-11.f:9.f))+charge*pre.Raise+beat.Fire*hit.Raise-beat.Echo*10;
            const float elbow=rest*(44.f+breath*3.f+pace*run*14.f+5.f*pass*side-air*(k?19.f:9.f))+charge*pre.Bend+beat.Fire*hit.Bend+beat.Echo*(k?13:30);
            const float spread=rest*(4.2f+wing+pace*run*6.f)+charge*pre.Out+beat.Fire*hit.Out+(soaring?22.f:0.f);
            const float sweep=charge*pre.Sweep+beat.Fire*hit.Sweep+rest*(side*wing*.4f-9.f*motion.Lateral*swing);
            const float liftArm=(k?guard*68.f:0.f)+(k?-12.f:26.f)*dodge;
            if(human&&InDraw()&&DrawHeroArm(index,model,k,upper(j),chest,b,scale,headPoint,head))continue;
            const float upperPitch=shoulder+liftArm+grip*beat.Fire*(46.f-hit.Raise)
                +rider.Shield*(k?56.f:7.f);
            const float forePitch=elbow+grip*beat.Fire*(44.f-hit.Bend)-rider.Shield*(k?37.f:0.f);
            const float spreadArm=spread+26.f*dodge+grip*beat.Fire*(4.f-hit.Out)+
                (flight?(k?3.f*rider.Bank:9.f+6.f*rider.Drive+5.f*rider.Bank):0.f);
            const float swingArm=sweep+guard*22.f+grip*(17.f-beat.Fire*hit.Sweep)+
                (flight&&!k?-8.f*rest:0.f);
            // The atelier has a bent elbow, casting hand and a staff grip
            // baked into the resting pose. Apply only the delta from idle.
            const bool styled=Sculpted(model);
            const float raiseOffset=styled?16.f:0.f;
            const float bendOffset=styled?44.f:0.f;
            FQuat arm=chest*Rotary(upperPitch-raiseOffset,swingArm,-side*(spreadArm-(styled?4.f:0.f)));
            FQuat hand=arm*Rotary(forePitch-bendOffset,styled?0.f:side*(k?6.f:1.f),side*spread*.31f);
            if(chant>0)ChantArms(b,j,side,chest,arm,hand);
            const FVector armTop=upper(j);
            const FVector wristBase=armTop+arm.RotateVector((b[j+1]-b[j])*scale);
            Emit(Part[model][j],armTop,arm,scale);
            Emit(Part[model][j+1],wristBase,hand,scale);
            SleeveWind(index,model,k,wristBase-at(b[0]),hand,phase,anim,fallen,beat.Fire);
            if(!walker){
                const FVector tip=wristBase+hand.RotateVector(b[10+k]-b[j+1]);
                if(styled){
                    if(k){
                        const FVector orb=tip+FVector(0,0,.013*FMath::Sin(anim*2.7f));
                        if(!fallen&&!flight)Emit(Orbit[model],orb,hand*Rotary(0,anim*17,0),1.f+charge*.23f);
                    }else{
                        // Counter-rotate a tall staff as the wrist rises so
                        // that the charge stays at its tip, ahead of the face.
                        const float dip=beat.Fire*72.f+charge*28.f+air*31.f;
                        const FQuat staff=chest*Rotary(-dip-6.f*run-4.f*swing+breath*1.9f,
                            swingArm*.29f,7.f+spreadArm*.18f);
                        WandPoint[index]=tip+staff.RotateVector(ArcaneTip[model]);
                        if(!fallen)Emit(Wisp[model],tip,staff);
                    }
                    continue;
                }
                if(!k)WandPoint[index]=tip;
                if(!fallen)Emit(k?Orbit[model]:Wisp[model],tip,hand*Rotary(anim*27,anim*99,charge*231),
                    (k?1.f:.8f)+charge*.29f+release*.21f);
            }
        }
    }
}
