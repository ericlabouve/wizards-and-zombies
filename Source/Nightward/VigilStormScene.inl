// Inside Vigil::FSceneState. The trail moves past a local origin so distance
// can grow throughout the chase without rebasing player, camera or spell coordinates.
using FFlight = Night::Stormflight;
struct FWingedMount { FMesh* Part[12]{}; };
FWingedMount Mounts[3];
FMesh *StormDeck=nullptr,*StormWall=nullptr,*StormRoad=nullptr,*StormArches[4]{};
FMesh *SkyDoors[3]{},*StormGas[8]{},*StormBolt[8]{},*StormCast[8]{},*StormMark[8]{},*StormWard[2]{};
FMesh* StormLock=nullptr;
FSection RoadStrip;
float SkyClock=0;

static FVector AirPoint(float X,float Y,float Z){return FVector(-Z,X,Y)*100.;}

bool LoadMount(const TArray<uint8>& Bytes,int Seat)
{
    // Tools/export-unicorns.mjs packs joint-local vertices and two colourways.
    int At=0;
    for(int I=0;I<12;++I)
    {
        if(At+24>Bytes.Num())return false;
        const uint8* Header=Bytes.GetData()+At;
        uint32 N,K;int32 Parent;float V[3];
        FMemory::Memcpy(&N,Header,4);FMemory::Memcpy(&K,Header+4,4);
        FMemory::Memcpy(&Parent,Header+8,4);FMemory::Memcpy(V,Header+12,12);
        if(!N || N>65535 || !K || K%3 || K>500000 || Parent>=I ||
           At+24+16*N+K*2>uint32(Bytes.Num()))return false;
        FGeometry G;
        auto& S=G.Sections.FindOrAdd(VertexPaint|0xffffff);
        for(uint32 J=0;J<N;++J){
            const uint8* P=Header+24+16*J;
            int16 A[3];FMemory::Memcpy(A,P,6);
            S.Points.Add(AirPoint(A[0]/4096.f,A[1]/4096.f,A[2]/4096.f));
            S.Normals.Add(FVector(-int8(P[8]),int8(P[6]),int8(P[7])).GetSafeNormal());
            const auto* C=P+(Seat==2?12:9);
            S.Colors.Add(FColor(C[0],C[1],C[2]));S.UV.Add(FVector2D::ZeroVector);
        }
        for(uint32 J=0;J<K;++J){
            uint16 Index;FMemory::Memcpy(&Index,Header+24+16*N+2*J,2);
            if(Index>=N)return false;
            S.Indices.Add(Index);
        }
        auto& M=Mounts[Seat];
        M.Part[I]=MeshAt(G,AirPoint(V[0],V[1],V[2]),true,M.Part[Parent<0?0:Parent]);
        At+=24+16*N+2*K;
    }
    return true;
}

void RideSky(int Seat,FVector Foot,float Heading,float Lift,float Bank,float Tilt=0)
{
    auto& M=Mounts[Seat];
    if(!M.Part[0])return;
    const float Beat=SkyClock*4.74f+Seat*1.64f;
    M.Part[0]->SetWorldLocationAndRotation(Foot,FRotator(Tilt,Heading,34*Bank));
    if(!M.Part[1] || !M.Part[11])return;
    M.Part[1]->SetRelativeRotation(FRotator(59-67*Lift,6*FMath::Sin(Beat),0));
    for(int Side:{-1,1}){
        const int J=Side<0?2:7;
        M.Part[J]->SetRelativeScale3D(FVector(.66f+.34f*Lift,.56f+.44f*Lift,1));
        M.Part[J]->SetRelativeRotation(FRotator(0,Side*(1-Lift)*72,-Side*(Lift*(18.6f*FMath::Sin(Beat)+4)-9*(1-Lift))));
        for(int K=0;K<2;++K){
            const float Cycle=FMath::Sin(Beat+Side*.83f+K*2.55f);
            M.Part[J+1+2*K]->SetRelativeRotation(FRotator(Lift*((K?-36:44)+10*Side+12*Cycle),0,0));
            M.Part[J+2+2*K]->SetRelativeRotation(FRotator(Lift*((K?-22:-105)+10*Cycle),0,0));
        }
    }
}

