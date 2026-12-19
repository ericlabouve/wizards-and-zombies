// Chapter one uses canonical simulation events. HUD text and elapsed camera
// moves never delay input, summon enemies, or feed back into party checksums.
struct FTrailMemory {
    FString Heading,Caption;
    float Since=0,Length=0;
    int Beat=0;
    int Seal=-1;
    bool Outdoor=false;
    float Unlatched=0;
    void open(int gate,bool meadow,float time){
        Seal=gate;Outdoor=meadow;Unlatched=time;
    }
    float sealTime(int gate,bool meadow,float time)const{
        return gate==Seal&&meadow==Outdoor?time-Unlatched:2.f;
    }
    float Started=0;
    void card(float time,FString name,FString text,float span=3.1f){
        Heading=name;Caption=text;Since=time;Length=span;
    }
} QuestCard;
void TrailEvent(const Night::Event& e){
    if(PartyReplay||Menu||!G.adventure||InSky()||InDraw())return;
    const int index=e.slot;
    if(e.type==Night::MeadowCleared){
        const FString detail=index>=0&&index<3?
            FString::Printf(TEXT("+%d shards for %s"),int(e.size),UTF8_TO_TCHAR(Night::meadowArena.seals[index].name)):
            FString(TEXT("Enter the cave under the ruined arch."));
        QuestCard.card(Time,TEXT("The path is clear"),detail);
    }else if(e.type==Night::MeadowOpened&&index>=1&&index<=3){
        QuestCard.open(index-1,true,Time);
        QuestCard.card(Time,UTF8_TO_TCHAR(Night::meadowArena.seals[index-1].name),TEXT("The path is open."),2.35f);
    }else if(e.type==Night::DungeonEntered){
        QuestCard.card(Time,TEXT("The Flooded Vestibule"),TEXT("Find Aster before the drowned bell tolls."));
    }else if(e.type==Night::AdventureRoom&&index>0){
        QuestCard.open(index-1,false,Time);
        QuestCard.card(Time,AdventurePlace(),TEXT("The broken seal restores 35 health."));
    }else if(e.type==Night::AdventureClue){
        static constexpr const TCHAR* clues[]={
            TEXT("Aster’s lantern is still warm. Follow the lights west."),
            TEXT("Someone has relit the lamps in the order you taught him."),
            TEXT("The dead are wearing the silver knots of your old company."),
            TEXT("Beside each name in Aster’s ledger is a home address."),
            TEXT("The great bell is ringing below the Tribunal."),
            TEXT("Aster is waiting by the bell. Approach him to speak.")
        };
        QuestCard.card(Time,index==5?TEXT("A familiar figure"):TEXT("The trail continues"),
            clues[FMath::Clamp(index,0,5)],4.2f);
    }else if(e.type==Night::DuelStart){
        QuestCard.card(Time,index?TEXT("Aster, the Twice-Risen"):TEXT("The bellkeeper"),
            index?TEXT("Watch his mirror. Strike when it breaks."):TEXT("Break Aster’s hold on the dead."));
    }else if(e.type==Night::Offering){
        QuestCard.card(Time,index==6?TEXT("The ward of the Ossuary"):TEXT("The Astral Engine"),
            index==6?TEXT("Health restored. The party gains a shield."):TEXT("The party’s spells deal 50% more damage."));
    }
}
template<class Box,class Say,class Meter>
void TrailHUD(float w,Box& box,Say& say,Meter& meter)const{
    using C=FLinearColor;
    const float x=w*.5f;
    const C ink(.008f,.014f,.029f,.86f),amber(1,.74f,.32f),paper(.94f,.98f,1),jade(.27f,.93f,.78f),red(1,.27f,.14f);
    if(G.chapter==5&&G.dragon.state>=2&&G.dragon.state<=5){
        if(G.mirrorActive>0||G.mirrorWindup>0){
            const bool active=G.mirrorActive>0;
            const float remaining=active?G.mirrorActive:G.mirrorWindup;
            const float duration=active?(G.duelPhase==2?2.1f:1.65f):1.35f;
            const C tone=active?red:jade;
            box(x-218,87,436,36,ink);
            say(x,92,active?TEXT("Mirror active    ·    Dodge reflected spells"):TEXT("Mirror forming    ·    Hold your fire"),18,tone,true,415);
            meter(x-210,118,420,active?remaining/duration:1-remaining/duration,tone,4);
        }
        if(G.dragon.state==4){
            const TCHAR* tells[]={TEXT("Step out of the beam"),TEXT("Clear the ring"),TEXT("Aster is calling the dead")};
            box(x-162,128,324,32,ink);
            say(x,133,tells[FMath::Clamp(G.attackKind,0,2)],18,amber,true);
            return;
        }
        if(G.mirrorActive>0||G.mirrorWindup>0)return;
    }
    FString title,detail;
    float opacity=1;
    const float elapsed=Time-QuestCard.Since;
    if(elapsed>=0&&elapsed<QuestCard.Length){
        title=QuestCard.Heading;detail=QuestCard.Caption;
        opacity=FMath::SmoothStep(0.f,.20f,elapsed)*FMath::SmoothStep(0.f,.48f,QuestCard.Length-elapsed);
    }else if(G.meadowActive&&!G.meadowStarted&&!G.meadowStage){
        // The three planters replace tall boards that used to obscure the
        // first gate. Each teaches one action when approached from either side.
        int closest=-1;float nearest=2.15f;
        for(int player=0;player<(SharedRun()?2:1);player++)for(int j=0;j<3;j++){
            const float distance=(G.party[SharedRun()?player:Seat].p-Night::meadowSigns[j]).length();
            if(distance<nearest){closest=j;nearest=distance;}
        }
        if(closest==0){
            title=TEXT("Move and look");
            detail=TEXT("WASD / left stick to move     ·     Mouse / right stick to aim");
        }else if(closest==1){
            title=TEXT("Spellcasting");
            detail=KeyPair(EKeys::LeftMouseButton,EKeys::Gamepad_RightTrigger)+TEXT("   Cast      ·      ")+
                KeyPair(EKeys::E,EKeys::Gamepad_DPad_Right)+TEXT("   Cycle spells");
        }else if(closest==2){
            title=TEXT("On the trail");
            detail=KeyPair(EKeys::SpaceBar,EKeys::Gamepad_FaceButton_Bottom)+TEXT("   Jump      ·      ")+
                KeyPair(EKeys::F,EKeys::Gamepad_FaceButton_Left)+TEXT("   Open a seal");
        }else if(G.age<4.f){
            title=TEXT("Starling Meadow");detail=TEXT("Follow the kingfishers to the old road.");
            opacity=1-FMath::SmoothStep(3.5f,4.f,G.age);
        }
    }
    if(title.IsEmpty()||opacity<.02f)return;
    auto fade=[&](C hue){hue.A*=opacity;return hue;};
    const float y=G.dragon.state>=3?91:24;
    const float span=FMath::Min(608.f,w-676);
    box(x-span*.5f,y,span,67,fade(ink));
    box(x-46,y,92,2,fade(amber));
    say(x,y+8,title,20,fade(amber),true,span-30);
    say(x,y+35,detail,19,fade(paper),true,span-28);
}
