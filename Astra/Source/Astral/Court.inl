// The two courts. All positions are metres and the simulation owns the clock.
// Blender stores each joint in an assembled bind pose. Interpolate relative
// rotation and translation independently so the crest keeps its full volume.
struct FCourtRig { int32 FirstPose, Count, Offset; };
struct FCourtPart { const char* Mesh; int32 Joint; };
struct FCourtKey {
    int16 X,Y,Z,I,J,K,W,SX,SY,SZ;
    FVector At() const {return FVector(X,Y,Z)/1024.;}
    FVector Size() const {return FVector(SX,SY,SZ)/2048.;}
    FQuat Attitude() const {return FQuat(I/32767.,J/32767.,K/32767.,W/32767.).GetNormalized();}
};

bool Mini(int EnemySlot) const {
    return G.ink.slot==EnemySlot+1 || G.newt.slot==EnemySlot+1;
}

void CourtChain(FVector Hand,FVector Collar,float Scale,float Pull) {
    const float Length=static_cast<float>((Collar-Hand).Size());
    if(Length<.01f || Scale<.005f) return;
    const int32 Links=FMath::Clamp(FMath::RoundToInt(Length/(.155f*Scale)),8,36);
    const float Bow=FMath::Max(.042f,.48f-.12f*(Length/Scale-1.65f)-.30f*Pull);
    FVector Prev=Hand;
    for(int32 Index=1;Index<=Links;++Index){
        const float U=float(Index)/Links;
        FVector P=Hand+(Collar-Hand)*U;
        const float Curve=4.f*U*(1.f-U);
        P.Z-=Curve*Scale*Bow;
        P.Y+=Curve*Scale*.06f*FMath::Sin(Time*4.f+U);
        const FVector Delta=P-Prev;
        FRotator Spin=Delta.Rotation();
        Spin.Roll=Index%2?65.f:-25.f;
        // Oversize the transverse profile to keep a readable chain at combat
        // distance. Every third link traps a shard of the creature's blue ice.
        Put("CLink",(P+Prev)*.5,Spin,FVector((Delta.Size()+.086*Scale)/.18,1.55*Scale,1.55*Scale));
        if(Index%3==1 || Index==Links){
            Put("CSpray",(P+Prev)*.5,FRotator(90,0,0),FVector(.084,.084,.064)*Scale);
        }
        Prev=P;
    }
}

