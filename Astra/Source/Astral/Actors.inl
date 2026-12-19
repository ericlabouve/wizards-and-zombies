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

void Actors()
{
    static const FVector Bind[8][12]={
#include "ActorBind.inl"
    };
    static const char* const Part[8][12]={
        {"A0_0","A0_1","A0_2","A0_3","A0_4","A0_5","A0_6","A0_7","A0_8","A0_9"},
        {"A1_0","A1_1","A1_2","A1_3","A1_4","A1_5","A1_6","A1_7","A1_8","A1_9"},
        {"A2_0","A2_1","A2_2","A2_3","A2_4","A2_5","A2_6","A2_7","A2_8","A2_9"},
        {"A3_0","A3_1","A3_2","A3_3","A3_4","A3_5","A3_6","A3_7","A3_8","A3_9"},
        {"A4_0","A4_1","A4_2","A4_3","A4_4","A4_5","A4_6","A4_7","A4_8","A4_9"},
        {"A5_0","A5_1","A5_2","A5_3","A5_4","A5_5","A5_6","A5_7","A5_8","A5_9"},
        {"A6_0","A6_1","A6_2","A6_3","A6_4","A6_5","A6_6","A6_7","A6_8","A6_9"},
        {"A7_0","A7_1","A7_2","A7_3","A7_4","A7_5","A7_6","A7_7","A7_8","A7_9","A7_10","A7_11"},
    };
    static const char* const Wisp[]={"AWisp0","AWisp1","AWisp2","AWisp3"};
    static const char* const Orbit[]={"AOrbit0","AOrbit1","AOrbit2","AOrbit3"};
    static const char* const Crest[]={"ACrest0","ACrest1","ACrest2"};
    static const char* const EyesOfDead[]={"AEyes0","AEyes1","AEyes2"};
    const float dt=FMath::Clamp(Time-LastCastTime,0.f,.1f);
    const bool fresh=LastCastTime<0.f||Time<LastCastTime;
    LastCastTime=Time;
    const auto Rotary=[](double pitch,double yaw=0.,double roll=0.) {
        return FRotator(pitch,yaw,roll).Quaternion();
    };
    auto Emit=[&](const char* name,const FVector& p,const FQuat& q,float factor=1.f) {
        Put(name,p,q.Rotator(),FVector(factor));
    };

    // Rowan's gallop has a short contact phase, then the leading foreleg
    // folds before the opposing hind leg extends. The rider follows the saddle.
    float saddleBob=0.f;
    if(G.centaurVisible()||G.centaur.riding){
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
        const int slot=index-4;
        if((!walker&&index>=G.partySize())||(walker&&(G.dead[slot].hp<=0||Mini(slot)))){
            CastLastModel[index]=0;
            continue;
        }
        const Night::Actor& a=walker?G.dead[slot]:G.party[index];
        const int model=walker?4+FMath::Clamp(a.type,0,2):FMath::Clamp(a.type,0,3);
        const bool brute=model==6, runner=model==5, fallen=a.hp<=0;
        const bool human=!walker&&index<G.localPlayers;
        const bool riding=human&&G.mounted(index),soaring=human&&G.soaring(index),surf=human&&G.surfing(index);
        const float jump=human?G.player(index).jumpHeight:0.f;
        const float lift=walker?a.entryLift:jump+(soaring?Night::Simulation::mantaLift(G.manta[index].left):G.riderLift(index));
        const float aim=Yaw(a.dir);
        const float seed=index*2.39784f;
        const float variation=FMath::Sin(seed*7.74f);
        const float scale=walker?(brute?1.48f:runner?.92f:1.f)*(1.f+.033f*variation):1.f;
        if(fresh||CastLastModel[index]!=model+1){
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
        const float effort=(riding||soaring||surf||fallen)?0.f:a.moving;
        CastPace[index]+=(effort-CastPace[index])*(1.f-FMath::Exp(-stepTime*16.f));
        const float pace=fallen?0.f:CastPace[index];
        const float cadence=walker?(runner?11.4f:brute?5.8f:6.7f)+.47f*variation:(model==1?9.6f:11.15f);
        CastStride[index]+=stepTime*cadence*(.2f+.8f*pace);
        const float phase=CastStride[index];
        const float swing=FMath::Sin(phase)*pace;
        const float pass=FMath::Cos(phase)*pace;
        const float breath=FMath::Sin(anim*(brute?2.7f:2.1f));
        const float effortHit=FMath::Clamp(a.hurt*7.4f,0.f,1.f);
        const float release=fallen?0.f:FMath::Clamp(a.casting/(walker?.38f:.31f),0.f,1.f);
        const float windup=walker&&a.mind.swipeLeft>0?1.f-a.mind.swipeLeft/Sim::SwipeWindup:0.f;
        // Brace the torso and bring the free hand forward. Wind-up continues
        // from the held pose, then the upper body follows the shot outward.
        const float draw=human?ChargePose(ChargeHeld(index)):0.f;
        const float drive=human&&G.player(index).gestureSlot==0?ChargeForce(G.player(index).shotCharge)*release:0.f;
        const float charge=FMath::Max(draw,human&&G.player(index).windup>0.f?G.player(index).castPhase():0.f);
        const float spell=human&&draw==0.f&&G.player(index).gestureSlot>2?1.25f:1.f;
        const float climb=walker&&a.entryPhase==3?FMath::Sin(PI*a.entryT):0.f;
        const float jumpKnee=FMath::Clamp(jump*1.45f,0.f,1.f);
        const float strideYaw=riding?Yaw(G.centaur.dir):CastHeading[index];
        const FQuat facing=Rotary(fallen?-89:0,strideYaw);
        const FVector* b=Bind[model];

        if(human&&(!soaring||fresh)){LastRayHeading[index]=aim;RayLean[index]=0.f;}
        if(soaring||surf){
            const float flare=soaring?G.manta[index].burst:0.f;
            const float flap=FMath::Sin(Time*(soaring?3.87f:5.f)+seed);
            const float span=soaring?1.36f:.88f;
            const FVector rayBase=Pos(a.p,lift-jump-.115f*span);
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
        // Use the actual authored boot positions on the support leg. Correct
        // the body as one unit rather than sliding the foot through the floor.
        FQuat thigh[2],shin[2];
        FVector knee[2];
        double sole=10.;
        for(int k=0;k<2;k++){
            const float side=k?1.f:-1.f;
            const int j=6+k*2;
            const float fold=FMath::Max(0.f,side*pass);
            const float tuck=(k?23.f:44.f)*jumpKnee+climb*(k?18.f:57.f);
            const float reach=walker?(runner?34.f:brute?19.f:23.f):26.f;
            const float high=riding?51.f:side*swing*reach+tuck+fold*14.f;
            const float low=riding?-24.f:high-fold*(runner?53.f:walker?32.f:49.f)-1.37f*tuck;
            thigh[k]=Rotary(high,0,riding?side*39.f:0.f);
            shin[k]=Rotary(low,0,riding?-side*4.f:0.f);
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
            lift+(jump>.005f||climb>.05f?0.:FMath::Clamp(-sole,-.27,.14))+.004*breath;
        const FVector base=Pos(a.p,float(rise)-(walker?Weave.WhirlpoolDepth(G,a):0.f)+(fallen?float(b[0].Z):0.f))-(fallen?facing.RotateVector(b[0])+FVector(0,0,b[0].Z):FVector::ZeroVector);
        auto at=[&](const FVector& relative){return base+facing.RotateVector(relative*scale);};
        const float lean=walker?-(runner?17.f:6.f)*pace+windup*9.f-release*11.f-7.f*toll-24.f*climb:
            -3.9f*pace+5.8f*charge+3.f*draw-4.2f*release-7.f*drive-(riding?6.f:0.f);
        const float twist=riding?FMath::Clamp(FMath::FindDeltaAngleDegrees(strideYaw,aim),-77.f,77.f):0.f;
        const float castTurn=walker?release*variation*14.f:(release*12.f-charge*9.f)*spell-10.f*draw+13.f*drive;
        const FQuat torso=Rotary(lean+effortHit*8.+.75*breath,twist+castTurn-swing*5.f,
            walker?pass*3.8+variation*3.:pass*1.6);
        const FQuat chest=facing*torso;
        auto upper=[&](int j){return at(b[0]+torso.RotateVector(b[j]-b[0]));};
        Emit(Part[model][0],at(b[0]),chest,scale);
        const FQuat head=chest*Rotary(-lean*.61+breath*1.25+effortHit*4.,-castTurn*.72+FMath::Sin(anim*1.2f)*(walker?9.f:2.f),
            walker?variation*7.+3.*breath:breath*.8);
        const FVector headPoint=upper(1);
        if(walker)EnemyCrown[slot]=headPoint+FVector(0,0,scale*(diver?.77:.52));
        Emit(Part[model][1],headPoint,head,scale);
        if(diver){
            Emit("ADiver",headPoint,head,scale);
            Emit("AToll",headPoint,head,scale*(1.f+toll*.1f));
        }else if(walker){
            Emit(Crest[model-4],headPoint,head,scale);
            Emit(EyesOfDead[model-4],headPoint,head,scale);
        }
        for(int k=0;k<2;k++){
            const int leg=6+2*k;
            Emit(Part[model][leg],at(b[leg]),facing*thigh[k],scale);
            Emit(Part[model][leg+1],at(knee[k]),facing*shin[k],scale);
            const int j=2+2*k;
            const float side=k?-1.f:1.f;
            const float flick=k?release*.57f:release;
            const float snap=FMath::Sin(release*PI);
            const float pull=charge*(k?12.f:22.f)*spell;
            const float shoulder=walker?(runner?28.f:49.f)+swing*side*13.f+side*variation*11.f+
                release*47.f+windup*27.f+14.f*climb+37.f*toll:16.f+side*swing*10.f+flick*32.f-pull+breath*1.8f+
                (k?35.f:4.f)*draw+(k?-10.f:14.f)*drive;
            const float elbow=walker?29.f+side*variation*8.f+12.f*snap+windup*38.f-24.f*release:
                44.f+pull*1.86f-flick*11.f+6.f*snap+breath*3.f;
            const float gesture=human?(release+.7f*charge)*spell:0.f;
            // Open the off hand for Elara, drive Orren forward, lift both
            // of Ivara's palms and sweep Sable's leading wrist across.
            const float arc=gesture*(model==0?(k?19.f:6.f):model==1?-3.f:model==2?14.f:9.f);
            const float liftArm=gesture*(model==2?16.f:model==1?(k?-9.f:8.f):0.f);
            const float spread=walker?11.f+5.f*variation+windup*18.f:4.2f+arc+charge*(k?28.f:16.f)-draw*(k?23.f:0.f)+(soaring?22.f:0.f);
            const FQuat arm=chest*Rotary(shoulder+liftArm,-side*release*10.f+(model==3?gesture*23.f:0.f),-side*spread);
            const FQuat hand=arm*Rotary(elbow,side*(k?6.f:1.f)+draw*(k?28.f:0.f),side*spread*.31f);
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
