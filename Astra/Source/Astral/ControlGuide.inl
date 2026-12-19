// The browser diagrams and their key bounds are baked together by
// Astra/Art/control-guide.mjs. Only the labels and highlights are live.
static constexpr int GuideTab=300, GuideRow=310;
int GuideDevice=0;
struct KeySpot {int Device,Row,X,Y,W,H;};
inline static constexpr KeySpot GuideSpots[]={
    #include "ControlGuideSpots.inl"
};
#include "Bindings.inl"
static constexpr int RestoreKeys=335,OtherPad=336;
FVector2D GuideOrigin{0,0};

bool GuideAction(int Id){
    if(Id>=GuideTab&&Id<GuideTab+3){
        GuideDevice=Id-GuideTab;
        Selected=Id;
        return true;
    }
    if(Id==OtherPad){GuideSecondary=!GuideSecondary;Selected=OtherPad;return true;}
    if(Id==RestoreKeys){RestoreLayout=true;return true;}
    if(Id<GuideRow||Id>=GuideRow+20)return false;
    Selected=Id;
    BeginBinding(Id-GuideRow);
    return true;
}
bool GuideInput(){
    // Key regions are mouse-only targets. Keep them out of the D-pad
    // navigation graph so one action has one stop even for WASD.
    float X=0,Y=0;
    if(!PC->GetMousePosition(X,Y)||Ratio<=0)return false;
    const FVector2D Point(X,Y);
    const bool Click=Tap(EKeys::LeftMouseButton);
    if(!Click&&(PreviousMouse.X<0||Point.Equals(PreviousMouse,.5f)))return false;
    X=X/Ratio-GuideOrigin.X;Y=Y/Ratio-GuideOrigin.Y;
    const KeySpot* Found=nullptr;
    for(const auto& Spot:GuideSpots){
        if(Spot.Device!=GuideDevice||X<Spot.X||X>=Spot.X+Spot.W||Y<Spot.Y||Y>=Spot.Y+Spot.H)continue;
        // A wheel overlaps the mouse faces. Prefer the smaller target.
        // Clicking a stick twice alternates between turning and pressing it.
        if(!Found||Spot.W*Spot.H<Found->W*Found->H||
           (Click&&Selected==GuideRow+Found->Row&&Found->X==Spot.X&&Found->Y==Spot.Y))
            Found=&Spot;
    }
    if(!Found)return false;
    Selected=GuideRow+Found->Row;
    PreviousMouse=Point;
    if(Click)GuideAction(Selected);
    return Click;
}

