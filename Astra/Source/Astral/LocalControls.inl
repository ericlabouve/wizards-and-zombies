// Read device IDs before Unreal assigns input to a local player. A shared
// camera has just one viewport, even when there are two physical gamepads.
struct FCouchPad {
    TMap<FKey,float> Raw;
    TSet<FKey> Pressed;
    double Last=0;
    void Update(FKey key,EInputEvent event,float raw){
        const float value=event==IE_Released?0.f:event==IE_Axis?FMath::Clamp(raw,-1.f,1.f):1.f;
        const float previous=Raw.FindRef(key);
        Raw.Add(key,value);
        if(event==IE_Pressed||(event==IE_Axis&&value>.33f&&previous<=.33f))Pressed.Add(key);
        if(event!=IE_Axis||FMath::Abs(value)>.16f)Last=FPlatformTime::Seconds();
    }
    bool Digital(FKey key,bool edge)const{
        if(edge?Pressed.Contains(key):Raw.FindRef(key)>.34f)return true;
        if(key==EKeys::Gamepad_LeftTrigger)key=EKeys::Gamepad_LeftTriggerAxis;
        else if(key==EKeys::Gamepad_RightTrigger)key=EKeys::Gamepad_RightTriggerAxis;
        else return false;
        return edge?Pressed.Contains(key):Raw.FindRef(key)>.33f;
    }
};
TMap<int,FCouchPad> CouchDevices;
int CouchID[2]={-1,-1};
bool CouchPair=false,TwoPads=false,SecondPicked=false;
int CouchSlots[2]={2,2},CouchHero=1,Picking=0;
void ClearPadInputs(){
    for(auto& device:CouchDevices){device.Value.Raw.Reset();device.Value.Pressed.Reset();}
}
bool LocalMouse(int who)const{return !TwoPads&&who==0;}
bool SharedRun()const{return !Menu&&!G.online&&G.localPlayers==2;}
void WatchPad(const FInputKeyEventArgs& e){
    if(!e.Key.IsGamepadKey()||!e.InputDevice.IsValid())return;
    const int device=e.InputDevice.GetId();
    auto& pad=CouchDevices.FindOrAdd(device);
    pad.Update(e.Key,e.Event,e.AmountDepressed);
    if(!CouchPair||Joining)return;
    if(e.Key!=EKeys::Gamepad_FaceButton_Bottom||e.Event!=IE_Pressed)return;
    if(CouchID[0]==device||CouchID[1]==device)return;
    for(int i=TwoPads?0:1;i<2;i++)if(CouchID[i]<0){
        CouchID[i]=device;
        break;
    }
}
const FCouchPad* PlayerPad(int who) const{
    return who>=0&&who<2&&!LocalMouse(who)?CouchDevices.Find(CouchID[who]):nullptr;
}
float LocalAxis(int who,FKey key) const{
    const auto* pad=PlayerPad(who);
    if(!pad)return 0;
    const float v=pad->Raw.FindRef(key);
    return FMath::Sign(v)*FMath::Max(0.f,(FMath::Abs(v)-.16f)/.84f);
}
bool LocalButton(int who,FKey key,bool edge) const{
    if(key.IsGamepadKey()){
        const auto* pad=PlayerPad(who);
        return pad&&pad->Digital(PadBinding(who,key),edge);
    }
    return LocalMouse(who)&&(edge?GameTap(key):GameHeld(key));
}
bool LocalPressed(int who,FKey key)const{return LocalButton(who,key,true);}
bool LocalPause()const{
    return LocalPressed(0,EKeys::Gamepad_Special_Right)||LocalPressed(1,EKeys::Gamepad_Special_Right);
}
bool LocalHeld(int who,FKey key)const{return LocalButton(who,key,false);}