// Clip indices 0 stride, 1 gather, 2 release, 3 stagger/dive,
// 4 break, 5 arrive. All events, hit tests and timing remain in Night.
// Accumulate each guardian's current upper silhouette in metres. The twins
// can separate, but the same health pool belongs to both.
FVector Crown[10]{};
void CourtBody(int Id,FVector Foot,float Heading,bool Returned,float Size,
               int Clip,float Phase,float Pull) {
    if(Size<.005f || Id<1 || Id>10) return;
    #include "CourtMotion.inl"
    const FCourtRig& Rig=Rigs[(Id-1)*2+(Returned?1:0)];
    const float SampleIndex=(Id==10?95.f:15.f)*FMath::Clamp(Phase,0.f,1.f);
    const int32 A=FMath::Min(Id==10?94:14,FMath::FloorToInt(SampleIndex));
    const int32 B=Id!=10 && Clip==0 && A==14?0:A+1;
    const float Blend=SampleIndex-A;
    const int32 Start=Rig.Offset+Clip*16*Rig.Count;
    const bool Ray=Id==2||Id==4||Id==7;
    const float WingClock=Time*2.32f+Id;
    const float Rock=Ray?7.f*FMath::Sin(WingClock):0.f;
    const FQuat Swing=Id==10?NacreFacing(G.nacre.flight).Quaternion():FRotator(Ray?4.f-8.f*Pull:0.f,Heading,Rock).Quaternion();
    if(Ray){
        Foot.Z+=Size*(2.60f+.17f*FMath::Cos(WingClock)+.27f*Pull);
    }
    // The rig bake only samples one attack per boss. The simulation
    // chooses the sweep and its direction at runtime. Rotate the three
    // needles around their own axle without turning the keeper or Rime.
    const bool ClockSweep = Id==6 && Clip==2 && G.dragon.state==5 &&
        (G.court.move==Sim::Midnight || G.court.move==Sim::Meridian);
    const float SweepAngle = ClockSweep ?
        FMath::FindDeltaAngleDegrees(Yaw(G.dragon.aim),Yaw(G.court.hand)) : 0.f;
    const FQuat Rewind(FVector::ForwardVector,FMath::DegreesToRadians(2.f*SweepAngle));
    FVector Grip=Foot,Collar=Foot;
    const bool hostile=Id<10&&!Cinema();
    if(hostile)Crown[Id]=Foot;
    for(int32 J=0;J<Rig.Count;J++){
        const FCourtPart& Piece=Parts[Rig.FirstPose+J];
        const FCourtKey& KeyA=Motion[Start+A*Rig.Count+J];
        const FCourtKey& KeyB=Motion[Start+B*Rig.Count+J];
        FQuat Turn=Swing*FQuat::Slerp(KeyA.Attitude(),KeyB.Attitude(),Blend);
        const FVector Offset=FMath::Lerp(KeyA.At(),KeyB.At(),Blend);
        const FVector Scaled=FMath::Lerp(KeyA.Size(),KeyB.Size(),Blend)*Size;
        FVector Origin=Foot+Swing.RotateVector(Offset*Size);
        if(ClockSweep && Piece.Joint>=113 && Piece.Joint<=115){
            const FVector Axle(-.174+.113*(Piece.Joint-113),0.,3.366);
            const FVector Pin=Axle*Scaled;
            Origin+=Turn.RotateVector(Pin-Rewind.RotateVector(Pin));
            Turn=Turn*Rewind;
        }
        Put(Piece.Mesh,Origin,Turn.Rotator(),Scaled);
        if(Id==10&&Piece.Joint==0&&FCStringAnsi::Strcmp(Piece.Mesh,"C100B0")==0)NacreEyes(Origin,Turn,Scaled);
        if(hostile){
            TraceAnatomy(Id,Piece.Joint,Origin,Turn,Scaled);
            if(const auto* batch=Batches.Find(FName(Piece.Mesh))){
                const auto bounds=batch->Component->GetStaticMesh()->GetBoundingBox();
                const auto top=bounds.TransformBy(FTransform(Turn,Origin*100.,Scaled)).Max.Z;
                Crown[Id].Z=FMath::Max(Crown[Id].Z,top*.01+.18);
            }
        }
        if(Id==6){
            if(Piece.Joint==154)Grip=Origin+Turn.RotateVector(FVector(1.209,-1.372,2.447)*Scaled);
            if(Piece.Joint==119)Collar=Origin+Turn.RotateVector(FVector(1.807,-1.896,1.538)*Scaled);
        }
    }
    if(Id==6){
        if(!Returned){
            const float YawOffset=36.f+4.f*FMath::Sin(Time*1.62f);
            FVector Feet=Foot+Swing.RotateVector(FVector(1.09+.61*Pull,-2.92+.112*FMath::Sin(Time*1.7f),0)*Size);
            const Night::V TerrainAt={float(Feet.Y),-float(Feet.X)};
            Feet.Z+=Height(TerrainAt)-Height({float(Foot.Y),-float(Foot.X)});
            Collar=Rime(Feet,Heading+YawOffset,Size);
        }
        CourtChain(Grip,Collar,Size,Pull);
    }
}

