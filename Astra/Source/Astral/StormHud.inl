// All overlays are derived from the latest authoritative step. The cursor
// follows a living rider during spectating without borrowing their controls.
FString SkyKeys(int who,const FKey keyboard,const FKey pad)const{
    if(!SharedRun())return KeyPair(keyboard,pad);
    return ShortKey(LocalMouse(who)?GameplayKey(keyboard):PadBinding(who,pad));
}
FString SkySteer()const{
    return ShortKey(GameplayKey(EKeys::W))+ShortKey(GameplayKey(EKeys::A))+
        ShortKey(GameplayKey(EKeys::S))+ShortKey(GameplayKey(EKeys::D));
}
FString SkySelect(int who)const{
    const auto keyboard=ShortKey(GameplayKey(Trackpad?EKeys::T:EKeys::Q))+TEXT(" ")+ShortKey(GameplayKey(Trackpad?EKeys::R:EKeys::E));
    const int profile=SharedRun()?who:0;
    const auto pad=ShortKey(PadBinding(profile,EKeys::Gamepad_DPad_Left))+TEXT(" ")+ShortKey(PadBinding(profile,EKeys::Gamepad_DPad_Right));
    if(SharedRun())return LocalMouse(who)?keyboard:pad;
    return keyboard+TEXT(" / ")+pad;
}
const TCHAR* SkyEvade(const FSharedFlight::Alert& risk)const{
    using A=FSharedFlight::Alert;
    switch(risk.advice){
        case A::Left:return TEXT("Fly left");
        case A::Right:return TEXT("Fly right");
        case A::Climb:return TEXT("Climb");
        case A::Dive:return TEXT("Dive");
        case A::Guard:return TEXT("Defend");
        case A::Avoid:return TEXT("Dodge");
        default:return TEXT("");
    }
}
FString SkyGuard(const FFlight::Rider& p)const{
    if(p.shield>0)return FString::Printf(TEXT("+%d ward"),FMath::CeilToInt(p.shield));
    if(p.guard>0)return TEXT("Guard");
    return FString();
}
template<class TBox,class TSay,class TMeter>
void SkySpellCard(int who,int j,float x,float y,float column,FLinearColor accent,TBox& box,TSay& say,TMeter& meter){
    const auto& p=Sky.players[who];
    const int slot=j==2?p.equipped:j;
    const auto& spell=p.spell(slot);
    const bool seeds=p.sentry.active&&slot==p.sentry.slot;
    const float fraction=seeds?float(p.sentry.ammo)/Night::SentryCapacity:
        1.f-p.cooldown[slot]/FMath::Max(.01f,spell.cooldown);
    if(p.cast>0&&p.lastSlot==slot)box(x-column*.5f,y-4,column,49,FLinearColor(accent.R,accent.G,accent.B,.21f));
    const bool ready=p.mana>=Night::spellManaCost(slot)||seeds;
    const auto tint=ready?accent:FLinearColor(1,.31f,.13f);
    meter(x-column*.5f,y-5,column,fraction,tint,2);
    say(x,y+1,UTF8_TO_TCHAR(spell.name),17,FLinearColor(.95f,.96f,1),true,column-3);
    FString key;
    if(seeds)key=FString::Printf(TEXT("%d seeds"),p.sentry.ammo);
    else if(p.cooldown[slot]>.05f)key=FString::Printf(TEXT("%.1fs"),p.cooldown[slot]);
    else if(!ready)key=FString::Printf(TEXT("Need %d MP"),int(Night::spellManaCost(slot)));
    else if(j==0)key=SkyKeys(who,EKeys::LeftMouseButton,EKeys::Gamepad_RightTrigger);
    else if(j==1)key=SkyKeys(who,Trackpad?EKeys::Q:EKeys::RightMouseButton,EKeys::Gamepad_LeftShoulder);
    else key=SkyKeys(who,Trackpad?EKeys::E:EKeys::MiddleMouseButton,EKeys::Gamepad_RightShoulder);
    say(x,y+27,key,15,tint,true,column-3);
}
template<class TBox,class TSay,class TMeter>
void SkyPursuitCard(float m,TBox& box,TSay& say,TMeter& meter){
    using C=FLinearColor;
    const C gold(1,.68f,.31f),ice(.31f,.86f,1),paper(.92f,.96f,1),ink(.006f,.013f,.029f,.86f),rose(1,.22f,.13f);
    box(m-234,24,468,83,ink);box(m-234,24,468,2,gold);
    if(Sky.stage==FFlight::Race){
        const int sec=FMath::Max(0,FMath::CeilToInt(FFlight::ChaseSeconds-Sky.time));
        const float score=FMath::Clamp(1-Sky.gap/FFlight::StartingGap,0.f,1.f);
        const int gain=FMath::RoundToInt(FSharedFlight::gain(Sky));
        say(m-216,32,TEXT("Catch Aster"),22,gold);
        say(m,32,FString::Printf(TEXT("%d m gap"),FMath::CeilToInt(Sky.gap)),22,paper,true);
        say(m+173,32,FString::Printf(TEXT("%d:%02d"),sec/60,sec%60),22,sec<30?rose:paper,true);
        meter(m-215,61,430,score,Sky.target.slow>0?ice:gold,5);
        box(m-218+430*score,58,6,11,paper);
        const auto arrow=gain>0?TEXT("Closing"):TEXT("Losing");
        say(m-215,76,gain?FString::Printf(TEXT("%s  %d m/s"),arrow,FMath::Abs(gain)):FString(TEXT("Matching speed")),16,gain<0?rose:ice,false,144);
        say(m+90,76,Sky.target.slow>0?FString::Printf(TEXT("Aster slowed   %.1fs"),Sky.target.slow):FString(TEXT("Cast at Aster to slow him")),16,paper,true,239);
    }else{
        say(m,30,Sky.stage==FFlight::Aster?TEXT("Aster, the Unbound"):TEXT("Vyr, the Storm Drake"),22,gold,true);
        meter(m-215,60,430,Sky.target.hp/Sky.target.maxHp,rose);
        say(m,75,FString::Printf(TEXT("%d / %d HP"),FMath::CeilToInt(Sky.target.hp),FMath::CeilToInt(Sky.target.maxHp)),17,paper,true);
    }
    const float corner=FMath::Abs(Sky.turn);
    if(corner>.18f){
        box(m-81,112,162,29,ink);
        say(m,117,Sky.turn<0?(corner>.55f?TEXT("‹‹  Sharp left"):TEXT("‹  Bank left")):
            (corner>.55f?TEXT("Sharp right  ››"):TEXT("Bank right  ›")),17,corner>.55f?gold:paper,true);
    }
}

FString SkyName(int i)const{
    const auto& p=Sky.players[i];
    if(G.online&&!PartyNames[i].IsEmpty())return PartyNames[i];
    return FString(UTF8_TO_TCHAR(Night::roster[p.wizard].name));
}
