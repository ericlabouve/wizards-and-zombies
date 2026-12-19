bool Down(FKey key)const{return PC->IsInputKeyDown(key);}
bool Tap(FKey key)const{return PC->WasInputKeyJustPressed(key);}
float Axis(FKey key)const{
    float v=PC->GetInputAnalogKeyState(key);
    return FMath::Abs(v)>.16f?FMath::Sign(v)*(FMath::Abs(v)-.16f)/.84f:0;
}
#include "MovementPreview.inl"
#include "Shortcuts.inl"
FMovementPreview EyePreview;
bool PreviewMovement=false,PreviewSample=false;
bool ScrollFocus=false,Fast=false;
float MouseGain=.52f;
void Picture(){
    Fast=!Fast;
    PC->ConsoleCommand(Fast?TEXT("r.ScreenPercentage 80"):TEXT("r.ScreenPercentage 100"),false);
    PC->ConsoleCommand(Fast?TEXT("r.SSR.Quality 0"):TEXT("r.SSR.Quality 2"),false);
    PC->ConsoleCommand(Fast?TEXT("r.Shadow.MaxResolution 768"):TEXT("r.Shadow.MaxResolution 1024"),false);
    PC->ConsoleCommand(Fast?TEXT("r.Shadow.CSM.MaxCascades 2"):TEXT("r.Shadow.CSM.MaxCascades 4"),false);
    PC->ConsoleCommand(Fast?TEXT("r.AmbientOcclusionLevels 1"):TEXT("r.AmbientOcclusionLevels -1"),false);
    PC->ConsoleCommand(Fast?TEXT("r.BloomQuality 3"):TEXT("r.BloomQuality 5"),false);
    if(!Menu)Notify(Fast?TEXT("Performance"):TEXT("Full resolution"));
}
void Start(){
    Soul={};StepsTaken={};
    for(auto& name:PartyNames)name.Reset();
    if(!PartyActive()&&SoloGod)RestoreEquipped();
    G.start(Hero,RunGround,Test?113:int(FPlatformTime::Cycles()&0x7fffffff),true);G.configureParty(CouchPair?2:1,Friends&&!G.adventure,CouchPair?CouchHero:(Hero+1)%4,CouchPair);
    CouchSlots[0]=CouchSlots[1]=2;
    ClearLocalActions();
    PrepareRealm();
    Seat=0;Bearing=Yaw(G.party[0].dir);Look=-6;Slot=2;ClickSlot=0;Time=Acc=0;
    Menu=false;Paused=Focus=false;ResetButtons();ResetFX();
}
void OnPartyStart(){StepsTaken={};ResetButtons();Bearing=Yaw(G.party[Seat].dir);Look=-6;Slot=2;ClickSlot=0;Time=Acc=0;ResetFX();}
void Fixture(int idx){
    // Explicit QA builds can directly enter an encounter. Normal play never
    // reads fixtures or takes their progression and invulnerability bonuses.
    if(idx>=159&&idx<=161){
        Friends=false;First=idx==161;Hero=idx-159;Start();G.spawn=900;G.invulnerable=900;
        G.grantPlayerXP(Night::totalXPForLevel(idx==160?4:2),0);
        AfterStep();return;
    }
    if(RealmFixture(idx))return;
    if(idx==1||idx==90||idx==91||idx==92||idx==93||idx==94||idx==95)return;
    if((idx>=100&&idx<=103)||idx==106){
        Hero=idx==106?0:idx-100;Friends=false;Start();First=idx==102;
        if(idx==103){
            G.pending=1;G.spawn=600;G.living=0;G.opened=63;G.rebuildMap();
            for(auto& e:G.dead)e={};
            G.party[0].p={0,9};G.party[0].dir={0,-1};
            G.placeDragon(1,5);G.dragonPhase(4,.1f);
            G.dragon.p=G.dragon.lair={0,1};G.dragon.dir={0,1};
            G.court.move=Sim::Hammer;G.court.mark[0]=G.party[0].p;
            G.court.marks=1;G.court.radius=3;
            Bearing=0;Look=4;
            return;
        }
        G.pending=1;G.spawn=600;G.living=0;
        for(auto& e:G.dead)e={};
        G.party[0].p={-1.7f,9};G.party[0].dir={0,-1};
        auto& foe=*G.addDead({-1.7f,7.26f},2);
        foe.dir={0,1};foe.hp=foe.maxHp=(idx==101||idx==106)?1000:450;
        foe.mind.victim=0;foe.mind.swipeLeft=.09f;
        Bearing=0;Look=-7;
        return;
    }
    if(idx==98||idx==99||idx==104||idx==105){
        Hero=0;Friends=true;Start();G.training=true;
        G.party[1].p={4,8};G.party[2].p={-6,6};G.party[3].p={2,3};
        G.party[1].hp=idx==105?0:67;
        G.party[2].hp=idx==104?0:42;
        G.party[3].hp=idx==105?0:89;
        G.wound(0,{0,6},500);
        return;
    }
    if(idx==96||idx==97){
        Friends=false;Start();First=idx==97;AimMode=1;
        G.training=true;G.pending=1;G.spawn=999;G.invulnerable=60;
        for(auto& e:G.dead)e={};
        G.living=0;G.opened=63;G.rebuildMap();
        G.party[0].p={0,9};G.party[0].dir={0,-1};
        if(idx==96){
            G.placeDragon(1,5);G.dragonPhase(3,30);
            G.dragon.p=G.dragon.lair={0,-1};G.dragon.dir={0,1};
        }else for(int i=-1;i<=1;++i)G.addDead({i*2.f,1},0);
        Bearing=0;Look=0;
        return;
    }
    if(LockFixture()){
        Friends=false;Start();
        First=idx==49||idx==61;AimMode=1;
        G.spawn=999;G.invulnerable=60;G.training=true;
        for(auto& e:G.dead)e={};
        G.living=0;G.pending=1;
        if(idx<60)G.addDead({2.6f,3.8f},2);
        else {
            G.opened=63;G.rebuildMap();G.placeDragon(1,5);
            G.dragon.p=G.dragon.lair={-2.6f,2.5f};G.dragon.dir={0,1};G.dragonPhase(3,30.f);
        }
        Bearing=0;Look=11;
        return;
    }
    if(idx>=40&&idx<=47){
        Hero=(idx-40)%4;Friends=false;Start();
        First=idx>=44;G.spawn=999;G.invulnerable=60;G.training=true;
        G.addDead(G.party[0].p+G.party[0].dir*6.f,2);
        return;
    }
    if(idx==18){G.opened=63;G.rebuildMap();G.nacre.chorus=1;G.manta[0].left=Sim::SkyTime;G.party[0].p={0,-21};Bearing=180;return;}
    if(idx>=23&&idx<=26){
        // Deterministic close encounters for checking equipment, loot and
        // windup legibility from the playable camera with each wizard.
        Hero=idx-23;Friends=false;Start();
        G.pending=0;G.spawn=999;G.invulnerable=60;
        G.party[0].p={2.4f,8.2f};
        G.addDead({.6f,3.7f},0);G.addDead({2.5f,2.3f},2);G.addDead({5.4f,2.9f},1);
        G.dropShards({1.2f,5.8f},1);G.dropShards({3.6f,6.1f},1);
        G.training=true;First=true;Look=-11;
        return;
    }
    if(idx==22){
        G.pending=0;G.spawn=999;G.invulnerable=600;
        for(int i=0;i<5;i++){
            auto* e=G.addDead({(i-2)*1.95f,float((i%2)*3)-2},i==2?2:0);
            e->hp*=.3f+.14f*i;
        }
        return;
    }
    if(idx==19){G.wave=2;G.callNacre();return;}
    if(idx==20){First=true;return;}
    if(idx==8){G.won=true;G.crossing.depth=3;G.opened=63;G.rebuildMap();return;}
    if(idx==21){G.nacre.serial=1;G.nacre.mask=5;Paused=true;return;}
    if(idx==9){G.opened=63;G.crossing.depth=3;G.rebuildMap();G.openDepth(Sim::Eclipse);return;}
    if(idx==33||idx==34){
        G.opened=63;G.crossing.depth=1;G.rebuildMap();
        G.wave=6;G.placeDragon(1,5);G.dragon.state=8;G.dragon.hp=0;
        G.invulnerable=600;G.spawn=999;
        First=idx==34;Look=First?16.f:3.f;Bearing=0;
        return;
    }
    if(idx==31||idx==32){
        // Real landing wave or final boss. Clear the two opening scouts
        // from Start() so the boss preview matches a cleared salt wave.
        for(auto& e:G.dead)e={};
        G.living=0;G.opened=63;G.crossing.depth=3;G.rebuildMap();
        G.wave=15;G.crossing.landingWave=13;
        G.placeDragon(5,5);G.dragon.state=8;G.dragon.hp=0;
        G.invulnerable=600;G.pending=0;G.spawn=999;G.pause=0;
        G.party[0].p={0,5};Bearing=0;Look=-4;
        if(idx==31){
            G.lastHour();G.dragonPhase(3,1.f);
        }else{
            G.pending=10+5*G.wave;
            for(int i=0;i<G.waveCapacity();i++){
                V p=V{0,3}+Forward(float(i*137))*(5.f+.85f*i);
                G.addDead(G.mantaLanding(p),i%7==0?2:i%2);
                --G.pending;
            }
            G.learned=1023;G.castMana=G.maxMana=8000;
        }
        return;
    }
    int boss=FMath::Clamp(idx%10,1,6);
    G.crossing.depth=boss==1?0:boss<4?1:boss<6?2:3;
    G.crossing.revolutions=idx>=10?1:0;G.opened=63;G.rebuildMap();
    G.wave=boss*2+3;G.placeDragon(boss,5);G.dragon.p=G.dragon.lair={0,-5};
    G.dragon.dir={0,1};G.dragonPhase(3,1.f);G.pending=0;G.pause=0;G.spawn=999;
    G.party[0].p={0,5};G.party[0].dir={0,-1};G.invulnerable=600;G.learned=1023;
    G.mana=450;G.castMana=G.maxMana=8000;G.dragon.hp=G.dragon.maxHp=120000.f;
    Bearing=0;Look=-4;
    if(boss==4){G.court.moonHp=G.dragon.hp*.5f;G.court.twin={6,-5};G.court.twinDir={0,1};}
    if(FParse::Param(FCommandLine::Get(),TEXT("Crowd"))){
        for(int i=0;i<Night::MaxDead;i++){
            V p=V{0,3}+Forward(float(i*137))*(7.f+.225f*i);
            G.addDead(G.mantaLanding(p),i%7==0?2:i%2);
        }
    }
}
// A trackpad click follows the selected slot, including starter and
// defense. A quick special and RB always retain the last learned special.
void CycleClick(int direction){
    const int available=G.player(Seat).learned;
    for(int i=0;i<10;++i){
        ClickSlot=(ClickSlot+direction+10)%10;
        if(available&(1<<ClickSlot))break;
    }
    if(ClickSlot>=2)Slot=ClickSlot;
    Notify(FString(TEXT("Click   ·   "))+UTF8_TO_TCHAR(G.spell(ClickSlot,Seat).name));
}
void Change(int dir){
    for(int k=0;k<8;k++){
        Slot=2+(Slot-2+dir+8)%8;
        if(G.player(Seat).learned&(1<<Slot))break;
    }
}
#include "Tour.inl"
#include "Storyboard.inl"
bool LockFixture()const{return Test==48||Test==49||Test==60||Test==61;}
// The simulation turns the caster for a locked shot, but the player sees
// through the camera. Track after ticking so the crosshair, wand and camera
// agree even when strafing, jumping, or changing perspective. No extra wire
// fields are needed. Only the local viewer eases toward their own target.
bool StickReady=true;
float SweepLeft=0;
void TrackFocus(float dt){
    FVector contact;
    if(!FocusContact(contact))return;
    const auto& state=G.player(Seat);
    const auto& caster=G.party[Seat];
    const FVector pivot=Pos(caster.p,state.jumpHeight+WizardLift(Seat)+G.riderLift(Seat)+(First?1.67f:2.57f));
    const FVector line=contact-pivot;
    const V delta={float(line.Y),float(-line.X)};
    const float pitch=FMath::Clamp(float(line.Rotation().Pitch),-64.f,74.f);
    const float follow=1.f-FMath::Exp(-(ReduceMotion?9.f:17.f)*dt);
    const float limit=(ReduceMotion?120.f:280.f)*dt;
    Bearing+=FMath::Clamp(FMath::FindDeltaAngleDegrees(Bearing,Yaw(delta))*follow,-limit,limit);
    Look+=FMath::Clamp((pitch-Look)*follow,-limit,limit);
}
bool PrimaryWasDown=false,Chord=false;
int BufferedSlot=-1;
int DuelEdges=0;
bool CounterReady=false,CounterReading=false;
int ReadCounterFlick(float sx,float sy){
    const float x=FMath::Abs(sx),y=FMath::Abs(sy);
    if(FMath::Max(x,y)<.27f)CounterReady=true;
    if(!CounterReady||FMath::Max(x,y)<.64f)return 0;
    CounterReady=false;
    return x>y?(sx<0?1:2):(sy>0?3:4);
}
int CounterFrame=0,CounterProof=0;
float CounterHealthAtMiss=-1;
void CounterReview(){
    const int frame=CounterFrame++;
    if(Test==103&&frame<240&&frame%2==0)Plate(TEXT("Bell"),frame/2);
    auto& c=G.player(0).counterChain;
    const bool pulse=c.left>0&&G.untilCounterBeat(0)<=1.f/60;
    int dir=pulse&&c.left>0?c.pattern[c.done]:0;
    if(Test==106&&dir&&c.done==2)dir=dir%4+1;
    if(frame==0)ensureAlways(ReadCounterFlick(1,0)==0);
    const int flick=ReadCounterFlick((dir==2)-(dir==1),(dir==3)-(dir==4));
    if(dir)ensureAlways(flick==dir&&ReadCounterFlick((dir==2)-(dir==1),(dir==3)-(dir==4))==0);
    G.step(1.f/60,{},{0,-1},0,frame?-1:1,false,false,false,false,{},false,false,false,frame?Sim::counterEdge(flick):64);
    for(int i=0;i<G.eventCount;i++){
        if(G.events[i].type==Night::CounterHit)++CounterProof;
        if(G.events[i].type==Night::CounterMiss)CounterHealthAtMiss=G.party[0].hp;
    }
    AfterStep();
    if(frame==68){
        ensureAlways(Test==102?RigView.CounterMix==0:RigView.CounterMix>.9f);
    }
    if(frame==243){
        if(Test==106){
            const auto& hero=G.party[0];
            if(CounterProof==2&&FMath::Abs(CounterHealthAtMiss-82.5f)<.01f&&hero.shield>0&&G.dead[0].hp<1000&&!c.left&&!RigView.CounterMix){
                UE_LOG(LogTemp,Display,TEXT("ASTRA HALF COUNTER passed hp=%.1f"),CounterHealthAtMiss);
            }else {UE_LOG(LogTemp,Error,TEXT("Half counter failed hp=%.1f shield=%.1f hits=%d"),CounterHealthAtMiss,hero.shield,CounterProof);}
            return;
        }
        const int expected=Test==103?5:Test==101?4:3;
        if(CounterProof==expected&&(Test==103?G.dragon.hp<G.dragon.maxHp:G.dead[0].hp<G.dead[0].maxHp)&&!c.left&&!RigView.CounterMix){UE_LOG(LogTemp,Display,TEXT("ASTRA COUNTER passed"));}
        else {UE_LOG(LogTemp,Error,TEXT("ASTRA COUNTER failed, hits %d"),CounterProof);}
    }
}
void ResetButtons(){
    EyePreview={};
    if(CounterReading)WheelBlockStick=true;
    CounterReady=CounterReading=false;
    CloseWheel();DuelEdges=0;SweepLeft=0;
    ScrollFocus=Focus=false;
    PrimaryWasDown=Chord=false;BufferedSlot=-1;
    SuppressSpellInput=true;
    ClearLocalActions();
}
void Input(float dt){
    if(Preview==TEXT("padprobe")){ControllerReview();return;}
    if(Test>=152&&Test<=158){
        if(Test==155)SBStampedeStep();
        return;
    }
    if(Test>=159&&Test<=161)return;
    if(Test==90){Tour();return;}
    if(Test==91){Storyboard();return;}
    if(Test==92){TravelReview();return;}
    if(Test==93){DuelReview();return;}
    if(Test==94){HordeReview();return;}
    if(Test==95){ChargeCameraInput();return;}
    if((Test>=100&&Test<=103)||Test==106){CounterReview();return;}
    const bool transferTrial=Test==99||Test==104||Test==105;
    if(transferTrial&&G.over&&Soul.Host<0){
        if(++SoulTrial==(Test==99?12:78)){
            // Exercise the same hit map as the D-pad, including a gap
            // where the second CPU has fallen and a lone surviving CPU.
            ensureAlways(Buttons.Num()==(Test==99?6:Test==104?5:4));
            Selected=Buttons[0].Id;
            if(Test==99)Navigate({1,0});
            if(Test!=105)Navigate({1,0});
            Activate(Selected);
        }
        return;
    }
    if(Soul.Host>0){TickSoulFlight(transferTrial?1.f/50:dt);return;}
    if(Menu){MenuInput(dt);return;}
    if(!InGamePanel&&SoloGod&&!G.over&&!G.won&&!Cinema()&&!InDraw()&&!InSky()&&!SharedRun()&&Tap(EKeys::Slash)&&!WorkshopTyping&&!VoiceActive){
        WorkshopTyping=true;DraftSpell.Reset();GodHeld=0;ResetButtons();
    }
    if(StudioEditInput()){
        if(PartyPlaying)PartyTick(dt,{{},G.party[Seat].dir,0,-1,0},!First);
        return;
    }
    StepsTaken.Track(G,Seat);
    const bool openBook=!InGamePanel&&!VoiceActive&&!G.won&&!G.over&&!Cinema()&&!InSky()&&!InDraw()&&
        (!PartyActive()||PartyPlaying)&&ShortcutsAvailable()&&Tap(EKeys::Tab);
    if(openBook){OpenPanel();DirectBook=true;Activate(Book);}
    if(InGamePanel){
        if(!openBook)MenuInput(dt);
        // Private parties stay in lockstep. A local menu must not pause
        // simulation for other seats or leave any held buttons active.
        if(PartyPlaying){
            PartyTick(dt,{{},G.party[Seat].dir,0,-1,0},!First);
            if(!PartyPlaying&&InGamePanel)ClosePanel();
        }
        return;
    }
    const bool back=Tap(EKeys::Escape)||GameTap(EKeys::P)||(SharedRun()?LocalPause():GameTap(EKeys::Gamepad_Special_Right));
    if(PartyActive()&&!PartyPlaying){
        if(back)ReturnHome();
        return;
    }
    if(G.over||G.won){
        if(!G.online&&Tap(EKeys::R))FinishAction(Again);
        else MenuInput(dt);
        return;
    }
    if(back){GodHeld=0;VoiceHeld=false;VoiceCancel();OpenPanel();return;}
    if(SharedRun()&&!InSky()&&!InDraw()){CouchGround(dt);return;}
    if(InSky()){SkyInput(dt);return;}
    if(InDraw()){
        if(PartyPlaying)PartyTick(dt,LastDrawPartyInput(dt),!First);else DrawInput(dt);
        return;
    }
    if(G.adventure&&G.dialogue){
        const bool advance=GameTap(EKeys::Enter)||GameTap(EKeys::SpaceBar)||GameTap(EKeys::Gamepad_FaceButton_Bottom)||Tap(EKeys::LeftMouseButton);
        if(PartyPlaying){
            PartyTick(dt,{{},G.party[Seat].dir,0,advance?int(G.dialogue)-1:-1,advance?0xc000:0},!First);
            return;
        }
        if(advance){
            G.advanceDialogue();ResetButtons();return;
        }
        if(!G.storyMoving())return;
    }
    const bool counter=G.player(Seat).counterChain.left>0;
    if(counter){
        if(WheelOpen)CloseWheel();
        CounterReading=true;
    }else{
        if(CounterReading){WheelBlockStick=true;CounterReady=CounterReading=false;}
        if(WheelInput(dt)){DuelEdges=0;return;}
    }
    if(GameTap(EKeys::K)){Picture();Preferences(true);}
    if(GameTap(EKeys::LeftBracket)||GameTap(EKeys::RightBracket)){
        AdjustScale(MouseScale,ScaleValue(MouseScale)+(GameTap(EKeys::RightBracket)?1:-1));
        Notify(FString::Printf(TEXT("Mouse / trackpad    %.1fx"),MouseGain/.13f));
    }
    if(GameTap(EKeys::U)||GameTap(EKeys::Gamepad_RightThumbstick)){First=!First;Preferences(true);}
    if(GameTap(Trackpad?EKeys::L:EKeys::T)){CycleAim();Notify(FString(TEXT("Focus lock  ·  "))+AimLabel());}
    if(!Trackpad&&GameTap(EKeys::MouseScrollUp))ScrollFocus=true;
    if(GameTap(EKeys::MouseScrollDown))ScrollFocus=false;
    const int spinSpell=int(GameTap(EKeys::Gamepad_DPad_Down)||GameTap(EKeys::PageDown))-int(GameTap(EKeys::Gamepad_DPad_Up)||GameTap(EKeys::PageUp));
    GodControls(dt,spinSpell);
    if(VoiceActive&&!PartyActive())return;
    if(Trackpad){
        if(GameTap(EKeys::R))CycleClick(1);
        if(GameTap(EKeys::T))CycleClick(-1);
        if(ClickSlot>=2)ClickSlot=Slot;
    }
    if((!Trackpad&&GameTap(EKeys::E))||GameTap(EKeys::Gamepad_DPad_Right))Change(1);
    if(!Trackpad&&GameTap(EKeys::Q))Change(-1);
    float dx=0,dy=0;PC->GetInputMouseDelta(dx,dy);
    Focus=LockFixture()||ScrollFocus||(Trackpad&&(GameHeld(EKeys::RightMouseButton)||GameHeld(EKeys::C)))||GameHeld(EKeys::LeftControl)||GameHeld(EKeys::Gamepad_LeftTrigger);
    int SwitchLockInput=0;
    if(!Cinema()){
        const bool captured=WheelStickHeld();
        const float sx=captured?0.f:Axis(EKeys::Gamepad_RightX);
        const float sy=captured?0.f:Axis(EKeys::Gamepad_RightY);
        if(counter){
            SweepLeft=0;StickReady=false;
            int flick=ReadCounterFlick(sx,sy);
            if(GameTap(EKeys::Left))flick=1;
            if(GameTap(EKeys::Right))flick=2;
            if(GameTap(EKeys::Up))flick=3;
            if(GameTap(EKeys::Down))flick=4;
            if(flick)DuelEdges=(DuelEdges&~Sim::CounterMask)|Sim::counterEdge(flick);
        }else{
            // Give the player the lens while sweeping a held shot. Delay follow
            // through a brief pause so the first mark cannot tug the view back.
            const bool painting=Focus&&AimMode!=2&&G.player(Seat).primaryCharge>0;
            const bool horizontal=GameHeld(EKeys::Left)||GameHeld(EKeys::Right);
            if(!painting)SweepLeft=0;
            else if(dx||dy||horizontal||FMath::Abs(sx)>.19f||FMath::Abs(sy)>.19f)SweepLeft=.18f;
            else SweepLeft=FMath::Max(0.f,SweepLeft-dt);
            FVector lock;
            if(FocusContact(lock)){
                // Raw axes here select the visible side even if look is inverted.
                // Re-arm at centre so that holding the stick only switches once.
                const float strength=FMath::Max(FMath::Abs(sx),FMath::Abs(sy));
                int action=0;
                if(strength<.27f)StickReady=true;
                else if(strength>.64f&&StickReady){
                    action=FMath::Abs(sy)>FMath::Abs(sx)?3:sx<0?1:2;
                    StickReady=false;
                }
                if(GameTap(EKeys::Left))action=1;
                if(GameTap(EKeys::Right))action=2;
                if(GameTap(EKeys::Up)||GameTap(EKeys::Down))action=3;
                SwitchLockInput=action<<14;
            }else{
                StickReady=FMath::Max(FMath::Abs(sx),FMath::Abs(sy))<.27f;
                Bearing+=(Focus?.6f:1.f)*(MouseGain*dx+(StickLook(sx,InvertStickX)+int(GameHeld(EKeys::Right))-int(GameHeld(EKeys::Left)))*165*dt);
                Look=FMath::Clamp(Look+(Focus?.6f:1.f)*(MouseGain*dy+(StickLook(sy,InvertStickY)+int(GameHeld(EKeys::Up))-int(GameHeld(EKeys::Down)))*95*dt),-59.f,57.f);
            }
        }
    }
    V face=Forward(Bearing);
    const float h=GameHeld(EKeys::D)-GameHeld(EKeys::A)+Axis(EKeys::Gamepad_LeftX);
    const float v=GameHeld(EKeys::W)-GameHeld(EKeys::S)+Axis(EKeys::Gamepad_LeftY);
    V move=face*v+V{-face.z,face.x}*h;
    if(move.length()>1)move=move.unit();
    const bool wardHeld=GameHeld(EKeys::F)||GameHeld(EKeys::Gamepad_FaceButton_Left);
    const bool use=GameTap(EKeys::F)||GameTap(EKeys::Gamepad_FaceButton_Left);
    const bool click=GameHeld(EKeys::LeftMouseButton),pressed=GameTap(EKeys::LeftMouseButton);
    const bool quickB=Trackpad&&(GameHeld(EKeys::Q)||GameTap(EKeys::Q)||(ClickSlot==1&&(click||pressed)));
    const bool quickE=Trackpad&&(GameHeld(EKeys::E)||GameTap(EKeys::E)||(ClickSlot>=2&&(click||pressed)));
    const bool a=(click&&(!Trackpad||ClickSlot==0))||GameHeld(EKeys::Z)||GameHeld(EKeys::Gamepad_RightTrigger);
    const bool shield=GameHeld(EKeys::Gamepad_LeftShoulder)||GameTap(EKeys::Gamepad_LeftShoulder);
    const bool guardTap=GameTap(EKeys::Gamepad_LeftShoulder)||GameTap(EKeys::X)||
        (Trackpad?(GameTap(EKeys::Q)||(ClickSlot==1&&pressed)):GameTap(EKeys::RightMouseButton));
    const bool b=guardTap||quickB||(!Trackpad&&GameHeld(EKeys::RightMouseButton))||GameHeld(EKeys::X)||shield;
    const bool special=quickE||(!Trackpad&&(GameHeld(EKeys::MiddleMouseButton)||GameHeld(EKeys::C)))||GameHeld(EKeys::Gamepad_RightShoulder)||GameTap(EKeys::Gamepad_RightShoulder);
    const bool quickTap=(pressed&&(!Trackpad||ClickSlot==0))||GameTap(EKeys::Z)||GameTap(EKeys::Gamepad_RightTrigger);
    // A two-button cast owns both buttons until release. Never follow an
    // equipped spell with a stray primary shot when the other button lifts.
    int cast=-1;
    bool held=false;
    const bool hasFocus=PC->GetLocalPlayer()&&PC->GetLocalPlayer()->ViewportClient&&
        PC->GetLocalPlayer()->ViewportClient->Viewport&&PC->GetLocalPlayer()->ViewportClient->Viewport->HasFocus();
    if((!hasFocus&&!Test)||Cinema()||G.party[Seat].hp<=0){
        ResetButtons();
        if(!PartyActive())G.player(Seat).cancelCharge();
    }else if(SuppressSpellInput){
        if(!a&&!b&&!special)SuppressSpellInput=false;
    }else{
        if(!a&&!b&&!special)Chord=false;
        const int direct=counter?-1:DirectSlot(Seat,Slot);
        if(direct>=0){
            cast=direct;Chord=true;
            if(Trackpad)ClickSlot=direct;
            if(direct==1)DuelEdges|=64;
        }
        else if(special||(!Trackpad&&click&&GameHeld(EKeys::RightMouseButton)&&!shield)){cast=Slot;Chord=true;}
        else if(shield){cast=1;Chord=true;}
        else if(!Chord&&b)cast=1;
        else if(!Chord&&a)held=true;
        else if(!Chord&&(PrimaryWasDown||quickTap))cast=0;
        PrimaryWasDown=held;
    }
    if(Test==96||Test==97){
        Focus=held=true;
        if(Test==97)face=V{Time<.25f?-.25f:Time<.5f?.25f:0.f,-1.f}.unit();
    }
    if(Test>=53&&Test<=56){cast=0;held=false;}
    if(Test>=40&&Test<=47){
        held=Time<5.5f;cast=!held&&G.player(Seat).primaryCharge>0?0:-1;
    }
    const bool jump=GameHeld(EKeys::SpaceBar)||GameHeld(EKeys::Gamepad_FaceButton_Bottom);
    const bool sprint=GameHeld(EKeys::LeftShift)||GameHeld(EKeys::Gamepad_LeftThumbstick);
    const float slope=FMath::Tan(FMath::DegreesToRadians(Look));
    if(Test>1&&FParse::Param(FCommandLine::Get(),TEXT("Crowd"))){cast=int(Time*2)%5==1?2:0;Focus=true;AimMode=1;}
    // Bit 256 reverses the simulation default. A native client has one
    // local seat and never uses the shared overhead camera.
    const bool autoLock=AimMode!=2;
    if(!SuppressSpellInput&&!Cinema()&&G.party[Seat].hp>0){
        if(GameTap(EKeys::LeftAlt)||GameTap(EKeys::Gamepad_FaceButton_Right))DuelEdges|=32;
        if(guardTap&&cast==1)DuelEdges|=64;
        if(SwitchLockInput)DuelEdges=(DuelEdges&~0xc000)|SwitchLockInput;
        if(use)DuelEdges|=2;
    }
    if(PartyActive()){
        int flags=DuelEdges|(held?16:0)|(jump?1:0)|(wardHeld?128:0)|(Focus?4:0)|(sprint?8:0)|(autoLock?256:0);
        DuelEdges=0;
        // Explicit loopback QA only. Exercise the same input, mana and
        // cooldown path as players without writing to the simulation.
        if((Preview==TEXT("alice")||Preview==TEXT("ben"))&&PartyURL.StartsWith(TEXT("ws://127.0.0.1:"))&&
            FParse::Param(FCommandLine::Get(),TEXT("PartyExercise"))){
            const float t=PartyFrame/30.f+Seat*3.14159f;
            move={.54f*FMath::Cos(t),.54f*FMath::Sin(t)};
            float best=1.e6f;
            for(const auto& enemy:G.dead){
                if(enemy.hp<=0||enemy.entrySlot||enemy.pact)continue;
                V delta=enemy.p-G.party[Seat].p;
                const float dist=delta.dot(delta);
                if(dist<best&&dist>.0001f){best=dist;face=delta.unit();}
            }
            cast=(PartyFrame+Seat*75)%240<8?1:0;
            flags=(PartyFrame%240<26?8:260)+int(PartyFrame%121<2);
            const int cycle=(PartyFrame+Seat*75)%240;
            if(cycle==4)flags|=64;
            if(cycle==112)flags|=32;
            if(cycle==119)flags|=0x4000;
            if(cycle>=30&&cycle<100){flags|=16;cast=-1;}
        }
        const bool preview=PreviewMovement&&First&&hasFocus&&!Focus&&!held&&cast<0&&
            !SuppressSpellInput&&!WheelOpen&&!PartyReplay&&PartyQueue.Num()<=1&&PartyCast<0&&
            !(flags&32)&&PartySocket.IsValid()&&PartySocket->IsConnected();
        PartyTick(dt,{move,face,slope,cast,flags},!First);
        if(PartyPlaying)TrackFocus(dt);
        if(preview&&PartyPlaying&&PartyFrame&&!PartyReplay&&!PartyQueue.Num()&&
           FPlatformTime::Seconds()-PartyLastFrameAt<=.1&&!Cinema()&&!InGamePanel&&
           !G.dialogue&&!InSky()&&!InDraw()){
            EyePreview.Update(G,Seat,move,sprint,dt);
            PreviewSample=true;
        }
        return;
    }
    // A release can fall between two fixed simulation steps on fast displays.
    if(cast>=0)BufferedSlot=cast;
    Acc=FMath::Min(Acc+dt,.17f);
    while(Acc>=1.f/60){
        const int action=(DuelEdges&64)?1:BufferedSlot>=0?BufferedSlot:cast;
        G.step(1.f/60,move,face,slope,action,jump,(DuelEdges&2)!=0,Focus,sprint,{},wardHeld,autoLock,held&&BufferedSlot<0,DuelEdges);
        DuelEdges=0;
        BufferedSlot=-1;
        if(cast==0&&!(Test>1&&FParse::Param(FCommandLine::Get(),TEXT("Crowd"))))cast=-1;
        AfterStep(); Acc-=1.f/60;
        if(G.over){Acc=0;break;}
    }
    TrackFocus(dt);
}
