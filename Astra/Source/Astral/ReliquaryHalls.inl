// The six original vaulted halls, using their playable bounds. All hanging
// details are above the sight line and disappear in the shared top-down lens.
struct FVaultBay{
    V centre;
    float halfWidth;
    FLinearColor hue;
};
static FVaultBay VaultBay(int i){
    switch(i){
        case 0:return {{0,12},7.5f,{.487f,.821f,.907f}};
        case 1:return {{-15.75f,12},8.25f,{1,.432f,.094f}};
        case 2:return {{-15.75f,-12},8.25f,{.199f,.748f,.482f}};
        case 3:return {{0,-12},7.5f,{1,.538f,.251f}};
        case 4:return {{15.75f,-12},8.25f,{.119f,.71f,.99f}};
        default:return {{15.75f,12},8.25f,{.604f,.228f,1}};
    }
}
// Keep the original visual warmth of the wizard's fill light. The room
// contributes to two side lights with a crossfade over each open gate.
FLinearColor VaultMood(V hero)const{
    float sum=0;
    FLinearColor mix(0,0,0,0);
    for(int i=0;i<6;i++){
        const auto bay=VaultBay(i);
        const V delta=hero-bay.centre;
        const auto x=FMath::Max(0.f,FMath::Abs(delta.x)-bay.halfWidth+2.67f);
        const auto z=FMath::Max(0.f,FMath::Abs(delta.z)-9.33f);
        const float weight=1-FMath::SmoothStep(0.f,5.34f,FMath::Sqrt(x*x+z*z));
        sum+=weight;
        mix+=bay.hue*weight;
    }
    return mix*(1.f/FMath::Max(.01f,sum));
}
void ReliquaryLamp(V p,float h,FLinearColor dye,int seed){
    const float t=Time+2.4f*seed;
    const auto q=Rotary(ReduceMotion?0.f:2.1f*FMath::Cos(2.13f*t),seed*19.f,
                        ReduceMotion?0.f:2.4f*FMath::Sin(1.71f*t));
    const auto root=Pos(p,h);
    Emit("RLamp",root,q,1.f);
    const auto bulb=root+q.RotateVector(FVector(0,0,-3.23));
    const auto face=(Lens->GetActorLocation()*.01-bulb).GetSafeNormal();
    const auto edge=FVector::CrossProduct(face,FVector::UpVector).GetSafeNormal();
    const auto n=FVector::CrossProduct(edge,face);
    const float fire=ReduceFlashes?1.f:1+.065f*FMath::Sin(8.4f*t)+.041f*FMath::Sin(13.5f*t);
    Put("RHoney",bulb,q.Rotator(),FVector(.172,.172,.356*fire));
    // Layer a pin of warm fire inside the room's colour.
    for(int j=0;j<=8;j++){
        const float v=j*.25f-1;
        const float gain=1-v*v;
        const FVector at=bulb+n*(v*.932)+face*.072;
        const auto width=edge*(.951*gain);
        auto clear=dye;clear.A=0;
        auto light=dye;light.A=.39f*gain*gain*fire;
        Plasma.Vertex(at-width,clear);Plasma.Vertex(at,light);Plasma.Vertex(at+width,clear);
        if(j)Plasma.Row(3);
    }
}
void ReliquaryHalls(bool overhead){
    Put("RTribunal",Pos({16,15},.004f));
    if(overhead)return;
    SolsticeWallPlate();
    const auto eye=Lens->GetActorLocation()*.01;
    for(int i=0;i<6;i++){
        const auto bay=VaultBay(i);
        if(eye.Z<8)
            Put("RRibs",Pos(bay.centre),FRotator::ZeroRotator,FVector(1.05,bay.halfWidth/7.5f,1));
        if(FVector::DistSquared(eye,Pos(bay.centre))>27*27)continue;
        const float end=i==0?-1:bay.centre.z>0?1:-1;
        for(int s:{-1,1}){
            // Main pair at the blind end of the nave.
            ReliquaryLamp(bay.centre+V{s*(bay.halfWidth-1.95f),9.33f*end},7.81f,bay.hue,2*i+s);
            // Two banks of amber lamps mark the western passage.
            if(i==1)for(int k=-2;k<2;k++)
                ReliquaryLamp(bay.centre+V{s*5.42f,4.63f*k},8.11f,bay.hue,13*s+k);
        }
    }
    for(int k=-2;k<=2;k++)Put("RShrine",Pos({-15.75f+k*2.82f,-23.51f}),FRotator(0,180,0));
    const auto bell=Pos({16,20.47f},6.43f);
    Put("RChains",bell);
    const float swing=G.duelPhase==3?13.f:G.duelPhase==1?9.f:G.chapter==5?4.3f:1.1f;
    const float t=Time*2.52f;
    const float amount=ReduceMotion?1.f:swing;
    Put("RToll",bell,FRotator(amount*FMath::Sin(t),0,0));
    Put("RHammer",bell,FRotator(1.55*amount*FMath::Sin(t-.66f),0,0));
}