void SkyGate(int I,FVector P,float Size)
{
    if(!SkyDoors[I]){
        FGeometry G;
        G.Halo(FVector::ZeroVector,100,3,I==2?Violet:Frost);
        G.Halo(FVector::ZeroVector,110,1.4f,Star);
        for(int J=0;J<24;++J)G.Gem(Radial(J*PI/12)*105,3,7,Star);
        SkyDoors[I]=MeshAt(G,P);
    }
    SkyDoors[I]->SetVisibility(Size>.001f);
    SkyDoors[I]->SetWorldLocationAndRotation(P,FRotator(90,0,SkyClock*62));
    SkyDoors[I]->SetWorldScale3D(FVector(Size));
}

void StormBuild(const Night::Simulation& Game)
{
    TrimSchools();
    // Retire every dungeon surface and effect, keeping the actor assets and
    // lighting components. Hidden primitives stay owned by this level's host.
    TArray<USceneComponent*> Old;
    Owner->GetComponents(Old);
    for(auto* C:Old){
        if(auto* Lamp=Cast<UDirectionalLightComponent>(C)){
            if(Lamp==HandFill)Lamp->SetVisibility(false);
            else Lamp->SetLightColor(Tint(0xffe7ca));
        }else if(auto* Mist=Cast<UExponentialHeightFogComponent>(C)){
            Mist->SetFogInscatteringColor(Tint(0xb3c5f4));
            Mist->SetFogDensity(.016f);Mist->SetFogCutoffDistance(48000);
        }else if(C!=Owner->GetRootComponent())C->SetVisibility(false);
    }
    FitRiders(Game);
    TArray<uint8> Bytes;
    FFileHelper::LoadFileToArray(Bytes,*(FPaths::ProjectContentDir()/TEXT("Data/unicorns.bin")));
    for(int I=0;I<3;++I)if(I==2 || I<Game.localPlayers){
        if(!LoadMount(Bytes,I))UE_LOG(LogTemp,Error,TEXT("Invalid unicorns.bin"));
    }
    BuildDragon(Game);
    FGeometry Air,Deck,Wall,Arch,Cloud,Bolt,Spell,Mark;
    FRandomStream Seed(902);
    // Reverse-wound sky dome and snow caps beyond the drifting cloud layer.
    for(int I=0;I<48;++I){
        const FVector A=Radial(I*PI/24)*52000,B=Radial((I+1)*PI/24)*52000;
        Air.Sections.FindOrAdd(Lit|0x798ce1).Quad(B-Up*50000,A-Up*50000,A+Up*50000,B+Up*50000);
        Air.Sections.FindOrAdd(Lit|0x657bea).Face(Up*50000,B+Up*50000,A+Up*50000);
        Air.Sections.FindOrAdd(Lit|0xabc1ee).Face(-Up*50000,A-Up*50000,B-Up*50000);
        const FVector P=A*Seed.FRandRange(.48f,.86f);
        const float H=Seed.FRandRange(1500,10500),W=Seed.FRandRange(3900,7300);
        Air.Rod(P-Up*14000,P+Up*(H-2500),W*1.7f,W*.37f,0x6876b1,7);
        Air.Rod(P+Up*(H-2500),P+Up*H,W*.37f,0,0xd8e8ff,7);
        Air.Gem(P*.68-Up*4200,4800,1700,0xd6d7f9);
    }
    Air.Rod(FVector(21000,-8000,4200),FVector(21024,-8000,4200),1040,1040,Star,40);
    MeshAt(Air,FVector::ZeroVector);
    Deck.Rod(-Up*720,Up*0,1030,1450,0x8393c5,32);
    Deck.Halo(Up*2,880,25,Gold);Deck.Halo(Up*3,420,6,Frost);
    for(int I=0;I<15;++I){
        const FVector P(1320+Seed.FRandRange(-60,60),(I-7)*182,0);
        Wall.Rod(P-Up*145,P+Up*Seed.FRandRange(850,1400),230,134,0x364465);
        Wall.Gem(P-FVector(75,0,0),115,230,0x637792);
    }
    StormDeck=MeshAt(Deck,FVector::ZeroVector);
    StormWall=MeshAt(Wall,FVector::ZeroVector,true);
    for(int I=0;I<32;++I){
        auto Rim=[](int K){return FVector(0,1085*FMath::Cos(PI*K/32),115+1085*FMath::Sin(PI*K/32));};
        Arch.Rod(Rim(I),Rim(I+1),11,11,Gold);
    }
    Arch.Gem(Up*1200,43,93,Frost);
    for(int I:{-1,1})Arch.Gem(FVector(0,I*1080,60),78,310,0x254783);
    for(auto& Gate:StormArches)Gate=MeshAt(Arch,FVector::ZeroVector);
    for(int I=0;I<16;++I){
        const FVector P=Seed.VRand()*52;
        Cloud.Gem(P,65,53,I%3?0x4e2361:0x58c77e);
        Cloud.Rod(P*2,P*2+Seed.VRand()*42,1,2,Jade,4);
    }
    Bolt.Gem(FVector::ZeroVector,37,32,Violet);
    Bolt.Rod(FVector::ZeroVector,FVector(320,13,22),17,1,Star);
    Spell.Gem(FVector::ZeroVector,16,17,Frost);
    Spell.Rod(FVector::ZeroVector,FVector(-187,0,0),10,1,Star);
    Mark.Halo(FVector::ZeroVector,100,6,Blood);
    for(int I=0;I<8;++I){
        StormGas[I]=MeshAt(Cloud,FVector::ZeroVector);
        StormBolt[I]=MeshAt(Bolt,FVector::ZeroVector);
        StormCast[I]=MeshAt(Spell,FVector::ZeroVector);
        StormMark[I]=MeshAt(Mark,FVector::ZeroVector);
    }
    for(auto& Ward:StormWard)Ward=MeshAt(RingShape,FVector::ZeroVector);
    StormLock=MeshAt(RingShape,FVector::ZeroVector);
    StormRoad=MeshAt(FGeometry{},FVector::ZeroVector);
}

