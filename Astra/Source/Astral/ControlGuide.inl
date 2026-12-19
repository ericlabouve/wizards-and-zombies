// The browser diagrams and their key bounds are baked together by
// Astra/Art/control-guide.mjs. Only the labels and highlights are live.
static constexpr int GuideTab=300, GuideRow=310;
int GuideDevice=0;
struct KeySpot {int Device,Row,X,Y,W,H;};
inline static constexpr KeySpot GuideSpots[]={
    #include "ControlGuideSpots.inl"
};
FVector2D GuideOrigin{0,0};

bool GuideAction(int Id){
    if(Id>=GuideTab&&Id<GuideTab+3){
        GuideDevice=Id-GuideTab;
        Selected=Id;
        return true;
    }
    return Id>=GuideRow&&Id<GuideRow+17;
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
    Text(X+838,Y+50,TEXT("Select a device or use LB and RB"),20,Fog,false,true);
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
        {0,TEXT("Jump"),{TEXT("Space"),TEXT("Space"),TEXT("A")},TEXT("Time a jump as the tide or a guardian's sweep reaches you.")},
        {0,TEXT("Sprint"),{TEXT("Left Shift"),TEXT("Left Shift"),TEXT("Hold LS click")},TEXT("Hold while moving to sprint away from a pack.")},
        {1,TEXT("Look"),{TEXT("Mouse or arrows"),TEXT("Trackpad or arrows"),TEXT("Right stick")},TEXT("Adjust sensitivity and invert the stick axes in Settings.")},
        {1,TEXT("Focus"),{TEXT("Wheel or Ctrl"),TEXT("Hold Ctrl"),TEXT("Hold LT")},TEXT("Choose Always on in Settings to track enemies while focusing.")},
        {1,TEXT("Switch view"),{TEXT("V"),TEXT("V"),TEXT("RS click")},TEXT("Switch between first-person and third-person view.")},
        {2,TEXT("Attack"),{TEXT("Left click or Z"),TEXT("Click or Z"),TEXT("RT")},TEXT("Tap to cast. Hold up to 5 seconds and release for a stronger blast.")},
        {2,TEXT("Shield"),{TEXT("Right click or X"),TEXT("Right click or X"),TEXT("LB")},TEXT("Cast your wizard's defensive spell.")},
        {2,TEXT("Equipped spell"),{TEXT("L + R, MMB or C"),TEXT("C"),TEXT("RB")},TEXT("Cast the equipped spell shown on the right of your spell bar.")},
        {2,TEXT("Previous / next"),{TEXT("Q / E"),TEXT("Q / E"),TEXT("D-pad left / right")},TEXT("Cycle through the spells you have learned.")},
        {3,TEXT("Interact"),{TEXT("F"),TEXT("F"),TEXT("X")},TEXT("Use a gate or chest. Hold to seal a breach or revive an ally.")},
        {3,TEXT("Expand map"),{TEXT("Hold Tab"),TEXT("Hold Tab"),TEXT("Hold View")},TEXT("Hold for a wider map and release to return to the minimap.")},
        {3,TEXT("Pause"),{TEXT("Esc or P"),TEXT("Esc or P"),TEXT("Menu")},TEXT("Pause a local expedition. Online play continues for everyone.")},
        {3,TEXT("Graphics"),{TEXT("G"),TEXT("G"),TEXT("")},TEXT("Switch between full resolution and performance mode.")},
        {1,TEXT("Focus lock"),{TEXT("T"),TEXT("T"),TEXT("")},TEXT("Cycle focus lock modes. Choose Always on to track while focusing.")},
        {2,TEXT("God Mode"),{TEXT(""),TEXT(""),TEXT("Tap Y")},TEXT("Cast a saved spell in solo play. Enable God Mode in Settings.")},
        {2,TEXT("God spells"),{TEXT(""),TEXT(""),TEXT("D-pad up / down")},TEXT("Cycle your saved God Mode spells in solo play.")},
    };
    // Slots match the baked diagram. Keep the Aim and Spells groups together.
    static constexpr int KeyboardOrder[]={0,1,2,3,4,5,14,6,7,8,9,10,11,12,13};
    static constexpr int XboxOrder[]={0,1,2,3,4,5,6,7,8,9,15,16,10,11,12};
    const int Count=UE_ARRAY_COUNT(KeyboardOrder);
    static_assert(UE_ARRAY_COUNT(XboxOrder)==UE_ARRAY_COUNT(KeyboardOrder));
    const float RowX=X+810,Pitch=523.f/Count;
    for(int I=0;I<Count;++I){
        int SlotIndex=GuideDevice==2?XboxOrder[I]:KeyboardOrder[I];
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
        Text(RowX+296,Top+Pitch*.5f,Row.Inputs[GuideDevice],21,Lit?Ivory:Hue,false,true,192);
    }
    const TCHAR* Tip=Active>=0&&Active<int(UE_ARRAY_COUNT(Rows))?Rows[Active].Tip:Rows[6].Tip;
    if(Active==4&&GuideDevice==0)Tip=TEXT("Scroll forward to focus, backward to release. Or hold Ctrl.");
    if(Active==3&&GuideDevice==1)Tip=TEXT("Slide one finger to look around, or use the arrow keys.");
    if(Active==8&&GuideDevice==0)Tip=TEXT("Click both buttons together, press the wheel, or press C.");
    Text(Left+377,Y+660,Tip,21,Ivory,false,true,700);
}
