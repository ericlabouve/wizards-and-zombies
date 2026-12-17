// FSceneState members. This file shares the scene's materials, light helpers,
// component owner and transient effect pool.
TArray<FDragonBone> DragonBones;
FMesh* DragonRoot=nullptr;
FMesh* LairMesh=nullptr;
FMesh* MotherCrown=nullptr;
FMesh* FatherHorns=nullptr;
TArray<FMesh*> FallenParts;
float LandingYaw=0;
FMesh* AirShards[12]={};
FMesh* FireMesh=nullptr;
FMesh* WarningMesh=nullptr;
FMesh* BreathCursor=nullptr;
UPointLightComponent* DragonLamp=nullptr;
FVector LiveMuzzle=FVector::ZeroVector;
int DragonHead=-1,DragonJaw=-1;
float DragonMotion=0,DragonTrack=0,FireClock=0,DragonPulse=0;
bool bDragonFallback=false;
static constexpr float DragonStrideLength=172.f;
int DragonState=-1;
TArray<FVector> FirePoints,FireNormals;
TArray<FVector2D> FireUV;
TArray<FColor> FireColors;
TArray<int32> FireIndices;
TArray<FProcMeshTangent> FireTangents;

void BuildDragon(const Night::Simulation& Game)
{
    bDragonFallback=!LoadDragonBones(Map,DragonBones);
    if(bDragonFallback) DragonFallback(Map,DragonBones);
    FGeometry Empty;
    DragonRoot=MeshAt(Empty,FVector::ZeroVector);
    for(int J=0;J<DragonBones.Num();++J)
    {
        auto& B=DragonBones[J];
        if(B.Name==TEXT("head"))DragonHead=J;
        if(B.Name==TEXT("jaw"))DragonJaw=J;
        const bool Child=B.Parent>=0;
        B.Part=MeshAt(B.Geometry,Child?B.Pivot-DragonBones[B.Parent].Pivot:B.Pivot,true,
                      Child?DragonBones[B.Parent].Part:DragonRoot);
        // MeshAt has copied the immutable section data to the procedural mesh.
        B.Geometry.Sections.Empty();
    }
    DragonRoot->SetVisibility(false,true);
    FGeometry Lair;
    if(Map==0) DragonHoard(Lair);
    else if(Map==1) DragonFurnace(Lair);
    else DragonClutch(Lair);
    LairMesh=MeshAt(Lair,Position(Game.dragon.lair),true);
    LairMesh->SetVisibility(false);
    DragonLamp=Light(Position(Game.dragon.lair,2.f),DragonColors[Map],0,610);
    DragonLamp->SetVisibility(false);
}

// Match the lateral damage test in Simulation::inFire, in centimetres.
static float FireRadiusCM(float Scale,float Along){return 93.f*Scale+.23f*Along;}

// State 5 emits a continuous, bounded volume made from interleaved tongues.
// Shared rings and indices are initialized once. Updating the existing buffer
// avoids allocating one component per puff of fire.
void DragonWarning(const Night::Simulation& Game,bool Entered)
{
    const auto& D=Game.dragon;
    if(BreathCursor && D.state!=4) BreathCursor->SetVisibility(false);
    if((D.state!=4 && D.state!=5) || D.breathLength<.05f)
    {
        if(WarningMesh && WarningMesh->IsVisible()) WarningMesh->SetVisibility(false);
        if(BreathCursor && BreathCursor->IsVisible()) BreathCursor->SetVisibility(false);
        return;
    }
    if(Entered || !WarningMesh)
    {
        FGeometry Outline;
        const uint32 Hue=D.round==5?Blood:DragonColors[Map];
        const float Length=D.breathLength*100;
        for(int Side:{-1,1}) for(int I=0;I<12;I++)
        {
            const float A=Length*I/12,B=Length*(I+.69f)/12;
            Outline.Rod(FVector(A,Side*FireRadiusCM(D.scale,A),3),FVector(B,Side*FireRadiusCM(D.scale,B),3),2.7f,1.5f,Hue,4);
        }
        const FVector Mouth=Position(D.p+D.aim*(2.2f*D.scale));
        if(!WarningMesh) WarningMesh=MeshAt(Outline,Mouth);
        else { WarningMesh->ClearAllMeshSections();Fill(WarningMesh,Outline);}
        WarningMesh->SetWorldLocationAndRotation(Mouth,Position(D.aim).Rotation());
        WarningMesh->SetVisibility(true);
    }
    if(D.state==4)
    {
        if(!BreathCursor)
        {
            FGeometry Arrow;
            for(int Side:{-1,1}) Arrow.Rod(FVector(-23,Side*100,5),FVector(0,0,5),3,3,Lit|0xffdca1,5);
            BreathCursor=MeshAt(Arrow,FVector::ZeroVector);
        }
        const float Travel=D.phase*D.breathLength;
        BreathCursor->SetWorldLocationAndRotation(Position(D.p+D.aim*(2.2f*D.scale+Travel)),Position(D.aim).Rotation());
        BreathCursor->SetWorldScale3D(FVector(FMath::Min(1.f,Travel*3.f),FireRadiusCM(D.scale,Travel)*.01f,1));
        BreathCursor->SetVisibility(true);
    }
}

