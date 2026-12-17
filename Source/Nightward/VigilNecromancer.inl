// Aster's spell indicators are bounded, persistent meshes with no per-frame geometry rebuild.
FMesh* MageParts[6]={};
FMesh* MageMantle=nullptr;
FMesh* GraveLine=nullptr;
FMesh* GraveCircle=nullptr;
FMesh* BellStaff=nullptr;
FMesh* VotiveFlask=nullptr;
FMesh* SilverMirror=nullptr;
FMesh* EscapePortal=nullptr;
FGeometry ReturnBoltGeometry;
FMesh* ReturnBolts[Night::Simulation::MaxReflections]={};
int BoltOwners[Night::Simulation::MaxReflections]={};
int LastMageState=-1;
float SoulClock=0;

void BuildAster()
{
    FModel Portrait;
    for(int I=0;I<7;I++) Portrait.Joint[I]=Models[1].Joint[I];
    Portrait.Tip=Models[1].Tip;
    Portrait.Focus=Models[1].Focus;
    const bool bOwnPortrait=Portrait.Load(TEXT("aster.bin"),1,false,LitSurface!=nullptr);
    const auto& Base=bOwnPortrait?Portrait:Models[1];
    for(int I=0;I<6;I++) if(I==0 || Base.Parts[I].Sections.Num())
        MageParts[I]=MeshAt(Base.Parts[I],Base.Joint[I],true,I?MageParts[0]:nullptr,true);
    FGeometry Mantle,Staff;
    // Ribbed black chasuble and a radiating crown of pale funerary keys.
    Mantle.Rod(Up*15,Up*93,38,22,Ink,16);
    Mantle.Rod(Up*88,Up*144,23,29,Ink,16);
    Mantle.Rod(Up*141,Up*149,37,27,IronPlate,12);
    for(int I=0;I<9;I++){
        const float Angle=PI*.5f+PI*I/8;
        const FVector Across=Radial(Angle);
        Mantle.Rod(Up*144+Across*27,Up*162+Across*40,3.1f,2.1f,Gold);
        Mantle.Gem(Up*162+Across*40,4,9,Fossil);
    }
    for(int S:{-1,1}){
        Mantle.Rod(FVector(-27,S*17,135),FVector(-23,S*9,95),2.2f,1.4f,Gold);
        Mantle.Rod(FVector(-23,S*9,95),FVector(-33,S*16,19),1.4f,2.8f,Gold);
    }
    Mantle.Gem(FVector(-29,0,128),4,9,Violet);
    MageMantle=MeshAt(Mantle,FVector::ZeroVector,true,MageParts[0]);
    Staff.Rod(FVector::ZeroVector,Up*162,2.7f,2.1f,IronPlate,11);
    Staff.Rod(Up*148,Up*166,10,5,Gold,12);Staff.Gem(Up*144,3,8,Violet);
    const FVector StaffBase=Base.Tip-FVector(0,0,107);
    BellStaff=MeshAt(Staff,StaffBase-Base.Joint[3],true,MageParts[3]?MageParts[3]:MageParts[0]);
    // The lip and stopper sit above the grip. The vial follows the left arm
    // into a drinking pose, including when the character is scaled.
    FGeometry Flask;
    Flask.Rod(Up*-9,Up*-3,3,7,0x77406e,10);
    Flask.Rod(Up*-3,Up*4,7,5,0xd78fa7,10);
    Flask.Rod(Up*4,Up*9,5,2.2f,0x946879,10);
    Flask.Rod(Up*9,Up*13,2.2f,2.5f,Gold,10);
    Flask.Rod(Up*12,Up*15,3.1f,3.1f,Gold,10);
    Flask.Gem(FVector(-5.5,0,-1),1.6f,4,Flame);
    VotiveFlask=MeshAt(Flask,Base.Focus-(MageParts[4]?Base.Joint[4]:Base.Joint[0]),false,MageParts[4]?MageParts[4]:MageParts[0]);
    FGeometry Mirror;
    constexpr int Facets=24;
    auto Rim=[](int I){const float A=2*PI*I/Facets;return FVector(0,40*FMath::Cos(A),63*FMath::Sin(A));};
    for(int I=0;I<Facets;++I){
        const FVector A=Rim(I),B=Rim(I+1);
        auto& Glass=Mirror.Sections.FindOrAdd(MirrorSilver);
        Glass.Face(FVector(-5,0,0),A,B);
        Glass.Face(FVector(4,0,0),B,A);
        Mirror.Rod(A,B,2.1f,2.1f,Gold,6);
        if(I%6==0) Mirror.Gem(A,4.1f,6,Frost);
    }
    SilverMirror=MeshAt(Mirror,FVector::ZeroVector);
    SilverMirror->SetVisibility(false);
    FGeometry Portal;
    constexpr int Arcs=48;
    for(int I=0;I<Arcs;++I){
        const float A=2*PI*I/Arcs,B=2*PI*(I+1)/Arcs;
        const FVector P(0,160*FMath::Cos(A),245*FMath::Sin(A)),Q(0,160*FMath::Cos(B),245*FMath::Sin(B));
        auto& Sky=Portal.Sections.FindOrAdd(Lit|0x182142);
        Sky.Face(FVector::ZeroVector,P,Q);Sky.Face(FVector::ZeroVector,Q,P);
        Portal.Rod(P,Q,4.8f,4.8f,(I%8<3)?Frost:Violet,6);
        if(I%3==0)Portal.Gem(P*1.035f,3.2f,6,Fossil);
    }
    // Distant skyline on the side of the door facing the escaping wizard.
    Portal.Gem(FVector(-7,53,109),15,20,Lit|0xc7dff8);
    Portal.Box(FVector(-9,-26,-65),FVector(4,31,112),Ink);
    Portal.Rod(FVector(-9,-26,-13),FVector(-9,-26,89),19,.8f,Ink,5);
    Portal.Gem(FVector(-13,-26,-16),2,7,Flame);
    for(int I=0;I<13;I++)Portal.Gem(FVector(-8,95*FMath::Sin(3.3f*I),84+77*FMath::Cos(2.3f*I)),1.6f,2.6f,Frost);
    EscapePortal=MeshAt(Portal,FVector::ZeroVector);EscapePortal->SetVisibility(false);
    ReturnBoltGeometry.Gem(FVector::ZeroVector,9,9,Frost);
    ReturnBoltGeometry.Rod(FVector(-62,0,0),FVector(-3,0,0),.45f,5.5f,Frost,8);
    FGeometry Lane;
    for(int Side:{-1,1}) Lane.Rod(FVector(0,Side*90,0),FVector(100,Side*90,0),2.7f,2.7f,Violet,5);
    Lane.Rod(FVector(0,0,3),FVector(100,0,3),5,2,Violet,7);
    GraveLine=MeshAt(Lane,FVector::ZeroVector);GraveLine->SetVisibility(false);
    FGeometry Circle;Circle.Halo(Up*4,100,6,Violet);
    GraveCircle=MeshAt(Circle,FVector::ZeroVector);GraveCircle->SetVisibility(false);
}