int PadChoice[2]={0,1};
bool PadIdle[2]={true,true};
void ResetJoiningPads(){
    CouchID[0]=CouchID[1]=-1;Picking=0;SecondPicked=false;
    CouchHero=(Hero+1)%4;PadChoice[0]=Hero;PadChoice[1]=CouchHero;
}
void PickPartner(int seat,int school){
    if(seat?(Picked&&Hero==school):(SecondPicked&&CouchHero==school)){
        Note=TEXT("Already chosen by the other wizard.");return;
    }
    PadChoice[seat]=school;
    if(seat){SecondPicked=true;CouchHero=school;if(!Picked)Picking=0;}
    else{Picked=true;Hero=school;if(!SecondPicked)Picking=1;}
    Note.Reset();
}
bool PadSelectWizard(){
    bool used=false;
    for(int i=0;i<2;i++){
        auto* pad=PlayerPad(i);
        if(!pad)continue;
        const bool choose=pad->Pressed.Contains(EKeys::Gamepad_FaceButton_Bottom);
        const bool onCard=Selected>=ChooseHero&&Selected<ChooseHero+4;
        const float x=LocalAxis(i,EKeys::Gamepad_LeftX);
        if(FMath::Abs(x)<.27f)PadIdle[i]=true;
        const int delta=int(pad->Pressed.Contains(EKeys::Gamepad_DPad_Right))-
            int(pad->Pressed.Contains(EKeys::Gamepad_DPad_Left))+
            (PadIdle[i]&&FMath::Abs(x)>.62f?(x>0?1:-1):0);
        if(delta&&(onCard||(i==1&&!SecondPicked))){
            PadIdle[i]=false;
            PadChoice[i]=(PadChoice[i]+delta+4)%4;
            Picking=i;Selected=ChooseHero+PadChoice[i];used=true;
        }
        if(choose&&(onCard||(i==1?!SecondPicked:!Picked))){
            if(i==1&&!SecondPicked&&PadChoice[i]==Hero&&Picked)PadChoice[i]=(Hero+1)%4;
            PickPartner(i,PadChoice[i]);used=true;
            Selected=Picked&&SecondPicked?Destination:ChooseHero+PadChoice[Picking];
        }
    }
    return used;
}
struct FCouchCommand {
    Sim::PlayerInput Input{};
    int Edges=0,NumberCast=-1;
    bool Ignore=true,WasHeld=false,WaitRelease=false,Centered=false;
    bool Down=false,Lock=false;
};
FCouchCommand LocalCommands[2];
void ClearLocalActions(){for(auto& state:LocalCommands)state=FCouchCommand{};}
void ReadCouchGround(int who){
    auto& c=LocalCommands[who];
    auto& wizard=G.party[who];
    const auto& profile=G.player(who);
    auto held=[&](FKey key){return LocalHeld(who,key);};
    auto tap=[&](FKey key){return LocalPressed(who,key);};
    const bool pad=!LocalMouse(who);
    const bool counter=profile.counterChain.left>0;
    V move={held(EKeys::D)-held(EKeys::A)+LocalAxis(who,EKeys::Gamepad_LeftX),
            held(EKeys::S)-held(EKeys::W)-LocalAxis(who,EKeys::Gamepad_LeftY)};
    if(move.length()>1)move=move.unit();
    V facing=wizard.dir;
    const float x=LocalAxis(who,EKeys::Gamepad_RightX),y=LocalAxis(who,EKeys::Gamepad_RightY);
    if(!pad){
        float mx=0,my=0;V point{};
        if(PC->GetMousePosition(mx,my)&&CouchTarget(mx,my,point)&&(point-wizard.p).length()>.06f)facing=(point-wizard.p).unit();
        if(tap(EKeys::MouseScrollUp))ScrollFocus=true;
        if(tap(EKeys::MouseScrollDown))ScrollFocus=false;
    }else if(!counter){
        V aim={InvertStickX?-x:x,InvertStickY?y:-y};
        if(aim.length()>.2f)facing=aim.unit();
        else if(move.length()>.26f&&!held(EKeys::Gamepad_LeftTrigger))facing=move.unit();
    }
    if(counter){
        int flick=0;
        if(FMath::Max(FMath::Abs(x),FMath::Abs(y))<.27f)c.Centered=true;
        if(c.Centered&&FMath::Max(FMath::Abs(x),FMath::Abs(y))>.64f){
            c.Centered=false;
            flick=FMath::Abs(x)>FMath::Abs(y)?(x<0?1:2):(y>0?3:4);
        }
        if(tap(EKeys::Left))flick=1;
        if(tap(EKeys::Right))flick=2;
        if(tap(EKeys::Up))flick=3;
        if(tap(EKeys::Down))flick=4;
        if(flick)c.Edges=(c.Edges&~Sim::CounterMask)|Sim::counterEdge(flick);
    }else c.Centered=false;
    const bool locked=held(EKeys::Gamepad_LeftTrigger)||held(EKeys::LeftControl)||(!pad&&ScrollFocus);
    const bool jump=held(EKeys::SpaceBar)||held(EKeys::Gamepad_FaceButton_Bottom);
    const bool running=held(EKeys::LeftShift)||held(EKeys::Gamepad_LeftThumbstick);
    const bool use=held(EKeys::F)||held(EKeys::Gamepad_FaceButton_Left);
    const bool primary=held(EKeys::LeftMouseButton)||held(EKeys::Gamepad_RightTrigger)||held(EKeys::Z);
    const bool quick=tap(EKeys::LeftMouseButton)||tap(EKeys::Gamepad_RightTrigger)||tap(EKeys::Z);
    const bool deflect=tap(EKeys::RightMouseButton)||tap(EKeys::Gamepad_LeftShoulder)||tap(EKeys::X)||(Trackpad&&tap(EKeys::Q));
    const bool guard=deflect||held(EKeys::Gamepad_LeftShoulder)||held(EKeys::RightMouseButton)||held(EKeys::X)||(Trackpad&&held(EKeys::Q));
    const bool special=held(EKeys::MiddleMouseButton)||held(EKeys::Gamepad_RightShoulder)||tap(EKeys::Gamepad_RightShoulder)||
        held(EKeys::C)||(Trackpad&&held(EKeys::E))||(!pad&&primary&&guard);
    const int delta=int(tap(EKeys::Gamepad_DPad_Right)||(!Trackpad&&tap(EKeys::E)))-
        int(tap(EKeys::Gamepad_DPad_Left)||(!Trackpad&&tap(EKeys::Q)));
    if(delta)for(int j=0;j<8;j++){
        CouchSlots[who]=2+(CouchSlots[who]-2+8+delta)%8;
        if(profile.learned&(1<<CouchSlots[who]))break;
    }
    if(wizard.hp<=0||Cinema()||!PC->GetLocalPlayer()||!PC->GetLocalPlayer()->ViewportClient||
       !PC->GetLocalPlayer()->ViewportClient->Viewport||(!QA()&&!PC->GetLocalPlayer()->ViewportClient->Viewport->HasFocus())){
        c=FCouchCommand{};c.Input={{},wizard.dir,0,-1,0};return;
    }
    if(tap(EKeys::F)||tap(EKeys::Gamepad_FaceButton_Left))c.Edges|=2;
    if(tap(EKeys::LeftAlt)||tap(EKeys::Gamepad_FaceButton_Right))c.Edges|=32;
    if(tap(EKeys::SpaceBar)||tap(EKeys::Gamepad_FaceButton_Bottom))c.Edges|=1;
    if(!primary&&!special&&!guard)c.WaitRelease=c.Ignore=false;
    int cast=-1;
    bool charge=false;
    if(!c.Ignore&&!counter){
        const int direct=pad?-1:DirectSlot(who,CouchSlots[who]);
        if(direct>=0){
            c.NumberCast=direct;c.WaitRelease=true;c.Down=false;
            if(direct==1)c.Edges|=64;
        }
        else if(special){cast=CouchSlots[who];c.WaitRelease=true;}
        else if(guard){cast=1;c.WaitRelease=true;if(deflect)c.Edges|=64;}
        else if(!c.WaitRelease){
            charge=primary;
            if(!primary&&(quick||c.WasHeld))c.Down=true;
        }
    }
    c.WasHeld=charge;c.Lock=locked;
    c.Input={move,facing,0,cast,(jump?1:0)|(locked?4:0)|(running?8:0)|(charge?16:0)|(use?128:0)|(AimMode==2?256:0)};
}
void CouchGround(float dt){
    if(G.adventure&&G.dialogue){
        if(Tap(EKeys::Enter)||Tap(EKeys::SpaceBar)||Tap(EKeys::LeftMouseButton)||
           LocalPressed(0,EKeys::Gamepad_FaceButton_Bottom)||LocalPressed(1,EKeys::Gamepad_FaceButton_Bottom)){
            G.advanceDialogue();ResetButtons();return;
        }
        if(!G.storyMoving())return;
    }
    for(int i=0;i<2;i++)ReadCouchGround(i);
    Slot=CouchSlots[0];
    Focus=LocalCommands[0].Lock;
    Acc=FMath::Min(Acc+dt,.17f);
    while(Acc>=1.f/60){
        Sim::PlayerInput inputs[2]{};
        for(int i=0;i<2;i++){
            auto& cmd=LocalCommands[i];
            inputs[i]=cmd.Input;
            inputs[i].flags|=cmd.Edges;
            if(cmd.Edges&64)inputs[i].slot=1;
            else if(cmd.NumberCast>=0||cmd.Down){inputs[i].slot=cmd.NumberCast>=0?cmd.NumberCast:0;inputs[i].flags&=~16;}
            cmd.Down=false;cmd.Edges=0;cmd.NumberCast=-1;
        }
        G.queuedInput[1]=inputs[1];
        const auto& lead=inputs[0];
        const int flags=lead.flags;
        G.step(1.f/60,lead.move,lead.facing,lead.pitch,lead.slot,flags&1,flags&2,flags&4,flags&8,{},flags&128,flags&256,flags&16,flags);
        AfterStep();Acc-=1.f/60;
        if(G.over||G.won||G.dialogue){Acc=0;break;}
    }
}