// Fixed topology, updated in place. Six lanes of luminous colour and a
// scrolling highlight give the course speed without spawning track actors.
void StormTrack(const FFlight& R,bool Visible)
{
    StormRoad->SetVisibility(Visible);
    for(int I=0;I<4;++I){
        auto* Gate=StormArches[I];
        const float D=FMath::Fmod(438+96*I-FMath::Fmod(R.distance,384.f),384.f)-18;
        Gate->SetVisibility(Visible);
        if(Visible)Gate->SetWorldLocation(AirPoint(R.pathX(D),R.pathY(D),-D));
    }
    if(!Visible)return;
    constexpr float Edge[]={-10,-9.7f,-8,0,8,9.7f,10};
    constexpr uint32 Hues[]={0x67faff,0x3237a3,0x4944b4,0x185ab2,0x4243af,0x67faff};
    auto& S=RoadStrip;
    const bool FirstStrip=S.Points.Num()==0;
    S.Points.Reset();S.Colors.Reset();
    for(int I=0;I<=102;++I){
        const float D=4*I-20;
        const FVector Mid=AirPoint(R.pathX(D),R.pathY(D),-D);
        const float Pulse=.52f+.44f*FMath::Pow(FMath::Max(0.f,FMath::Cos((D+R.distance)*.25f)),7.f);
        for(int K=0;K<6;++K){
            FLinearColor C=Tint(Hues[K])*Pulse;C.A=1;
            const int A=S.Points.Num();
            for(int J=0;J<2;++J){
                S.Points.Add(Mid+FVector(0,Edge[K+J]*100,0));S.Colors.Add(C.ToFColor(false));
                if(FirstStrip){S.Normals.Add(Up);S.UV.Add(FVector2D::ZeroVector);}
            }
            if(FirstStrip && I)S.Indices.Append({A-12,A+1,A,A-12,A-11,A+1});
        }
    }
    if(FirstStrip){
        StormRoad->CreateMeshSection(0,S.Points,S.Indices,S.Normals,S.UV,S.Colors,S.Tangents,false);
        StormRoad->SetMaterial(0,Paint(VertexPaint|Lit|0xffffff));
    }else StormRoad->UpdateMeshSection(0,S.Points,S.Normals,S.UV,S.Colors,S.Tangents);
}

