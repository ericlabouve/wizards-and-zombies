// The map shares its coordinate system with the native walls, lock mask,
// room seals and pathfinder. The short journal belongs to this viewer only.
struct FFootsteps {
    V Samples[112]{};
    int Next=0,Count=0,Zone=-1,Cycle=-1;
    void Track(const Sim& S,int Who){
        if(S.descending()||S.over||S.won||S.training)return;
        if(Zone!=(S.meadowActive?10:S.crossing.depth)||Cycle!=S.crossing.revolutions){
            Next=Count=0;
            Zone=S.meadowActive?10:S.crossing.depth;Cycle=S.crossing.revolutions;
        }
        constexpr int N=UE_ARRAY_COUNT(Samples);
        const auto Point=S.party[Who].p;
        if(Count&&(Point-Samples[(Next+N-1)%N]).length()<.88f)return;
        Samples[Next]=Point;Next=(Next+1)%N;Count=FMath::Min(Count+1,N);
    }
} StepsTaken;
template<class TRect,class TFrame,class TText>
void DrawChart(UCanvas* Canvas,float L,float Top,float K,TRect& Rect,TFrame& Frame,TText& Text){
    using C=FLinearColor;
    const auto& Map=G.arena();
    const C Paper(1,.91f,.69f),Gilt(1,.65f,.2f),Sea(.23f,1,.88f),Steel(.39f,.64f,.72f),Ink(.002f,.009f,.018f,.96f);
    const C Water[]={C(.012,.056,.088),C(.009,.081,.082),C(.065,.032,.069),C(.048,.064,.11)};
    const float X=L+278,Y=Top+278;
    Rect(L,Top,556,556,Ink);
    Frame(L,Top,556,556,C(.63f,.43f,.2f,.72f),1.4f);
    Rect(X-233,Y-231,466,462,Water[FMath::Clamp(G.crossing.depth,0,3)]);
    Frame(X-234,Y-232,468,464,Steel);
    float unit=9.86f;
    if(G.map!=4)for(int i=0;i<Map.count;++i){
        const auto& b=Map.walls[i];
        unit=FMath::Min(unit,230.f/FMath::Max(1.f,FMath::Max(FMath::Abs(b.x)+b.w*.5f,FMath::Abs(b.z)+b.d*.5f)));
    }
    auto At=[&](V P){return FVector2D(X+P.x*unit,Y+P.z*unit);};
    auto Stroke=[&](FVector2D A,FVector2D B,C Hue,float Width=1.f){
        FCanvasLineItem Item(A*K,B*K);
        Item.SetColor(Hue);Item.LineThickness=FMath::Max(1.f,K*Width);Canvas->DrawItem(Item);
    };
    auto Ring=[&](FVector2D P,float R,C Hue,float Width=1.f){
        int Segments=R>40?48:12;
        FVector2D Prev=P+FVector2D(R,0);
        for(int I=1;I<=Segments;I++){
            const float Rad=2.f*PI*I/Segments;
            const auto Next=P+FVector2D(R*FMath::Cos(Rad),R*FMath::Sin(Rad));
            Stroke(Prev,Next,Hue,Width);Prev=Next;
        }
    };
    const C Etch(.12f,.32f,.38f,.29f);
    for(int I=0;I<12;I++){
        const float Rad=PI*I/12;
        const FVector2D Axis(FMath::Cos(Rad)*228,FMath::Sin(Rad)*228);
        Stroke({X-Axis.X,Y-Axis.Y},{X+Axis.X,Y+Axis.Y},Etch);
    }
    for(float Size:{56.f,112.f,168.f,224.f})Ring({X,Y},Size,Etch);
    for(int I=0;I<Map.count;I++){
        const auto& Wall=Map.walls[I];
        const auto P=At({Wall.x,Wall.z});
        const float W=Wall.w*unit,H=Wall.d*unit;
        Rect(P.X-W*.5f,P.Y-H*.5f,W,H,Ink);
        Frame(P.X-W*.5f,P.Y-H*.5f,W,H,C(.17f,.32f,.39f));
    }
    constexpr int N=UE_ARRAY_COUNT(StepsTaken.Samples);
    for(int I=1;I<StepsTaken.Count;I++){
        const int J=(StepsTaken.Next+N-StepsTaken.Count+I)%N;
        const auto A=StepsTaken.Samples[(J+N-1)%N],B=StepsTaken.Samples[J];
        if((A-B).length()<3.f)Stroke(At(A),At(B),C(.43f,.83f,1,.62f),2);
    }
    if(Trail.StoryRoute(G)||(Trail.Gate>=0&&Trail.Gate<Map.roomCount&&G.destination(Trail.Gate,0)==Trail.Gate&&Trail.Count>1)){
        for(int I=1;I<Trail.Count;++I)Stroke(At(Trail.Point[I-1]),At(Trail.Point[I]),Gilt,3);
        Ring(At(Trail.End),14,Gilt,2);
    }
    const TCHAR* Zone[]={TEXT("SALT WAKE"),TEXT("INVERTED SEA"),TEXT("DEAD ENGINE"),TEXT("ASTRA’S WORLD")};
    Text(L+21,Top+23,G.map==4?Zone[FMath::Clamp(G.crossing.depth,0,3)]:RealmName(G.map),19,Paper,true,false,220);
    Text(X,Top+23,TEXT("N"),20,Gilt,true,true);
    int Found=0;
    for(int I=0;I<7;++I)if(G.nacre.mask&(1<<I))++Found;
    if(G.map==4)Text(L+438,Top+23,FString::Printf(TEXT("%d / 7   PEARLS"),Found),18,Sea,false,true);
    Text(L+22,Y,TEXT("W"),16,Gilt,true,true);
    Text(L+534,Y,TEXT("E"),16,Gilt,true,true);
    constexpr V Labels[]={{0,-2},{-16.3f,-2.9f},{17.3f,9.8f},{-16.6f,-18.7f},{16.2f,-18.5f},{0,17},{0,-18.9f}};
    if(G.map!=4){
        Text(L+438,Top+23,FString::Printf(TEXT("%d SHARDS"),G.player(Seat).mana),18,Sea,false,true);
        for(int I=0;I<Map.roomCount;++I){
            const auto& B=Map.regions[I];
            const auto P=At({B.x,B.z});
            float W=FMath::Clamp(B.w*unit-6.f,59.f,125.f);
            Rect(P.X-W/2,P.Y-10,W,20,Ink);
            Text(P.X,P.Y,UTF8_TO_TCHAR(Map.seals[I].name),15,(G.opened&(1<<I))?Paper:Steel,false,true,W-4);
        }
    }else for(int I=0;I<7;++I){
        const bool Open=I==0||(G.opened&(1<<(I-1)));
        const auto P=At(Labels[I]);
        const auto Dial=At(Sim::Resonators[I]);
        Ring(Dial,7,(G.nacre.mask&(1<<I))?Sea:Steel,1.5f);
        if(G.nacre.mask&(1<<I))Rect(Dial.X-3,Dial.Y-3,6,6,Sea);
        const float W=I==2?101:115;
        Rect(P.X-W/2,P.Y-10,W,20,Ink);
        Text(P.X,P.Y,I?UTF8_TO_TCHAR(Map.seals[I-1].name):TEXT("Arrival Court"),17,Open?Paper:Steel,false,true,W-5);
    }
    for(int I=0;I<Map.roomCount;I++)for(int H=0;H<Map.seals[I].count;H++){
        const int Locked=G.destination(I,H);
        if(Locked<0)continue;
        const auto& Hole=Map.seals[I].holes[H];
        const auto P=At({Hole.x,Hole.z});
        const FVector2D Axis=Hole.vertical?FVector2D(0,Hole.w*.5f*unit):FVector2D(Hole.w*.5f*unit,0);
        Stroke(P-Axis,P+Axis,Gilt,3);
        Rect(P.X-11,P.Y-10,22,20,Ink);
        Text(P.X,P.Y,FString::FromInt(Map.seals[Locked].cost),18,Gilt,false,true);
    }
    if(!(G.blessings&1)){
        const auto P=At(Map.altar);Rect(P.X-7,P.Y-2,14,4,Sea);Rect(P.X-2,P.Y-7,4,14,Sea);
    }
    if(!(G.blessings&2))Ring(At(Map.relic),6,Gilt,3);
    const auto Cache=At(Map.chest);
    Frame(Cache.X-7,Cache.Y-6,14,12,Gilt,2);Rect(Cache.X-7,Cache.Y-2,14,2,Gilt);
    if(G.passageReady())Text(X,Y+211,TEXT("Star Passage"),16,Sea,false,true);
    if(G.dragon.hp>0&&!G.won&&(!G.adventure||G.chapter==5)){
        const C Fire(1,.27f,.15f);
        Ring(At(G.dragon.p),10,Fire,3);
        if(G.twinsApart())Ring(At(G.court.twin),10,Fire,3);
    }
    for(int I=G.partySize()-1;I>=0;--I){
        const auto& A=G.party[I];const auto P=At(A.p);
        const C Hue=A.hp<=0?Steel:I==Seat?C::White:Sea;
        Ring(P,7,Ink,4);Ring(P,6,Hue,3);
        const FVector2D Dir(A.dir.x,A.dir.z);
        Stroke(P,P+Dir*14,Hue,I==Seat?4:2);
    }
    const TCHAR* KeyText[]={TEXT("You"),TEXT("Allies"),TEXT("Guardian"),TEXT("Passage"),TEXT("Footsteps")};
    const C KeyColor[]={C::White,Sea,C(1,.27f,.15f),Gilt,C(.43f,.83f,1)};
    for(int I=0;I<5;I++){
        const float Left=L+38+I*99;
        Rect(Left,Top+529,8,8,KeyColor[I]);
        Text(Left+14,Top+533,KeyText[I],17,Paper,false,false,79);
    }
}
enum { Again=510,Reselect,HomeAfterRun,SoulChoice };
bool FinishAction(int Id){
    if(Menu||InGamePanel||(!G.over&&!G.won))return false;
    if(Id>SoulChoice&&Id<=SoulChoice+3){
        const int host=Id-SoulChoice;
        if(G.canTakeBody(host)&&Soul.Host<0){
            Soul.Host=host;Soul.Elapsed=0;
            ResetButtons();Buttons.Reset();Acc=0;
            SoundStage.Cue(TEXT("srift"),.46f);
        }
        return true;
    }
    Test=0;
    if(!G.online&&(Id==Again||Id==Reselect)){
        const bool ChangeHero=Id==Reselect;
        const bool story=G.adventure;
        if(ChangeHero){ReturnHome();Activate(story?Adventure:Endless);}
        else {Picked=true;Go(Screen::Home,story?Adventure:Endless);Start();}
    }else ReturnHome();
    return true;
}
template<class TRect,class TFrame,class TText,class TButton,class TWizardCard>
void DrawFinished(UCanvas* Canvas,float W,float H,float K,TRect& Rect,TFrame& Frame,TText& Text,TButton& Button,TWizardCard& WizardCard){
    using C=FLinearColor;
    // Noninteractive fixtures bypass OpenFront and start directly in the
    // arena. Give them the same typefaces as a run started from the menu.
    if(!Cinzel.IsValid()||!Barlow.IsValid())LoadGallery();
    const float L=W*.5f-561,T=H*.5f-278,M=L+269;
    const C Gilt(1,.7f,.3f),Ice(.54f,.88f,1);
    Rect(0,0,W,H,C(.003f,.009f,.015f,.54f));
    Rect(L,T,538,556,C(.002f,.008f,.016f,.95f));Frame(L,T,538,556,Gilt);
    int survivors[3],count=0;
    for(int i=1;i<G.partySize();++i)if(G.canTakeBody(i))survivors[count++]=i;
    Text(M,T+(count?35:51),FString(TEXT("N I G H T W A R D      /      "))+RealmName(G.map),18,Gilt,false,true,460);
    Text(M,T+(count?86:119),count?TEXT("Transfer your soul"):G.map==4?(G.won?TEXT("One minute past noon"):TEXT("The tide took you")):G.won?TEXT("Beyond the veil"):TEXT("Your vigil ends"),40,C::White,true,true,470);
    Rect(L+46,T+(count?124:166),446,1,Gilt);
    const int Bosses=G.crossing.revolutions*6+G.dragonsSlain();
    Text(M,T+(count?152:210),G.adventure?FString::Printf(TEXT("Chapter %d    ·    %d slain"),RunChapter,G.kills):FString::Printf(TEXT("Wave %02d    ·    %d slain    ·    %d guardians"),G.wave,G.kills,Bosses),23,Ice,false,true);
    Text(M,T+(count?184:248),FString::Printf(TEXT("%s     /     Level %d     /     %d shards"),UTF8_TO_TCHAR(Night::roster[G.party[Seat].type].name),G.player(Seat).characterLevel,G.player(Seat).mana),21,C::White,false,true);
    if(count){
        if((Selected<Again||Selected>HomeAfterRun)&&!G.canTakeBody(Selected-SoulChoice))
            Selected=SoulChoice+G.soulHost();
        Text(M,T+229,TEXT("Choose a wizard to continue with your progress"),20,Gilt,false,true,462);
        // Bind by party slot, never by visible index. The middle ally may
        // have fallen and previous transfers can reorder the CPU slots.
        const float width=(446.f-12*(count-1))/count;
        for(int i=0;i<count;++i){
            const int host=survivors[i],id=SoulChoice+host;
            const auto& body=G.party[host];
            WizardCard(id,body.type,L+46+i*(width+12),T+254,width,false,Selected==id,
                       FMath::Clamp(body.hp/body.maxHp,0.f,1.f));
        }
        Button(Again,L+46,T+409,216,52,TEXT("Restart"));
        Button(Reselect,L+276,T+409,216,52,TEXT("New run setup"));
        Button(HomeAfterRun,L+46,T+474,446,50,TEXT("Main menu"));
        DrawChart(Canvas,L+566,T,K,Rect,Frame,Text);
        return;
    }
    if(G.adventure&&G.won&&(ClearedChapters&(1<<(RunChapter-1)))&&!QA())
        Text(M,T+282,TEXT("Chapter complete   ·   Progress saved"),16,Ice,false,true,446);
    if(G.online||Selected<Again||Selected>HomeAfterRun)Selected=G.online?HomeAfterRun:Again;
    if(!G.online){
        Button(Again,L+46,T+308,446,66,G.won?TEXT("Play again"):TEXT("Try again"),true);
        Button(Reselect,L+46,T+392,446,55,TEXT("Change wizard"));
    }
    Button(HomeAfterRun,L+46,T+461,446,55,TEXT("Main menu"),G.online);
    DrawChart(Canvas,L+566,T,K,Rect,Frame,Text);
}

