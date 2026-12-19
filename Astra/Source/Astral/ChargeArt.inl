// The emitter rides the actual crystal (including first-person and mounted
// poses). During the release windup the gathered light stays in the hand.
float ChargeHeld(int who)const{
    if(who<0||who>=G.localPlayers||G.party[who].hp<=0||Cinema()||G.over||G.won)return 0.f;
    const auto& ps=G.player(who);
    const float held=FMath::Max(ps.primaryCharge,ps.bufferLeft>0?ps.bufferedCharge:0.f);
    const float stored=held>0?G.affordableCharge(who,held):0.f;
    return FMath::Max(stored,ps.windup>0&&ps.gestureSlot==0?ps.shotCharge:0.f);
}
static float ChargePose(float seconds){
    return FMath::SmoothStep(Sim::ChargeStart,Sim::ChargeStart+.31f,seconds)*
        (.58f+.42f*FMath::Clamp(seconds/Sim::MaxCharge,0.f,1.f));
}
static float ChargeForce(float seconds){
    return seconds<Sim::ChargeStart?0.f:.22f+.78f*FMath::Clamp(seconds/Sim::MaxCharge,0.f,1.f);
}
static const char* ChargePetal(int school){
    static const char* const names[]={"LD6","LCinder","LFrond","LObsidian"};
    return names[school&3];
}
static int ChargeAccent(int school){
    static const int tones[]={6,5,5,3};
    return tones[school&3];
}
void GatherLight(int who){
    const float seconds=ChargeHeld(who);
    const float pose=ChargePose(seconds);
    if(pose<.015f)return;
    const int school=G.party[who].type;
    const bool fp=who==Eyes;
    const FVector tip=WandPoint[who];
    const FVector forward=fp?FRotator(Look,Bearing,0).Vector():FRotator(0,Yaw(G.party[who].dir),0).Vector();
    const FVector lateral=FVector::CrossProduct(FVector::UpVector,forward).GetSafeNormal();
    const FVector up=FVector::CrossProduct(forward,lateral);
    const float q=FMath::Clamp(seconds/Sim::MaxCharge,0.f,1.f);
    const float pulse=ReduceFlashes?1.f:1.f+.048f*FMath::Sin(6*Time);
    const float r=(fp?(Focus?.040f:.062f):.23f)*pose*pulse;
    const float phase=(ReduceMotion?.38f:1.f)*(Time*1.9f+seconds*seconds*.37f);
    const int accent=ChargeAccent(school);
    const FRotator plane=FRotationMatrix::MakeFromZ(forward).Rotator();
    const auto radial=[&](float theta){return lateral*FMath::Cos(theta)+up*FMath::Sin(theta);};
    const int count=school==0?6:school==1?9:school==2?7:10;
    const float dim=ReduceFlashes?.64f:1.f;
    const bool full=q>=.9999f;
    Put(Gems(school),tip,FRotator(0,Time*83.f,Time*127.f),FVector(r*.63f*dim));
    if(!ReduceFlashes||full)Band(tip,r,school,plane,r*.84f);
    if(full)Band(tip+forward*(r*.14f),r*1.31f,5,plane,r*.9f);
    // Six crystalline axes, an ember vortex, a bud opening, or the
    // tapering dark blades and bright inner rim of an eclipsed moon.
    for(int j=0;j<count;j++){
        const float f=float(j)/count;
        const float theta=phase+2*PI*f;
        const FVector spoke=radial(theta);
        const FVector tangent=radial(theta+PI*.5f);
        FVector direction=spoke;
        float size=.44f,spread=.81f;
        if(school==1){
            direction=tangent+spoke*.46f+forward*.32f;
            size=.46f+.19f*FMath::Sin(theta*2+Time*3);
        }else if(school==2){
            direction=spoke*(.18f+q)+forward*(.95f-q*.65f);
            size=.66f;spread=.49f+.16f*q;
        }else if(school==3){
            size=.21f+.64f*FMath::Sin(f*PI);
            direction=tangent+spoke*.3f;spread=.96f;
        }
        const FVector centre=tip+spoke*(r*spread);
        const auto turn=FRotationMatrix::MakeFromZX(direction,spoke+tangent*.52f+forward*.23f).Rotator();
        Put(ChargePetal(school),centre,turn,FVector(school==2?.31f:.16f,.19f,size)*r*dim);
        if(school==0&&q>.46f){
            for(int side:{-1,1})Ray(centre,centre+(spoke+tangent*side)*r*.21f,0,r*.26f);
        }
        if(school==3||school==2)
            Put(Gems(school==2?5:3),centre+spoke*(r*size*.56f),turn,FVector(r*.11f*dim));
    }
    // Pull motes into the crystal. A shrinking spiral lets the player
    // see the draw rate without covering the aiming lane or a floor cue.
    const int sparks=ReduceFlashes?4:who==Seat?12:7;
    for(int j=0;j<sparks;j++){
        const float travel=FMath::Frac(Time*.91f+j*.618f);
        const float life=FMath::Sin(PI*travel);
        if(life<.03f)continue;
        const float theta=j*2.4f-phase+travel*2.35f;
        const float span=(1.f-travel)*(fp?1.9f:3.1f);
        const FVector p=tip+(radial(theta)*(.78f+span)+forward*(span*.44f))*r;
        const FVector axis=tip-p+radial(theta+PI*.5f)*r;
        Put(Gems(j%3?school:accent),p,FRotationMatrix::MakeFromZ(axis).Rotator(),FVector(.067,.067,.21)*r*life*dim);
    }
}
// Windowed trail and a fan of school-specific debris. The beam and endpoint
// come from the authoritative cast event even if aim changes during recovery.
void ChargedShot(const FVector& source,const FVector& target,int school,int who,float force,float u){
    const FVector delta=target-source;
    const double distance=delta.Size();
    if(distance<.02)return;
    const FVector axis=delta/distance;
    FVector right,up;
    axis.FindBestAxisVectors(right,up);
    const FRotator plane=FRotationMatrix::MakeFromZ(axis).Rotator();
    const float strength=force*(ReduceFlashes?.52f:1.f);
    const float fade=1.f-u;
    const float width=(.09f+.19f*strength)*fade;
    const int accent=ChargeAccent(school);
    const bool fp=who==Eyes;
    const auto radial=[&](float theta){return right*FMath::Cos(theta)+up*FMath::Sin(theta);};
    if(u<.68f){
        const float front=1.f-u/.68f;
        const float scale=front*(fp?.44f:1.f);
        Ray(source,target,school,(2.f+3.f*strength)*scale);
        const float head=FMath::Min(1.f,u*3.4f);
        // Sable's threads siphon backwards along the cast; Ivara's leaves
        // sprout in pairs along the thorn, like fins along an arrow.
        const int n=ReduceFlashes?6:12;
        for(int i=0;i<n;i++){
            const float x=(i+.5f)/n;
            const float theta=x*PI*4+u*7;
            const FVector angle=radial(theta);
            const float w=width*FMath::Sin(PI*x)*front;
            const FVector p=source+delta*x+angle*w;
            const FVector along=axis*(school==3?-1.f:1.f);
            const FRotator spin=FRotationMatrix::MakeFromZ(along+angle*(school==2?1.2f:.18f)).Rotator();
            Put(ChargePetal(school),p,spin,FVector(.38,.38,1.5)*w);
            if(school==3||school==2)Ray(p,p+along*w,school,w*3.2f);
        }
        const FVector core=source+delta*(school==3?1-head:head);
        Put(Gems(accent),core,plane,FVector(.57,.57,1.65)*width*scale);
    }
    // The strike bloom is small and vertical, not a new damage radius.
    const float bloom=.21f+.92f*u;
    const int shards=ReduceFlashes?6:12;
    for(int i=0;i<shards;i++){
        const float theta=i*2.4f+.63f;
        const FVector kick=radial(theta)-axis*(.28f+.2f*FMath::Cos(i*4.f));
        const FVector p=target+kick*(bloom*(.54f+.72f*strength))+FVector(0,0,(school==1?1.f:.42f)*u-.6f*u*u);
        Put(i%3?ChargePetal(school):Gems(accent),p,FRotationMatrix::MakeFromZ(kick).Rotator(),
            FVector(.32,.32,1.22)*width);
    }
}