void DragonFlame(const Night::Simulation& Game,float Dt,bool Entered)
{
    constexpr int Tongues=7,Rows=13,Cols=4;
    const auto& D=Game.dragon;
    if(D.state!=5 || D.breathLength<=.04f)
    {
        if(FireMesh && FireMesh->IsVisible()) FireMesh->SetVisibility(false);
        return;
    }
    const FVector Direction=Position(D.aim).GetSafeNormal();
    const FVector Mouth=Position(D.p+D.aim*(2.2f*D.scale),2.9f*D.scale);
    const float Length=D.breathLength*100;
    if(Direction.IsNearlyZero()){if(FireMesh)FireMesh->SetVisibility(false);return;}
    const FVector Delta=LiveMuzzle-Mouth;
    const FVector Socket(Delta|Direction,Delta|(Up^Direction),Delta.Z);
    bool First=!FireMesh;
    if(First)
    {
        FGeometry Empty;
        FireMesh=MeshAt(Empty,Mouth);
        const int Vertices=Tongues*Rows*Cols;
        FirePoints.SetNumUninitialized(Vertices);
        FireNormals.SetNumUninitialized(Vertices);
        FireUV.Init(FVector2D(.5,.5),Vertices);
        FireColors.SetNumUninitialized(Vertices);
        FireIndices.Reserve(Tongues*(Rows-1)*Cols*6);
        for(int T=0;T<Tongues;++T)for(int R=0;R<Rows-1;++R)for(int C=0;C<Cols;++C)
        {
            const int A=(T*Rows+R)*Cols+C,B=(T*Rows+R)*Cols+(C+1)%Cols;
            FireIndices.Append({A,A+Cols,B,B,A+Cols,B+Cols});
        }
    }
    FireMesh->SetVisibility(true);
    FireMesh->SetWorldLocationAndRotation(Mouth,Direction.Rotation());
    FireClock-=Dt;
    if(!First && !Entered && FireClock>0)return;
    FireClock=1.f/32;
    for(int T=0;T<Tongues;++T)for(int R=0;R<Rows;++R)
    {
        const float X=float(R)/(Rows-1);
        const float Full=X*Length;
        const float Envelope=FMath::Min(1.f,X*9.f+.16f)*(1.f-.42f*Ease((X-.86f)/.14f));
        const float Circ=6.283f*T/(Tongues-1)+Game.age*(T%2?3.8f:-2.5f)-X*(5+T%3);
        const float Edge=FMath::Min(FireRadiusCM(D.scale,Full),Full*.37f+3);
        const float Drift=T==0?0.f:Edge*.61f*Envelope;
        const float Tube=FMath::Max(.6f,Edge*(T==0?.37f:.24f)*Envelope*
            (1+.24f*FMath::Sin(Game.age*17-X*18+T)));
        const float Y=FMath::Cos(Circ)*Drift, Z=FMath::Sin(Circ)*Drift;
        const float Ground=-(290.f*D.scale-40.f)*FMath::Min(1.f,Full/680.f);
        for(int C=0;C<Cols;++C)
        {
            const float Angle=2*PI*C/Cols+.25f*Circ;
            const FVector N(0,FMath::Cos(Angle),FMath::Sin(Angle));
            const int I=(T*Rows+R)*Cols+C;
            const float Blend=1.f-Ease(Full/130.f);
            FirePoints[I]=FVector(FMath::Clamp(Full+Socket.X*Blend,0.,double(Length)),Y+Socket.Y*Blend,Ground+Z+Socket.Z*Blend)+N*Tube;
            FireNormals[I]=N;
            const float Heat=FMath::Clamp(1.f-X*.78f+FMath::Sin(Circ+Angle)*.10f,0.f,1.f);
            const FColor Cool=D.round==5?FColor(145,7,37):Map==0?FColor(222,61,6):Map==1?FColor(198,32,7):FColor(92,162,37);
            const FColor Hot=D.round==5?FColor(255,229,174):Map==2?FColor(255,244,163):FColor(255,235,139);
            FireColors[I]=FColor(FMath::Lerp(float(Cool.R),float(Hot.R),Heat),FMath::Lerp(float(Cool.G),float(Hot.G),Heat),
                                 FMath::Lerp(float(Cool.B),float(Hot.B),Heat),255);
        }
    }
    if(First)
    {
        FireMesh->CreateMeshSection(0,FirePoints,FireIndices,FireNormals,FireUV,FireColors,FireTangents,false);
        FireMesh->SetMaterial(0,Paint(VertexPaint|Lit|0xffffff));
    }
    else FireMesh->UpdateMeshSection(0,FirePoints,FireNormals,FireUV,FireColors,FireTangents);
}