// The airborne flower follows its rider. Flight owns both the launch
// clock and the destination, including pauses behind storm clouds.
void PoseAirSentry(const Night::Simulation& Game,const FFlight& R,int Seat,FVector Foot,FVector Mark)
{
    const auto& Rider=R.players[Seat];
    const auto& Bloom=Rider.sentry;
    if(!Bloom.active || Rider.hp<=0)return;
    FSchoolCast Plant{};
    Plant.Seat=Seat;
    Plant.Hero=Rider.wizard;
    Plant.Slot=Bloom.slot;
    Plant.Time=float(Bloom.elapsed);
    Plant.LastPod=float(Bloom.shotTime);
    Plant.Start=Foot;
    const float Flank=Seat?1.f:-1.f;
    Plant.Aim=Foot+(bFirstPerson?FVector(381,Flank*175+Rider.bank*90,323):
        FVector(78,Flank*173,258))+Up*(7*FMath::Sin(SkyClock*4));
    Plant.Forward=(Mark-Plant.Aim).GetSafeNormal();
    PoseSchool(Game,Plant,1.f,true);
    if(Bloom.flight<=0)return;
    Plant.bSeed=true;
    Plant.Hand=Plant.Aim+Plant.Forward*93;
    Plant.Aim=Mark-Up*113;
    Plant.Life=Night::SentryFlight;
    Plant.Time=FMath::Max(0.f,Plant.Life-float(Bloom.flight));
    PoseSchool(Game,Plant);
}

