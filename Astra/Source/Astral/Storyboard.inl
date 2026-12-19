// Developer-only sweep (-Trial=91 -Plates=...) for reproducible packaged
// camera review. Requests don't touch preferences or advance an actual run.
int ReviewFrame=0;
void Plate(const TCHAR* group,int index){
    FString directory;
    if(FParse::Value(FCommandLine::Get(),TEXT("Plates="),directory)&&!directory.IsEmpty()){
        FScreenshotRequest::RequestScreenshot(directory/FString::Printf(TEXT("%s%02d.png"),group,index),true,false);
    }
}
void Storyboard(){
    constexpr int hold=24;
    const int n=ReviewFrame/hold,frame=ReviewFrame%hold;
    ++ReviewFrame;
    if(n>=26){
        UE_LOG(LogTemp,Display,TEXT("ASTRA REVIEW 26 shots"));
        FPlatformMisc::RequestExit(false);return;
    }
    if(frame==0){
        First=Focus=false;Friends=true;Start();
        G.spawn=600;G.invulnerable=600;G.pending=3;G.opened=63;
        if(n<7){
            const int dest=n<2?1:n<5?2:3;
            G.crossing.depth=dest-1;G.rebuildMap();G.openDepth(dest);
        }else if(n<25){
            const int boss=(n-7)%6+1;
            G.crossing.depth=boss==1?0:boss<4?1:boss<6?2:3;
            G.rebuildMap();G.placeDragon(boss,5);
            G.dragon.p=G.dragon.lair={0,-2};G.dragon.dir=G.dragon.aim={0,1};
            G.party[0].p={0,7};G.party[0].dir={0,-1};
            if(boss==4){G.court.twin={7,-2};G.court.twinDir={0,1};}
            G.dragonPhase(n<13?2:3,30);
            if(n>=13){
                First=n>=19;Focus=true;AimMode=1;
                G.player(0).target=Night::MaxDead;G.player(0).autoLocked=true;
            }
        }else {G.opened=3;G.rebuildMap();}
    }
    if(n<7){
        const float pos[]={.22f,.71f,.16f,.51f,.8f,.3f,.8f};
        G.crossing.left=G.crossingDuration()*(1-pos[n]);
    }else if(n<13)G.dragon.phase=.62f;
    else if(n<25)TrackFocus(.03333f);
    if(frame==hold-3)Plate(TEXT("scene"),n);
}

// Replay a short analogue-stick ramp and a left-stick press. Rendering and
// movement both use fixed time so the clip remains comparable across GPUs.
int TravelFrame=-12,TravelMode=0;
void TravelReview(){
    if(TravelFrame>=480){
        UE_LOG(LogTemp,Display,TEXT("ASTRA TRAVEL four wizards passed"));
        FPlatformMisc::RequestExit(false);return;
    }
    const int frame=FMath::Max(0,TravelFrame)%120;
    if(TravelFrame==-12||(!frame&&TravelFrame>0)){
        Hero=FMath::Max(0,TravelFrame)/120;
        Friends=First=Focus=false;Start();
        G.training=true;G.pending=1;G.living=0;G.spawn=600;G.invulnerable=600;
        for(auto& z:G.dead)z={};
        G.party[0].p={0,10.4f};Bearing=0;Look=-6;
    }
    TravelMode=frame<32?0:frame<63?1:frame<107?2:3;
    const float push=TravelFrame<0?0.f:TravelMode==0?.42f:TravelMode==3?.28f:1.f;
    const V dir{0,-1};
    for(int i=0;i<2;i++){
        G.step(1.f/60,dir*push,dir,0,-1,false,false,false,TravelMode==2);
        AfterStep();
    }
    if(frame==94||frame==119){
        const float lift=WizardLift(0);
        UE_LOG(LogTemp,Display,TEXT("ASTRA GAIT hero=%d frame=%d lift=%.3f"),Hero,frame,lift);
        if(frame==94?lift<.22f:lift>.08f){
            UE_LOG(LogTemp,Error,TEXT("Missing lift or landing"));
            FPlatformMisc::RequestExit(false);return;
        }
    }
    if(TravelFrame>=0)Plate(TEXT("stride"),TravelFrame);
    ++TravelFrame;
}

// Reproducible two-attacker exercise. Only the starting positions and
// windups are staged. All four reactions must come from the actual game.
int DuelFrame=-8, DuelProof=0;
void DuelReview(){
    if(DuelFrame>=360){
        UE_LOG(LogTemp,Display,TEXT("ASTRA DUELS four schools passed"));
        FPlatformMisc::RequestExit(false);return;
    }
    const int frame=FMath::Max(0,DuelFrame)%90;
    if(DuelFrame==-8||(!frame&&DuelFrame>0)){
        Hero=FMath::Max(0,DuelFrame)/90;
        Friends=First=false;Start();RigView={};
        DuelProof=0;
        G.pending=1;G.spawn=600;G.living=0;
        for(auto& e:G.dead)e={};
        G.party[0].p={-1.7f,9};G.party[0].dir={0,-1};
        G.castMana=47;G.party[0].hp=75;
        G.addDead({-1.7f,7.87f},0);
        G.addDead({1.8f,7.19f},2);
        for(auto& e:G.dead)if(e.hp>0){e.dir={0,1};e.stun=2.f;e.attack=1.75f;}
        Bearing=0;Look=-7;
    }
    if(DuelFrame>=0){
        if(frame==0||frame==25){
            auto& foe=G.dead[frame?1:0];
            foe.stun=0;foe.mind.victim=0;foe.mind.swipeLeft=Sim::SwipeWindup;
        }
        for(int step=0;step<2;step++){
            const int flags=step?0:frame==7?32:frame==32?64:frame==47?2:0;
            G.step(1.f/60,flags==32?V{1,0}:V{},{0,-1},0,flags==64?1:-1,false,flags==2,false,false,{},false,false,false,flags);
            for(int i=0;i<G.eventCount;++i){
                const auto kind=G.events[i].type;
                DuelProof|=kind==Night::PerfectDodge?1:kind==Night::Parry?2:kind==Night::Stagger?4:kind==Night::Execute?8:0;
            }
            AfterStep();
        }
        if(frame==89){
            UE_LOG(LogTemp,Display,TEXT("ASTRA DUEL hero %d reactions %d"),Hero,DuelProof);
            if(DuelProof!=15){UE_LOG(LogTemp,Error,TEXT("Missing duel reaction"));FPlatformMisc::RequestExit(false);return;}
        }
        Plate(TEXT("duel"),DuelFrame);
    }
    ++DuelFrame;
}