FString ChapterTask()const{
    if(InSky()){
        using S=Night::Stormflight;
        switch(Sky.stage){
        case S::Race:return FString::Printf(TEXT("Close the gap    ·    %d m    ·    %d s left"),FMath::CeilToInt(Sky.gap),FMath::CeilToInt(S::ChaseSeconds-Sky.time));
        case S::Aster:return TEXT("Defeat Aster in the air");
        case S::Summon:case S::Dragon:return TEXT("Bring down the storm dragon");
        case S::Lost:case S::Defeat:return TEXT("Aster slipped away");
        case S::Crash:case S::Victory:return TEXT("Follow Aster to the crash site");
        default:return TEXT("Mount a white unicorn and give chase");
        }
    }
    if(InDraw()){
        using D=FLastDraw;
        if(RunChapter==4||Bout.stage>=D::Escape)return TEXT("Follow Aster beyond the veil");
        if(Bout.stage>=D::BoxingReady)return FString::Printf(TEXT("First to %d     ·     Party %d     /     Aster %d"),D::Goal,Bout.punches,Bout.theirs);
        if(Bout.stage>=D::DuelReady)return TEXT("Defeat Aster and his shadows");
        if(Bout.stage==D::Tunnel||Bout.stage==D::Inhale)return TEXT("Stay in the smoke tunnel for 16 seconds");
        if(Bout.stage==D::Puffs)return TEXT("Outpace Aster in ten seconds");
        if(Bout.stage==D::Hold)return TEXT("Release just after Aster");
        return TEXT("Accept Aster’s wager");
    }
    return AdventurePlace()+TEXT("    /    ")+AdventureTask();
}