void LeaveGuardianRemains()
{
    // Freeze the articulated pose in world space before reusing its live joints.
    // The same body sections serve both fallen poses. Reposition them when
    // Big Mamma falls and leave her crown on the old head, off the live rig.
    if(FallenParts.IsEmpty()){
        FGeometry Empty;
        for(const auto& B:DragonBones){
            auto* Statue=MeshAt(Empty,FVector::ZeroVector,true);
            for(int S=0;S<B.Part->GetNumSections();++S){
                if(auto* Section=B.Part->GetProcMeshSection(S)){
                    Statue->SetProcMeshSection(S,*Section);
                    Statue->SetMaterial(S,B.Part->GetMaterial(S));
                }
            }
            FallenParts.Add(Statue);
        }
    }
    for(int I=0;I<DragonBones.Num();++I)
        FallenParts[I]->SetWorldTransform(DragonBones[I].Part->GetComponentTransform());
    if(MotherCrown)MotherCrown->AttachToComponent(FallenParts[DragonHead],FAttachmentTransformRules::KeepWorldTransform);
}

void CrownMatriarch()
{
    if(MotherCrown || DragonHead<0)return;
    FGeometry Crown;
    for(int S:{-1,1}){
        for(int J=0;J<4;++J){
            const FVector Root(-36+11*J,S*(12+J*5.7f),26-J*2.6f);
            const FVector Joint=Root+FVector(10,S*(8+J*3.5f),18+J*5.f);
            Crown.Rod(Root,Joint,6.6f,4.7f,Gold,7);
            Crown.Rod(Joint,Joint+FVector(13,S*7.3f,18+J*4.2f),4.7f,.2f,0xe1c78e,7);
        }
        Crown.Rod(FVector(-40,0,29),FVector(-20,28*S,22),3.7f,5.6f,Gold,7);
    }
    Crown.Gem(FVector(-41,0,31),7.5f,14,Blood);
    MotherCrown=MeshAt(Crown,FVector::ZeroVector,true,DragonBones[DragonHead].Part);
}

void CrownPatriarch()
{
    if(FatherHorns || DragonHead<0)return;
    FGeometry Horns;
    for(int S:{-1,1}){
        const FVector Root(-16,22*S,25),Heel(2,59*S,46),Bend(-15,88*S,63),Hook(-47,92*S,83);
        Horns.Rod(Root,Heel,18.5f,15.6f,0x422435,7);
        Horns.Rod(Heel,Bend,15.5f,11.4f,0x955448,7);
        Horns.Rod(Bend,Hook,11.4f,7.3f,0xdeae79,7);
        Horns.Rod(Hook,FVector(-71,75*S,102),7.3f,.2f,0xffe9ba,7);
        Horns.Rod(FMath::Lerp(Heel,Root,.26f),Heel,18,17.3f,0xec9540,7);
        Horns.Rod(FMath::Lerp(Bend,Heel,.17f),Bend,13.9f,13,0xfad27a,7);
        const FVector Spur(-29,55*S,-19);
        Horns.Rod(FVector(-22,35*S,5),Spur,10.5f,7.2f,0x97524a,7);
        Horns.Rod(Spur,FVector(-57,59*S,-36),7.2f,.3f,0xf5d4a1,7);
    }
    Horns.Rod(FVector(-28,0,32),FVector(-39,0,60),10.5f,.3f,Lit|0xff733a,7);
    FatherHorns=MeshAt(Horns,FVector::ZeroVector,true,DragonBones[DragonHead].Part);
    // Tint the live scutes once, after the fallen mesh has been copied.
    for(const auto& Bone:DragonBones)for(int I=0;I<Bone.Part->GetNumSections();++I){
        if(auto* Section=Bone.Part->GetProcMeshSection(I)){
            FProcMeshSection Crimson=*Section;
            for(auto& Vertex:Crimson.ProcVertexBuffer){
                Vertex.Color.G=uint8(Vertex.Color.G*.38f);
                Vertex.Color.B=uint8(Vertex.Color.B*.41f);
            }
            Bone.Part->SetProcMeshSection(I,Crimson);
        }
    }
    DragonLamp->SetLightColor(Tint(0xff341e),true);
}