template<class R,class F,class A,class T,class K,class B>
void DrawControls(float W,float H,R& Rect,F& Frame,A& Art,T& Text,K& Key,B& Button){
    using C=FLinearColor;
    const C Gold(1,.68f,.30f),Ivory(1,.914f,.68f),Fog(.56f,.70f,.78f);
    const C Ink(.003f,.008f,.016f,.96f),Line(.19f,.30f,.39f,.42f);
    const C Swatch[]={C(.38f,.72f,.38f),C(.32f,.74f,.90f),C(.77f,.50f,.97f),C(.87f,.57f,.26f)};
    const TCHAR* Groups[]={TEXT("Movement"),TEXT("Aim"),TEXT("Spells"),TEXT("Utility")};
    const TCHAR* Devices[]={TEXT("Keyboard + Mouse"),TEXT("Laptop + Trackpad"),TEXT("Xbox Controller")};
    const float X=(W-1240)*.5f,Y=(H-728)*.5f;
    Rect(X,Y,1240,728,Ink);
    for(float Edge:{0.f,727.f})Rect(X,Y+Edge,1240,1,C(1,.67f,.31f,.69f));
    Text(X+29,Y+49,TEXT("Controls"),43,Ivory,true);
    if(GuideDevice==2)Button(OtherPad,X+308,Y+23,446,53,GuideSecondary?TEXT("Controller layout   ·   Local P2"):TEXT("Controller layout   ·   Main player"));
    else Text(X+520,Y+50,TEXT("Select an action to change it    ·    LB / RB switch devices"),20,Fog,false,true,480);
    Button(RestoreKeys,X+790,Y+23,250,53,TEXT("Reset device"));
    Button(Back,X+1065,Y+23,145,53,TEXT("Back"));
    for(int I=0;I<3;++I){
        const float L=X+30+397*I;
        const bool On=I==GuideDevice;
        Key(GuideTab+I,L,Y+99,386,53,false,On,Gold);
        Text(L+193,Y+125,Devices[I],22,On?Gold:Ivory,true,true,365);
    }

    const float Left=X+30;
    Rect(Left,Y+175,754,524,C(.005f,.014f,.025f,.94f));
    Frame(Left,Y+175,754,524,Line);
    GuideOrigin=FVector2D(Left+17,Y+193);
    Art(FString::Printf(TEXT("device%d.png"),GuideDevice),GuideOrigin.X,GuideOrigin.Y,720,360);
    const int Active=Selected-GuideRow;
    for(const auto& Spot:GuideSpots){
        if(Spot.Device!=GuideDevice||Spot.Row!=Active)continue;
        float Top=GuideOrigin.Y+Spot.Y,StartX=GuideOrigin.X+Spot.X;
        float HeightPx=Spot.H;
        if(GuideDevice==2&&(Active==4||Active==6))HeightPx*=.66f;
        Rect(StartX,Top,Spot.W,HeightPx,C(1,.72f,.22f,.19f));
        Frame(StartX-1,Top-1,Spot.W+2,HeightPx+2,Ivory,2.f);
    }
    for(int I=0;I<4;++I){
        const float L=Left+98+I*158;
        Rect(L,Y+583,12,12,Swatch[I]);
        Text(L+21,Y+589,Groups[I],21,Fog);
    }
    Rect(Left+26,Y+622,702,1,Line);

    struct Binding {int Group;const TCHAR* Name;const TCHAR* Inputs[3];const TCHAR* Tip;};
    static const Binding Rows[]={
        {0,TEXT("Move"),{TEXT("W A S D"),TEXT("W A S D"),TEXT("Left stick")},TEXT("Move in any direction while aiming independently.")},
        {0,TEXT("Jump"),{TEXT("Space"),TEXT("Space"),TEXT("A")},TEXT("Jump freely. On salt, tap again at the peak to slam.")},
        {0,TEXT("Sprint"),{TEXT("Left Shift"),TEXT("Left Shift"),TEXT("Hold LS click")},TEXT("Hold while moving to glide. Release to land and run.")},
        {1,TEXT("Look"),{TEXT("Mouse or arrows"),TEXT("Trackpad or arrows"),TEXT("Right stick")},TEXT("Adjust sensitivity and invert the stick axes in Settings.")},
        {1,TEXT("Focus"),{TEXT("Wheel or Ctrl"),TEXT("RMB, C or Ctrl"),TEXT("Hold LT")},TEXT("Lock onto a foe. Flick the right stick to switch targets or weak points.")},
        {1,TEXT("Switch view"),{TEXT("U"),TEXT("U"),TEXT("RS click")},TEXT("Switch between first-person and third-person view.")},
        {2,TEXT("Attack"),{TEXT("Left click or Z"),TEXT("Z"),TEXT("RT")},TEXT("Tap to cast. Hold up to 5 seconds and release for a stronger blast.")},
        {2,TEXT("Shield / parry"),{TEXT("Right click or X"),TEXT("Q or X"),TEXT("LB")},TEXT("Shield just before impact to parry. Dodge red attacks.")},
        {2,TEXT("Equipped spell"),{TEXT("L + R, MMB or C"),TEXT("E"),TEXT("RB")},TEXT("Cast the equipped spell shown on the right of your spell bar.")},
        {2,TEXT("Cycle spell"),{TEXT("Q / E"),TEXT("T / R"),TEXT("D-pad right")},TEXT("Cycle through the spells you have learned.")},
        {3,TEXT("Use / execute"),{TEXT("F"),TEXT("F"),TEXT("X")},TEXT("Finish a staggered foe or interact. Hold to seal or revive.")},
        {3,TEXT("Expand map"),{TEXT("Hold I"),TEXT("Hold I"),TEXT("Hold View")},TEXT("Hold for a wider map and release to return to the minimap.")},
        {3,TEXT("Pause"),{TEXT("Esc or P"),TEXT("Esc or P"),TEXT("Menu")},TEXT("Pause a local expedition. Online play continues for everyone.")},
        {3,TEXT("Graphics"),{TEXT("K"),TEXT("K"),TEXT("")},TEXT("Switch between full resolution and performance mode.")},
        {1,TEXT("Focus lock"),{TEXT("T"),TEXT("L"),TEXT("")},TEXT("Cycle automatic lock modes. Choose Always off for manual aim.")},
        {2,TEXT("God Mode"),{TEXT("G"),TEXT("G"),TEXT("Y")},TEXT("Tap to cast, hold to dictate. Press / to type a spell.")},
        {2,TEXT("God spells"),{TEXT("PgUp / PgDn"),TEXT("PgUp / PgDn"),TEXT("D-pad up / down")},TEXT("Cycle your learned God Mode spells.")},
        {2,TEXT("Cast selection"),{TEXT(""),TEXT("Click"),TEXT("")},TEXT("Click the trackpad to cast the highlighted spell. Use Z for a quick basic shot.")},
        {0,TEXT("Dodge"),{TEXT("Left Alt"),TEXT("Left Alt"),TEXT("B")},TEXT("Move and tap just before impact for a perfect dodge.")},
        {2,TEXT("Spell wheel"),{TEXT("Hold B"),TEXT("Hold B"),TEXT("Hold D-pad left")},TEXT("Hold and point with the right stick. Release to equip. Center to cancel.")},
    };
    // Slots match the baked diagram. Keep the Aim and Spells groups together.
    static constexpr int KeyboardOrder[]={0,1,2,18,3,4,5,14,6,7,8,19,9,15,16,10,11,12,13};
    static constexpr int TrackpadOrder[]={0,1,2,18,3,4,5,14,17,6,7,8,19,9,15,16,10,11,12,13};
    static constexpr int XboxOrder[]={0,1,2,18,3,4,5,6,7,8,19,9,15,16,10,11,12};
    const int Count=GuideDevice==2?UE_ARRAY_COUNT(XboxOrder):
                    GuideDevice==1?UE_ARRAY_COUNT(TrackpadOrder):UE_ARRAY_COUNT(KeyboardOrder);
    const float RowX=X+810,Pitch=523.f/Count;
    for(int I=0;I<Count;++I){
        int SlotIndex=GuideDevice==2?XboxOrder[I]:GuideDevice==1?TrackpadOrder[I]:KeyboardOrder[I];
        const auto& Row=Rows[SlotIndex];
        const float Top=Y+175+Pitch*I;
        const bool Lit=SlotIndex==Active;
        Buttons.Add({GuideRow+SlotIndex,RowX,Top,400,Pitch});
        const C Hue=Swatch[Row.Group];
        if(Lit){
            Rect(RowX,Top,400,Pitch,C(.14f,.093f,.032f));
            Frame(RowX,Top,400,Pitch,Gold);
        }else Rect(RowX,Top+Pitch-1,400,1,Line);
        Rect(RowX+2,Top+4,3,Pitch-8,Hue);
        Text(RowX+16,Top+Pitch*.5f,Row.Name,21,Lit?Ivory:C(.86f,.90f,.95f),false,false,167);
        FString Caption=Row.Inputs[GuideDevice];
        if(GuideDevice==2&&(SlotIndex==0||SlotIndex==3))Caption+=TEXT(" (fixed)");
        FString Keys;
        bool Modified=false;
        for(auto& S:Layout(GuideDevice))if(S.Row==SlotIndex){
            FKey Value=Bound(ProfileLayout(),S.Key);
            Modified|=Value!=S.Key;
            if(!Keys.IsEmpty())Keys+=TEXT(" / ");
            Keys+=ShortKey(Value);
        }
        if(Modified){
            Caption=Keys;
            if(SlotIndex==4&&!GuideDevice)Caption=TEXT("Wheel / ")+Caption;
            if(SlotIndex==12&&GuideDevice!=2)Caption=TEXT("Esc / ")+Caption;
        }
        Text(RowX+296,Top+Pitch*.5f,Caption,21,Modified?Gold:Lit?Ivory:Hue,false,true,192);
    }
    const TCHAR* Tip=Active>=0&&Active<int(UE_ARRAY_COUNT(Rows))?Rows[Active].Tip:Rows[6].Tip;
    if(Active==7)Tip=GuideDevice==2?
        TEXT("Parry just before impact. Flick RS as arrows enter the gate. Dodge red attacks."):
        TEXT("Parry just before impact. Tap arrows as they enter the gate. Dodge red attacks.");
    if(Active==4&&GuideDevice==0)Tip=TEXT("Scroll forward to focus, backward to release. Or hold Ctrl.");
    if(Active==3&&GuideDevice==1)Tip=TEXT("Slide one finger to look around, or use the arrow keys.");
    if(Active==8&&GuideDevice==0)Tip=TEXT("Click both buttons together, press the wheel, or press C.");
    if(Active==9&&GuideDevice==1)Tip=TEXT("T goes back. R goes forward. Include basic and defensive spells.");
    if(Active==19&&GuideDevice!=2)Tip=TEXT("Point with the mouse or arrow keys. Scroll for pages. Release to equip.");
    if(Active==16&&GuideDevice!=2)Tip=TEXT("Use Page Up or Page Down. On a Mac, hold Fn and press Up or Down.");
    if(!Overrides[GuideDevice].IsEmpty())Tip=TEXT("Diagram shows defaults. Your custom bindings are gold.");
    Text(Left+377,Y+(GuideDevice==2?660:646),Tip,21,Ivory,false,true,700);
    if(GuideDevice!=2)Text(Left+377,Y+678,TEXT("1–0  Cast     ·     Tab  Spellbook     ·     V  FPS     ·     N  Music     ·     M  Mute"),18,Fog,false,true,700);
    if(!BindingActive())return;
    const float Mid=W/2,Top=H/2;
    BindOrigin=FVector2D(Mid,Top);
    Rect(0,0,W,H,C(.001,.002,.006,.76));
    Rect(Mid-370,Top-120,740,240,Ink);Frame(Mid-370,Top-120,740,240,Gold);
    auto Box=[&](float L,float Y0,float Width,const FString& Caption,bool Lit){
        Frame(L,Y0,Width,52,Lit?Gold:Line,2);
        Text(L+Width/2,Y0+26,Caption,21,Lit?Gold:Ivory,false,true,Width-12);
    };
    Box(Mid+86,Top+34,178,GuideDevice==2&&!RestoreLayout&&SwapOther<0&&!ChoosingSlot?TEXT("Cancel   Esc"):TEXT("Cancel   Esc / B"),false);
    const auto& SlotsList=Layout(GuideDevice);
    if(RestoreLayout||SwapOther>=0){
        Text(Mid,Top-70,RestoreLayout?TEXT("Restore defaults?"):TEXT("Swap controls?"),36,Gold,true,true);
        FString Detail=Devices[GuideDevice];
        if(!RestoreLayout){
            auto& Src=SlotsList[Rebinding];auto& Other=SlotsList[SwapOther];
            Detail=FString(Rows[Src.Row].Name)+TEXT("  →  ")+ShortKey(Proposal)+TEXT("      ·      ")+
                Rows[Other.Row].Name+TEXT("  →  ")+ShortKey(Bound(ProfileLayout(),Src.Key));
        }
        Text(Mid,Top-18,Detail,23,Ivory,false,true,690);
        Box(Mid-264,Top+34,178,RestoreLayout?TEXT("Reset   Enter / A"):TEXT("Swap   Enter / A"),true);
    }else{
        const int Row=SlotsList[Rebinding].Row;
        Text(Mid,Top-80,Rows[Row].Name,32,Gold,true,true);
        if(ChoosingSlot){
            int J=0;
            for(int I=0;I<SlotsList.Num();I++)if(SlotsList[I].Row==Row){
                FString Name=ShortKey(Bound(ProfileLayout(),SlotsList[I].Key));
                if(Row==0||Row==3){
                    const TCHAR* Direction[]={TEXT("Forward"),TEXT("Left"),TEXT("Back"),TEXT("Right")};
                    Name=FString(Direction[J])+TEXT("  ")+Name;
                }else if(Row==9||Row==16)Name=(J?TEXT("Next  "):TEXT("Previous  "))+Name;
                Box(Mid-332+166*J,Top-42,160,Name,I==Rebinding);++J;
            }
            Text(Mid-112,Top+60,TEXT("Select a key    ·    Enter / A"),20,Fog,false,true,340);
        }else{
            Text(Mid,Top-16,FString(TEXT("Replacing  "))+ShortKey(Bound(ProfileLayout(),SlotsList[Rebinding].Key)),24,Ivory,false,true);
            Text(Mid-115,Top+60,GuideDevice==2?TEXT("Press a controller button"):TEXT("Press a key or mouse button"),22,Gold,false,true,340);
        }
    }
}
