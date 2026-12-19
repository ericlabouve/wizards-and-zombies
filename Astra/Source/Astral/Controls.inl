bool Down(FKey key)const{return PC->IsInputKeyDown(key);}
bool Tap(FKey key)const{return PC->WasInputKeyJustPressed(key);}
float Axis(FKey key)const{
    float v=PC->GetInputAnalogKeyState(key);
    return FMath::Abs(v)>.16f?FMath::Sign(v)*(FMath::Abs(v)-.16f)/.84f:0;
}
bool Auto=false,Fast=false;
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
    for(auto& name:PartyNames)name.Reset();
    G.start(Hero,4,Test?113:int(FPlatformTime::Cycles()&0x7fffffff),true);G.configureParty(1,Friends,(Hero+1)%4,false);
    Seat=0;Bearing=Yaw(G.party[0].dir);Look=-6;Slot=2;Time=Acc=0;
    Menu=false;Paused=Focus=false;ResetButtons();ResetFX();
}
void OnPartyStart(){ResetButtons();Bearing=Yaw(G.party[Seat].dir);Look=-6;Slot=2;Time=Acc=0;ResetFX();}
void Fixture(int idx){
    // Explicit QA builds can directly enter an encounter. Normal play never
    // reads fixtures or takes their progression and invulnerability bonuses.
    if(idx==1||idx==90)return;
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
    if(FParse::Param(FCommandLine::Get(),TEXT("Crowd"))){
        for(int i=0;i<Night::MaxDead;i++){
            V p=V{0,3}+Forward(float(i*137))*(7.f+.225f*i);
            G.addDead(G.mantaLanding(p),i%7==0?2:i%2);
        }
    }
}
void Change(int dir){
    for(int k=0;k<8;k++){
        Slot=2+(Slot-2+dir+8)%8;
        if(G.player(Seat).learned&(1<<Slot))break;
    }
}
#include "Tour.inl"
bool PrimaryWasDown=false,Chord=false,BufferedPrimary=false;
void ResetButtons(){
    PrimaryWasDown=Chord=BufferedPrimary=false;
    SuppressSpellInput=true;
}
void Input(float dt){
    if(Test==90){Tour();return;}
    if(Menu){MenuInput(dt);return;}
    if(InGamePanel){
        MenuInput(dt);
        // Private parties stay in lockstep. A local menu must not pause
        // simulation for other seats or leave any held buttons active.
        if(PartyPlaying){
            PartyTick(dt,{{},G.party[Seat].dir,0,-1,0},!First);
            if(!PartyPlaying&&InGamePanel)ClosePanel();
        }
        return;
    }
    const bool accept=Tap(EKeys::Enter)||Tap(EKeys::Gamepad_FaceButton_Bottom);
    const bool back=Tap(EKeys::Escape)||Tap(EKeys::P)||Tap(EKeys::Gamepad_Special_Right);
    if(PartyActive()&&!PartyPlaying){
        if(back)ReturnHome();
        return;
    }
    if(G.over||G.won){
        if(accept||Tap(EKeys::R)){Test=0;ReturnHome();}
        return;
    }
    if(back){OpenPanel();return;}
    if(Tap(EKeys::G)||Tap(EKeys::Gamepad_DPad_Up)){Picture();Preferences(true);}
    if(Tap(EKeys::LeftBracket)||Tap(EKeys::RightBracket)){
        AdjustScale(MouseScale,ScaleValue(MouseScale)+(Tap(EKeys::RightBracket)?1:-1));
        Notify(FString::Printf(TEXT("Mouse / trackpad    %.1fx"),MouseGain/.13f));
    }
    if(Tap(EKeys::V)||Tap(EKeys::Gamepad_RightThumbstick)){First=!First;Preferences(true);}
    if(Tap(EKeys::T)){Auto=!Auto;Preferences(true);Notify(Auto?TEXT("Focus lock on"):TEXT("Focus lock off"));}
    if(Tap(EKeys::MouseScrollUp))Focus=true;
    if(Tap(EKeys::MouseScrollDown))Focus=false;
    if(Tap(EKeys::E)||Tap(EKeys::Gamepad_RightShoulder))Change(1);
    if(Tap(EKeys::Q)||Tap(EKeys::Gamepad_LeftShoulder))Change(-1);
    float dx=0,dy=0;PC->GetInputMouseDelta(dx,dy);
    bool aim=Focus||Down(EKeys::LeftControl)||Down(EKeys::Gamepad_LeftTrigger)||Axis(EKeys::Gamepad_LeftTriggerAxis)>.2f;
    if(!Cinema()){
        Bearing+=(aim?.6f:1.f)*(MouseGain*dx+(StickLook(Axis(EKeys::Gamepad_RightX),InvertStickX)+int(Down(EKeys::Right))-int(Down(EKeys::Left)))*165*dt);
        Look=FMath::Clamp(Look+(aim?.6f:1.f)*(MouseGain*dy+(StickLook(Axis(EKeys::Gamepad_RightY),InvertStickY)+int(Down(EKeys::Up))-int(Down(EKeys::Down)))*95*dt),-59.f,57.f);
    }
    V face=Forward(Bearing);
    const float h=Down(EKeys::D)-Down(EKeys::A)+Axis(EKeys::Gamepad_LeftX);
    const float v=Down(EKeys::W)-Down(EKeys::S)+Axis(EKeys::Gamepad_LeftY);
    V move=face*v+V{-face.z,face.x}*h;
    if(move.length()>1)move=move.unit();
    bool use=Down(EKeys::F)||Down(EKeys::Gamepad_FaceButton_Left);
    const bool a=Down(EKeys::LeftMouseButton)||Down(EKeys::Z)||Down(EKeys::Gamepad_RightTrigger)||Axis(EKeys::Gamepad_RightTriggerAxis)>.2f;
    const bool b=Down(EKeys::RightMouseButton)||Down(EKeys::X)||Down(EKeys::Gamepad_FaceButton_Right);
    const bool special=Down(EKeys::MiddleMouseButton)||Down(EKeys::C)||Down(EKeys::Gamepad_FaceButton_Top);
    const bool quickTap=Tap(EKeys::LeftMouseButton)||Tap(EKeys::Z)||Tap(EKeys::Gamepad_RightTrigger);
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
        if(special||(a&&b)){cast=Slot;Chord=true;}
        else if(!Chord&&b)cast=1;
        else if(!Chord&&a)held=true;
        else if(!Chord&&(PrimaryWasDown||quickTap))cast=0;
        PrimaryWasDown=held;
    }
    if(Test>=40&&Test<=47){
        held=Time<5.5f;cast=!held&&G.player(Seat).primaryCharge>0?0:-1;
    }
    const bool jump=Down(EKeys::SpaceBar)||Down(EKeys::Gamepad_FaceButton_Bottom);
    const bool sprint=Down(EKeys::LeftShift)||Down(EKeys::Gamepad_LeftThumbstick);
    const float slope=FMath::Tan(FMath::DegreesToRadians(Look));
    if(Test>1&&FParse::Param(FCommandLine::Get(),TEXT("Crowd"))){cast=int(Time*2)%5==1?2:0;aim=true;Auto=true;}
    if(PartyActive()){
        int flags=(held?16:0)|(jump?1:0)|(use?130:0)|(aim?4:0)|(sprint?8:0)|(Auto?256:0);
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
            flags=260+int(PartyFrame%121<2);
            const int cycle=(PartyFrame+Seat*75)%240;
            if(cycle>=30&&cycle<100){flags|=16;cast=-1;}
        }
        PartyTick(dt,{move,face,slope,cast,flags},!First);
        return;
    }
    // A release can fall between two fixed simulation steps on fast displays.
    if(cast==0)BufferedPrimary=true;
    if(cast>0)BufferedPrimary=false;
    Acc=FMath::Min(Acc+dt,.17f);
    while(Acc>=1.f/60){
        G.step(1.f/60,move,face,slope,BufferedPrimary?0:cast,jump,use,aim,sprint,{},use,Auto,held&&!BufferedPrimary);
        BufferedPrimary=false;
        if(cast==0&&!(Test>1&&FParse::Param(FCommandLine::Get(),TEXT("Crowd"))))cast=-1;
        AfterStep(); Acc-=1.f/60;
    }
}