void DisplayAirShards(const Night::Simulation& Game)
{
    for(int J=0;J<12;++J){
        Night::V Ground;float Height;
        if(Game.dragon.state!=9||!Game.flyingShard(J,Ground,Height)){
            if(AirShards[J] && AirShards[J]->IsVisible())AirShards[J]->SetVisibility(false);
            continue;
        }
        if(!AirShards[J]){
            FGeometry Gem;
            Gem.Rod(-Up*12,FVector::ZeroVector,0,7.2f,Lit|0x159cae,5);
            Gem.Rod(FVector::ZeroVector,Up*8,7.2f,0,Lit|0x52efc5,5);
            AirShards[J]=MeshAt(Gem,FVector::ZeroVector);
        }
        AirShards[J]->SetVisibility(true);
        AirShards[J]->SetWorldLocationAndRotation(Position(Ground,Height),FRotator(15*J+Game.age*67,Game.age*112+J*22,0));
    }
}

// The rig faces -X. Solve from its current shoulder to the moving toe,
// keeping the knee on the same side of the leg as the original pose.
void PlantDragonFoot(const FDragonBone& Lower,float Side,bool Rear,float Stride,float Scale,float Height)
{
    if(Lower.Parent<0)return;
    auto* Hip=DragonBones[Lower.Parent].Part;
    auto* Knee=Lower.Part;
    const FVector LocalToe=bDragonFallback?FVector(-61,Side*10,-86):
        FVector(Rear?96:-102,Side*(Rear?84:73),2.3)-Lower.Pivot;
    const FVector A=Hip->GetComponentLocation(),B=Knee->GetComponentLocation();
    const FVector C=Knee->GetComponentTransform().TransformPosition(LocalToe);
    // Four beats per cycle. In stance the toe travels backward exactly as
    // far as the body moves forward. Lift and recover in the final 40%.
    const float Phase=FMath::Fmod(Stride+(Side<0?0.f:.5f)+(Rear?.25f:0.f),1.f);
    const float Swing=FMath::Clamp((Phase-.6f)/.4f,0.f,1.f);
    FVector LocalGoal=Lower.Pivot+LocalToe;
    LocalGoal.X-=DragonStrideLength*(.3f-Phase+Ease(Swing));
    LocalGoal.Z+=19.f*FMath::Square(FMath::Sin(PI*Swing))-Height;
    const FVector Target=FMath::Lerp(C,DragonRoot->GetComponentTransform().TransformPosition(LocalGoal),double(DragonMotion));
    const double UpperLength=(B-A).Size(),LowerLength=(C-B).Size();
    const FVector Direction=(Target-A).GetSafeNormal();
    if(UpperLength<1 || LowerLength<1 || Direction.IsNearlyZero())return;
    const double Reach=FMath::Clamp((Target-A).Size(),FMath::Abs(UpperLength-LowerLength)+.1,UpperLength+LowerLength-.1);
    const double Along=(Reach*Reach+UpperLength*UpperLength-LowerLength*LowerLength)/(2*Reach);
    const FVector Pole=((B-A)-Direction*((B-A)|Direction)).GetSafeNormal();
    if(Pole.IsNearlyZero())return;
    const FVector NewKnee=A+Direction*Along+Pole*FMath::Sqrt(FMath::Max(0.,UpperLength*UpperLength-Along*Along));
    Hip->SetWorldRotation(FQuat::FindBetweenVectors(B-A,NewKnee-A)*Hip->GetComponentQuat());
    const FVector Joint=Knee->GetComponentLocation();
    const FVector Tip=Knee->GetComponentTransform().TransformPosition(LocalToe);
    Knee->SetWorldRotation(FQuat::FindBetweenVectors(Tip-Joint,Target-Joint)*Knee->GetComponentQuat());
    // A heel can become the lowest point as the shin rolls over the toe.
    const FVector Heel=LocalToe+(bDragonFallback?FVector(37,-Side,11):FVector(50,0,3.2));
    const auto& Foot=Knee->GetComponentTransform();
    const double Bottom=FMath::Min(Foot.TransformPosition(LocalToe).Z,Foot.TransformPosition(Heel).Z);
    if(Bottom<0)Hip->AddWorldOffset(Up*FMath::Min(-Bottom,20.*Scale));
}

