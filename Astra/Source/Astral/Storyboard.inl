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
const bool GroomReview=FParse::Param(FCommandLine::Get(),TEXT("GroomReview"));
const bool BaselineHair=GroomReview&&FParse::Param(FCommandLine::Get(),TEXT("BaselineHair"));
const bool TurnReview=GroomReview||FParse::Param(FCommandLine::Get(),TEXT("TurnReview"));
void TravelReview(){
    if(FParse::Param(FCommandLine::Get(),TEXT("PortraitReview"))){HeroPortraitReview();return;}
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
    // An alternate front-quarter view exercises momentum on reversal, a
    // stationary turn and the final settling pose without changing trial 92.
    const float turn=TurnReview?98.f*FMath::SmoothStep(10.f,29.f,float(frame))
            -156.f*FMath::SmoothStep(40.f,67.f,float(frame))
            +58.f*FMath::SmoothStep(74.f,90.f,float(frame)):0.f;
    const V dir=Forward(turn);
    for(int i=0;i<2;i++){
        G.step(1.f/60,dir*(TurnReview?(frame>=27&&frame<70?.83f:0.f):push),dir,
            0,-1,false,false,false,!TurnReview&&TravelMode==2);
        AfterStep();
    }
    if(TurnReview&&(frame==24||frame==119)){
        const auto& d=Drapes[0];
        const float turnLag=FMath::Abs(d.Coat.Twist.Value);
        if(!(frame==24?turnLag>.07f:turnLag<.025f&&FMath::Abs(d.Hair.Twist.Value)<.02f)){
            UE_LOG(LogTemp,Error,TEXT("ASTRA FABRIC unexpected turn response %f"),turnLag);
        }else UE_LOG(LogTemp,Display,TEXT("ASTRA FABRIC hero=%d frame=%d lag=%.3f"),Hero,frame,turnLag);
    }
    if(!TurnReview&&(frame==94||frame==119)){
        const float lift=WizardLift(0);
        UE_LOG(LogTemp,Display,TEXT("ASTRA GAIT hero=%d frame=%d lift=%.3f"),Hero,frame,lift);
        if(frame==94?lift<.22f:lift>.08f){
            UE_LOG(LogTemp,Error,TEXT("Missing lift or landing"));
            FPlatformMisc::RequestExit(false);return;
        }
    }
    if(GroomReview&&TravelFrame>=0){
        Plate(BaselineHair?TEXT("bound"):TEXT("groom"),TravelFrame);
    }else if(TravelFrame>=0)Plate(TurnReview?TEXT("turn"):TEXT("stride"),TravelFrame);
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

// Side view of each approach, combo, two directed hits and a lethal blow.
// Test inputs pin the attack range and time the impacts, never a joint pose.
int HordeFrame=-8,HordeProof=0;
void HordeReview(){
    if(HordeFrame>=504){
        UE_LOG(LogTemp,Display,TEXT("ASTRA HORDE three styles passed"));
        FPlatformMisc::RequestExit(false);return;
    }
    const int frame=FMath::Max(0,HordeFrame)%168;
    const int kind=FMath::Max(0,HordeFrame)/168;
    if(HordeFrame==-8||(!frame&&HordeFrame>0)){
        Friends=First=false;Hero=(kind+1)%4;Start();RigView={};
        G.pending=8;G.spawn=600;G.living=0;G.invulnerable=0;HordeProof=0;
        for(auto& e:G.dead)e={};
        G.party[0].p={0,9};G.party[0].dir={0,-1};
        auto& z=*G.addDead({0,kind==2?5.65f:5.98f},kind);
        z.mind.victim=0;z.mind.check=20;z.mind.flank={};z.speed=kind==1?2.25f:1.84f;
        z.dir={0,1};z.attack=1.12f;z.hp=z.maxHp=180;
        Bearing=0;Look=-6;
    }
    if(HordeFrame>=0){
        auto& z=G.dead[0];
        for(int step=0;step<2;step++){
            if(frame==34&&!step&&z.mind.swipeLeft==0){
                z.p={0,kind==2?7.3f:7.8f};z.attack=0;z.dir={0,1};
            }
            if(frame>88)z.attack=5;
            G.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
            if(z.casting>0)HordeProof|=z.mind.combo?2:1;
            if(!step&&(frame==94||frame==108||frame==122)){
                G.party[0].casting=.24f;
                G.emit(Night::Beam,0,G.party[0].p,z.p,1,0);
                G.damage(z,frame==122?180.f:43.f,true,0,{0,-1},frame==94?.94f:frame==108?.25f:.64f,frame==94?.72f:-.51f);
            }
            AfterStep();
        }
        if(!Falls.IsEmpty())HordeProof|=4;
        if(frame==167){
            UE_LOG(LogTemp,Display,TEXT("ASTRA HORDE kind %d proof %d"),kind,HordeProof);
            if(HordeProof!=7){UE_LOG(LogTemp,Error,TEXT("Missing attack or fall"));FPlatformMisc::RequestExit(false);return;}
        }
        Plate(TEXT("horde"),HordeFrame);
    }
    ++HordeFrame;
}

// -Trial=95. Measure the actual lens during short, full and repeated
// charges, including a stagger on the first hit. All distances here are cm.
int ChargeFrame=0,ChargeShots=0,ChargeStaggers=0;
FVector ChargeBase;
FRotator ChargeAim;
float ChargeField=0,ChargeTravel=0;
void ChargeCameraInput(){
    const int mode=ChargeFrame/280,frame=ChargeFrame%280;
    if(frame==0){
        Hero=0;Friends=false;First=mode==1;Start();RigView={};
        Focus=mode==2;ReduceMotion=mode==3;Damping=mode==0?0:5;
        Framing=DynamicField=true;Rumble=10;
        G.training=true;G.spawn=999;G.living=0;
        for(auto& z:G.dead)z={};
        auto& z=*G.addDead({0,3},2);
        z.hp=z.maxHp=5000;z.posture=.99999f;
        Bearing=0;Look=-3;
        ChargeTravel=0;ChargeShots=ChargeStaggers=0;
    }
    const bool hold=(frame>=10&&frame<35)||(frame>=56&&frame<211)||(frame>=231&&frame<249);
    const bool release=frame==35||frame==211||frame==249;
    for(int i=0;i<2;i++){
        G.step(1.f/60,{},{0,-1},-.05f,release&&!i?0:-1,false,false,Focus,false,{},false,true,hold);
        for(int k=0;k<G.eventCount;k++){
            const auto& e=G.events[k];
            if(e.type==Night::Release&&e.slot==0)++ChargeShots;
            if(e.type==Night::Stagger)++ChargeStaggers;
        }
        AfterStep();
    }
}
void CheckChargeCamera(){
    const int mode=ChargeFrame/280,frame=ChargeFrame%280;
    const FVector eye=Lens->GetActorLocation();
    const FRotator aim=Lens->GetActorRotation();
    const float field=Lens->GetCameraComponent()->FieldOfView;
    if(frame==9){ChargeBase=eye;ChargeAim=aim;ChargeField=field;}
    if(frame>=10){
        const FVector delta=eye-ChargeBase;
        const double forward=delta|ChargeAim.Vector();
        ChargeTravel=FMath::Max(ChargeTravel,float(delta.Size()));
        if(!aim.Equals(ChargeAim,.002)||FMath::Abs(field-ChargeField)>.002f||
           FVector::VectorPlaneProject(delta,ChargeAim.Vector()).Size()>.02||
           forward<-.02||forward>(mode==0?6.01:.02)){
            UE_LOG(LogTemp,Error,TEXT("Charge camera drift mode %d frame %d: delta %s, rot %s, FOV %.4f, arm %.4f range %.4f draw %.4f kick %.4f clearance %.4f charge %.4f player %.3f,%.3f"),
                mode,frame,*delta.ToString(),*(aim-ChargeAim).ToString(),field-ChargeField,RigView.Arm,RigView.Range,RigView.DrawIn,RigView.Thump,RigView.Clearance,ChargeHeld(Seat),G.party[0].p.x,G.party[0].p.z);
            FPlatformMisc::RequestExit(false);return;
        }
    }
    if(frame==279){
        UE_LOG(LogTemp,Display,TEXT("ASTRA charge camera mode %d shots %d stagger %d travel %.3f cm"),mode,ChargeShots,ChargeStaggers,ChargeTravel);
        if(ChargeShots!=3||!ChargeStaggers||(!mode&&ChargeTravel<5.8f)||FVector::Distance(eye,ChargeBase)>.1){
            UE_LOG(LogTemp,Error,TEXT("Charge camera incomplete"));FPlatformMisc::RequestExit(false);return;
        }
        if(mode==3){UE_LOG(LogTemp,Display,TEXT("ASTRA charge camera passed"));FPlatformMisc::RequestExit(false);}
    }
    ++ChargeFrame;
}
