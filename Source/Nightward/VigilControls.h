#pragma once
#include "InputCoreTypes.h"

namespace VigilInput
{
enum Action { Forward, Left, Backward, Right, LookUp, LookLeft, LookDown, LookRight,
              Primary, Focus, Ward, Special, Jump, Sprint, Use, PrevSpell, NextSpell, Book, Pause, Count };
inline int LayoutVersion(int Profile) { return Profile==1?4:Profile==0?3:2; }
inline const TCHAR* ProfileName(int Id)
{
    static const TCHAR* Names[]={TEXT("Laptop"),TEXT("Laptop with mouse"),TEXT("XBox")};
    return Names[Id];
}
inline const TCHAR* Name(Action A,int Profile=-1)
{
    if(Profile==0 && A==Primary)return TEXT("Cast selected");
    if(Profile==0 && A==Special)return TEXT("Quick special");
    static const TCHAR* Names[]={TEXT("Forward"),TEXT("Left"),TEXT("Back"),TEXT("Right"),TEXT("Look up"),TEXT("Look left"),
        TEXT("Look down"),TEXT("Look right"),TEXT("Primary"),TEXT("Focus"),TEXT("Ward"),TEXT("Equipped"),TEXT("Jump"),
        TEXT("Sprint"),TEXT("Interact"),TEXT("Previous"),TEXT("Next"),TEXT("Spellbook"),TEXT("Pause")};
    return Names[A];
}
// Stored alongside ordinary FKeys, but resolved from the two button edges in PlayerTick.
inline const FKey& MouseChord()
{
    static const FKey Both(FName(TEXT("NightwardMouseChord")));
    return Both;
}
inline bool LookAction(int A){return A>=LookUp && A<=LookRight;}
inline FKey Default(int Id,Action A)
{
    static const FKey Keys[]={EKeys::W,EKeys::A,EKeys::S,EKeys::D,EKeys::Up,EKeys::Left,EKeys::Down,EKeys::Right,
        EKeys::Z,EKeys::C,EKeys::Q,EKeys::E,EKeys::SpaceBar,EKeys::LeftShift,EKeys::F,EKeys::T,EKeys::R,EKeys::Tab,EKeys::P};
    static const FKey Pad[]={EKeys::Gamepad_RightTrigger,EKeys::Gamepad_LeftTrigger,EKeys::Gamepad_LeftShoulder,
        EKeys::Gamepad_RightShoulder,EKeys::Gamepad_FaceButton_Bottom,EKeys::Gamepad_LeftThumbstick,EKeys::Gamepad_FaceButton_Left,
        EKeys::Gamepad_DPad_Left,EKeys::Gamepad_DPad_Right,EKeys::Gamepad_FaceButton_Top,EKeys::Gamepad_Special_Right};
    if(Id==1){
        if(LookAction(A))return FKey();
        if(A==Primary)return EKeys::LeftMouseButton;
        if(A==Ward)return EKeys::RightMouseButton;
        if(A==Special)return MouseChord();
        if(A==Focus)return EKeys::MouseScrollUp;
        if(A==PrevSpell)return EKeys::Q;
        if(A==NextSpell)return EKeys::E;
    }
    if (Id==0 && A==NextSpell)return EKeys::Tab;
    if (Id==0 && A==Book)return EKeys::B;
    if (Id>=2) return A>=Primary ? Pad[A-Primary] : FKey();
    if (Id<2 && A==Primary) return EKeys::LeftMouseButton;
    if (Id<2 && A==Focus) return EKeys::RightMouseButton;
    return Keys[A];
}
inline int FirstAction(int Profile) { return Profile>=2?Primary:Forward; }

inline bool Allowed(int Profile,FKey Key)
{
    if(Profile==1 && (Key==MouseChord()||Key==EKeys::MouseScrollUp))return true;
    if (!Key.IsValid() || Profile<0 || Profile>2) return false;
    if (Profile>=2)
    {
        for(int A=Primary;A<Count;++A) if(Key==Default(Profile,Action(A))) return true;
        return Key==EKeys::Gamepad_RightThumbstick || Key==EKeys::Gamepad_DPad_Up || Key==EKeys::Gamepad_DPad_Down;
    }
    if(Profile<2 && (Key==EKeys::LeftMouseButton||Key==EKeys::RightMouseButton||Key==EKeys::MiddleMouseButton))return true;
    const FString Name=Key.GetFName().ToString();
    if (Name.Len()==1 && Name[0]>='A' && Name[0]<='Z')
        return Key!=EKeys::K && Key!=EKeys::M && Key!=EKeys::N;
    static const FKey Extra[]={EKeys::Up,EKeys::Left,EKeys::Down,EKeys::Right,EKeys::Tab,EKeys::LeftShift,
        EKeys::SpaceBar,EKeys::Enter,EKeys::BackSpace,EKeys::Comma,EKeys::Period,EKeys::Slash,EKeys::Semicolon,
        EKeys::Apostrophe,EKeys::LeftBracket,EKeys::RightBracket,EKeys::Backslash,EKeys::Hyphen,EKeys::Equals};
    for(FKey Option:Extra) if(Option==Key) return true;
    return false;
}

struct FLayout
{
    FKey Keys[Count];
    void Reset(int Profile)
    {
        for(int A=0;A<Count;++A) Keys[A]=Default(Profile,Action(A));
    }
    bool Valid(int Profile) const
    {
        for(int A=FirstAction(Profile);A<Count;++A)
        {
            if(Profile==1 && LookAction(A) && Keys[A]==FKey())continue;
            if (!Allowed(Profile,Keys[A])) return false;
            for(int B=FirstAction(Profile);B<A;++B) if(Keys[B]==Keys[A]) return false;
        }
        return true;
    }
    bool Contains(FKey Key) const
    {
        for(const FKey& Assigned:Keys)if(Assigned==Key)return true;
        return false;
    }
    void UpgradeMouse()
    {
        // Keep custom keys first, then assign any displaced actions to the
        // remaining free mouse defaults, in the same order as the web preset.
        for(int A=0;A<Count;++A){
            const FKey Old=A==NextSpell?EKeys::R:A==Book?EKeys::Tab:Default(0,Action(A));
            if(Keys[A]==Old)Keys[A]=FKey();
        }
        for(int A=0;A<Count;++A){
            const FKey Preferred=Default(1,Action(A));
            if(Keys[A]==FKey() && !Contains(Preferred))Keys[A]=Preferred;
        }
        for(int A=0;A<Count;++A){
            if(Keys[A]!=FKey()||LookAction(A))continue;
            for(int B=0;B<Count;++B){
                const FKey Option=Default(1,Action(B));
                if(Option!=FKey()&&!Contains(Option)){Keys[A]=Option;break;}
            }
        }
    }
    bool Assign(int Profile,int To,FKey Key)
    {
        if(To<FirstAction(Profile)||To>=Count||!Allowed(Profile,Key)) return false;
        for(int A=FirstAction(Profile);A<Count;++A)
            if(A!=To && Keys[A]==Key) {
                if(Keys[To]==FKey())return false;
                Keys[A]=Keys[To]; break;
            }
        Keys[To]=Key;
        return true;
    }
};

inline FString KeyName(FKey Key,int Id)
{
    if(Id==1 && Key==MouseChord())return TEXT("LMB + RMB");
    if(Id==1 && Key==EKeys::MouseScrollUp)return TEXT("Wheel ↑ / ↓");
    if(Id==1 && Key==FKey())return TEXT("Mouse");
    if(Id==0 && Key==EKeys::LeftMouseButton) return TEXT("Click");
    if(Id==0 && Key==EKeys::RightMouseButton) return TEXT("Secondary click");
    static const FKey Buttons[]={EKeys::Gamepad_RightTrigger,EKeys::Gamepad_LeftTrigger,EKeys::Gamepad_LeftShoulder,
        EKeys::Gamepad_RightShoulder,EKeys::Gamepad_FaceButton_Bottom,EKeys::Gamepad_FaceButton_Right,EKeys::Gamepad_FaceButton_Left,
        EKeys::Gamepad_FaceButton_Top,EKeys::Gamepad_LeftThumbstick,EKeys::Gamepad_RightThumbstick,EKeys::Gamepad_DPad_Left,EKeys::Gamepad_DPad_Right,
        EKeys::Gamepad_DPad_Up,EKeys::Gamepad_DPad_Down,EKeys::LeftMouseButton,EKeys::RightMouseButton,EKeys::SpaceBar,EKeys::LeftShift,
        EKeys::Up,EKeys::Left,EKeys::Down,EKeys::Right};
    static const TCHAR* Labels[]={TEXT("RT"),TEXT("LT"),TEXT("LB"),TEXT("RB"),TEXT("A"),TEXT("B"),TEXT("X"),TEXT("Y"),
        TEXT("LS"),TEXT("RS"),TEXT("D-left"),TEXT("D-right"),TEXT("D-up"),TEXT("D-down"),TEXT("LMB"),TEXT("RMB"),TEXT("Space"),TEXT("Shift"),
        TEXT("↑"),TEXT("←"),TEXT("↓"),TEXT("→")};
    for (int I=0;I<UE_ARRAY_COUNT(Buttons);++I) if(Buttons[I]==Key) return Labels[I];
    if(Key==EKeys::Gamepad_Special_Left) return TEXT("View/Back");
    if(Key==EKeys::Gamepad_Special_Right) return TEXT("Menu/Start");
    return Key.GetDisplayName().ToString();
}
}
