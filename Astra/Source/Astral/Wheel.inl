// A wheel is a local choice of hotkeys. Neither the selection nor the
// player's personal spell library belongs in the deterministic input stream.
bool WheelOpen=false,WheelPad=false,WheelBlockStick=false;
int WheelPage=0,WheelPick=-1;
FVector2D WheelPointer{0,0};
TArray<int> WheelSpells; // regular slots 2..9, then 10 + local library index
static constexpr int WheelSize=8;
int WheelPages()const{return (WheelSpells.Num()+WheelSize-1)/WheelSize;}
int WheelCount()const{return FMath::Min(WheelSize,WheelSpells.Num()-WheelSize*WheelPage);}
int WheelId(int I)const{return WheelSpells[WheelPage*WheelSize+I];}
static int WheelSector(FVector2D Point,int Count){
    if(Count<=0||Point.SizeSquared()<.30*.30)return -1;
    const float Angle=FMath::Atan2(float(Point.X),float(-Point.Y));
    return (Count+FMath::RoundToInt(Angle*Count/(2*PI)))%Count;
}
bool WheelStickHeld(){
    if(WheelBlockStick&&FMath::Abs(Axis(EKeys::Gamepad_RightX))<.18f&&FMath::Abs(Axis(EKeys::Gamepad_RightY))<.18f)
        WheelBlockStick=false;
    return WheelBlockStick;
}
void CloseWheel(){
    if(WheelOpen)WheelBlockStick=WheelPad&&WheelPick>=0;
    WheelOpen=false;WheelSpells.Reset();WheelPick=-1;
}
void EquipWheel(int Id){
    if(Id>=10){
        if(!SoloGod||!LocalSolo()||!LocalSpells.IsValidIndex(Id-10))return;
        LocalIndex=Id-10;
        Notify(ShortKey(GameplayKey(WheelPad?EKeys::Gamepad_FaceButton_Top:EKeys::H))+TEXT("    ")+LocalSpellLabel());
    }else{
        if(Id<2||!(G.player(Seat).learned&(1<<Id)))return;
        Slot=Id;
        if(Trackpad)ClickSlot=Slot;
        const FKey K=WheelPad?EKeys::Gamepad_RightShoulder:Trackpad?EKeys::E:EKeys::MiddleMouseButton;
        Notify(ShortKey(GameplayKey(K))+TEXT("    ")+UTF8_TO_TCHAR(G.spell(Slot,Seat).name));
    }
    SoundStage.Cue(TEXT("spearl"),.32f);
}
// Explicit packaging probe only. No player records are opened or saved.
// -Trial=6 -WheelTrial exercises both types, an overflow page and cancel.
void WheelProbe(){
    auto Verify=[](bool OK){if(!OK)UE_LOG(LogTemp,Fatal,TEXT("ASTRA spell wheel check failed"));};
    for(int N=1;N<=WheelSize;N++){
        Verify(WheelSector(FVector2D(.04,.12),N)<0);
        for(int I=0;I<N;I++){
            const float A=2*PI*I/N;
            Verify(WheelSector(FVector2D(FMath::Sin(A),-FMath::Cos(A)),N)==I);
        }
    }
    SoloGod=true;WheelPad=true;
    G.player(0).learned=127;
    LocalSpells.Reset();
    for(const TCHAR* Title:{TEXT("Tidal Wave"),TEXT("Frost Wolf"),TEXT("Solar Flare"),TEXT("Star Rain")}){
        FLocalSpell Entry;
        Entry.Name=Title;
        auto& Program=Entry.Tiers[LocalTier()];
        Program.mana=10;Program.duration=5;Program.count=1;
        Program.steps[0].op=Sim::CreationStep::StrikeTarget;
        LocalSpells.Add(MoveTemp(Entry));
    }
    BuildWheel();
    Verify(WheelCount()==8&&WheelPages()==2&&WheelId(0)==2&&WheelId(5)==10);
    WheelPage=1;
    Verify(WheelCount()==1&&WheelId(0)==13);
    EquipWheel(WheelId(0));Verify(LocalIndex==3);
    WheelPage=0;
    EquipWheel(WheelId(2));Verify(Slot==4&&LocalIndex==3);
    EquipWheel(WheelId(6));Verify(Slot==4&&LocalIndex==1);
    CloseWheel();Verify(!WheelOpen&&Slot==4&&LocalIndex==1);
    HideAt=0;
    UE_LOG(LogTemp,Display,TEXT("ASTRA WHEEL sectors, deadzone, pages, independent slots passed"));
}
void BuildWheel(){
    // Snapshot slot positions for the hold. A mid-selection unlock
    // should never slide a different spell underneath the pointer.
    WheelPage=0;WheelPick=-1;WheelPointer=FVector2D::ZeroVector;
    WheelSpells.Reset();
    for(int I=2;I<10;I++)if(G.player(Seat).learned&(1<<I))WheelSpells.Add(I);
    if(SoloGod&&LocalSolo())for(int I=0;I<LocalSpells.Num();I++)WheelSpells.Add(10+I);
    WheelOpen=!WheelSpells.IsEmpty();
}
bool WheelInput(float Delta){
    const bool Trial=Test==6&&FParse::Param(FCommandLine::Get(),TEXT("WheelTrial"));
    const bool Pad=Trial||GameHeld(EKeys::Gamepad_DPad_Left);
    const bool Held=WheelOpen?(WheelPad?Pad:GameHeld(EKeys::B)):(Pad||GameHeld(EKeys::B));
    if(!Held&&!WheelOpen)return false;
    if(G.party[Seat].hp<=0||Cinema()||G.soaring(Seat)||(!Trial&&
       (!PC->GetLocalPlayer()||!PC->GetLocalPlayer()->ViewportClient||!PC->GetLocalPlayer()->ViewportClient->Viewport||
        !PC->GetLocalPlayer()->ViewportClient->Viewport->HasFocus()))){
        CloseWheel();return false;
    }
    if(!WheelOpen){
        if(Trial)WheelProbe();
        BuildWheel();
        if(!WheelOpen)return false;
        WheelPad=Pad;
        PrimaryWasDown=Chord=BufferedPrimary=false;
        SuppressSpellInput=true;
        if(PartyActive()){PartyEdges=0;PartyCast=-1;}
        else G.player(Seat).cancelCharge();
    }
    if(WheelPages()>1){
        const int PageStep=int(GameTap(EKeys::Gamepad_RightShoulder)||GameTap(EKeys::MouseScrollDown)||GameTap(EKeys::PageDown))
                          -int(GameTap(EKeys::Gamepad_LeftShoulder)||GameTap(EKeys::MouseScrollUp)||GameTap(EKeys::PageUp));
        if(PageStep)WheelPage=(WheelPage+WheelPages()+PageStep)%WheelPages();
    }
    if(WheelPad)WheelPointer=FVector2D(Axis(EKeys::Gamepad_RightX),-Axis(EKeys::Gamepad_RightY));
    else{
        float DX=0,DY=0;PC->GetInputMouseDelta(DX,DY);
        const FVector2D Arrows(int(GameHeld(EKeys::Right))-int(GameHeld(EKeys::Left)),int(GameHeld(EKeys::Down))-int(GameHeld(EKeys::Up)));
        if(!Arrows.IsNearlyZero())WheelPointer=Arrows;
        else WheelPointer+=FVector2D(DX,-DY)*.012;
        if(GameHeld(EKeys::RightMouseButton))WheelPointer=FVector2D::ZeroVector;
    }
    if(Trial)WheelPointer=FVector2D(1,-1);
    if(WheelPointer.SizeSquared()>1)WheelPointer.Normalize();
    WheelPick=WheelSector(WheelPointer,WheelCount());
    if(!Held){
        if(WheelPick>=0)EquipWheel(WheelId(WheelPick));
        CloseWheel();
    }
    // Eat the release frame too so paging never fires a shield or spell.
    // Keep walking normally on the relay. Slow only the offline world.
    const V Facing=Forward(Bearing);
    const float Side=int(GameHeld(EKeys::D))-int(GameHeld(EKeys::A))+Axis(EKeys::Gamepad_LeftX);
    const float ForwardInput=int(GameHeld(EKeys::W))-int(GameHeld(EKeys::S))+Axis(EKeys::Gamepad_LeftY);
    V Motion=Facing*ForwardInput+V{-Facing.z,Facing.x}*Side;
    if(Motion.length()>1)Motion=Motion.unit();
    const float Pitch=FMath::Tan(FMath::DegreesToRadians(Look));
    const bool LockOverride=AimMode!=2;
    if(PartyActive())PartyTick(Delta,{Motion,Facing,Pitch,-1,(Focus?4:0)|(LockOverride?256:0)},!First);
    else{
        Acc=FMath::Min(Acc+Delta*(WheelOpen?.15f:1.f),.17f);
        while(Acc>=1.f/60){
            G.step(1.f/60,Motion,Facing,Pitch,-1,false,false,Focus,false,{},false,LockOverride);
            AfterStep();Acc-=1.f/60;
        }
    }
    if(Cinema()||G.won||G.over||G.party[Seat].hp<=0)CloseWheel();
    return true;
}
FString WheelName(int Id)const{
    return Id>=10?LocalSpells[Id-10].Name:FString(UTF8_TO_TCHAR(G.spell(Id,Seat).name));
}
FString WheelDetails(int Id)const{
    if(Id<10)return FString(UTF8_TO_TCHAR(G.spell(Id,Seat).description));
    // Describe the actual level-resolved program. The launcher deliberately
    // excludes the player's dictation and original library entry.
    const auto& Tape=LocalSpells[Id-10].Tiers[LocalTier()];
    static constexpr const TCHAR* Actions[]={TEXT("Hunt"),TEXT("Guard"),TEXT("Dash"),TEXT("Orbit"),TEXT("Wait"),
        TEXT("Strike"),TEXT("Burst"),TEXT("Freeze"),TEXT("Pull"),TEXT("Push"),TEXT("Chain"),TEXT("Heal"),TEXT("Shield"),
        TEXT("Mark"),TEXT("Meteor rain"),TEXT("Barrier"),TEXT("Fly"),TEXT("Pack"),TEXT("Reflect"),TEXT("Convert"),
        TEXT("Raise"),TEXT("Slow time"),TEXT("Revive"),TEXT("Cataclysm")};
    static_assert(UE_ARRAY_COUNT(Actions)==Sim::CreationStep::Cataclysm+1);
    FString Traits;
    for(int I=0;I<Tape.count;I++){
        const int Op=Tape.steps[I].op;
        if(Op==Sim::CreationStep::Wait||Traits.Contains(Actions[Op]))continue;
        if(Traits.Len()+FCString::Strlen(Actions[Op])>46){Traits+=TEXT(" …");break;}
        if(!Traits.IsEmpty())Traits+=TEXT("  ·  ");
        Traits+=Actions[Op];
    }
    return Traits+FString::Printf(TEXT("   /   %.1f s duration"),Tape.duration);
}
template<class PaintBox,class TSay>
void DrawWheel(UCanvas* Canvas,float W,float H,float Scale,PaintBox& Box,TSay& Say){
    using C=FLinearColor;
    const C White(.96f,.97f,1),Gold(1.f,.74f,.16f),Ice(.20f,.82f,1),Mist(.47f,.65f,.78f),Ink(.004f,.011f,.024f,.96f);
    const int Count=WheelCount();
    if(!Count)return;
    const float X=W*.5f,Y=H*.5f;
    const FVector2D Mid(X,Y);
    const float Step=2*PI/Count;
    auto Point=[&](float A,float R){return Mid+FVector2D(FMath::Sin(A),-FMath::Cos(A))*R;};
    Box(0,0,W,H,C(.001f,.003f,.009f,.56f));
    TArray<FCanvasUVTri> Tris;
    Tris.Reserve(1400);
    auto Tri=[&](FVector2D A,FVector2D B,FVector2D D,C Hue){
        FCanvasUVTri Face{};
        Face.V0_Pos=A*Scale;Face.V1_Pos=B*Scale;Face.V2_Pos=D*Scale;
        Face.V0_Color=Face.V1_Color=Face.V2_Color=Hue;Tris.Add(Face);
    };
    auto Arc=[&](float A,float Span,float In,float Out,C Hue){
        const int Cuts=FMath::Max(1,FMath::CeilToInt(Span*21.f));
        for(int I=0;I<Cuts;I++){
            float Left=A+Span*(float(I)/Cuts-.5f),Right=Left+Span/Cuts;
            Tri(Point(Left,In),Point(Left,Out),Point(Right,Out),Hue);
            if(In>0)Tri(Point(Left,In),Point(Right,Out),Point(Right,In),Hue);
        }
    };
    auto Diamond=[&](float A,float R,float Size,C Hue){
        const FVector2D Horizontal(FMath::Cos(A)*Size*.54f,FMath::Sin(A)*Size*.54f);
        const FVector2D P=Point(A,R);
        Tri(Point(A,R+Size),P+Horizontal,Point(A,R-Size),Hue);
        Tri(Point(A,R+Size),Point(A,R-Size),P-Horizontal,Hue);
    };
    const auto& Player=G.player(Seat);
    auto Cool=[&](int Id){return Id>=10?G.calls[0].cooldown:Player.cooldown[Id];};
    auto Mana=[&](int Id){return Id>=10?LocalSpells[Id-10].Tiers[LocalTier()].mana:Night::spellManaCost(Id);};
    auto Equipped=[&](int Id){return Id>=10?Id-10==LocalIndex:Slot==Id;};
    const bool HasPick=WheelPick>=0;
    const C Accent=HasPick&&WheelId(WheelPick)>=10?Gold:Ice;
    Arc(0,2*PI,0,150,Ink);
    Arc(0,2*PI,150,152,Accent);
    Arc(0,2*PI,306,307,Mist);
    // Tick marks and a faceted needle echo the game's clock mechanism.
    for(int I=0;I<64;I++)Arc(I*PI/32,.006f,308,I%8?313:318,Mist);
    for(int I=0;I<Count;I++){
        const int Id=WheelId(I);
        const C Hue=Id>=10?Gold:Ice;
        const bool Active=WheelPick==I;
        const float A=I*Step;
        Arc(A,Step-.017f,158,301,Active?C(Hue.R*.12f,Hue.G*.16f,Hue.B*.20f,.97f):Ink);
        Arc(A,Step-.017f,Active?294:299,301,Active?White:Hue);
        Arc(A,Step-.017f,158,160,Active?White:Hue);
        if(Equipped(Id)){
            Diamond(A,294,11,Hue);
            Diamond(A,294,6,Ink);
        }
        if(Active)Tri(Point(A-.052f,144),Point(A,168),Point(A+.052f,144),White);
    }
    if(HasPick){
        const float A=FMath::Atan2(float(WheelPointer.X),float(-WheelPointer.Y));
        Diamond(A,311,17,White);Diamond(A,311,11,Accent);
    }
    FCanvasTriangleItem Faces(Tris,GWhiteTexture);
    Faces.BlendMode=SE_BLEND_Translucent;
    Canvas->DrawItem(Faces);
    for(int I=0;I<Count;I++){
        const int Id=WheelId(I);
        const C Hue=Id>=10?Gold:Ice;
        const FVector2D P=Point(I*Step,228);
        const FString Name=WheelName(Id);
        const float Limit=FMath::Abs(P.Y-Y)<5?130:148;
        Say(P.X,P.Y-22,Name.Len()>22?Name.Left(21)+TEXT("…"):Name,21,Id>=10?Gold:White,true,Limit);
        const FString Key=Id>=10?ShortKey(GameplayKey(WheelPad?EKeys::Gamepad_FaceButton_Top:EKeys::H)):
            ShortKey(GameplayKey(WheelPad?EKeys::Gamepad_RightShoulder:Trackpad?EKeys::E:EKeys::MiddleMouseButton));
        const FString Resource=Cool(Id)>.01f?FString::Printf(TEXT("%.1f s"),Cool(Id)):
            FString::Printf(TEXT("%d mana"),Mana(Id));
        Say(P.X,P.Y+4,Equipped(Id)?Key+TEXT("  ·  ")+Resource:Resource,17,Player.castMana<Mana(Id)?C(1.f,.35f,.24f):Hue,true,Limit);
    }
    if(HasPick){
        const int Id=WheelId(WheelPick);
        const FString Kind=Id>=10?FString(TEXT("GOD MODE")):FString(UTF8_TO_TCHAR(G.spell(Id,Seat).category)).ToUpper();
        Say(X,Y-112,Kind,17,Accent,true,158);
        const FString Name=WheelName(Id);
        Say(X,Y-82,Name.Len()>35?Name.Left(34)+TEXT("…"):Name,25,White,true,232);
        FString Description=WheelDetails(Id);
        for(int Line=0;Line<4&&!Description.IsEmpty();Line++){
            int End=FMath::Min(Description.Len(),31);
            if(End<Description.Len()&&Line<3){
                while(End>0&&Description[End]!=' ')--End;
                if(!End)End=31;
            }else End=Description.Len();
            Say(X,Y-39+Line*20,Description.Left(End),18,White,true,254);
            Description=Description.Mid(End).TrimStart();
        }
        const float CD=Id>=10?0.f:G.spell(Id,Seat).cooldown;
        const FString Cost=FString::Printf(TEXT("%d mana   ·   "),Mana(Id))+
            (CD>0?FString::Printf(TEXT("%.1f s cooldown"),CD):FString(TEXT("No cooldown")));
        Say(X,Y+56,Cost,18,Accent,true,222);
        const FString Button=Id>=10?ShortKey(GameplayKey(WheelPad?EKeys::Gamepad_FaceButton_Top:EKeys::H)):
            ShortKey(GameplayKey(WheelPad?EKeys::Gamepad_RightShoulder:Trackpad?EKeys::E:EKeys::MiddleMouseButton));
        Say(X,Y+89,(Equipped(Id)?TEXT("Equipped   /   "):TEXT("Release to set   "))+Button,19,White,true,163);
    }else{
        Say(X,Y-63,TEXT("SPELL WHEEL"),25,White,true,228);
        Say(X,Y-13,WheelPad?TEXT("Point with the right stick"):TEXT("Move the mouse or use arrows"),19,Ice,true,265);
        Say(X,Y+24,TEXT("Release to equip"),19,Mist,true,232);
        Say(X,Y+65,FString::Printf(TEXT("%d mana"),int(Player.castMana)),17,White,true,184);
    }
    // Keep the wizard's condition visible, especially on a live relay.
    const auto& Wizard=G.party[Seat];
    Box(22,H-111,284,89,Ink);
    auto Vital=[&](float Top,int Value,int Maximum,const TCHAR* Unit,C Color){
        Say(36,Top,FString::Printf(TEXT("%d / %d %s"),FMath::Min(Value,Maximum),Maximum,Unit),18,White,false,254);
        Box(36,Top+23,256,5,C(.041f,.068f,.09f));
        Box(36,Top+23,256.f*FMath::Clamp(float(Value)/FMath::Max(1,Maximum),0.f,1.f),5,Color);
    };
    Vital(H-101,FMath::CeilToInt(Wizard.hp),FMath::RoundToInt(Wizard.maxHp),TEXT("HP"),C(1,.17,.12));
    Vital(H-64,int(Player.castMana),FMath::RoundToInt(Player.maxMana),TEXT("mana"),Ice);
    if(WheelPages()>1){
        Box(X-174,Y-378,348,40,Ink);
        const FString PageKeys=WheelPad?KeyPair(EKeys::Gamepad_LeftShoulder,EKeys::Gamepad_RightShoulder):TEXT("Scroll");
        Say(X,Y-370,FString::Printf(TEXT("%s    ·    Page %d of %d"),*PageKeys,WheelPage+1,WheelPages()),21,White,true,328);
    }
    const FString Cancel=WheelPad?FString(TEXT("Center stick to cancel")):ShortKey(GameplayKey(EKeys::RightMouseButton))+TEXT(" to center");
    Box(X-240,Y+332,480,42,Ink);
    Say(X,Y+342,Cancel+(PartyActive()?TEXT("     ·     Online play continues"):TEXT("     ·     Time slowed")),19,White,true,456);
}