void DrawDragon(const Night::Simulation& Game,float Dt)
{
    const auto& D=Game.dragon;
    const bool Entered=DragonState!=D.state;
    if(D.state==12 && DragonState==11)LeaveGuardianRemains();
    DragonState=D.state;
    if(!DragonRoot) BuildDragon(Game);
    DisplayAirShards(Game);
    if((!D.state&&!D.round) || D.state==10)
    {
        if(Entered) { DragonRoot->SetVisibility(false,true);LairMesh->SetVisibility(false);DragonLamp->SetVisibility(false); }
        return;
    }
    if(D.state==8 && !Entered) return;
    if(Entered){
        DragonRoot->SetVisibility(true,true);LairMesh->SetWorldLocation(Position(D.lair));
        LairMesh->SetVisibility(true);DragonPulse=0;
        DragonRoot->SetWorldScale3D(FVector(D.scale));
        if(D.round==4)CrownMatriarch();
        if(D.round==5)CrownPatriarch();
    }
    const float P=FMath::Clamp(D.phase,0.f,1.f);
    const float Rise=D.state<=1?0.f:D.state==2?Ease(P):1.f;
    const float Roar=D.state==2?Ease(P/.25f)*(1.f-Ease((P-.71f)/.29f)):0.f;
    const float Draw=D.state==4?Ease(P):D.state==5?1.f:0.f;
    const float Death=D.state==7?Ease(P):(D.state==8||D.state==11)?1.f:0.f;
    const float Stun=D.state==6?FMath::Sin(PI*P):0.f;
    const float Hit=FMath::Clamp(D.hurt*6,0.f,1.f);
    const FVector PositionNow=Position(D.p);
    const float Stride=FMath::Fmod(D.walked*100.f/(D.scale*DragonStrideLength),1.f);
    const bool Walking=D.state==3&&D.walkSpeed>.01f;
    DragonMotion=(D.state==3||D.state==4||D.state==13)?
        FMath::Clamp(DragonMotion+Dt*(Walking?7.f:-8.f),0.f,1.f):0.f;
    const float Gait=FMath::Sin(2*PI*Stride)*DragonMotion;
    const float Breath=FMath::Sin(Game.age*(D.state<=1?.72f:1.34f))*(1-Death);
    const auto Facing=(D.state==4||D.state==5||D.state==13)?D.aim:D.dir;
    const float TargetYaw=FMath::RadiansToDegrees(FMath::Atan2(-Facing.x,Facing.z));
    const auto Prey=Game.party[Game.closestHuman(D.p)].p-D.p;
    const float PreyYaw=FMath::RadiansToDegrees(FMath::Atan2(-Prey.x,Prey.z));
    const float Track=D.state==3?FMath::Clamp(FMath::FindDeltaAngleDegrees(TargetYaw,PreyYaw),-28.f,28.f):0.f;
    DragonTrack+=(Track-DragonTrack)*(1-FMath::Exp(-4.3f*Dt));
    if(D.state<=1 || D.state==12)LandingYaw=TargetYaw;
    float Yaw=D.state==2?LandingYaw+FMath::FindDeltaAngleDegrees(LandingYaw,TargetYaw)*Ease(P/.72f):TargetYaw;
    if(D.state==14)Yaw-=360.f*Ease((P-.35f)/.47f);
    const bool Swoop=D.state==12 && D.round==5 && Game.map!=1;
    FVector Approach=FVector::ZeroVector;
    if(Swoop){
        const float U=1-P,Back=36*U*U,SideOffset=40*P*U*U*U;
        Approach=Position({SideOffset*Facing.z-Back*Facing.x,-SideOffset*Facing.x-Back*Facing.z});
        Yaw-=FMath::RadiansToDegrees(FMath::Atan2(40*U*(1-4*P),72.f));
    }
    // Rest meshes use a 1.9 m body pivot. Keep feet against their floor
    // during the collapse while the hips roll onto one flank.
    const float Height=-38*(1-Rise)-64*Death-12*Stun+(1.6f+1.4f*Rise)*Breath
                      -DragonMotion*(11.f+2.2f*FMath::Cos(4*PI*Stride));
    DragonRoot->SetWorldLocationAndRotation(PositionNow+Approach+Up*(Height*D.scale+100*D.height),FRotator(0,Yaw,0));
    for(int I=0;I<DragonBones.Num();++I)
    {
        auto& B=DragonBones[I];
        const FString& N=B.Name;
        const float Side=N.EndsWith(TEXT("L"))?-1.f:1.f;
        FRotator Rot=FRotator::ZeroRotator;
        if(N==TEXT("body")) Rot=FRotator(3*(1-Rise)+8*Stun-11*Death-4*Roar,3*Gait,1.5f*Gait+45*Death);
        else if(N.StartsWith(TEXT("neck"))) Rot=FRotator(19*(1-Rise)-11*Roar+2*Breath+(D.state==4?-10.5f:.7f)*Draw+9*Death-5*Stun,
                  (1-Draw)*(1-Death)*FMath::Sin(Game.age*.71f+I)*5+.34f*DragonTrack,4*Hit);
        else if(N==TEXT("head")) Rot=FRotator(8*(1-Rise)-15*Roar-6*Draw+6*Death-10*Hit,(1-Draw)*Breath*4+.32f*DragonTrack,8*Stun);
        else if(N==TEXT("jaw")) Rot=FRotator(3*Rise+Roar*(36+1.6f*FMath::Sin(42*P))+Draw*(D.state==5?29+3*Breath:21)+8*Stun+12*Death,0,0);
        else if(N.StartsWith(TEXT("tail")))
        {
            const int Segment=N.EndsWith(TEXT("3"))?3:N.EndsWith(TEXT("2"))?2:1;
            Rot=FRotator(8*(1-Rise)-3*Breath+5*Death,(1-Death)*(10+Segment*2)*FMath::Sin(Game.age*1.25f-Segment*.52f)+6*Death,
                         Stun*12);
        }
        else if(N.StartsWith(TEXT("wing")) || N.StartsWith(TEXT("sail")))
        {
            const bool Outer=N.StartsWith(TEXT("sail"));
            const float Raise=D.state==2?FMath::Sin(PI*P)*28:0;
            Rot=FRotator(2*Gait,Side*((1-Rise)*(Outer?29:16)+5*Draw+19*Death+(Outer?0:17)*DragonMotion),
                Side*((Outer?22:32)*(1-Rise)-Raise-13*Draw+6*Breath*Rise+21*Stun+44*Death));
        }
        else
        {
            const bool Lower=N.StartsWith(TEXT("wrist"))||N.StartsWith(TEXT("hock"));
            if(!Lower && B.Parent>=0)B.Part->SetRelativeLocation(B.Pivot-DragonBones[B.Parent].Pivot);
            Rot=FRotator((Lower?-17.f:8.f)*(1-Rise)+(Lower?-19.f:11.f)*Death,
                         Side*Death*17,Side*(3*(1-Rise)+Stun*4+Death*15));
        }
        if(D.state==9||D.state==12||D.state==15){
            const bool Rising=D.state==9;
            const float Air=D.state==15?FMath::Sin(PI*P):Rising?Ease(P/.18f):1.f-Ease((P-.79f)/.21f);
            const float Beat=P*(Rising?3.15f:Swoop?2.5f:3.55f)*2*PI;
            if(N.StartsWith(TEXT("wing"))){
                Rot.Roll=-Side*(14.9f+40.1f*FMath::Cos(Beat))*Air;
                Rot.Yaw=Side*(7.4f+12.f*FMath::Sin(Beat))*Air;
            }else if(N.StartsWith(TEXT("sail")))Rot.Roll=-Side*(-8.6f+24.6f*FMath::Cos(Beat-.74f))*Air;
            else if(N.StartsWith(TEXT("fore")))Rot.Pitch-=32*Air;
            else if(N.StartsWith(TEXT("wrist")))Rot.Pitch+=53*Air;
            else if(N.StartsWith(TEXT("hind")))Rot.Pitch+=38*Air;
            else if(N.StartsWith(TEXT("hock")))Rot.Pitch-=50*Air;
            else if(N==TEXT("body")){
                if(Swoop){
                    Rot.Pitch+=(29.8f-39.5f*Ease((P-.44f)/.34f))*Air;
                    Rot.Roll+=20.f*FMath::Sin(PI*P)*Air;
                }else Rot.Pitch+=(Rising?12.6f:-9.8f)*Air;
            }
        }else if(D.state==13){
            const float Wind=Ease(P/.43f),Sweep=Ease((P-.43f)/.18f),Hold=1.f-Ease((P-.63f)/.37f);
            if(N==TEXT("foreR")){
                Rot.Pitch-=(47*Wind-17*Sweep)*Hold;
                Rot.Roll+=(48*Wind-88*Sweep)*Hold;
            }else if(N==TEXT("wristR"))Rot.Pitch+=(40*Wind-64*Sweep)*Hold;
            else if(N==TEXT("body"))Rot.Yaw+=(13*Wind-32*Sweep)*Hold;
            else if(N==TEXT("jaw"))Rot.Pitch+=21*Wind*Hold;
        }
        B.Part->SetRelativeRotation(Rot);
        if(DragonMotion>0 && (N.StartsWith(TEXT("wrist"))||N.StartsWith(TEXT("hock"))))
            PlantDragonFoot(B,Side,N.StartsWith(TEXT("hock")),Stride,D.scale,Height);
    }
    LiveMuzzle=Position(D.p+D.aim*(2.2f*D.scale),2.9f*D.scale);
    if(DragonHead>=0 && DragonJaw>=0)
    {
        const FVector Rest(-220,0,290);
        const auto& Head=DragonBones[DragonHead];
        const auto& Jaw=DragonBones[DragonJaw];
        const FVector Upper=Head.Part->GetComponentTransform().TransformPosition(Rest-Head.Pivot);
        const FVector Lower=Jaw.Part->GetComponentTransform().TransformPosition(Rest-Jaw.Pivot);
        LiveMuzzle=FMath::Lerp(Upper,Lower,.44f);
    }
    DragonWarning(Game,Entered);
    DragonFlame(Game,Dt,Entered);
    const bool LitMuzzle=Swoop||(D.state>=2 && D.state<7);
    DragonLamp->SetVisibility(LitMuzzle);
    if(LitMuzzle)
    {
        DragonLamp->SetWorldLocation(LiveMuzzle);
        DragonLamp->SetIntensity(Swoop?1950.f:D.state==5 ? 4700+600*FMath::Sin(Game.age*19) : 190+730*Roar+2600*Draw+Hit*360);
    }
    if(Entered && (D.state==2 || D.state==7 || D.state==8))
    {
        const uint32 Color=D.state==8?Star:DragonColors[Map];
        Spawn(EShape::Ring,Color,PositionNow+Up*8,FVector::ZeroVector,.71f,2.8f);
        for(int I=0;I<12;I++)
        {
            const FVector Out=Radial(I*PI/6);
            Spawn(EShape::Shard,I%3?Color:Star,PositionNow+Out*95+Up*38,Out*148+Up*(74+I%4*32),
                  .57f+.03f*(I%5),6.f);
        }
    }
    DragonPulse-=Dt;
    if(DragonPulse<=0 && (D.state==4 || D.state==5))
    {
        DragonPulse=.12f;
        const FVector Inlet=Position(D.p+D.aim*(2.2f*D.scale),2.9f*D.scale);
        const FVector Fired=Position(D.aim).GetSafeNormal();
        const FVector End=Inlet+Fired*(D.breathLength*100);
        for(int I=0;I<3;I++)
        {
            const FVector Drift=Radial(Game.age*5+I*PI*.67f);
            if(D.state==4) Spawn(EShape::Shard,DragonColors[Map],LiveMuzzle+Drift*48,Drift*(-103)+Up*11,.41f,3.3f);
            else Spawn(EShape::Shard,I==2?Star:DragonColors[Map],
                FVector(End.X,End.Y,40)+Drift*15,Drift*64+Up*(71+I*32),.32f+.06f*I,4.f);
        }
    }
}
