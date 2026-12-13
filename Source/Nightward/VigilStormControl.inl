// Flush XP, learned spells and the shared chapter checkpoint together.
// Explicit reset only touches Adventure keys.
void AVigilController::SaveCheckpoint(int32 Completed)
{
    if(Completed==0){
        AdventureCleared=0;bSelectFlight=false;
        for(int I=0;I<4;I++){
            WizardXP[I]=WizardChest[I]=0;
            GConfig->SetInt(TEXT("NightwardTraining"),*FString::Printf(TEXT("XP%d"),I),0,GGameUserSettingsIni);
            GConfig->SetInt(TEXT("NightwardTraining"),*FString::Printf(TEXT("Chest%d"),I),0,GGameUserSettingsIni);
        }
    }else{
        UpdateCareer();
        AdventureCleared=FMath::Max(AdventureCleared,Completed);
    }
    GConfig->SetInt(TEXT("NightwardTraining"),TEXT("AdventureCleared"),AdventureCleared,GGameUserSettingsIni);
    GConfig->Flush(false,GGameUserSettingsIni);
    CareerFlushIn=0;
}

void AVigilController::BeginStorm(bool bPortal)
{
    if(bPortal)SaveCheckpoint(1);
    bStorm=bSelectFlight=true;
    Screen=EVigilScreen::Playing;
    ResultItem=VigilMenu::Item::Replay;
    Storm.start(LocalPlayers,bPortal,&Game);
    Audio.PrepareEncounterAudio();
    Audio.PrepareScore(FVigilAudio::FlightTrack);
    Audio.PrepareScore(FVigilAudio::TempestTrack);
    Audio.Note(175,820,.82f,.19f);
    View.SetDungeonCutaway(false);
    View.SetHandArtwork(false);
    View.SetFirstPerson(false);
    View.UpdateStorm(Game,Storm,0);
    UpdateStormCamera();
}