// Single encounter for story tableaux, including the moon companion.
void Guardian(int Id,FVector Foot,float Heading,bool Returned=false,float Size=1,
              float Wind=0,float Strike=0,float Broken=0) {
    const int Clip=Broken>0?4:Strike>0?2:Wind>0?1:0;
    const float T=Clip==4?Broken:Clip==2?Strike:Clip==1?Wind:FMath::Frac(Time*.85f);
    CourtBody(Id,Foot,Heading,Returned,Size,Clip,T,Wind+Strike*.5f);
    if(Id==4)CourtBody(7,Foot+FRotator(0,Heading,0).RotateVector(FVector(-.3,3.2,1.6)*Size),
                      Heading-15.f,Returned,Size*.73f,Clip,T,Wind+Strike*.5f);
}

// All three shots and the spray use the 17 second simulation flight clock.
// Sample the spout at each droplet's birth to let it drift behind the whale.
FVector NacreAt(float T) const {
    return FVector(13.-1.9*T,5.4*(T-3.7),15.+2.55*FMath::Sin(.69f*T));
}
FRotator NacreFacing(float T) const {
    return FRotator(15.47f*FMath::Cos(.69f*T),109.41f,-9.74f*FMath::Sin(.90f*T));
}
void NacreCamera(FVector& Eye,FVector& Target,float& Fov) const {
    const float T=G.nacre.flight;
    Target=NacreAt(T);
    if(T<2.07f){
        const float U=FMath::SmoothStep(0.f,2.1f,T);
        Eye=FVector(-9+3*U,-2+3*U,3.6+2*U);
        Target+=FVector(0,4,-2.2);
        Fov=65-5*U;
    }else if(T<4.06f){
        const float U=FMath::SmoothStep(2.07f,4.06f,T);
        const FRotator Facing=NacreFacing(T);
        Eye=Target+Facing.RotateVector(FVector(6.48-2*U,-5.7+.86*U,.14-.39*U));
        Target+=Facing.RotateVector(FVector(5.01,-2.61,-.186));
        Fov=43;
    }else{
        const float U=FMath::SmoothStep(4.06f,6.5f,T);
        Eye=FVector(-23+6*U,19-10*U,16-11*U);
        Target+=FVector(0,-.85*U,2.24-2.1*U);
        Fov=53+11*U;
    }
}
void NacrePassage() {
    const float T=G.nacre.flight;
    if(!G.nacre.serial || T>=17.f)return;
    CourtBody(10,NacreAt(T),109.41f,false,1,0,T/17.f,0);
    if(T<4.06f||T>7.4f)return;
    for(int J=0;J<246;J++){
        const float Born=4.06f+.71f*FMath::Frac(J*.38261f);
        const float Age=T-Born;
        if(Age<=0||Age>=2.6f)continue;
        const float Across=3.71f*FMath::Sin(3.88322f*J);
        const float Along=2.75f*FMath::Cos(3.88322f*J);
        const float Rise=8.6f+6.f*FMath::Square(FMath::Sin(31.89f*J));
        FVector P=NacreAt(Born)+NacreFacing(Born).RotateVector(FVector(6.15,Across>0?.19:-.19,2.16));
        P+=FVector(-.75-.54*Age*Along,2.4+.64*Age*Across,Rise-5.8*Age)*Age;
        const float R=(.053f+.14f*FMath::Frac(J*.1753f))*FMath::SmoothStep(0.f,.16f,Age)*(1-FMath::SmoothStep(1.24f,2.6f,Age));
        if(R>.002f)Put("CSpray",P,FRotator(0,0,6.3f*Across),FVector(R,R,R*(1+.21f*FMath::Abs(Rise-11.6f*Age))));
    }
}