void StormFrame(const Night::Simulation& Game,const FFlight& R,float Dt)
{
    SkyClock+=Dt;
    const float T=R.age;
    const auto S=[T](float A,float B){return Ease((T-A)/(B-A));};
    const auto At=[&R](const auto& O){return AirPoint(O.x+R.pathX(O.d),O.y+R.pathY(O.d),-O.d);};
    const bool Portal=R.stage==FFlight::Portal,Start=R.stage==FFlight::Summit,Going=R.flying();
    const bool End=R.stage==FFlight::Crash,Call=R.stage==FFlight::Summon;
    if(!Viewers[0].IsValid())Viewers[0]=Owner->GetWorld()->GetFirstPlayerController();
    if(R.count==2&&!Viewers[1].IsValid())Viewers[1]=UGameplayStatics::GetPlayerController(Owner.Get(),1);
    if(!Portal && !StormDeck) StormBuild(Game);
    const auto Reveal=[](FFigure& F,bool Show){
        if(F.Body->IsVisible()!=Show)F.Body->SetVisibility(Show,true);
        if(Show && F.Limbs[6])F.Limbs[6]->SetVisibility(F.bHeadArticulated);
        if(F.Aura)F.Aura->SetVisibility(false);
    };
    for(int I=0;I<R.count;++I){
        auto& Person=Figures[I];
        SelectFigure(Person,Models[Game.party[I].type],Game.party[I].type,I);
        const float Side=I-(R.count-1)*.5f;
        if(Portal){
            const float X=16+Side*3.2f;
            const float Run=S(1.92f,3.85f);
            Reveal(Person,Run<.84f);
            Person.Body->SetWorldLocationAndRotation(AirPoint(X,0,15.7f-Run*5.65f),FRotator(0,180,0));
            if(Person.Limbs[3])Person.Limbs[3]->SetRelativeRotation(FRotator(-38*(1-Run),0,0));
            for(int J=1;J<=2;++J)if(Person.Limbs[J])Person.Limbs[J]->SetRelativeRotation(FRotator((J==1?29:-29)*FMath::Sin(T*12)*Run,0,0));
            SkyGate(I,AirPoint(X,1.63f,11),1.55f*S(.35f,1.4f)*(1-S(3.5f,4.32f)));
            continue;
        }
        const auto& P=R.players[I];
        const float X=Side*4.6f;
        const float Launch=S(8.05f,10),Land=S(3.8f,6.25f);
        const float Leap=Ease((T-I*.16f-6.7f)/.71f);
        const bool OnFoot=Start&&Leap<1;
        const bool Shown=(Going&&P.hp>0)||Start||(End&&T>3.8f);
        if(auto* Base=Mounts[I].Part[0])if(Base->IsVisible()!=Shown)Base->SetVisibility(Shown,true);
        const FVector Foot=Start?AirPoint(X,Launch*4.4f,1-Launch*14):
            End?AirPoint(X-1,4*(1-Land),4-8*Land):AirPoint(P.x,P.y+.056f*FMath::Sin(SkyClock*4.74f),0);
        const float Bank=Going?P.bank:0;
        RideSky(I,Foot,9*Bank,Start?S(7.8f,8.55f):End?1-Land:1,Bank,Start?19*FMath::Sin(PI*Launch):0);
        SkyGate(I,AirPoint(X-1.1f,1.48f,4.98f),Start?1.48f*(1-S(.53f,1.83f)):0);
        auto& Rider=bHasRider[I]?ParkedFigure[I]:Person;
        if(bHasRider[I] || OnFoot)Reveal(Person,OnFoot);
        if(OnFoot){
            Person.Body->SetWorldLocationAndRotation(AirPoint(X-1.1f*(1-Leap),1.58f*Leap,1+3.8f*(1-S(.08f,1.8f))),FRotator(0,180,0));
            if(Person.Limbs[3])Person.Limbs[3]->SetRelativeRotation(FRotator::ZeroRotator);
        }else{
            Reveal(Rider,Shown);
            const FRotator H(0,9*Bank,34*Bank);
            Rider.Body->SetWorldLocationAndRotation(Foot+H.RotateVector(Up*(RiderBaseCM[I]+6)),FRotator(5,180+9*Bank,-34*Bank));
            if(Rider.Limbs[3])Rider.Limbs[3]->SetRelativeRotation(FRotator(P.cast>0?-44:0,0,0));
        }
        if((HiddenBody[I]!=nullptr)!=bFirstPerson) FilterFigure(Rider,I,bFirstPerson);
        if(Going)PoseAirSentry(Game,R,I,Foot,At(R.target)+Up*150);
        StormWard[I]->SetVisibility(Going&&(P.guard>0||P.shield>0)&&P.hp>0);
        StormWard[I]->SetWorldScale3D(FVector(1.75f));
        StormWard[I]->SetWorldLocationAndRotation(Foot+Up*148,FRotator(90,0,0));
    }
    TrimSchools();
    if(Portal)return;
    StormDeck->SetVisibility(Start||End);StormWall->SetVisibility(End);
    StormTrack(R,Going||Call||R.stage==FFlight::Lost);
    for(int I=0;I<8;++I){
        const auto& C=R.clouds[I];const auto& B=R.bolts[I];const auto& A=R.shots[I];
        StormGas[I]->SetVisibility(Going&&C.active&&C.d>=-1);
        if(C.active){
            StormGas[I]->SetWorldLocationAndRotation(At(C),FRotator(0,0,SkyClock*75));
            StormGas[I]->SetWorldScale3D(FVector(C.r));
        }
        StormBolt[I]->SetVisibility(Going&&B.active);
        if(B.active)StormBolt[I]->SetWorldLocation(At(B));
        StormMark[I]->SetVisibility(Going&&B.active&&B.warning>0);
        if(B.active&&B.warning>0){
            StormMark[I]->SetWorldLocationAndRotation(AirPoint(B.aimX,B.aimY,-1.6f),FRotator(90,0,0));
            StormMark[I]->SetWorldScale3D(FVector(B.r));
        }
        StormCast[I]->SetVisibility(Going&&A.active);
        if(A.active){
            StormCast[I]->SetWorldLocation(At(A));
            StormCast[I]->SetWorldScale3D(FVector(A.slot?1.55f:1.f));
            StormCast[I]->SetMaterial(0,Paint(Lit|Night::roster[Game.party[A.player].type].color));
        }
    }
    StormLock->SetVisibility(Going);
    if(Going){
        const bool Locked=R.players[0].locked||(R.count==2&&R.players[1].locked);
        StormLock->SetMaterial(0,Paint(R.target.hit>0?Star:R.target.slow>0?Frost:Locked?Jade:Violet));
        const float Radius=R.stage==FFlight::Dragon?3.7f:2.4f;
        StormLock->SetWorldScale3D(FVector(Radius+R.target.hit*4));
        StormLock->SetWorldLocationAndRotation(At(R.target)+Up*150,FRotator(90,0,0));
    }
    const bool ShowMage=R.stage!=FFlight::Dragon;
    if(auto* Base=Mounts[2].Part[0])Base->SetVisibility(ShowMage,true);
    if(MageParts[0]){
        if(MageParts[0]->IsVisible()!=ShowMage)MageParts[0]->SetVisibility(ShowMage,true);
        VotiveFlask->SetVisibility(false);
        MageParts[0]->SetWorldScale3D(FVector(1.13));
        const float Flight=S(3,4.92f),Drop=FMath::Min(1.f,T/2.33f),Slide=S(2.33f,3.62f),Gone=S(0,3.6f);
        const FVector Foot=Start?AirPoint(-.15f+Flight*5,Flight*15,-4-21*Flight):
            End?AirPoint(-.8f+Drop*2,11*(1-Drop*Drop)+.51f*Slide,5-9*Drop-2.2f*Slide):
            Call?AirPoint(-2.4f-6*S(.56f,2.7f),3+3*S(.56f,2.7f),-13-14*S(.56f,2.7f)):
            R.stage==FFlight::Lost?AirPoint(-18*Gone,5+24*Gone,-12-160*Gone):At(R.target);
        const float Heading=Start?31:End?14:R.stage==FFlight::Aster?180:0;
        const float Tilt=Start?38*S(3,3.46f):End?-45*(1-Slide):0;
        RideSky(2,Foot,Heading,Start?S(2.9f,3.5f):End?1-S(1.87f,2.66f):1,End?2.57f*Slide:0,Tilt);
        const float Climb=Start?S(1.97f,2.69f):1;
        FVector P=Foot+FRotator(Tilt,Heading,0).RotateVector(FVector(0,-110*(1-Climb),74*Climb));
        const bool Fallen=End&&T>=2.33f;
        if(Fallen){
            const float Roll=S(2.33f,3.85f);
            P=AirPoint(1.2f-1.25f*Roll,1.1f*(1-Roll),-4-5.3f*Roll-1.1f*S(3.93f,5.45f));
        }
        MageParts[0]->SetWorldLocationAndRotation(P,Fallen?FRotator(78*(1-S(3.93f,5.45f)),0,0):FRotator(-Tilt,Heading+180,0));
        if(MageParts[3])MageParts[3]->SetRelativeRotation(FRotator(Call?-65:0,0,0));
    }
    const float Grow=S(.56f,2.7f);
    SkyGate(2,AirPoint(0,5,-22),Call?7*S(0,1.51f)*(1-S(2.6f,3.86f)):0);
    const bool ShowDragon=Call||R.stage==FFlight::Dragon||(End&&T<2.33f);
    if(DragonRoot->IsVisible()!=ShowDragon)DragonRoot->SetVisibility(ShowDragon,true);
    if(ShowDragon){
        const float Fall=FMath::Min(1.f,T/2.33f);
        const FVector Center=Call?AirPoint(0,5+FMath::Sin(T),-23+7*Grow):
            End?AirPoint(3+9*Fall,9-18*Fall*Fall,-14):At(R.target)+Up*150;
        const float Scale=Call?Grow*1.6f:1.56f;
        DragonRoot->SetWorldLocation(Center-Up*(208*Scale));
        DragonRoot->SetWorldScale3D(FVector(Scale));
        for(auto& B:DragonBones){
            const float Side=B.Name.EndsWith(TEXT("L"))?-1:1;
            if(B.Name.StartsWith(TEXT("wing")))B.Part->SetRelativeRotation(FRotator(0,Side*8,-Side*(15+40*FMath::Cos(SkyClock*6))));
            if(B.Name.StartsWith(TEXT("sail")))B.Part->SetRelativeRotation(FRotator(0,0,Side*(8-25*FMath::Cos(SkyClock*6-.74f))));
        }
    }
}