void AVigilController::TickStorm(float Dt,bool bSkip)
{
    using Flight=Night::Stormflight;
    Flight::Input Inputs[2]{};
    const bool KeyboardPartner=LocalPlayers==2&&bKeyboardSeat;
    for(int I=0;I<LocalPlayers;I++){
        Flight::Input& In=Inputs[I];
        auto& Rider=Storm.players[I];
        int Cycle=0;
        const AVigilController* Pad=I?(KeyboardPartner?this:SeatTwo.Get()):(KeyboardPartner?nullptr:this);
        if(Pad){
            const auto Axis=[&](FKey K){
                const float V=Pad->GetInputAnalogKeyState(K);
                return FMath::Abs(V)<.16f?0.f:V;
            };
            In.x=Axis(EKeys::Gamepad_LeftX);
            In.y=Axis(EKeys::Gamepad_LeftY);
            const auto Held=[&](VigilInput::Action Action){
                const FKey Key=Binding(PadPreset,Action);
                if(Key==EKeys::Gamepad_RightTrigger&&Axis(EKeys::Gamepad_RightTriggerAxis)>.2f)return true;
                if(Key==EKeys::Gamepad_LeftTrigger&&Axis(EKeys::Gamepad_LeftTriggerAxis)>.2f)return true;
                return Pad->IsInputKeyDown(Key);
            };
            In.cast=Held(VigilInput::Primary);
            In.drift=Axis(EKeys::Gamepad_LeftTriggerAxis)>.2f||Pad->IsInputKeyDown(EKeys::Gamepad_LeftTrigger);
            In.guard=Held(VigilInput::Ward);
            In.special=Held(VigilInput::Special);
            Cycle=int(Pad->WasInputKeyJustPressed(Binding(PadPreset,VigilInput::NextSpell)))
                -int(Pad->WasInputKeyJustPressed(Binding(PadPreset,VigilInput::PrevSpell)));
        }
        if(I==0&&(LocalPlayers==1||KeyboardPartner)){
            const int X=int(IsInputKeyDown(EKeys::D))-int(IsInputKeyDown(EKeys::A));
            const int Y=int(IsInputKeyDown(EKeys::W))-int(IsInputKeyDown(EKeys::S));
            if(X)In.x=float(X);
            if(Y)In.y=float(Y);
            In.drift|=IsInputKeyDown(EKeys::SpaceBar);
            const bool Laptop=KeyboardPreset==0;
            const auto Down=[&](VigilInput::Action Action){
                const FKey Key=Binding(KeyboardPreset,Action);
                if(!Laptop){
                    if(Key==EKeys::LeftMouseButton)return bool(Mouse.down&VigilInput::MouseGestures::LeftButton);
                    if(Key==EKeys::RightMouseButton)return bool(Mouse.down&VigilInput::MouseGestures::RightButton);
                    if(Key==VigilInput::MouseChord())return bool(Mouse.down&VigilInput::MouseGestures::Both);
                }
                return IsInputKeyDown(Key)||WasInputKeyJustPressed(Key);
            };
            In.cast|=Down(VigilInput::Primary)||IsInputKeyDown(EKeys::F)||IsInputKeyDown(EKeys::Z);
            In.guard|=Down(VigilInput::Ward)||(Laptop&&IsInputKeyDown(EKeys::RightMouseButton));
            In.special|=Down(VigilInput::Special);
            Cycle+=int(WasInputKeyJustPressed(Binding(KeyboardPreset,VigilInput::NextSpell))||WasInputKeyJustPressed(EKeys::Tab))
                -int(WasInputKeyJustPressed(Binding(KeyboardPreset,VigilInput::PrevSpell))||WasInputKeyJustPressed(EKeys::T));
            static const FKey Digits[]={EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five,EKeys::Six,EKeys::Seven,EKeys::Eight,EKeys::Nine,EKeys::Zero};
            for(int K=0;K<10;++K)if(WasInputKeyJustPressed(Digits[K]))In.slot=K;
        }
        if(Cycle&&Storm.flying())Rider.cycle(Cycle>0?1:-1);
    }
    const auto Stage=Storm.stage;
    const float T=Storm.age,Hit=Storm.target.hit;
    const Flight::Rider Before[2]={Storm.players[0],Storm.players[1]};
    Storm.step(Dt,Inputs,bSkip);
    if(Storm.stage!=Stage){
        switch(Storm.stage){
        case Flight::Crash:SaveCheckpoint(2);Audio.PlayCue(FVigilAudio::FCue::Retreat,.78f);break;
        case Flight::Summon:Audio.PlayCue(FVigilAudio::FCue::Descent,.78f);break;
        case Flight::Dragon:Audio.DragonRoar(1);break;
        case Flight::Lost:Audio.Note(220,51,1.8f,.32f);break;
        case Flight::Victory:Screen=EVigilScreen::Victory;return;
        case Flight::Defeat:Screen=EVigilScreen::Defeat;return;
        default:Audio.Note(194,770,.56f,.18f);break;
        }
    }
    if(Storm.target.hit>Hit)Audio.Note(550,151,.17f,.1f,.18f);
    if(Stage==Flight::Crash&&T<2.33f&&Storm.age>=2.33f)Audio.PlayCue(FVigilAudio::FCue::Landing,.93f);
    for(int I=0;I<LocalPlayers;I++){
        const auto& P=Storm.players[I];
        if(P.hit>Before[I].hit)Audio.Note(171,38,.38f,.3f,.44f);
        if(P.cast>Before[I].cast)SpellSound(Audio,Game,{Night::Release,I,{},{},P.cast,P.lastSlot});
        if(P.turbo>Before[I].turbo)Audio.Note(286,980,.6f,.18f,.2f);
    }
    View.SetFirstPerson(bFirstPerson&&Storm.flying());
    View.UpdateStorm(Game,Storm,Dt);
    UpdateStormCamera();
}

