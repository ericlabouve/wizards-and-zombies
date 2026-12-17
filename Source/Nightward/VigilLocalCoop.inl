// Both local controllers drive one simulation owned by player one.
bool AVigilController::IsSecondarySeat() const
{
    return GetWorld() && GetWorld()->GetFirstPlayerController()!=this;
}

void AVigilController::SetUpPartner()
{
    if(bOverheadReady && FollowCamera)FollowCamera->GetCameraComponent()->SetAspectRatio(GetDefault<UCameraComponent>()->AspectRatio);
    if(LocalPlayers==1){
        if(SeatTwo)UGameplayStatics::RemovePlayer(SeatTwo,true);
        SeatTwo=nullptr;
        return;
    }
    if(!SeatTwo)UGameplayStatics::SetForceDisableSplitscreen(this,true);
    if(!SeatTwo)SeatTwo=Cast<AVigilController>(UGameplayStatics::CreatePlayer(this,-1,true));
    if(!SeatTwo)return;
    if(!SeatTwo->FollowCamera){
        SeatTwo->FollowCamera=GetWorld()->SpawnActor<ACameraActor>();
        SeatTwo->FollowCamera->GetCameraComponent()->bConstrainAspectRatio=false;
    }
    SeatTwo->SetViewTarget(SeatTwo->FollowCamera);
    PartnerHeading=0;PartnerPitch=-.12f;PartnerSpell=2;
}

void AVigilController::ReadPartner(float Dt)
{
    if(!SeatTwo || LocalPlayers!=2)return;
    const AVigilController* Pad=bKeyboardSeat?this:SeatTwo.Get();
    auto Axis=[&](FKey K){
        const float Value=Pad->GetInputAnalogKeyState(K);
        return FMath::Abs(Value)<.16f?0.f:Value;
    };
    auto Held=[&](VigilInput::Action A){
        FKey Key=Binding(PadPreset,A);
        if(Key==EKeys::Gamepad_RightTrigger && Axis(EKeys::Gamepad_RightTriggerAxis)>.2f)return true;
        if(Key==EKeys::Gamepad_LeftTrigger && Axis(EKeys::Gamepad_LeftTriggerAxis)>.2f)return true;
        return Pad->IsInputKeyDown(Key);
    };
    auto Press=[&](VigilInput::Action A){return Pad->WasInputKeyJustPressed(Binding(PadPreset,A));};
    const int Change=int(Press(VigilInput::NextSpell))-int(Press(VigilInput::PrevSpell));
    if(Change){
        for(int I=0;I<8;I++){
            PartnerSpell=2+(PartnerSpell-2+Change+8)%8;
            if(Game.second.learned&(1<<PartnerSpell))break;
        }
    }
    const float X=Axis(EKeys::Gamepad_LeftX),Z=Axis(EKeys::Gamepad_LeftY);
    const float RX=Axis(EKeys::Gamepad_RightX),RY=Axis(EKeys::Gamepad_RightY);
    const bool Focus=Held(VigilInput::Focus);
    if(bFirstPerson){
        PartnerHeading+=RX*Dt*(Focus?1.54f:2.85f);
        PartnerPitch=FMath::Clamp(PartnerPitch+RY*Dt*(Focus?.92f:1.8f),-.72f,.5f);
    }else{
        if(RX||RY)PartnerHeading=FMath::Atan2(RX,RY);
        else if(X||Z)PartnerHeading=FMath::Atan2(X,Z);
        PartnerPitch=0;
    }
    const float S=FMath::Sin(PartnerHeading),C=FMath::Cos(PartnerHeading);
    const int Slot=Held(VigilInput::Special)?PartnerSpell:Held(VigilInput::Ward)?1:Held(VigilInput::Primary)?0:-1;
    const int Flags=(Press(VigilInput::Jump)?1:0)|(Press(VigilInput::Use)?2:0)|(Focus?4:0)|
        (Held(VigilInput::Sprint)?8:0)|(Held(VigilInput::Use)?128:0)|
        (!Game.adventure&&EndlessAim!=0&&((EndlessAim==1)!=(!bFirstPerson))?256:0);
    Game.secondInput(Dt,bFirstPerson?C*X+S*Z:X,bFirstPerson?S*X-C*Z:-Z,S,-C,PartnerPitch,Slot,Flags);
}

