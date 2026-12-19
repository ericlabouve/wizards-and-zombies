// Developer plates only. Render the actual posed head, torso and wind
// response with gameplay lighting. No studio-only material or key light.
// -Trial=92 -PortraitReview -Plates=<folder>  (Tests/review.py portrait)
struct FHeroPortraitStudy {
    bool Active=false,Reactions=false;
    int Frame=0, Shot=0, Captured=0;
    FVector Pivot=FVector::ZeroVector;
    FQuat Facing=FQuat::Identity;

    void Compose(FVector& eye,FRotator& rot,float& fov)const{
        // Front, three-quarter, then nape. Keep the projected face size
        // similar across all four despite the unique head joint heights.
        const bool rear=Shot==2&&!Reactions;
        const FVector focus=Pivot+Facing.RotateVector(rear?FVector(-.08,0,.065):FVector(.084,0,.10));
        const float angle=Reactions?(Shot==2?-25.f:3.f):rear?162.f:Shot==0?3.f:-42.f;
        const FVector offset=FRotator(rear?12.f:2.f,angle,0).Vector();
        eye=focus+Facing.RotateVector(offset)*(rear?1.62f:1.30f);
        rot=(focus-eye).Rotation();
        fov=rear?34.f:29.f;
    }
} PortraitStudy;

void HeroPortraitReview(){
    auto& study=PortraitStudy;
    study.Active=true;
    study.Reactions=FParse::Param(FCommandLine::Get(),TEXT("ExpressionReview"));
    constexpr int hold=15;
    const int shot=study.Frame/hold, frame=study.Frame%hold;
    if(shot>=12){
        if(study.Captured==12){UE_LOG(LogTemp,Display,TEXT("ASTRA PORTRAIT 12 views passed"));}
        else{UE_LOG(LogTemp,Error,TEXT("ASTRA PORTRAIT missing camera"));}
        FPlatformMisc::RequestExit(false);
        return;
    }
    study.Shot=shot%3;
    if(!frame&&!study.Shot){
        Hero=shot/3;
        First=Focus=Friends=false;
        Start();
        G.training=true;G.pending=1;G.living=0;G.spawn=600;G.invulnerable=600;
        for(auto& enemy:G.dead)enemy={};
        G.party[0].p={0,10.4f};G.party[0].dir={0,-1};
        Bearing=0;Look=-6;
        study.Pivot=FVector::ZeroVector;
    }
    if(frame==hold-3){
        if(study.Pivot.ContainsNaN()||study.Pivot.IsNearlyZero()||!study.Facing.IsNormalized()||G.party[0].type!=Hero){
            UE_LOG(LogTemp,Error,TEXT("ASTRA PORTRAIT pose invalid for plate %d"),shot);
        }
        else{
            Plate(study.Reactions?TEXT("expression"):TEXT("portrait"),shot);
            ++study.Captured;
        }
    }
    ++study.Frame;
}