void AVigilController::UpdateStormCamera()
{
    using Flight=Night::Stormflight;
    const float T=Storm.age;
    const auto S=[T](float Start,float End){return FMath::SmoothStep(Start,End,T);};
    int32 Width=0,Height=0;
    GetViewportSize(Width,Height);
    const float Aspect=Height>0?float(Width)/Height:1.6f;
    const auto P=[](float X,float Y,float Z){return FVector(-Z*100,X*100,Y*100);};
    const auto Shot=[&](FVector Eye,FVector Aim,float VFov,int Seat=0,float Roll=0.f){
        ACameraActor* Cam=Seat?SeatTwo->FollowCamera.Get():FollowCamera.Get();
        const float Ratio=Aspect/(Storm.flying()&&bFirstPerson?LocalPlayers:1);
        const float Lens=FMath::RadiansToDegrees(2.f*FMath::Atan(FMath::Tan(FMath::DegreesToRadians(.5f*VFov))*Ratio));
        FRotator Dir=(Aim-Eye).Rotation();Dir.Roll=Roll;
        Cam->SetActorLocationAndRotation(Eye,Dir);
        Cam->GetCameraComponent()->SetFieldOfView(Lens);
    };
    if(Storm.stage==Flight::Portal){
        Shot(P(18.4f-2*S(0,4),2.55f,19.6f-6.9f*S(1.44f,4.5f)),P(16,1.45f,13.7f-3*S(1,4)),55);
    }else if(Storm.stage==Flight::Summit){
        const float Lift=S(3,4.92f),Launch=S(8.05f,10);
        if(T<1.84f)Shot(P(6.6f-T,3.45f,7.6f),P(0,1.44f,0),58);
        else if(T<5.14f)Shot(P(4.9f,1.52f+Lift*1.6f,-6.45f+Lift*8),P(-.15f+5*Lift,1.44f+15*Lift,-4-21*Lift),43+Lift*20);
        else Shot(P(5.2f*(1-S(5.1f,8.5f)),2.37f+Launch*5,6.1f+1.9f*S(5,8)-Launch*10),P(0,1.25f+Launch*4,1-Launch*16),LocalPlayers==2?64:51);
    }else if(Storm.stage==Flight::Summon){
        Shot(P(1,4,0),P(0,5,-17),46+S(.56f,2.7f)*13);
    }else if(Storm.stage==Flight::Lost){
        const float U=S(0,3.6f);
        Shot(P(0,5,3),P(-14*U,5+21*U,-12-160*U),44+U*20);
    }else if(Storm.stage==Flight::Crash){
        const float F=FMath::Min(1.f,T/2.33f);
        if(T<3.8f)Shot(P(6,2.7f,3.8f-5*F),P(-.8f+2*F,12-11*F*F,5-9*F-2.2f*S(2.33f,3.62f)),57);
        else if(T<6.6f)Shot(P(3.2f,2.9f,6-4*S(3.8f,6.6f)),P(0,1.45f,-6.5f),57);
        else Shot(P(-1.25f,1.35f,-6-S(6.6f,9)),P(0,1.32f,-10.35f),42);
    }else if(bFirstPerson){
        for(int I=0;I<LocalPlayers;I++){
            const auto& Rider=Storm.players[Storm.players[I].hp>0?I:1-I];
            Shot(P(Rider.x+Rider.bank*.9f,Rider.y+2.73f,-.49f),P(Rider.x*.77f+Storm.turn*1.2f,Rider.y+1.41f,-20),76,I,Rider.bank*8.f);
        }
    }else{
        const auto& A=Storm.players[Storm.players[0].hp>0?0:1];
        const auto& B=LocalPlayers==2&&Storm.players[1].hp>0?Storm.players[1]:A;
        const float X=(A.x+B.x)*.5f,Y=(A.y+B.y)*.5f;
        const bool Duo=&A!=&B;
        const float Back=Duo?FMath::Max(10.4f,(FMath::Abs(A.x-B.x)+6)/FMath::Max(.65f,Aspect)):7.6f;
        Shot(P(X*.91f,Y+(Duo?6.3f:4.54f),Back),P(X*.72f+Storm.turn*.84f,Y+1.27f,-10),Duo?65:60);
    }
}