void AVigilController::UpdatePartnerCamera(float Dt)
{
    // Dialogue uses its own low camera even when the players chose overhead.
    View.SetDungeonCutaway(!bFirstPerson && !Game.dialogue);
    const auto P=Game.party[1].p;
    if(bFirstPerson){
        if(bOverheadReady)FollowCamera->GetCameraComponent()->SetAspectRatio(GetDefault<UCameraComponent>()->AspectRatio);
        if(Game.second.autoLocked && Game.second.target>=0){
            const int Target=Game.second.target;
            const auto Delta=Game.targetPoint(Target)-P;
            const float Weight=1-FMath::Exp(-12.f*Dt);
            PartnerHeading+=FMath::FindDeltaAngleRadians(PartnerHeading,FMath::Atan2(Delta.x,-Delta.z))*Weight;
            const float AimHeight=Target==Night::MaxDead?2.45f*Game.dragon.scale:Target>Night::MaxDead?2.3f:
                Game.dead[Target].entryLift+(Game.dead[Target].type==2?1.85f:1.22f);
            const float Pitch=FMath::Atan2(AimHeight-1.64f-Game.second.jumpHeight-(Game.mounted(1)?.48f:0.f),Delta.length());
            PartnerPitch+=(FMath::Clamp(Pitch,-.55f,.45f)-PartnerPitch)*Weight;
        }
        const float Height=164.f+100.f*Game.second.jumpHeight;
        SeatTwo->FollowCamera->SetActorLocationAndRotation(FVector(-100*P.z,100*P.x,Height),
            FRotator(FMath::RadiansToDegrees(PartnerPitch),FMath::RadiansToDegrees(PartnerHeading),0));
        SeatTwo->FollowCamera->GetCameraComponent()->SetFieldOfView(86);
        return;
    }
    const auto A=Game.party[0].hp>0?Game.party[0].p:P;
    const auto B=Game.party[1].hp>0?P:A;
    const float DX=FMath::Abs(A.x-B.x),DZ=FMath::Abs(A.z-B.z);
    // Bias long runs toward the nearer wizard to compensate for perspective.
    const float Bias=Game.adventure?0.f:.085f*FMath::Max(0.f,DZ-9.f);
    const FVector Center(-50*(A.z+B.z)-100*Bias,50*(A.x+B.x),80);
    if(!bOverheadReady)OverheadCenter=Center;
    else{
        const float Delta=(Center-OverheadCenter).Size();
        if(Delta>72.f)OverheadCenter+=(Center-OverheadCenter)*((1-72.f/Delta)*(1-FMath::Exp(-7.f*Dt)));
    }
    const float Tilt=FMath::DegreesToRadians(66.f);
    const float Sin=FMath::Sin(Tilt),Cos=FMath::Cos(Tilt);
    int32 W=0,H=0;
    GetViewportSize(W,H);
    const float Aspect=H>0&&W>0?float(W)/H:1.6f;
    const float Tan=FMath::Tan(FMath::DegreesToRadians(27.5f));
    const float Base=FMath::Max(16.f,7.5f/(Tan*Aspect*.9f));
    const float Spread=FMath::Max(0.f,(B-A).length()-9.f);
    float Fit,Desired;
    if(Game.adventure){
        Fit=FMath::Max((DX*.5f+2)/(Tan*Aspect*.9f),(DZ*.5f*Sin+1.8f)/(Tan*.8f))+DZ*.5f*Cos;
        Desired=Base+1.2f*Spread;
    }else{
        // Project from the damped center itself, leaving room for the HUD
        // and raised wizards. The hard fit responds even during a blink.
        const float CenterX=float(OverheadCenter.Y)*.01f,CenterZ=-float(OverheadCenter.X)*.01f;
        const float Side=DX*.5f+FMath::Abs((A.x+B.x)*.5f-CenterX);
        const float Nearest=FMath::Max(A.z,B.z)-CenterZ,Farthest=CenterZ-FMath::Min(A.z,B.z);
        Fit=FMath::Max3((Side+1.3f)/(Tan*Aspect*.9f)+Nearest*Cos+3*Sin,
                         (Nearest*Sin+1)/(Tan*.68f)+Nearest*Cos,
                         (Farthest*Sin+3*Cos)/(Tan*.70f)-Farthest*Cos+3*Sin);
        Desired=FMath::Max(Base+.62f*Spread,Fit*1.05f);
    }
    Desired*=100.f;
    if(!bOverheadReady)OverheadDistance=Desired;
    else OverheadDistance+=(Desired-OverheadDistance)*(1-FMath::Exp(-Dt*(Desired>OverheadDistance?4.f:1.6f)));
    OverheadDistance=FMath::Max(100.f*Fit,OverheadDistance);
    const FVector Eye=OverheadCenter+FVector(-Cos*OverheadDistance,0,Sin*OverheadDistance);
    FollowCamera->SetActorLocationAndRotation(Eye,FRotator(-66,0,0));
    // Match the lens to the actual viewport under either UE axis constraint.
    if(!Game.adventure)FollowCamera->GetCameraComponent()->SetAspectRatio(Aspect);
    FollowCamera->GetCameraComponent()->SetFieldOfView(FMath::RadiansToDegrees(2*FMath::Atan(Tan*Aspect)));
    bOverheadReady=true;
}

void AVigilController::BrowsePartner()
{
    if(LocalPlayers!=2 || !SeatTwo){PartnerMenuDirection=0;return;}
    const AVigilController* Pad=bKeyboardSeat?this:SeatTwo.Get();
    const float X=Pad->GetInputAnalogKeyState(EKeys::Gamepad_LeftX);
    const float Y=Pad->GetInputAnalogKeyState(EKeys::Gamepad_LeftY);
    const float Axis=FMath::Abs(X)>=FMath::Abs(Y)?X:-Y;
    const float Threshold=PartnerMenuDirection?.44f:.56f;
    const bool Next=Pad->IsInputKeyDown(EKeys::Gamepad_DPad_Right)||Pad->IsInputKeyDown(EKeys::Gamepad_DPad_Down);
    const bool Prev=Pad->IsInputKeyDown(EKeys::Gamepad_DPad_Left)||Pad->IsInputKeyDown(EKeys::Gamepad_DPad_Up);
    const int Dir=Next!=Prev?(Next?1:-1):FMath::Abs(Axis)>Threshold?(Axis>0?1:-1):0;
    const double Now=GetWorld()->GetRealTimeSeconds();
    if(Dir && (Dir!=PartnerMenuDirection || Now>=PartnerRepeatAt)){
        Picks.move(1,Dir);
        PartnerRepeatAt=Now+(Dir==PartnerMenuDirection?.165:.4);
    }
    PartnerMenuDirection=Dir;
    if(Pad->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Bottom))Picks.confirm(1);
    if(Pad->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Right))Picks.chosen[1]=-1;
}