// Inject two distinct device streams into the real roster and combat adapters.
// No preferences are read or written while a menu fixture is active.
int ControllerFrame=0;
V ControllerOrigin[2]{};
void ControllerReview(){
    const int f=ControllerFrame++;
    auto push=[&](int id,FKey key,EInputEvent kind,float value=1.f){
        FInputKeyEventArgs e;
        e.InputDevice=FInputDeviceId::CreateFromInternalId(id);
        e.Key=key;e.Event=kind;e.AmountDepressed=value;
        WatchPad(e);
    };
    if(!f){
        Activate(Endless);Activate(CouchToggle);Activate(CouchDevice);
        Selected=ChooseHero;
        push(37,EKeys::Gamepad_FaceButton_Bottom,IE_Pressed);
        ensureAlways(PadSelectWizard()&&Picked&&!SecondPicked);
        return;
    }
    if(f==1){
        push(37,EKeys::Gamepad_FaceButton_Bottom,IE_Released);
        push(65,EKeys::Gamepad_FaceButton_Bottom,IE_Pressed);
        ensureAlways(PadSelectWizard()&&SecondPicked&&CouchHero!=Hero);
        ensureAlways(CouchID[0]==37&&CouchID[1]==65);
        const int before=CouchHero;PickPartner(1,Hero);
        ensureAlways(CouchHero==before);
        Activate(Destination+1);Activate(Launch);
        ensureAlways(SharedRun()&&G.map==0);
        for(int i=0;i<2;i++)ControllerOrigin[i]=G.party[i].p;
        Overrides[3].Add(EKeys::Gamepad_RightTrigger,EKeys::Gamepad_FaceButton_Top);
        return;
    }
    if(f==2)push(65,EKeys::Gamepad_FaceButton_Bottom,IE_Released);
    if(f==5){
        push(37,EKeys::Gamepad_LeftX,IE_Axis,-.81f);push(65,EKeys::Gamepad_LeftX,IE_Axis,.81f);
        push(37,EKeys::Gamepad_RightY,IE_Axis,1);push(65,EKeys::Gamepad_RightX,IE_Axis,1);
        push(37,EKeys::Gamepad_RightTriggerAxis,IE_Axis,.85f);
    }
    if(f==16){
        ensureAlways(G.player(0).primaryCharge>.1f&&G.player(1).primaryCharge==0);
        push(65,EKeys::Gamepad_FaceButton_Top,IE_Pressed);
    }
    if(f==38){
        ensureAlways(G.party[0].p.x<ControllerOrigin[0].x-.4f&&G.party[1].p.x>ControllerOrigin[1].x+.4f);
        ensureAlways(G.player(1).primaryCharge>.2f&&G.player(0).primaryCharge>G.player(1).primaryCharge);
        push(37,EKeys::Gamepad_RightTriggerAxis,IE_Axis,0);
    }
    if(f==48){
        ensureAlways(G.player(0).shotCharge>.45f&&G.player(1).primaryCharge>.4f);
        push(65,EKeys::Gamepad_FaceButton_Top,IE_Released);
    }
    if(f==53){
        push(65,EKeys::Gamepad_Special_Right,IE_Pressed);
        ensureAlways(LocalPause()&&G.player(1).shotCharge>.4f);
        UE_LOG(LogTemp,Display,TEXT("ASTRA COUCH controls passed"));
    }
    if(f<60)CouchGround(1.f/60);
}