// At 0.75 s the bite tests a fixed sector, not the circular breach.
// Draw the jaws closing over precisely that sector. Keep cover clear.
void SnapWarning(){
    const auto& N=G.newt;
    constexpr float Contact=.75f;
    if(N.phase!=Sim::Snap || !N.slot || N.elapsed>=Contact+.09f)return;
    const float Stun=G.dead[N.slot-1].stun;
    if(Stun>0 && Stun+N.elapsed>=Contact)return;
    const float Heading=Yaw(N.facing);
    const float Half=FMath::RadiansToDegrees(FMath::Acos(Sim::NewtCos));
    const float Progress=FMath::Min(N.elapsed/Contact,1.f);
    const int Tint=N.elapsed<Contact?4:6;
    constexpr int Steps=20;
    V Previous{};
    for(int I=0;I<=Steps;++I){
        const V Dir=Forward(Heading+Half*(2.f*I/Steps-1.f));
        float Far=Sim::NewtReach;
        if(!G.clear(N.point,N.point+Dir*Far,.02f)){
            float Safe=0;
            for(int J=0;J<7;++J){
                const float Mid=(Safe+Far)*.5f;
                if(G.clear(N.point,N.point+Dir*Mid,.02f))Safe=Mid;
                else Far=Mid;
            }
            Far=Safe;
        }
        const V Edge=N.point+Dir*Far;
        if(I==0||I==Steps)Path(N.point,Edge,Tint,1.5f);
        if(I && G.clear(Previous,Edge,.02f))Ray(Pos(Previous,.14f),Pos(Edge,.14f),Tint,1.6f);
        if(I%2==0 && Far>.1f){
            const V Inside=Edge-Dir*FMath::Min(Far,.09f+Progress*.46f);
            Ray(Pos(Inside,.14f),Pos(Edge,.14f+.24f*Progress),Tint,1.8f);
        }
        Previous=Edge;
    }
}
void Court() {
    NacrePassage();
    using NS=Night::Simulation;
    const bool Returned=G.crossing.revolutions!=0;
    const auto& Crab=G.ink;
    if(Crab.slot>0 && Crab.slot<=Night::MaxDead){
        const auto& E=G.dead[Crab.slot-1];
        if(E.hp>0){
            const int Clip=Crab.phase==NS::Inscribe?1:Crab.phase==NS::Sever?2:Crab.phase==NS::Unbound?3:0;
            const float T=Clip?Crab.elapsed/(Clip==1?NS::InkDraw:Clip==2?NS::InkCut:NS::InkRest):FMath::Frac(Time);
            CourtBody(8,Pos(E.p,E.entryLift),Yaw(Clip?Crab.line:E.dir),Returned,1,Clip,T,0);
        }
    }
    const auto& Hunter=G.newt;
    if(Hunter.phase>=NS::Breach&&Hunter.phase<=NS::Shatter){
        const int Clip=Hunter.phase==NS::Breach?5:Hunter.phase==NS::Snap?2:
                       Hunter.phase==NS::Plunge?3:Hunter.phase==NS::Shatter?4:0;
        const float T=Clip?Hunter.elapsed/G.newtSeconds():FMath::Frac(Time*.52f);
        CourtBody(9,Pos(Hunter.point),Yaw(Hunter.facing),Returned,1,Clip,T,0);
        if(!Cinema())SnapWarning();
    }
    const auto& D=G.dragon;
    if(D.round<1 || D.round>6 || D.state==8 || D.state==10 || D.state==11)return;
    const bool stunned=G.court.staggerLeft>0&&D.state==3;
    const int Clip=stunned?3:D.state<=2?5:D.state==4?1:D.state==5?2:D.state==6?3:D.state==7?4:0;
    float T=Clip?D.phase:FMath::Frac(Time*.78f+.12f*D.walked);
    if(stunned)T=1-G.court.staggerLeft/2.6f;
    if(D.state<2)T=0;
    const float Pull=Clip==1?T:Clip==2?1.f-T:0.f;
    const auto Dir=Clip==1 || Clip==2?D.aim:D.dir;
    Herald();
    const bool Pair=D.round==4&&G.twinsApart();
    const bool Moon=D.round==4&&G.court.moonOnly;
    const bool Scissors=Pair&&(D.state==4||D.state==5)&&G.court.move==Sim::Shears;
    const float Heading=Yaw(Scissors?G.court.blade[0]:Dir);
    const float Vanish=D.state==7?FMath::Clamp((T-.66f)/.34f,0.f,1.f):0.f;
    const float Size=(D.round==6?1.f:D.scale)*(1.f-Vanish);
    const FVector anchor=ArrivalRoot();
    const bool MoonCasts=Pair&&G.court.move==Sim::Starfall&&(D.state==4||D.state==5);
    CourtBody(Moon?7:D.round,anchor,Heading,Returned,Size*(Moon?.81f:1.f),
              MoonCasts?0:Clip,MoonCasts?FMath::Frac(Time*.78f):T,MoonCasts?0:Pull);
    if(Pair){
        const bool Attacking=stunned||MoonCasts||Scissors||D.state<3;
        CourtBody(7,ArrivalRoot(true),Yaw(Scissors?G.court.blade[1]:G.court.twinDir),
                  Returned,Size*.81f,Attacking?Clip:0,Attacking?T:FMath::Frac(Time*.93f+.22f),Attacking?Pull:0);
    }
    if(D.round==4&&G.court.fallenLeft>0&&D.state!=7){
        const float broken=1.f-G.court.fallenLeft/1.5f;
        CourtBody(Moon?4:7,Pos(G.court.fallen,-4*broken*broken),Yaw(G.court.fallenDir),
                  Returned,D.scale*(Moon?1.f:.81f)*(1-Ramp(.7f,1,broken)),4,broken,0);
    }
}
void CourtSignals(){
    const auto& c=G.court;const auto& d=G.dragon;
    auto strip=[&](V p,V f,float width,float dist,bool hit){
        V s={-f.z*width,f.x*width};
        for(int n=-1;n<2;n++){
            V start=p+s*float(n);
            Path(start,start+f*dist,n==0&&hit?6:4,hit?3.f:1.f,hit?.41f:.16f);
        }
    };
    if(d.state==4||d.state==5){
        const bool hit=d.state==5; const int color=hit?6:4;
        if(c.marks){
            for(int j=0;j<c.marks;j++){Circle(c.mark[j],c.radius,4);Band(Pos(c.mark[j],.22),c.radius*(1-d.phase),color);
                if(hit)Ray(Pos(c.mark[j]),Pos(c.mark[j],15),4,7);
                else if(d.round==4)Ray(BossContact(G.courtOrigin()),Pos(c.mark[j],.19),3,.56f);}
        }else if(c.move==Sim::Sunbreak||c.move==Sim::Moonfall){
            Circle(d.p,c.radius,4,2);
            if(c.move==Sim::Moonfall)Circle(d.p,c.reach,4);
            for(int i=0;i<32;i++)Path(d.p+Forward(i*11.25f)*(c.move==Sim::Moonfall?c.radius:0),d.p+Forward(i*11.25f)*(c.move==Sim::Moonfall?c.reach:c.radius),4,.62f);
        }else if(c.move==Sim::Shears){
            for(int i=0;i<2;i++){
                const V source=i?c.twin:d.p;
                strip(source,c.blade[i],c.width,c.reach,hit);
                const int dye=i?3:5;
                const FVector mouth=BossContact(source);
                const FVector foot=Pos(source,.32f);
                Ray(mouth,foot,dye,hit?3.f:1.1f);
                if(hit)Ray(foot,Pos(source+c.blade[i]*c.reach,.32f),dye,2.2f);
                else Band(mouth,.78f*(1-d.phase),dye,FRotator(0,Yaw(c.blade[i]),90));
            }
        }
        else for(int j=0;j<(c.move==Sim::Midnight?4:1);j++)strip(d.p,Forward(Yaw(c.hand)+j*90),c.width,c.reach,hit);
    }
    if(G.ink.slot&&(G.ink.phase==Sim::Inscribe||G.ink.phase==Sim::Sever))strip(G.ink.origin,G.ink.line,Sim::InkWidth,G.ink.length,G.ink.phase==Sim::Sever);
    if(G.belowGlass())Circle(G.newt.point,Sim::NewtRadius,G.resonatorAt(G.newt.point)>=0?2:4);
}