void DrawAster(const Night::Simulation& Game,float Dt)
{
    const auto& D=Game.dragon;
    if(!D.state)return;
    if (LastMageState < 0) MageParts[0]->SetVisibility(true, true);
    if(D.state==8 && LastMageState==8 && Game.won)return;
    const bool Escape=Game.duelPhase==3;
    const float EscapeTime=Game.escapeClock;
    if(Escape){
        const float Open=Ease((EscapeTime-.35f)/1.8f)*(1-Ease((EscapeTime-5.55f)/1.60f));
        EscapePortal->SetVisibility(Open>.003f);
        EscapePortal->SetWorldLocationAndRotation(Position(Game.escapeGate,2.5f),Position(D.dir).Rotation());
        EscapePortal->SetWorldScale3D(FVector(1,Open,.2f+.8f*FMath::Sqrt(Open)));
        if(EscapeTime>=5.14f){
            MageParts[0]->SetVisibility(false,true);
            LastMageState=D.state;return;
        }
    }
    const bool Potion=Game.duelPhase==1;
    const float T=Game.potionProgress;
    const float Growth=Game.duelPhase>=2?1.f:Potion?Ease((T-.615f)/.385f):0.f;
    const float Scale=1+Growth;
    MageParts[0]->SetWorldScale3D(FVector(Scale));
    VotiveFlask->SetVisibility(Potion && T>=.21f && T<.76f);
    const bool Ward=!Potion && (Game.mirrorActive>0 || Game.mirrorWindup>0);
    SilverMirror->SetVisibility(Ward);
    if(Ward){
        const Night::V ToHero=(Game.party[0].p-D.p).unit();
        const float Open=Game.mirrorActive>0?1.f:.52f+.17f*FMath::Sin(Game.age*12);
        SilverMirror->SetWorldLocationAndRotation(Position(D.p+ToHero*(.67f*Scale),1.19f*Scale),Position(ToHero).Rotation());
        SilverMirror->SetWorldScale3D(FVector(Scale,Scale*Open,Scale*Open));
    }
    for(int I=0;I<Night::Simulation::MaxReflections;++I){
        const auto& Shot=Game.reflections[I];
        // Grow only to the number of overlapping reflections actually seen.
        if(!ReturnBolts[I]){
            if(!Shot.active||Potion)continue;
            ReturnBolts[I]=MeshAt(ReturnBoltGeometry,FVector::ZeroVector);
            BoltOwners[I]=-1;
        }
        ReturnBolts[I]->SetVisibility(Shot.active && !Potion);
        if(!Shot.active || Potion){BoltOwners[I]=-1;continue;}
        const FVector Flight=Position(Shot.to-Shot.from);
        const float Progress=FMath::Clamp(Shot.elapsed/Shot.duration,0.f,1.f);
        const float Height=(1-Progress)*1.24f*Scale+Progress*1.1f+.16f*FMath::Sin(PI*Progress);
        ReturnBolts[I]->SetWorldLocationAndRotation(Position(Shot.p,Height),Flight.Rotation());
        if(BoltOwners[I]!=Shot.owner){
            BoltOwners[I]=Shot.owner;
            ReturnBolts[I]->SetMaterial(0,Paint(Lit|Night::roster[Game.party[Shot.owner].type].color));
        }
    }
    const bool First=D.state!=LastMageState;
    const float Cast=Escape?Ease(EscapeTime/1.5f)*(1-Ease((EscapeTime-1.9f)/.7f)):Potion?0.f:D.state==4?Ease(D.phase):D.state==5?1.f:0.f;
    const float Fall=Escape?.30f*(1-Ease(EscapeTime/.9f)):Potion?.74f*Ease(T/.16f)*(1-Ease((T-.25f)/.20f)):D.state==7?Ease(D.phase):D.state==8?1.f:0.f;
    const float Idle=FMath::Sin(Game.age*2.45f)*(1-Fall);
    const float Facing=Position(D.dir).Rotation().Yaw+180.f;
    MageParts[0]->SetWorldLocationAndRotation(Position(D.p,.025f*Idle+.06f*Cast),FRotator(73*Fall,Facing,6*Fall));
    if(MageParts[3]) MageParts[3]->SetRelativeRotation(FRotator(-47*Cast+Idle*3,16*Cast,-19*Cast));
    if(Escape && EscapeTime>=Game.PortalCastEnd){
        const float Run=FMath::Sin((EscapeTime-Game.PortalCastEnd)*10.8f);
        for(int I=1;I<=2;I++)if(MageParts[I])MageParts[I]->SetRelativeRotation(FRotator((I==1?1:-1)*29*Run,0,0));
        if(MageParts[3]) MageParts[3]->SetRelativeRotation(FRotator(-14-23*Run,0,-6));
    }
    if(MageParts[4]){
        if(Potion){
            const float Sip=Ease((T-.26f)/.17f)*(1-Ease((T-.59f)/.15f));
            const FVector Shoulder=Models[1].Joint[4],Rest=(Models[1].Focus-Shoulder).GetSafeNormal();
            const FVector ToLips=(FVector(-16,2,164)-Shoulder).GetSafeNormal();
            const FQuat Raise=FQuat::FindBetweenNormals(Rest,ToLips);
            MageParts[4]->SetRelativeRotation(FQuat::Slerp(FQuat::Identity,Raise,Sip));
            VotiveFlask->SetRelativeRotation(FRotator(61*Sip,0,-18*Sip));
        }else if(Escape && EscapeTime>=Game.PortalCastEnd) MageParts[4]->SetRelativeRotation(FRotator(-14+23*FMath::Sin((EscapeTime-Game.PortalCastEnd)*10.8f),0,6));
        else MageParts[4]->SetRelativeRotation(FRotator(-30*Cast,-17*Cast,24*Cast));
    }
    const bool Attack=!Potion && (D.state==4||D.state==5);
    const bool Line=Attack&&Game.attackKind==0&&D.breathLength>.01f;
    GraveLine->SetVisibility(Line);
    if(Line){
        GraveLine->SetWorldLocationAndRotation(Position(D.p,D.state==4?.06f:.65f),Position(D.aim).Rotation());
        GraveLine->SetWorldScale3D(FVector(D.breathLength,1,D.state==4?.8f:2.4f));
    }
    const bool Circle=Attack&&Game.attackKind!=0;
    GraveCircle->SetVisibility(Circle);
    if(Circle){
        const float Radius=Game.attackKind==1?(D.state==4?7.f:FMath::Max(.1f,7.f*D.phase)):2.f+D.phase*.55f;
        GraveCircle->SetWorldLocation(Position(D.p,.025f));GraveCircle->SetWorldScale3D(FVector(Radius,Radius,1));
    }
    SoulClock-=Dt;
    if(Attack && D.state==5 && SoulClock<=0){
        SoulClock=.15f;
        const FVector Center=Position(D.p,Game.attackKind==0?1.56f*Scale:.15f);
        if(Game.attackKind==0){
            Spawn(EShape::Beam,Violet,Center,Position(D.aim)*D.breathLength,.17f,4.4f);
        }else{
            const float Radius=Game.attackKind==1?700*D.phase:140;
            for(int I=0;I<7;I++){
                const FVector Ray=Radial(Game.age*1.3f+2*PI*I/7);
                Spawn(EShape::Shard,Violet,Center+Ray*Radius,Ray*35+Up*(Game.attackKind==1?62:290),.47f,3.2f);
            }
        }
    }
    if(First&&D.state==7)Spawn(EShape::Ring,Violet,Position(D.p,.08f),FVector::ZeroVector,.8f,3.2f);
    LastMageState=D.state;
}
