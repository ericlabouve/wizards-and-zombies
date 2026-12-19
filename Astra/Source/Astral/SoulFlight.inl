// The world stays on the lethal tick. Only this local cinematic clock advances.
struct FSoulFlight {int Host=-1;float Elapsed=0;} Soul;
int SoulTrial=0;
static constexpr float SoulSeconds=2.45f;
void TickSoulFlight(float dt){
    Soul.Elapsed+=dt;
    if(Soul.Elapsed<SoulSeconds)return;
    const int host=Soul.Host;
    Soul={};
    if(!G.takeBody(host))return;
    RigView={};Bearing=Yaw(G.party[0].dir);Look=-6;
    ResetButtons();ResetFX();Slot=2;ClickSlot=0;Acc=0;Selected=Endless;
    SoundStage.Cue(TEXT("slevel"),.52f);
    Notify(FString(TEXT("Now playing as "))+UTF8_TO_TCHAR(Night::roster[G.party[0].type].name));
    if(Test==99||Test==104||Test==105)UE_LOG(LogTemp,Display,TEXT("ASTRA soul arrived hero=%d party=%d hp=%.1f"),G.party[0].type,G.partySize(),G.party[0].hp);
}
void DrawSoulFlight(){
    const auto& body=G.party[Soul.Host];
    const FVector up(0,0,1);
    const FVector from=Pos(G.party[0].p,.38f),to=Pos(body.p,1.23f);
    const FVector delta=to-from;
    const double distance=delta.Size2D();
    const FVector along=distance>.1?delta.GetSafeNormal2D():FVector(0,1,0);
    FVector side=along^up;
    if(FVector::DotProduct(side,Lens->GetActorLocation()*.01-from)<0)side=-side;
    const float t=FMath::Min(1.f,Soul.Elapsed/SoulSeconds);
    const auto ease=[](float a,float b,float x){return FMath::SmoothStep(a,b,x);};
    const auto path=[&](float u){
        const float leap=ease(.24f,.84f,u);
        return from+delta*leap+up*(1.42*ease(0,.31f,u)*(1.-leap)+
            FMath::Sin(PI*leap)*FMath::Clamp(.95+distance*.18,1.,4.5));
    };
    const FVector heart=path(t);
    const FVector middle=(from+to)*.5+up*.61;
    const double back=FMath::Max(5.35,distance*1.1);
    FVector eye=middle+side*back+up*(1.24+distance*.28);
    if(!G.clear(G.party[0].p,{float(eye.Y),float(-eye.X)})||
       !G.clear(body.p,{float(eye.Y),float(-eye.X)}))
        eye=middle+side*back*.34+up*(5.+distance);
    const FVector aim=ReduceMotion?middle:FMath::Lerp(middle,heart,.15);
    Lens->SetActorLocationAndRotation(eye*100,(aim-eye).Rotation());
    Lens->GetCameraComponent()->SetFieldOfView(66);
    const int old=G.party[0].type;
    const int dye=t<.62f?old:body.type;
    const float glow=ReduceFlashes?.31f:.75f;
    const float life=ease(0,.16f,t)*(1-ease(.72f,.88f,t));
    // A rising spirit with a bright heart and two flowing sleeves. The
    // three ribbons peel apart in flight and fold into the new chest.
    const FVector head=heart+up*(.29*life);
    Orb(heart,.22f*life,dye,glow);Orb(head,.125f*life,old,glow);
    Put(Gems(6),heart,FRotator(0,360*t,0),FVector(.09,.09,.18)*life);
    for(int sign:{-1,1}){
        const FVector shoulder=heart+(up*.11+along*(sign*.12))*life;
        const FVector hand=heart+(up*(.26-.52*ease(.19f,.55f,t))+along*(sign*.39))*life;
        Ray(heart,shoulder,old,life*1.6f);Ray(shoulder,hand,dye,life);
        Put(Gems(6),hand,FRotator::ZeroRotator,FVector(.045)*life);
    }
    for(int j=0;j<3;++j){
        FVector prev=heart;
        for(int k=1;k<=28;++k){
            const float f=k/28.f,u=FMath::Max(0.f,t-.31f*f);
            const float theta=j*2*PI/3+f*7.3f-t*12.f;
            const float radius=.22f*FMath::Sin(PI*f)*(1-ease(.77f,.99f,t));
            const FVector tip=path(u)+(up*FMath::Cos(theta)+side*FMath::Sin(theta))*radius;
            const float fade=(1-f)*ease(0,.2f,t)*(1-ease(.8f,.99f,t));
            if(fade>.01f)Ray(prev,tip,j==0?6:j==1?old:body.type,fade*1.4f);
            if(k%3==1)Put(Gems(dye),tip,FRotator(0,theta*57,0),FVector(.041)*fade);
            prev=tip;
        }
    }
    for(int j=0;j<2;++j){
        const float u=j?ease(.76f,1,t):ease(0,.42f,t);
        const float pulse=FMath::Sin(PI*u);
        if(pulse<.01f)continue;
        const FVector base=j?to:from;
        Band(base+up*(u-.48),.25f+pulse*.59f,j?body.type:old,FRotator::ZeroRotator,1.6f*pulse);
        for(int i=0;i<24;++i){
            const float a=i*2.4f+u*2;
            const FVector v=along*FMath::Cos(a)+side*FMath::Sin(a);
            Put(Gems(i%2?6:dye),base+v*(.14+.88*u)+up*(u*(.7+i%5*.32)-.38),
                FRotator(u*165,a*57,0),FVector(.04,.04,.105)*pulse);
        }
    }
}
