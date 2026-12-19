FString SpeechKey,Memory;
TSet<FString> Heard;
float Until=0;
void Story(){
    SpeechKey.Reset();
    if(G.map!=4||Menu||G.won||G.over){Heard.Reset();Until=0;return;}
    const auto& c=G.crossing;
    int phase=G.dragon.state;
    if(G.descending()){
        static constexpr const TCHAR* Zone[]={TEXT(""),TEXT("sea"),TEXT("engine"),TEXT("salt")};
        static constexpr const TCHAR* Wind[]={TEXT("winding"),TEXT("recall"),TEXT("breath"),TEXT("bone"),TEXT("twins"),TEXT("maker"),TEXT("keys"),TEXT("hour"),TEXT("return")};
        if(Reversal())SpeechKey=Wind[FMath::Clamp(int(Transit()*10),0,8)];
        else if(c.destination==Sim::Heal)SpeechKey=c.left>9?TEXT("spring"):c.left>5?TEXT("woods"):TEXT("home");
        else {
            const int shot=PassageShot();
            SpeechKey=Zone[c.destination];
            if(shot)SpeechKey+=FString::FromInt(shot+1);
        }
    }else if(!G.whaleScene()&&(phase==2||phase==7||phase==9)){
        SpeechKey=FString::FromInt(G.dragon.round)+(phase==2?TEXT("in"):TEXT("out"));
    }
    if(Cinema()){Until=0;return;}
    if(Time<Until){SpeechKey=Memory;return;}
    if(phase==4||phase==5||Test>1)return;
    FString key;
    if(!c.revolutions&&c.depth==0&&G.age>=3&&G.age<14)key=G.age<8?TEXT("beach"):TEXT("bells");
    else if(c.revolutions&&G.wave==c.returnWave)key=TEXT("echo");
    else if(G.newt.slot)key=TEXT("glass");
    else if(c.depth==3&&G.wave==c.landingWave+2&&G.dragon.round==5)key=TEXT("pilgrim");
    else if(G.ink.slot)key=TEXT("ink");
    if(!key.IsEmpty()&&!Heard.Contains(key)){
        SpeechKey=Memory=key;Heard.Add(key);Until=Time+4.5f;
    }
}
int DialSerial=-1;
float DialAt=-100.f;
#include "CouchHud.inl"
void Draw(UCanvas* canvas){
    using C=FLinearColor;
    const C gold(1,.68f,.31f),ice(.31f,.86f,1),paper(.92f,.96f,1),ink(.006f,.013f,.029f,.86f),rose(1,.22f,.13f);
    const float scale=FMath::Min(canvas->SizeX/1320.f,canvas->SizeY/800.f);
    if(scale<=0)return;
    const float w=canvas->SizeX/scale,h=canvas->SizeY/scale,m=w/2;
    auto box=[&](float x,float y,float width,float height,C color){
        FCanvasTileItem item(FVector2D(x*scale,y*scale),FVector2D(width*scale,height*scale),color);
        item.BlendMode=SE_BLEND_Translucent;canvas->DrawItem(item);
    };
    auto say=[&](float x,float y,const FString& s,float sz,C color,bool center=false,float lim=9999){
        auto* font=GEngine->GetLargeFont();
        struct FLabel : FCanvasTextItem {using FCanvasTextItem::FCanvasTextItem;using FCanvasTextItem::GetTextSize;};
        FLabel item(FVector2D(x*scale,y*scale),FText::FromString(s),font,color);
        // UE 5.7 canvas consults the UFont even when Slate overrides are present.
        if(font->FontCacheType==EFontCacheType::Runtime){
            FSlateFontInfo info=font->GetLegacySlateFontInfo();
            info.Size=FMath::RoundToInt(FMath::Max(9.f,sz*scale*.65f));
            item.SlateFontInfo=info;
        }
        auto bounds=item.GetTextSize(1);
        float k=scale*FMath::Min(sz/FMath::Max(1.f,float(bounds.Y)),lim/FMath::Max(1.f,float(bounds.X)));
        item.Scale=FVector2D(k,k);item.bCentreX=center;item.EnableShadow(C(0,0,0,.76f));canvas->DrawItem(item);
    };
    auto meter=[&](float x,float y,float length,float frac,C color,float thick=6.f){
        box(x,y,length,thick,ink);box(x,y,length*FMath::Clamp(frac,0.f,1.f),thick,color);
    };
    const auto& a=G.party[Seat];const auto& p=G.player(Seat);
    auto fmt=[](const char* s){return FString(UTF8_TO_TCHAR(s));};
    if(Test==94){
        static constexpr const TCHAR* kind[]={TEXT("Walker    /    Rake + backhand"),TEXT("Runner    /    Hook + cross"),TEXT("Brute    /    Slam + sweep")};
        box(34,h-95,385,53,ink);box(34,h-95,3,53,gold);
        say(54,h-81,kind[G.dead[0].type],23,paper);
        return;
    }
    if(PortraitStudy.Active)return;
    if(Test==92){
        if(GroomReview)return;
        static constexpr const TCHAR* Modes[]={TEXT("Walk"),TEXT("Run"),TEXT("Glide"),TEXT("Land")};
        box(34,h-109,292,68,ink);box(34,h-109,3,68,gold);
        say(54,h-90,fmt(Night::roster[Hero].name)+TEXT("    /    ")+(TurnReview?TEXT("Turn"):Modes[TravelMode]),29,paper);
        return;
    }
    if(Soul.Host>0){
        box(0,0,w,42,ink);box(0,h-62,w,62,ink);
        say(m,h-45,FString(TEXT("Soulbound to "))+UTF8_TO_TCHAR(Night::roster[G.party[Soul.Host].type].name),24,gold,true);
        return;
    }
    DrawInk(canvas);
    if(Menu||InGamePanel||G.over||G.won){DrawFront(canvas,w,h,scale);return;}
    if(InSky()||InDraw()){
        if(InSky())SkyHUD(w,h,box,say,meter);
        else DrawBoutHUD(w,h,box,say,meter);
        if(ArrivalFrom&&Time<3.4f&&(ClearedChapters&(1<<(ArrivalFrom-1)))){
            const float opacity=1.f-FMath::SmoothStep(2.7f,3.4f,Time);
            const C tone(.68f,.87f,1.f,opacity);
            box(24,72,275,36,C(.004f,.012f,.027f,.72f*opacity));
            say(38,80,FString::Printf(TEXT("Chapter %d complete  ·  %s"),ArrivalFrom,
                QA()?TEXT("Continue"):TEXT("Progress saved")),17,tone,false,247);
        }
        return;
    }
    if(WheelOpen&&!Cinema()){DrawWheel(canvas,w,h,scale,box,say);return;}
    if(!Cinema()&&p.executeLeft>0&&!First&&ExecutionView&&!ReduceMotion){
        const float pad=FMath::Min(1.f,FMath::Min(p.executeLeft,1.15f-p.executeLeft)*7);
        box(0,0,w,pad*34,ink);box(0,h-pad*34,w,pad*34,ink);
        return;
    }
    if(Cinema()){box(0,0,w,54,ink);box(0,h-97,w,97,ink);}
    if(!Cinema()){
        RiseLabels(w,h,scale,box,say);
        // Project at the moving head, including climbs, uneven ground and brute scale.
        auto vitality=[&](FVector top,float fraction,bool strong,bool hit,float posture=0.f,float stagger=0.f){
            FVector2D pixel;
            if(!PC->ProjectWorldLocationToScreen(top*100.,pixel,true))return;
            float x=pixel.X/scale,y=pixel.Y/scale;
            if(y<8||y>h-12||x<12||x>w-12)return;
            const float distance=FVector::Distance(Lens->GetActorLocation()*.01,top);
            const float span=FMath::Clamp(620.f/FMath::Max(distance,1.f),27.f,69.f)*(strong?1.34f:1.f);
            const float thick=strong?5:3;
            const float left=x-span*.5f;
            box(left-1.5f,y-1.5f,span+3,thick+3,C(.006,.003,.011,.89f));
            box(left,y,span,thick,C(.18,.038,.04,.85));
            box(left,y,span*FMath::Clamp(fraction,0.f,1.f),thick,hit&&!ReduceFlashes?paper:strong?gold:rose);
            if(stagger>0||posture>.001f){
                meter(left,y+thick+2,span,stagger>0?stagger/2.6f:posture,stagger>0?ice:gold,3);
                if(stagger>0&&distance<9.f)say(x,y-21,TEXT("Staggered"),16,ice,true,98);
            }
        };
        const auto& boss=G.dragon;
        if(G.map==2)for(int i=0;i<4;i++){
            const auto& tree=G.trees[i];
            if(tree.hp>0&&tree.hostile&&G.clear(a.p,tree.p))
                vitality(SurvivalKeeperContact(i)+FVector(0,0,i==3?3.5:1.42),tree.hp/FMath::Max(tree.maxHp,1.f),true,tree.hurt>0);
        }
        if(G.adventure&&boss.state>=2&&boss.state<=5&&boss.maxHp>0&&G.clear(a.p,boss.p))
            vitality(Crown[0],boss.hp/boss.maxHp,true,boss.hurt>0);
        if(G.map==4&&boss.state>=3&&boss.state<=6&&boss.round>=1&&boss.round<=6&&boss.maxHp>0){
            const float single=boss.maxHp*.5f;
            if(G.clear(a.p,boss.p))vitality(Crown[boss.round==4&&G.court.moonOnly?7:boss.round],
                boss.round==4?(boss.hp-(G.court.moonOnly?0.f:G.court.moonHp))/single:boss.hp/boss.maxHp,true,boss.hurt>0);
            if(boss.round==4&&G.twinsApart()&&G.clear(a.p,G.court.twin))
                vitality(Crown[7],G.court.moonHp/single,true,boss.hurt>0);
        }
        for(int i=0;i<Night::MaxDead;++i){
            const auto& enemy=G.dead[i];
            if(enemy.hp<=0||enemy.maxHp<=0||!G.visibleEnemy(a.p,enemy))continue;
            if(enemy.mind.victim==Seat&&enemy.mind.swipeLeft>0){
                FVector2D px;
                if(PC->ProjectWorldLocationToScreen(EnemyCrown[i]*100.,px,true)){
                    const float x=px.X/scale,y=px.Y/scale-42.f;
                    const float gap=enemy.mind.swipeLeft/Sim::swipeWindup(enemy);
                    const C col=enemy.mind.swipeLeft<=.25f?gold:paper;
                    box(x-3,y-2,6,23,ink);box(x-2,y,4,12,col);box(x-2,y+16,4,4,col);
                    for(float dir:{-1.f,1.f})box(x-2+dir*(9+18*gap),y+4,4,12,col);
                }
            }
            if(G.newt.slot==i+1){
                if(G.newt.phase>=Sim::Breach&&G.newt.phase<Sim::Shatter)
                    vitality(Crown[9],G.newt.life/FMath::Max(1.f,G.newt.capacity),true,enemy.hurt>0);
            }else{
                const bool crab=G.ink.slot==i+1;
                vitality(crab?Crown[8]:EnemyCrown[i],
                         enemy.hp/enemy.maxHp,crab||enemy.type==2,enemy.hurt>0,enemy.posture,enemy.staggerLeft);
            }
        }
    }
    if(G.adventure&&G.dialogue){
        const bool reply=G.dialogue==2||G.dialogue==5;
        say(m,18,TEXT("THE PALE TRIBUNAL"),18,gold,true);
        say(m,h-84,reply?UTF8_TO_TCHAR(Night::roster[G.party[0].type].name):TEXT("Aster"),18,gold,true);
        say(m,h-55,AsterLine(G.dialogue),22,paper,true,w-300);
        say(w-146,h-41,KeyPair(EKeys::Enter,EKeys::Gamepad_FaceButton_Bottom)+TEXT("   Next"),16,ice,false,130);
        return;
    }
    if(G.map<3&&SurvivalBossMovie()){
        say(m,17,RealmName(G.map),18,gold,true);
        const TCHAR* scene=G.forestMovie()?(G.grovePhase==Sim::Sapling?TEXT("A seed takes root in Briar Hollow"):TEXT("The Cursed Ent awakens")):
            G.dragon.state==11?TEXT("The mountain trembles"):RealmEnemy();
        say(m,h-62,scene,25,paper,true);
        return;
    }
    if(!SpeechKey.IsEmpty()){
        struct FSpeech {const TCHAR *Id,*Who,*Line,*Second;};
        static const FSpeech lines[]={
#include "Lines.inl"
        };
        float y=Cinema()?h-80:h-202;
        for(const auto& line:lines)if(SpeechKey==line.Id){
            if(!Cinema())box(m-363,y-6,726,65,ink);
            say(m,y,line.Who,17,gold,true);
            say(m,y+23,G.crossing.revolutions?line.Second:line.Line,23,paper,true,693);break;
        }
    }
    if(Cinema()){
        if(Passage()){
            const TCHAR* where[]={TEXT(""),TEXT("THE BELL ROPE    /    THE INVERTED SEA"),TEXT("THE RISING TIDE    /    THE DEAD ENGINE"),TEXT("THE FALL    /    ASTRA'S WORLD")};
            say(m,17,where[G.crossing.destination],18,gold,true);
            const float t=Transit();
            const float seam=G.crossing.destination==2?FMath::Abs(t-1.f/3.f):1.f;
            const float alpha=FMath::Max(1.f-Ramp(0,.055f,FMath::Min(t,1-t)),1.f-Ramp(0,.033f,seam));
            if(alpha>0)box(0,54,w,h-151,seam<.04f&&!ReduceFlashes?
                C(.24,.57,.68,alpha*.64f):C(.01,.034,.059,alpha));
        }
        if(G.courtScene()&&!G.descending()&&G.dragon.state==2){
            const TCHAR* title[]={TEXT(""),TEXT("THE BELL PRIOR"),TEXT("SIROCCO    ·    BREATH THIEF"),TEXT("ASTERION    ·    ANCHOR OF THE SEA"),TEXT("DAWN    /    DUSK"),TEXT("THE LAST ASTRONOMER"),TEXT("THE LAST HOUR")};
            say(m,17,title[G.dragon.round],18,gold,true);
        }
        if(G.whaleScene())say(m,h-65,TEXT("Nacre     /     Find seven pearls to open the southern skyway"),24,gold,true);
        return;
    }
    const TCHAR* region[]={TEXT("THE SALT WAKE"),TEXT("THE INVERTED SEA"),TEXT("THE DEAD ENGINE"),TEXT("ASTRA'S WORLD")};
    box(24,24,278,84,ink);box(24,24,3,84,gold);
    say(42,36,G.adventure?AdventurePlace():FString(G.map==4?region[G.crossing.depth]:RealmName(G.map)),16,gold,false,246);
    const FString WaveLine=G.adventure?AdventureTask():G.pause>0
        ?FString::Printf(TEXT("%s in %ds"),G.lastSaltWave()?TEXT("Final duel"):TEXT("Next wave"),FMath::CeilToInt(G.pause))
        :FString::Printf(TEXT("Wave %02d     /     %d left"),G.wave,G.pending+G.living);
    say(42,65,WaveLine,24,paper,false,250);
    const auto& d=G.dragon;
    const bool danger=(d.state>=3&&d.state<=6)||(G.map<3&&d.state>=13&&d.state<=15);
    if(danger&&G.map!=4){
        box(m-240,23,480,59,ink);
        say(m,32,RealmEnemy(),24,gold,true);
        meter(m-230,69,460,d.hp/FMath::Max(1.f,d.maxHp),rose);
    }else if(danger){
        const TCHAR* titles[]={TEXT(""),TEXT("The Bell Prior"),TEXT("Sirocco"),TEXT("Asterion"),TEXT("The Syzygy"),TEXT("The Last Astronomer"),TEXT("The Last Hour")};
        box(m-240,23,480,59,ink);
        if(d.round==4){
            const float full=FMath::Max(1.f,d.maxHp*.5f);
            const float moon=G.court.moonOnly?d.hp:G.court.moonHp;
            say(m-118,32,TEXT("Dawn"),23,gold,true);
            say(m+118,32,TEXT("Dusk"),23,C(.72,.55,1),true);
            meter(m-230,69,222,(d.hp-moon)/full,gold);
            meter(m+8,69,222,moon/full,C(.64,.34,1));
        }else{
        say(m,32,titles[FMath::Clamp(d.round,0,6)],24,gold,true);
        meter(m-230,69,460,d.hp/FMath::Max(1.f,d.maxHp),rose);
        }
        const bool exposed=G.court.staggerLeft>0;
        meter(m-230,77,460,exposed?G.court.staggerLeft/2.6f:G.court.posture,exposed?ice:gold,4);
        if(exposed){
            box(m-158,86,316,32,ink);
            say(m,92,TEXT("Staggered   /   Core exposed"),20,ice,true,310);
        }
        if(!exposed&&d.round==4&&d.state==3&&G.twinsApart()&&G.court.serial==0){
            box(m-217,86,434,34,ink);
            say(m,93,TEXT("Break either wing to stop their crossing strike"),18,gold,true,418);
        }
        if(!exposed&&a.hp>0&&(d.state==4||(d.state==5&&!(G.court.hits&(1<<Seat))))){
            box(m-146,86,292,39,ink);
            const TCHAR* warn[]={TEXT(""),TEXT("Move clear"),TEXT("Dodge the hammer"),TEXT("Leave the undertow"),TEXT("Sidestep the line"),TEXT("Avoid the falling stars"),TEXT("Move between the lines"),TEXT("Sunbreak   /   Move out"),TEXT("Moonfall   /   Move in"),TEXT("Sidestep the crossing beams")};
            const bool clear=G.courtFooting(Seat)>0;
            const bool lethal=G.court.move==Sim::Midnight||G.court.move==Sim::Starfall||G.court.move==Sim::Moonfall;
            const FString instruction=FString(lethal?TEXT("No parry   /   "):TEXT(""))+warn[FMath::Clamp(G.court.move,0,9)];
            say(m,94,clear?FString(TEXT("Clear of the strike")):instruction,22,clear?ice:lethal?rose:gold,true,276);
        }
    }
    if(G.adventure)TrailHUD(w,box,say,meter);
    const bool RegentAlive=G.ink.slot>0&&G.ink.slot<=Night::MaxDead&&G.dead[G.ink.slot-1].hp>0;
    const bool hunt=G.newt.phase!=Sim::Gone&&G.newt.phase!=Sim::Shatter;
    if(!danger&&(hunt||RegentAlive)){
        float fraction=hunt?G.newt.life/FMath::Max(1.f,G.newt.capacity):G.dead[G.ink.slot-1].hp/FMath::Max(1.f,G.dead[G.ink.slot-1].maxHp);
        box(m-219,23,438,58,ink);
        say(m,32,hunt?(G.belowGlass()?TEXT("Glass Newt   /   Lure it onto a dial"):TEXT("Glass Newt")):TEXT("Ink Regent"),22,gold,true);
        meter(m-208,66,416,fraction,rose);
    }
    const auto& map=G.arena();
    // After the first shore the next sleeping guardian moves to a different
    // seal. The route must follow this run, including the return crossing.
    const int Goal=RealmGoal();
    const bool InFlight=G.soaring(Seat);
    if(!danger&&!G.newt.phase&&!RegentAlive&&!InFlight&&a.hp>0){
        FString Quest;
        C Hue=ice;
        if(G.crossing.depth==3){
            const int WaveIndex=FMath::Clamp(G.wave-G.crossing.landingWave+1,1,3);
            Quest=FString::Printf(TEXT("Survive %d / 3    ·    Jump twice to slam"),WaveIndex);
        }else if(d.state==10){
            Quest=G.pause>0?TEXT("Watch the map for the next seal"):TEXT("Finish the wave to reveal the next seal");
        }else if(Goal>=0){
            const auto& Gate=map.seals[Goal];
            const int Need=Gate.cost-p.mana;
            Quest=Need>0?FString::Printf(TEXT("%s   ·   Gather %d more shard%s"),UTF8_TO_TCHAR(Gate.name),Need,Need==1?TEXT(""):TEXT("s"))
                        :Gate.cost<=0?FString::Printf(TEXT("Open %s"),UTF8_TO_TCHAR(Gate.name))
                        :FString::Printf(TEXT("Open %s   ·   %d shards"),UTF8_TO_TCHAR(Gate.name),Gate.cost);
            Hue=gold;
        }else if(G.map<3&&d.state==1){
            Quest=FString::Printf(TEXT("%s stirs    ·    %ds"),RealmEnemy(),FMath::CeilToInt(d.duration-d.elapsed));
        }else if(G.map==4&&d.state==1){
            const TCHAR* waking[]={TEXT(""),TEXT("The bell is rising"),TEXT("Sirocco stirs below"),TEXT("The stag is rising")};
            Quest=FString::Printf(TEXT("%s    ·    %ds"),waking[FMath::Clamp(d.round,0,3)],FMath::CeilToInt(d.duration-d.elapsed));
        }
        else if(d.state==11)Quest=d.round==3?TEXT("Regroup   ·   Watch the two wings"):TEXT("Regroup   ·   The clock is still running");
        else if(G.crossing.depth==2)Quest=TEXT("Find the Glass Newt beneath the deck");
        if(G.wave==1&&G.orrery.serial==1&&G.orrery.time> -5.f&&!(G.orrery.crossed&(1<<Seat))){
            Quest=TEXT("Stand on a brass dial for shards + mana");
            Hue=ice;
        }
        if(Goal==5&&!G.crossing.depth&&!(G.blessings&2)&&G.orrery.serial&&G.orrery.time>0&&G.wave>1){
            box(24,145,338,31,ink);say(36,151,TEXT("Star Archive relic    +50% spell damage"),16,ice,false,314);
        }
        if(!Quest.IsEmpty()){box(24,111,338,33,ink);say(36,118,Quest,17,Hue,false,314);}
    }
    if(ShowFPS)say(w-86,7,FString::Printf(TEXT("%d FPS"),DisplayFPS),15,paper,true);
    const bool Expanded=GameHeld(Trackpad?EKeys::M:EKeys::Tab)||GameHeld(EKeys::Gamepad_Special_Left);
    // Keep the telegraph readable even with a held map on a 4:3 display.
    const float r=Expanded?FMath::Min(248.f,(m-284.f)*.5f):87.f;
    float extent=27.f;
    if(G.map!=4)for(int i=0;i<map.count;++i){
        const auto& b=map.walls[i];
        extent=FMath::Max(extent,FMath::Max(FMath::Abs(b.x)+.5f*b.w,FMath::Abs(b.z)+.5f*b.d)+.4f);
    }
    float cx=w-r-30,cy=r+30,unit=r/extent;
    box(cx-r,cy-r,2*r,2*r,ink);
    auto dot=[&](V q,float size,C color){
        if(FMath::Abs(q.x)<extent&&FMath::Abs(q.z)<extent)box(cx+q.x*unit-size*.5,cy+q.z*unit-size*.5,size,size,color);
    };
    for(int i=0;i<map.count;i++){
        const auto& b=map.walls[i];
        box(cx+(b.x-.5f*b.w)*unit,cy+(b.z-.5f*b.d)*unit,b.w*unit,b.d*unit,C(.23f,.34f,.45f,.7f));
    }
    if(G.map==4&&!InFlight)for(int i=0;i<7;++i)if(!i||(G.opened&(1<<(i-1)))){
        const V q=Sim::Resonators[i];
        const float size=Expanded?16.f:7.f;
        dot(q,size,G.orrery.flash[i]>0?(ReduceFlashes?gold:paper):(G.orrery.fired&(1<<i))?gold:ice);
        dot(q,size-3,ink);
    }
    for(int i=0;i<map.roomCount;i++)for(int j=0;j<map.seals[i].count;j++){
        const auto& gate=map.seals[i].holes[j];
        const int Dest=G.destination(i,j);
        if(Dest<0||(gate.from>=0&&!(G.opened&(1<<i))&&!(G.opened&(1<<gate.from))))continue;
        const V q={gate.x,gate.z};
        if(Dest==Goal&&!InFlight){
            dot(q,(Expanded?24.f:15.f)+2.f*FMath::Sin(Time*4.f),gold);
            dot(q,Expanded?16.f:9.f,ink);
            dot(q,Expanded?10.f:5.f,paper);
        }else dot(q,Expanded?9.f:5.f,C(.64f,.48f,.32f));
    }
    for(auto& e:G.dead)if(e.hp>0)dot(e.p,3,e.pact?ice:rose);
    if(G.meadowActive&&G.meadowStage==3)dot(Night::meadowEntrance,10,gold);
    if(d.state==1)dot(d.p,10,gold);
    if(danger){
        dot(d.p,9,rose);
        if(G.twinsApart())dot(G.court.twin,9,C(.75,.43,1));
    }
    const bool FollowingStory=Trail.StoryRoute(G);
    if(FollowingStory){
        dot(Trail.End,Expanded?17.f:11.f,gold);
        dot(Trail.End,Expanded?10.f:6.f,ink);
    }
    if(Trail.Count>1&&!InFlight&&(Goal>=0||FollowingStory)&&!danger){
        for(int k=1;k<Trail.Count;k++){
            const auto v=Trail.Point[k]-Trail.Point[k-1];
            for(float t=0;t<v.length();t+=Expanded?.54f:1.26f)
                dot(Trail.Point[k-1]+v.unit()*t,Expanded?4:2,gold);
        }
        const V guideOrigin=Trail.Point[0];
        const V goal=(Trail.Point[1]-guideOrigin).length()<.9f?
            (Trail.Count>2?Trail.Point[2]:Trail.End):Trail.Point[1];
        const float turn=FMath::FindDeltaAngleDegrees(Bearing,Yaw(goal-guideOrigin));
        if(FMath::Abs(turn)>38.f&&Trail.Length>1.3f){
            const float x=turn<0?46.f:w-46.f;
            const float y=h*.49f;
            box(x-19,y-23,38,46,ink);
            say(x,y-20,turn<0?TEXT("‹"):TEXT("›"),36,gold,true);
        }
    }
    const auto& ride=G.manta[Seat];
    if(G.soaring(Seat)&&ride.rings<Sim::FlightRings){
        dot(Sim::flightRing(ride,ride.left,false).p,10,ice);
        dot(Sim::flightRing(ride,ride.left,true).p,8,gold);
    }
    dot(map.chest,6,C(.44f,1,.51f));
    for(int i=0;i<G.partySize();i++)if(G.party[i].hp>0)dot(G.party[i].p,5,ice);
    dot(a.p,7,paper);dot(a.p+Forward(Bearing)*(10/unit),3,paper);
    box(cx-r,cy+r,2*r,24,ink);
    if(Expanded&&!InFlight){
        say(cx-r*.48f,cy+r+4,Goal>=0?TEXT("Gold   /   Goal"):TEXT("Red   /   Foes"),16,Goal>=0?gold:rose,true);
        say(cx+r*.48f,cy+r+4,TEXT("Blue   /   Dials"),16,ice,true);
    }else say(cx,cy+r+4,KeyPair(Trackpad?EKeys::M:EKeys::Tab,EKeys::Gamepad_Special_Left)+TEXT("    Map"),15,paper,true,2*r-8);
    int openCount=0;
    for(int room=0;room<map.roomCount;room++)if(G.opened&(1<<room))++openCount;
    box(cx-r,cy+r+24,2*r,23,ink);
    say(cx,cy+r+26,FString::Printf(TEXT("%d / %d areas open"),openCount,map.roomCount),16,gold,true);
    if(G.nacre.serial){
        int count=0;for(int mask=G.nacre.mask;mask;mask>>=1)count+=mask&1;
        box(cx-88,cy+r+47,176,25,ink);
        say(cx,cy+r+51,FString::Printf(TEXT("%d / 7    Pearls"),count),16,ice,true);
    }
    const bool Crossed=(G.orrery.crossed&(1<<Seat))!=0;
    if(!Crossed)DialSerial=-1;
    if(Expanded&&!danger&&!InFlight&&a.hp>0&&G.orrery.serial){
        const int seconds=FMath::Max(1,FMath::CeilToInt(Sim::DialRecharge-G.orrery.time));
        box(cx-r,cy-r-31,2*r,29,ink);
        say(cx,cy-r-27,Crossed?FString::Printf(TEXT("Dials recharge in %ds"),seconds):
            FString(TEXT("Stand on a blue dial to charge it")),17,ice,true,2*r-12);
    }
    if(!InFlight&&a.hp>0&&Crossed&&G.orrery.outcome[Seat]>0&&G.orrery.outcome[Seat]<=5){
        // Time a dial reward from its activation, even if the player stays on it.
        if(DialSerial!=G.orrery.serial){DialSerial=G.orrery.serial;DialAt=Time;}
        if(Time>=DialAt&&Time-DialAt<1.7f){
            const int Gain=G.orrery.outcome[Seat];
            box(m-146,131,292,32,ink);
            if(Gain==5)say(m,137,TEXT("All dials lit   ·   Party shield"),18,ice,true,274);
            else say(m,137,FString::Printf(TEXT("Dial ×%d   ·   +%d shard%s"),Gain,Gain,Gain==1?TEXT(""):TEXT("s")),18,ice,true,274);
        }
    }
    if(SharedRun()&&!Cinema()){SharedHud(canvas,w,h,scale,box,say,meter);return;}
    const bool showCounter=p.counterChain.left>0&&a.hp>0&&!Cinema()&&!PartyReplay;
    if(!InFlight&&!showCounter){
        const bool locked=Focus&&AimMode!=2&&p.autoLocked&&G.targetAlive(p.target);
        const auto volley=Focus&&AimMode!=2&&p.primaryCharge>=Sim::ChargeStart?G.validMarks(Seat,p.marks):0ULL;
        if(volley){
            for(int bit=0;bit<Sim::VolleyEnd;++bit)if(volley&(1ULL<<bit)){
                const int part=bit<Night::MaxDead?-1:(bit-Night::MaxDead)%4;
                const FVector at=part<0?EnemyContact(bit):BossContact(G.volleyPoint(bit),part);
                FVector2D px;
                if(!PC->ProjectWorldLocationToScreen(at*100.,px,true))continue;
                const float x=px.X/scale,y=px.Y/scale;
                if(x<10||x>w-10||y<10||y>h-10)continue;
                for(int side:{-1,1})for(int half:{-1,1}){
                    FCanvasLineItem rim(FVector2D((x+side*8)*scale,y*scale),FVector2D(x*scale,(y+half*8)*scale));
                    rim.LineThickness=4*scale;rim.SetColor(ink);canvas->DrawItem(rim);
                    rim.LineThickness=2*scale;rim.SetColor(part==3?ice:gold);canvas->DrawItem(rim);
                }
            }
        }
        // Preserve the aiming point even against Dawn's white-hot eye.
        box(m-3,h*.5-3,6,6,ink);
        box(m-2,h*.5-2,4,4,locked?gold:paper);
        if(locked&&!volley&&SweepLeft<=0){
            if(G.map==4&&p.target==Night::MaxDead&&danger){
                const TCHAR* zone[]={TEXT("Body"),TEXT("Eye"),d.round==4?TEXT("Wing"):TEXT("Limb"),TEXT("Core")};
                const int k=FMath::Clamp(p.weakPoint,0,3);
                box(m-63,h*.5+22,126,26,ink);
                say(m,h*.5+26,zone[k],17,k==3?ice:gold,true,118);
            }
            for(int s:{-1,1}){
                box(m+s*13-2,h*.5-7,4,14,ink);
                box(m-7,h*.5+s*13-2,14,4,ink);
                box(m+s*13-1,h*.5-6,2,12,gold);
                box(m-6,h*.5+s*13-1,12,2,gold);
            }
        }
    }
    // Same eye path as Web/hud.js. Keep the personal balance on the XP
    // baseline, separate from both the quest shortfall and the mana bar.
    constexpr float width=310;
    box(22,h-133,width+28,117,ink);
    say(36,h-125,FString::Printf(TEXT("%s   ·   %d"),UTF8_TO_TCHAR(Night::roster[a.type].name),p.characterLevel),21,gold,false,159);
    const int hp=FMath::RoundToInt(a.maxHp);
    say(279,h-123,FString::Printf(TEXT("%d / %d HP"),FMath::Min(hp,FMath::CeilToInt(a.hp)),hp),17,paper,true,128);
    if(a.shield>0&&a.shieldTime>0)meter(36,h-101,width,a.shield/a.maxHp,ice,3);
    meter(36,h-96,width,a.hp/a.maxHp,rose,8);
    say(36,h-84,FString::Printf(TEXT("%d / %d mana"),int(p.castMana),FMath::RoundToInt(p.maxMana)),17,ice);
    if(a.shield>0&&a.shieldTime>0)say(280,h-84,FString::Printf(TEXT("%d shield"),FMath::CeilToInt(a.shield)),16,ice,true,124);
    meter(36,h-63,width,p.castMana/p.maxMana,ice,6);
    const float progress=p.nextLevelXP?float(p.levelXP)/p.nextLevelXP:1;
    meter(36,h-52,width,progress,gold,3);
    FString xp=!p.nextLevelXP?TEXT("Mastery reached"):p.nextLevelXP>=100000?
        FString::Printf(TEXT("%d%% to next level"),FMath::Min(99,int(progress*100))):
        FString::Printf(TEXT("%d / %d XP"),p.levelXP,p.nextLevelXP);
    say(36,h-44,FString::Printf(TEXT("Level %d  ·  %s"),p.characterLevel,*xp),16,paper,false,191);
    const C teal(.23f,1,.87f);
    for(int i=-6;i<=6;i++){
        int half=1+(6-FMath::Abs(i))*2/3;
        box(241-half,h-35+i,half*2,1,teal);
    }
    say(254,h-45,FString::Printf(TEXT("%d shard%s"),p.mana,p.mana==1?TEXT(""):TEXT("s")),18,teal,false,93);
    const C palette[]={ice,C(1,.46,.18),C(.22,.92,.49),C(.8,.43,1)};
    if(showCounter){
        // The left strike gate and the simulation share the same clock.
        // Temporarily replace the center hotbar and hide teammate rows.
        const auto& chain=p.counterChain;
        const float left=m-267,top=h-146,gate=left+96,mid=top+62;
        constexpr float lane=510.f;
        const float until=G.untilCounterBeat(Seat);
        const bool open=until<=Sim::CounterTolerance;
        const float pulse=1-FMath::Clamp(FMath::Abs(until)/Sim::CounterTolerance,0.f,1.f);
        const bool flash=chain.done&&until>Sim::CounterBeat-.11f;
        const C frame=open?gold:flash?teal:ice;
        auto stroke=[&](FVector2D start,FVector2D end,C color,float weight){
            FCanvasLineItem line(start*scale,end*scale);
            line.LineThickness=weight*scale;line.SetColor(color);canvas->DrawItem(line);
        };
        box(left,top,534,126,C(.004f,.009f,.022f,.96f));
        box(left,top,534,2,gold);
        say(left+14,top+7,TEXT("ARCANE COUNTER"),18,gold);
        say(left+390,top+7,FString::Printf(TEXT("%d%% blocked"),FMath::RoundToInt(100.f*chain.done/chain.count)),18,ice,true,122);
        say(left+490,top+7,FString::Printf(TEXT("%d / %d"),chain.done,chain.count),18,teal,true,58);
        box(left+12,mid-26,lane,52,C(.019f,.038f,.069f));
        box(left+12,mid-1,lane,2,C(.13f,.23f,.30f));
        const float speed=86.f/Sim::CounterBeat,half=speed*Sim::CounterTolerance;
        const float edge=gate-speed*G.counterLate();
        box(edge,mid-26,gate+half-edge,52,open?C(.32f,.15f,.025f):C(.025f,.117f,.18f));
        for(int sign:{-1,1}){
            const float y=mid+sign*27;
            box(edge,y-1,gate+half-edge,2,frame);
            stroke({gate-6,y+sign*5},{gate,y},frame,3);
            stroke({gate+6,y+sign*5},{gate,y},frame,3);
        }
        if(flash){
            const float x=left+25;
            stroke({x-9,mid},{x-3,mid+6},teal,3);
            stroke({x-3,mid+6},{x+8,mid-7},teal,3);
        }
        const FVector2D directions[]={{0,0},{-1,0},{1,0},{0,-1},{0,1}};
        for(int k=chain.done;k<chain.count;k++){
            const bool next=k==chain.done;
            const float x=gate+speed*(until+(k-chain.done)*Sim::CounterBeat);
            if(x>left+500)break;
            const auto arrow=directions[chain.pattern[k]];
            const FVector2D normal(-arrow.Y,arrow.X),centre(x,mid);
            const float size=next?16.f+(ReduceMotion?0:2.f*pulse):15.f;
            const FVector2D tip=centre+arrow*size;
            const C color=next?open?C(1,.94f,.58f):gold:ice;
            box(x-21,mid-21,42,42,next&&open?C(.42f,.16f,.015f):C(.025f,.073f,.12f));
            stroke(centre-arrow*size,tip,color,next?5:4);
            for(int sign:{-1,1})stroke(tip,tip-arrow*(size*.8)+normal*(size*.8*sign),color,next?5:4);
        }
        for(int k=0;k<chain.count;k++){
            const float span=lane/chain.count;
            box(left+12+span*k,top+95,span-4,3,k<chain.done?teal:k==chain.done?gold:C(.11f,.17f,.22f));
        }
        say(left+14,top+101,open?TEXT("FLICK NOW"):TEXT("Right stick  /  Arrow keys"),17,frame);
        if(G.executionTarget(Seat)>=0)say(left+461,top+101,KeyPair(EKeys::F,EKeys::Gamepad_FaceButton_Left)+TEXT("  Execute"),16,paper,true,120);
    }else{
        int row=0;
        for(int i=0;i<G.partySize();i++)if(i!=Seat){
            const auto& friendActor=G.party[i];
            const C hue=palette[friendActor.type&3];
            float y=h-140-(G.partySize()-1-row++)*25;
            box(22,y-2,267,25,ink);
            say(36,y,PartyNames[i].IsEmpty()?fmt(Night::roster[friendActor.type].name):PartyNames[i],16,hue,false,104);
            if(friendActor.hp>0)meter(150,y+8,123,friendActor.hp/friendActor.maxHp,hue,5);
            else say(150,y,i<G.localPlayers?FString::Printf(TEXT("Down  ·  %d m"),FMath::CeilToInt((a.p-friendActor.p).length())):
                FString::Printf(TEXT("Reviving  %ds"),FMath::CeilToInt(friendActor.returnTime)),15,gold,false,130);
        }
        if(Trackpad)say(m,h-124,KeyPair(EKeys::T,EKeys::R)+TEXT(" or ")+ShortKey(GameplayKey(EKeys::Tab))+TEXT("  ·  ")+ShortKey(GameplayKey(EKeys::LeftMouseButton))+TEXT("   ") + fmt(G.spell(ClickSlot,Seat).name),16,gold,true,460);
        else say(m,h-124,KeyPair(EKeys::Q,EKeys::E)+TEXT("    ·    ")+ShortKey(GameplayKey(EKeys::Gamepad_DPad_Right))+TEXT("   Cycle       Hold  ")+KeyPair(EKeys::B,EKeys::Gamepad_DPad_Left)+TEXT("   Spell wheel"),16,paper,true,460);
        for(int j=0;j<3;j++){
            int k=j<2?j:Slot;
            float x=m-267+j*180;
            box(x,h-100,174,78,ink);
            const FKey keyboard[]={Trackpad?EKeys::Z:EKeys::LeftMouseButton,Trackpad?EKeys::Q:EKeys::RightMouseButton,Trackpad?EKeys::E:EKeys::MiddleMouseButton};
            const FKey pad[]={EKeys::Gamepad_RightTrigger,EKeys::Gamepad_LeftShoulder,EKeys::Gamepad_RightShoulder};
            if(Trackpad&&ClickSlot==k)box(x,h-100,174,2,gold);
            const auto& spell=G.spell(k,Seat);
            const int seeds=spell.kind==Night::sentry?G.sentryAmmo(Seat):0;
            say(x+87,h-91,fmt(spell.name),19,paper,true,162);
            // Parry re-arms separately from the wizard's defensive spell.
            if(k==1&&p.cooldown[1]>.01f){
                if(p.parryRecovery>0)meter(x+4,h-99,166,1.f-p.parryRecovery,gold,3);
                else say(x+87,h-43,KeyPair(keyboard[1],pad[1])+TEXT("   Parry"),14,gold,true,165);
            }
            const int cost=Night::spellManaCost(k);
            if(seeds>0)say(x+87,h-60,FString::Printf(TEXT("%d seeds left"),seeds),16,ice,true);
            else{
                say(x+46,h-60,p.cooldown[k]>.01f?FString::Printf(TEXT("%.1f s"),p.cooldown[k]):KeyPair(keyboard[j],pad[j]),16,p.cooldown[k]>0?rose:gold,true,80);
                say(x+131,h-60,FString::Printf(TEXT("%d mana"),cost),16,p.castMana<cost?rose:ice,true,76);
            }
            meter(x,h-25,174,seeds>0?seeds/100.f:1-p.cooldown[k]/spell.cooldown,palette[a.type&3],3);
        }
    }
    if(SoloGod&&!PartyActive()&&!LocalSpells.IsEmpty()){
        box(w-305,h-142,281,39,ink);
        say(w-294,h-133,KeyPair(EKeys::H,EKeys::Gamepad_FaceButton_Top)+TEXT("   ")+LocalSpellLabel(),17,teal,false,260);
    }
    if(!G.soaring(Seat)&&a.hp>0){
        const float y=h-(SoloGod&&!PartyActive()&&!LocalSpells.IsEmpty()?185:142);
        box(w-267,y,243,39,ink);
        say(w-252,y+8,KeyPair(EKeys::LeftAlt,EKeys::Gamepad_FaceButton_Right)+TEXT("    Dodge"),18,paper,false,128);
        for(int j=0;j<2;j++)meter(w-114+j*41,y+17,36,j<p.dodges?1.f:j==p.dodges?1.f-p.dodgeRecovery/2.f:0.f,ice,6);
        if(p.riposte>0)say(m,h-154,TEXT("Next attack empowered"),19,ice,true,310);
    }
    box(w-267,h-100,243,78,ink);
    say(w-252,h-94,KeyPair(EKeys::SpaceBar,EKeys::Gamepad_FaceButton_Bottom)+TEXT("    Jump"),16,paper,false,216);
    say(w-252,h-71,Focus&&AimMode!=2?(p.autoLocked?TEXT("Focus locked"):TEXT("Seeking target")):KeyPair(Trackpad?EKeys::C:EKeys::LeftControl,EKeys::Gamepad_LeftTrigger)+TEXT("    Focus"),16,Focus?gold:paper,false,216);
    say(w-252,h-48,KeyPair(EKeys::Escape,EKeys::Gamepad_Special_Right)+(PartyActive()?TEXT("    Party menu"):TEXT("    Pause")),16,paper,false,216);
    int id=G.nearby(Seat);
    FString hint;
    if(a.hp<=0)hint=TEXT("Waiting for a rescue");
    else if(G.soaring(Seat))hint=FString::Printf(TEXT("%d / 7 rings   %.1fs   %s   Dive"),ride.rings,ride.left,*KeyPair(EKeys::SpaceBar,EKeys::Gamepad_FaceButton_Bottom));
    else if(id==0)hint=G.ivoryKeys[Seat]?TEXT("Use ivory key"):TEXT("Spell chest   /   400 shards");
    else if((id>=1&&id<=5)||id==13){
        const auto& gate=map.seals[id==13?5:id-1];
        if(!G.adventure||G.clueGiven)hint=gate.cost?fmt(gate.name)+FString::Printf(TEXT("   /   %d shards"),gate.cost):TEXT("Open ")+fmt(gate.name);
    }else if(id==6)hint=TEXT("Shield the party");
    else if(id==7)hint=TEXT("Claim relic   ·   +50% spell damage");
    else if(id==8)hint=TEXT("Speak to Aster");
    else if(id==11)hint=G.encounterLeft()?TEXT("Clear the meadow first"):TEXT("Enter the cave");
    else if(id==9||id==10)hint=id==9?TEXT("Mount"):TEXT("Dismount");
    else if(id==12)hint=TEXT("Revive ally");
    else if(G.aimedEntry(Seat)>=0&&G.entryWards[G.aimedEntry(Seat)].hp>0)
        hint=FString::Printf(TEXT("Ward integrity   %d%%"),FMath::CeilToInt(G.entryWards[G.aimedEntry(Seat)].hp*100));
    else if(G.wardSite(Seat)>=0)hint=TEXT("Hold to seal breach");
    if(!hint.IsEmpty()&&id>=0)hint=KeyPair(EKeys::F,EKeys::Gamepad_FaceButton_Left)+TEXT("     ")+hint;
    else if(id<0&&G.wardSite(Seat)>=0)hint=TEXT("Hold ")+KeyPair(EKeys::F,EKeys::Gamepad_FaceButton_Left)+TEXT(" to seal breach");
    if(a.hp>0&&G.executionTarget(Seat)>=0)
        hint=KeyPair(EKeys::F,EKeys::Gamepad_FaceButton_Left)+TEXT("    Execute");
    if(showCounter)return;
    if(Time<CounterResultUntil&&a.hp>0&&!Cinema()&&PartyNotice.IsEmpty()){
        const bool execute=G.executionTarget(Seat)>=0;
        box(m-162,h-225,324,execute?57:36,ink);
        say(m,h-219,CounterResult,21,gold,true,306);
        if(execute)say(m,h-194,hint,16,paper,true);
        return;
    }
    if(id==10&&!hint.IsEmpty()){
        box(w-246,h-233,222,35,ink);say(w-135,h-226,hint,18,gold,true,213);
        hint.Reset();
    }
    if(!PartyNotice.IsEmpty())hint=PartyNotice;
    if(!hint.IsEmpty()||Time<HideAt){
        float y=h-269;
        box(m-196,y,392,39,ink);say(m,y+7,hint.IsEmpty()?Message:hint,21,gold,true,378);
        if(p.wardWork>0)meter(m-196,y+36,392,p.wardWork,ice,4);
    }
}