template<class TRect,class TFrame,class TText>
void DrawChapterChart(float l,float t,TRect& rect,TFrame& frame,TText& text)const{
    using C=FLinearColor;
    const C gold(.99,.68,.29),ice(.42,.87,1),paper(.9,.93,1),dim(.54,.63,.72);
    rect(l,t,556,556,C(.002,.008,.016,.95));
    frame(l,t,556,556,C(.63,.43,.2,.72),1.4f);
    text(l+42,t+42,TEXT("A D V E N T U R E     /     JOURNEY"),18,gold);
    for(int i=1;i<=4;i++){
        const bool now=i==RunChapter;
        const float y=t+64+i*82;
        if(i<4)rect(l+64,y,2,82,C(.27,.31,.35));
        if(now)rect(l+26,y-35,504,70,C(.036,.098,.147,.86));
        rect(l+57,y-8,16,16,now?gold:dim);
        text(l+96,y-11,AdventureTitle(i),26,now?gold:paper,true,false,400);
        text(l+96,y+17,now?TEXT("Under way"):(ClearedChapters&(1<<(i-1)))?TEXT("Completed"):TEXT("Unfinished"),17,now?ice:dim);
    }
    rect(l+38,t+440,480,1,C(.65,.48,.2,.62));
    const TCHAR* hint=InSky()?TEXT("Steer into turns. Spells slow Aster down."):
        RunChapter==4?TEXT("Keep the trail in sight."):TEXT("Watch Aster for the cue to release.");
    text(l+40,t+492,hint,20,ice,false,false,475);
}
