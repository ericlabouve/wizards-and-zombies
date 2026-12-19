// Map physical buttons to local gameplay inputs only. Menus, party frames
// and commands sent to the simulation stay independent of player preferences.
struct LayoutSlot {int Row;FKey Key;};
const TArray<LayoutSlot>& Layout(int Device)const{
    static const TArray<LayoutSlot> Mouse={
        {0,EKeys::W},{0,EKeys::A},{0,EKeys::S},{0,EKeys::D},{1,EKeys::SpaceBar},{2,EKeys::LeftShift},
        {3,EKeys::Up},{3,EKeys::Left},{3,EKeys::Down},{3,EKeys::Right},{4,EKeys::LeftControl},{5,EKeys::U},
        {6,EKeys::LeftMouseButton},{6,EKeys::Z},{7,EKeys::RightMouseButton},{7,EKeys::X},
        {8,EKeys::MiddleMouseButton},{8,EKeys::C},{9,EKeys::Q},{9,EKeys::E},
        {10,EKeys::F},{11,EKeys::I},{12,EKeys::P},{13,EKeys::K},{14,EKeys::T},{15,EKeys::G},{16,EKeys::PageUp},{16,EKeys::PageDown},
        {18,EKeys::LeftAlt},{19,EKeys::B}
    };
    static const TArray<LayoutSlot> Laptop={
        {0,EKeys::W},{0,EKeys::A},{0,EKeys::S},{0,EKeys::D},{1,EKeys::SpaceBar},{2,EKeys::LeftShift},
        {3,EKeys::Up},{3,EKeys::Left},{3,EKeys::Down},{3,EKeys::Right},{4,EKeys::RightMouseButton},{4,EKeys::C},{4,EKeys::LeftControl},{5,EKeys::U},
        {6,EKeys::Z},{7,EKeys::Q},{7,EKeys::X},{8,EKeys::E},{9,EKeys::T},{9,EKeys::R},
        {10,EKeys::F},{11,EKeys::I},{12,EKeys::P},{13,EKeys::K},{14,EKeys::L},{15,EKeys::G},{16,EKeys::PageUp},{16,EKeys::PageDown},{17,EKeys::LeftMouseButton},
        {18,EKeys::LeftAlt},{19,EKeys::B}
    };
    static const TArray<LayoutSlot> Pad={
        {1,EKeys::Gamepad_FaceButton_Bottom},{2,EKeys::Gamepad_LeftThumbstick},{4,EKeys::Gamepad_LeftTrigger},
        {5,EKeys::Gamepad_RightThumbstick},{6,EKeys::Gamepad_RightTrigger},{7,EKeys::Gamepad_LeftShoulder},
        {8,EKeys::Gamepad_RightShoulder},{19,EKeys::Gamepad_DPad_Left},{9,EKeys::Gamepad_DPad_Right},
        {10,EKeys::Gamepad_FaceButton_Left},{11,EKeys::Gamepad_Special_Left},{12,EKeys::Gamepad_Special_Right},
        {15,EKeys::Gamepad_FaceButton_Top},{16,EKeys::Gamepad_DPad_Up},{16,EKeys::Gamepad_DPad_Down},{18,EKeys::Gamepad_FaceButton_Right}
    };
    return Device==2?Pad:Device==1?Laptop:Mouse;
}
const TArray<FKey>& Choices(int Device)const{
    static const TArray<FKey> Keyboard=[&](){
        TArray<FKey> Keys{EKeys::Enter,EKeys::BackSpace,EKeys::RightShift,EKeys::RightControl,EKeys::ThumbMouseButton,EKeys::ThumbMouseButton2};
        for(int D=0;D<2;D++)for(auto& S:Layout(D))Keys.AddUnique(S.Key);
        // Numbers, Tab, V, M, N and Slash belong to fixed shortcuts.
        for(TCHAR Ch='A';Ch<='Z';Ch++){
            if(Ch=='V'||Ch=='M'||Ch=='N')continue;
            Keys.AddUnique(FKey(FName(*FString::Chr(Ch))));
        }
        return Keys;
    }();
    static const TArray<FKey> Pad=[&](){TArray<FKey> Keys;for(auto& S:Layout(2))Keys.Add(S.Key);return Keys;}();
    return Device==2?Pad:Keyboard;
}
TMap<FKey,FKey> Overrides[4];
bool GuideSecondary=false;
int ProfileLayout()const{return GuideDevice==2&&GuideSecondary?3:GuideDevice;}
FKey PadBinding(int seat,FKey logical)const{return Bound(seat==1?3:2,logical);}
FKey Bound(int D,FKey K)const{
    if(const auto* Found=Overrides[D].Find(K))return *Found;
    return K;
}
FKey GameplayKey(FKey K)const{return Bound(K.IsGamepadKey()?2:int(Trackpad),K);}
bool GameHeld(FKey K)const{
    FKey Physical=GameplayKey(K);
    return Down(Physical)||(Physical==EKeys::Gamepad_LeftTrigger&&Axis(EKeys::Gamepad_LeftTriggerAxis)>.2f)
        ||(Physical==EKeys::Gamepad_RightTrigger&&Axis(EKeys::Gamepad_RightTriggerAxis)>.2f);
}
bool GameTap(FKey K)const{return Tap(GameplayKey(K));}
FString ShortKey(FKey K)const{
    static const TMap<FKey,FString> Labels={
        {EKeys::LeftMouseButton,TEXT("LMB")},{EKeys::RightMouseButton,TEXT("RMB")},{EKeys::MiddleMouseButton,TEXT("MMB")},
        {EKeys::LeftControl,TEXT("Ctrl")},{EKeys::PageUp,TEXT("PgUp")},{EKeys::PageDown,TEXT("PgDn")},
        {EKeys::LeftAlt,TEXT("Alt")},{EKeys::Gamepad_FaceButton_Right,TEXT("B")},{EKeys::Gamepad_FaceButton_Bottom,TEXT("A")},{EKeys::Gamepad_FaceButton_Left,TEXT("X")},{EKeys::Gamepad_FaceButton_Top,TEXT("Y")},
        {EKeys::Gamepad_LeftTrigger,TEXT("LT")},{EKeys::Gamepad_RightTrigger,TEXT("RT")},{EKeys::Gamepad_LeftShoulder,TEXT("LB")},{EKeys::Gamepad_RightShoulder,TEXT("RB")},
        {EKeys::Gamepad_Special_Left,TEXT("View")},{EKeys::Gamepad_Special_Right,TEXT("Menu")},{EKeys::Gamepad_LeftThumbstick,TEXT("LS click")},{EKeys::Gamepad_RightThumbstick,TEXT("RS click")},
        {EKeys::Gamepad_DPad_Up,TEXT("D-up")},{EKeys::Gamepad_DPad_Down,TEXT("D-down")},{EKeys::Gamepad_DPad_Left,TEXT("D-left")},{EKeys::Gamepad_DPad_Right,TEXT("D-right")}
    };
    if(auto* Label=Labels.Find(K))return *Label;
    return K.GetDisplayName().ToString();
}
FString KeyPair(FKey A,FKey B)const{return ShortKey(GameplayKey(A))+TEXT(" / ")+ShortKey(GameplayKey(B));}
void BindPreferences(bool Save,const TCHAR* Section){
    for(int profile=0;profile<4;profile++){
        const int D=FMath::Min(profile,2);
        const FString Entry=FString::Printf(TEXT("LayoutV%d_%d"),D==2?1:2,profile);
        FString Value;
        if(Save){
            for(auto& S:Layout(D)){
                if(!Value.IsEmpty())Value+=TEXT("|");
                Value+=Bound(profile,S.Key).ToString();
            }
            GConfig->SetString(Section,*Entry,*Value,GGameUserSettingsIni);
        }else{
            const bool legacy=!GConfig->GetString(Section,*Entry,Value,GGameUserSettingsIni);
            if(legacy&&(D==2||!GConfig->GetString(Section,*FString::Printf(TEXT("LayoutV1_%d"),profile),Value,GGameUserSettingsIni)))continue;
            TArray<FString> Parts;
            // New actions are appended so existing customized profiles survive.
            Value.ParseIntoArray(Parts,TEXT("|"),false);
            // Old laptop layouts stored a third cycle key after T and R.
            if(legacy&&D==1&&(Parts.Num()==Layout(D).Num()+1||Parts.Num()==Layout(D).Num()-1)){
                const int Next=Layout(D).IndexOfByPredicate([](const LayoutSlot& S){return S.Key==EKeys::R;});
                Parts.RemoveAt(Next+1);
            }
            const int Saved=Parts.Num();
            if(Saved==Layout(D).Num()-(D==2?1:2)){
                for(int I=Saved;I<Layout(D).Num();I++){
                    FKey Added=Layout(D)[I].Key;
                    // B may already belong to another keyboard action.
                    if(Parts.Contains(Added.ToString()))for(FKey K:Choices(D)){
                        if(!Parts.Contains(K.ToString())&&K!=EKeys::Enter&&K!=EKeys::BackSpace){Added=K;break;}
                    }
                    Parts.Add(Added.ToString());
                }
            }
            if(Parts.Num()!=Layout(D).Num())continue;
            // Move the old G graphics default to K before migrating H to
            // God Mode's G. A deliberately remapped G stays on its action.
            if(legacy)for(int I=0;I<Parts.Num();I++){
                const int Row=Layout(D)[I].Row;
                if(Row==13&&Parts[I]==TEXT("G"))Parts[I].Reset();
                if(Row==15&&Parts[I]==TEXT("H")&&!Parts.Contains(TEXT("G")))Parts[I]=TEXT("G");
            }
            // Keep valid custom assignments in place. Move only conflicts
            // with new shortcuts to their new default or another free key.
            if(D!=2)for(int I=0;I<Parts.Num();I++){
                if(Choices(D).Contains(FKey(FName(*Parts[I]))))continue;
                FKey Key=Layout(D)[I].Key;
                if(Parts.Contains(Key.ToString()))for(FKey Candidate:Choices(D)){
                    if(Candidate==EKeys::Enter||Candidate==EKeys::BackSpace||
                       Layout(D).ContainsByPredicate([&](const LayoutSlot& S){return S.Key==Candidate;}))continue;
                    if(!Parts.Contains(Candidate.ToString())){Key=Candidate;break;}
                }
                Parts[I]=Key.ToString();
            }
            Overrides[profile].Reset();
            TSet<FKey> Seen;
            for(int I=0;I<Parts.Num();I++){
                FKey K{FName(*Parts[I])};
                if(!Choices(D).Contains(K)||Seen.Contains(K)){Overrides[profile].Reset();break;}
                Seen.Add(K);
                if(Layout(D)[I].Key!=K)Overrides[profile].Add(Layout(D)[I].Key,K);
            }
        }
    }
}
int Rebinding=-1,SwapOther=-1;
bool RestoreLayout=false,ChoosingSlot=false;
void BeginBinding(int Row){
    int Count=0;
    for(int I=0;I<Layout(GuideDevice).Num();I++)if(Layout(GuideDevice)[I].Row==Row){
        if(!Count)Rebinding=I;
        ++Count;
    }
    ChoosingSlot=Count>1;
}
FKey Proposal;
bool BindingActive()const{return Rebinding>=0||RestoreLayout;}
void CancelBinding(){RestoreLayout=ChoosingSlot=false;Rebinding=SwapOther=-1;Proposal=FKey();}
void AcceptBinding(){
    auto& Map=Overrides[ProfileLayout()];
    if(RestoreLayout)Map.Reset();
    else{
        FKey K=Layout(GuideDevice)[Rebinding].Key;
        if(SwapOther>=0)Map.Add(Layout(GuideDevice)[SwapOther].Key,Bound(ProfileLayout(),K));
        Map.Add(K,Proposal);
    }
    CancelBinding();ResetButtons();Preferences(true);
}
void ProposeBinding(FKey K){
    if(Rebinding<0||!Choices(GuideDevice).Contains(K))return;
    Proposal=K;
    SwapOther=Layout(GuideDevice).IndexOfByPredicate([&](const LayoutSlot& S){return Bound(ProfileLayout(),S.Key)==K;});
    if(SwapOther==Rebinding)CancelBinding();
    else if(SwapOther<0)AcceptBinding();
}
FVector2D BindOrigin{0,0};
void CaptureBinding(){
    float X=0,Y=0;
    bool Click=Tap(EKeys::LeftMouseButton)&&PC->GetMousePosition(X,Y)&&Ratio>0;
    X=X/Ratio-BindOrigin.X;Y=Y/Ratio-BindOrigin.Y;
    // During Xbox capture, B proposes a swap. Press B again to cancel.
    if(Tap(EKeys::Escape)||((GuideDevice!=2||RestoreLayout||ChoosingSlot||SwapOther>=0)&&Tap(EKeys::Gamepad_FaceButton_Right))||(Click&&Y>=34&&Y<=86&&X>=86&&X<=264)){CancelBinding();return;}
    if(RestoreLayout||SwapOther>=0){
        if(Tap(EKeys::Enter)||Tap(EKeys::Gamepad_FaceButton_Bottom)||(Click&&Y>=34&&Y<=86&&X>=-264&&X<=-86))AcceptBinding();
        return;
    }
    if(ChoosingSlot){
        const auto& List=Layout(GuideDevice);
        int FirstSlot=Rebinding,LastSlot=Rebinding;
        while(FirstSlot>0&&List[FirstSlot-1].Row==List[Rebinding].Row)--FirstSlot;
        while(LastSlot+1<List.Num()&&List[LastSlot+1].Row==List[Rebinding].Row)++LastSlot;
        if(Tap(EKeys::Left)||Tap(EKeys::Gamepad_DPad_Left))Rebinding=Rebinding==FirstSlot?LastSlot:Rebinding-1;
        if(Tap(EKeys::Right)||Tap(EKeys::Gamepad_DPad_Right))Rebinding=Rebinding==LastSlot?FirstSlot:Rebinding+1;
        if(Tap(EKeys::Enter)||Tap(EKeys::Gamepad_FaceButton_Bottom))ChoosingSlot=false;
        if(Click&&Y>=-42&&Y<=10&&X>=-332&&X<-332+166*(LastSlot-FirstSlot+1)){
            Rebinding=FirstSlot+int((X+332)/166);ChoosingSlot=false;
        }
        return;
    }
    for(auto K:Choices(GuideDevice)){
        if(GuideDevice==2&&GuideSecondary){
            // Unreal routes a second pad to no local controller in a shared viewport.
            for(const auto& device:CouchDevices)
                if(device.Key!=CouchID[0]&&device.Value.Digital(K,true)){ProposeBinding(K);return;}
        }
        if(Tap(K)){ProposeBinding(K);return;}
    }
}
