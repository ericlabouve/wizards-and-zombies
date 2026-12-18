FString SpeechKey,Memory;
TSet<FString> Heard;
float Until=0;
void Story(){
    SpeechKey.Reset();
    if(Menu||G.won||G.over){Heard.Reset();Until=0;return;}
    const auto& c=G.crossing;
    int phase=G.dragon.state;
    if(G.descending()){
        static constexpr const TCHAR* Zone[]={TEXT(""),TEXT("sea"),TEXT("engine"),TEXT("salt")};
        static constexpr const TCHAR* Wind[]={TEXT("winding"),TEXT("recall"),TEXT("breath"),TEXT("bone"),TEXT("twins"),TEXT("maker"),TEXT("keys"),TEXT("hour"),TEXT("return")};
        if(Reversal())SpeechKey=Wind[FMath::Clamp(int(Transit()*10),0,8)];
        else if(c.destination==Sim::Heal)SpeechKey=c.left>9?TEXT("spring"):c.left>5?TEXT("woods"):TEXT("home");
        else SpeechKey=Zone[c.destination];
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
    if(Menu){DrawFront(canvas,w,h,scale);return;}
    if(Paused||G.over||G.won){
        float x=w*.06f,y=h*.5f-253;
        box(0,0,x+492,h,ink);box(x+492,0,1,h,C(1,.6f,.21f,.31f));
        say(x,y,TEXT("N I G H T W A R D     /     E N D L E S S"),17,gold);
        say(x,y+36,TEXT("Astra's World"),66,paper,false,450);
        box(x,y+133,430,1,gold);
        {
            say(x,y+164,G.won?TEXT("One minute past noon"):G.over?TEXT("The tide took you"):TEXT("Paused"),34,ice);
            if(Paused){
                if(G.nacre.serial){
                    struct FWitness {const TCHAR *Name,*Clue,*Story;};
                    static const FWitness journal[]={
#include "Memories.inl"
                    };
                    const float left=x+544,length=w-left-38;
                    box(left-22,y+10,length+36,516,ink);say(left,y+30,TEXT("Pearl voices"),28,gold);
                    for(int i=0;i<7;i++){
                        const bool found=(G.nacre.mask&(1<<i))!=0;
                        const auto& entry=journal[i];
                        float line=y+78+61*i;
                        say(left,line,entry.Name,17,found?ice:gold);
                        say(left,line+22,found?entry.Story:entry.Clue,17,paper,false,length);
                    }
                }
                const TCHAR* keys[]={TEXT("WASD   Move      Shift   Sprint      Space / A   Jump"),TEXT("Left / RT   Attack          Right / B   Defense"),TEXT("Both / Y   Special         Q E / LB RB   Cycle"),TEXT("F / X   Interact    or hold at a breach to seal"),TEXT("Wheel / LT   Focus       T   Toggle auto aim"),TEXT("V / R3   Camera           Esc / Menu   Resume")};
                say(x,y+424,FString::Printf(TEXT("[   ]    Mouse / trackpad sensitivity    %.1fx"),MouseGain/.13f),18,ice,false,440);
                for(int i=0;i<6;i++)say(x,y+221+34*i,keys[i],19,paper,false,440);
            }else say(x,y+226,FString::Printf(TEXT("Wave %d       %d defeated       Level %d"),G.wave,G.kills,p.characterLevel),21,paper);
            if(Paused)say(x,y+457,LeaveUntil>0?TEXT("R / B again to quit    ·    A to resume"):TEXT("Enter / A   Resume       R / B   Quit"),20,gold,false,446);
            else say(x,y+447,TEXT("Enter / A     Return to title"),24,gold);
        }
        return;
    }
    if(Cinema()){box(0,0,w,54,ink);box(0,h-97,w,97,ink);}
    if(!Cinema()){
        // Project at the moving head, including climbs, uneven ground and brute scale.
        auto vitality=[&](FVector top,float fraction,bool strong,bool hit){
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
        };
        const auto& boss=G.dragon;
        if(boss.state>=3&&boss.state<=6&&boss.round>=1&&boss.round<=6&&boss.maxHp>0){
            if(G.clear(a.p,boss.p))vitality(Crown[boss.round],boss.hp/boss.maxHp,true,boss.hurt>0);
            if(boss.round==4&&G.twinsApart()&&G.clear(a.p,G.court.twin))
                vitality(Crown[7],boss.hp/boss.maxHp,true,boss.hurt>0);
        }
        for(int i=0;i<Night::MaxDead;++i){
            const auto& enemy=G.dead[i];
            if(enemy.hp<=0||enemy.maxHp<=0||!G.visibleEnemy(a.p,enemy))continue;
            if(G.newt.slot==i+1){
                if(G.newt.phase>=Sim::Breach&&G.newt.phase<Sim::Shatter)
                    vitality(Crown[9],G.newt.life/FMath::Max(1.f,G.newt.capacity),true,enemy.hurt>0);
            }else{
                const bool crab=G.ink.slot==i+1;
                vitality(crab?Crown[8]:EnemyCrown[i],
                         enemy.hp/enemy.maxHp,crab||enemy.type==2,enemy.hurt>0);
            }
        }
    }
    if(!SpeechKey.IsEmpty()){
        struct FSpeech {const TCHAR *Id,*Who,*Line,*Second;};
        static const FSpeech lines[]={
#include "Lines.inl"
        };
        float y=Cinema()?h-80:h-193;
        for(const auto& line:lines)if(SpeechKey==line.Id){
            if(!Cinema())box(m-363,y-6,726,65,ink);
            say(m,y,line.Who,17,gold,true);
            say(m,y+23,G.crossing.revolutions?line.Second:line.Line,23,paper,true,693);break;
        }
    }
    if(Cinema()){
        if(G.whaleScene())say(m,h-65,TEXT("Nacre     /     Find seven pearls to open the southern skyway"),24,gold,true);
        return;
    }
    const TCHAR* region[]={TEXT("THE SALT WAKE"),TEXT("THE INVERTED SEA"),TEXT("THE DEAD ENGINE"),TEXT("ASTRA'S WORLD")};
    box(24,24,278,84,ink);box(24,24,3,84,gold);
    say(42,36,region[G.crossing.depth],16,gold);
    const FString WaveLine=G.pause>0
        ?FString::Printf(TEXT("%s in %ds"),G.lastSaltWave()?TEXT("Final duel"):TEXT("Next wave"),FMath::CeilToInt(G.pause))
        :FString::Printf(TEXT("Wave %02d     /     %d left"),G.wave,G.pending+G.living);
    say(42,65,WaveLine,24,paper,false,250);
    const auto& d=G.dragon;
    const bool danger=d.state>=3&&d.state<=6;
    if(danger){
        const TCHAR* titles[]={TEXT(""),TEXT("The Bell Prior"),TEXT("Sirocco"),TEXT("Asterion"),TEXT("The Syzygy"),TEXT("The Last Astronomer"),TEXT("The Last Hour")};
        box(m-240,23,480,59,ink);
        say(m,32,titles[FMath::Clamp(d.round,0,6)],24,gold,true);
        meter(m-230,69,460,d.hp/FMath::Max(1.f,d.maxHp),rose);
        // During release the simulation marks a consumed hit even when
        // the player jumped it. Do not tell them to dodge it twice.
        if(a.hp>0&&(d.state==4||(d.state==5&&!(G.court.hits&(1<<Seat))))){
            box(m-146,86,292,39,ink);
            const TCHAR* warn[]={TEXT(""),TEXT("Watch the toll"),TEXT("Dodge the hammer"),TEXT("Leave the undertow"),TEXT("Stand on a brass dial"),TEXT("Avoid the falling stars"),TEXT("Stand on a brass dial"),TEXT("Sunbreak   /   Move out"),TEXT("Moonfall   /   Move in"),TEXT("Watch the blades")};
            int footing=G.courtFooting(Seat);
            const bool Due=G.courtJumpDue(Seat);
            say(m,94,Due?TEXT("Jump now"):footing>0?TEXT("Clear of the strike"):warn[FMath::Clamp(G.court.move,0,9)],Due?25:22,Due?rose:footing>0?ice:gold,true,276);
        }
    }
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
    const int Goal=d.state==0&&d.room>=0&&d.room<map.roomCount&&!(G.opened&(1<<d.room))?d.room:-1;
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
                        :FString::Printf(TEXT("Open %s   ·   %d shards"),UTF8_TO_TCHAR(Gate.name),Gate.cost);
            Hue=gold;
        }else if(d.state==1)Quest=TEXT("Guardian waking   ·   Prepare to fight");
        else if(G.crossing.depth==2)Quest=TEXT("Survive the Dead Engine");
        if(G.wave==1&&G.orrery.serial==1&&G.orrery.time> -5.f&&!(G.orrery.crossed&(1<<Seat))){
            Quest=TEXT("Stand on a brass dial for shards + mana");
            Hue=ice;
        }
        if(!Quest.IsEmpty()){box(24,111,338,33,ink);say(36,118,Quest,17,Hue,false,314);}
    }
    const bool Expanded=Down(EKeys::Tab)||Down(EKeys::Gamepad_DPad_Down);
    // Keep the telegraph readable even with a held map on a 4:3 display.
    const float r=Expanded?FMath::Min(248.f,(m-284.f)*.5f):87.f;
    float cx=w-r-30,cy=r+30,unit=r/27.f;
    box(cx-r,cy-r,2*r,2*r,ink);
    auto dot=[&](V q,float size,C color){
        if(FMath::Abs(q.x)<27&&FMath::Abs(q.z)<27)box(cx+q.x*unit-size*.5,cy+q.z*unit-size*.5,size,size,color);
    };
    for(int i=0;i<map.count;i++){
        const auto& b=map.walls[i];
        box(cx+(b.x-.5f*b.w)*unit,cy+(b.z-.5f*b.d)*unit,b.w*unit,b.d*unit,C(.23f,.34f,.45f,.7f));
    }
    if(!InFlight)for(int i=0;i<7;++i)if(!i||(G.opened&(1<<(i-1)))){
        const V q=Sim::Resonators[i];
        const float size=Expanded?16.f:7.f;
        dot(q,size,G.orrery.flash[i]>0?(ReduceFlashes?gold:paper):ice);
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
    if(danger)dot(d.p,9,rose);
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
    }else say(cx,cy+r+4,TEXT("Tab / D-pad down    Map"),15,paper,true,2*r-8);
    if(G.nacre.serial){
        int count=0;for(int mask=G.nacre.mask;mask;mask>>=1)count+=mask&1;
        box(cx-88,cy+r+25,176,25,ink);
        say(cx,cy+r+29,FString::Printf(TEXT("%d / 7    Pearls"),count),16,ice,true);
    }
    const bool Crossed=(G.orrery.crossed&(1<<Seat))!=0;
    if(!Crossed)DialSerial=-1;
    if(a.hp>0&&G.orrery.serial&&G.orrery.speed>0&&!Crossed){
        const float remaining=(a.p.dot(G.tideHeading())-G.tideFront())/G.orrery.speed;
        if(remaining>0&&remaining<=2.75f&&!G.soaring(Seat)){
            box(m-146,131,292,32,ink);
            say(m,137,G.resonatorAt(a.p)>=0?TEXT("Tide   /   Hold the dial"):remaining<=Sim::JumpLead?TEXT("Tide   /   Jump now"):TEXT("Tide   /   Watch the crest"),18,ice,true);
            meter(m-146,161,292,remaining/2.75f,ice,3);
        }
    }
    if(!InFlight&&a.hp>0&&Crossed&&G.orrery.outcome[Seat]>0&&G.orrery.outcome[Seat]<=5){
        // Measure from the catch. Running or surfing with the crest should
        // never extend a reward or make the same one reappear.
        if(DialSerial!=G.orrery.serial){DialSerial=G.orrery.serial;DialAt=Time;}
        if(Time>=DialAt&&Time-DialAt<1.7f){
            const int Gain=G.orrery.outcome[Seat];
            box(m-146,131,292,32,ink);
            if(Gain==5)say(m,137,TEXT("All dials lit   ·   Party shield"),18,ice,true,274);
            else say(m,137,FString::Printf(TEXT("Dial ×%d   ·   +%d shard%s"),Gain,Gain,Gain==1?TEXT(""):TEXT("s")),18,ice,true,274);
        }
    }
    if(!G.soaring(Seat))box(m-2,h*.5-2,4,4,p.target>=0?gold:paper);
    box(24,h-126,305,104,ink);
    say(39,h-117,FString::Printf(TEXT("%s    /    Lv %d    /    %d shards"),UTF8_TO_TCHAR(Night::roster[a.type].name),p.characterLevel,p.mana),19,gold,false,275);
    meter(39,h-82,209,a.hp/a.maxHp,rose,9);meter(39,h-60,209,p.castMana/p.maxMana,ice,9);
    meter(39,h-36,270,p.nextLevelXP?float(p.levelXP)/p.nextLevelXP:1,gold,3);
    say(259,h-89,FString::FromInt(FMath::CeilToInt(a.hp)),17,paper);
    say(259,h-67,FString::FromInt(int(p.castMana)),17,paper);
    int row=0;
    for(int i=0;i<G.partySize();i++)if(i!=Seat){
        float y=h-155-row++*25;
        box(24,y-2,258,24,ink);
        say(37,y,PartyNames[i].IsEmpty()?fmt(Night::roster[G.party[i].type].name):PartyNames[i],16,paper,false,104);
        meter(150,y+8,120,G.party[i].hp/G.party[i].maxHp,ice,4);
    }
    for(int j=0;j<3;j++){
        int k=j<2?j:Slot;
        float x=m-267+j*180;
        box(x,h-100,174,78,ink);
        const TCHAR* keys[]={TEXT("Left  /  RT"),TEXT("Right  /  B"),TEXT("Both  /  Y")};
        say(x+87,h-91,fmt(G.spell(k,Seat).name),19,paper,true,162);
        const int Cost=Night::spellManaCost(k);
        say(x+46,h-60,p.cooldown[k]>.01f?FString::Printf(TEXT("%.1f s"),p.cooldown[k]):FString(keys[j]),16,p.cooldown[k]>0?rose:gold,true,78);
        say(x+131,h-60,FString::Printf(TEXT("%d mana"),Cost),16,p.castMana<Cost?rose:ice,true,76);
        meter(x,h-25,174,1-p.cooldown[k]/G.spell(k,Seat).cooldown,ice,3);
    }
    box(w-267,h-100,243,78,ink);
    say(w-252,h-94,TEXT("Q E / LB RB    Cycle"),16,paper);
    say(w-252,h-71,TEXT("G / D-pad up    Graphics"),16,paper);
    say(w-252,h-48,PartyActive()?TEXT("Esc / Menu    Leave party"):TEXT("Esc / Menu    Pause"),16,paper,false,216);
    int id=G.nearby(Seat);
    FString hint;
    if(a.hp<=0)hint=TEXT("Waiting for a rescue");
    else if(G.soaring(Seat))hint=FString::Printf(TEXT("%d / 7 rings   %.1fs   Space / A   Dive"),ride.rings,ride.left);
    else if(id==0)hint=G.ivoryKeys[Seat]?TEXT("Use ivory key"):TEXT("Spell chest   /   400 shards");
    else if((id>=1&&id<=5)||id==13){
        const auto& gate=map.seals[id==13?5:id-1];
        hint=fmt(gate.name)+FString::Printf(TEXT("   /   %d shards"),gate.cost);
    }else if(id==6)hint=TEXT("Shield the party");
    else if(id==7)hint=TEXT("Strengthen spells");
    else if(id==9||id==10)hint=id==9?TEXT("Mount"):TEXT("Dismount");
    else if(id==12)hint=TEXT("Revive ally");
    else if(G.wardSite(Seat)>=0)hint=TEXT("Hold to seal breach");
    if(!hint.IsEmpty()&&id>=0)hint=TEXT("F  /  X     ")+hint;
    else if(id<0&&G.wardSite(Seat)>=0)hint=TEXT("Hold F / X to seal breach");
    if(!PartyNotice.IsEmpty())hint=PartyNotice;
    if(PartyActive()&&Time<LeaveUntil)hint=TEXT("Esc / Menu again ends the party");
    if(!hint.IsEmpty()||Time<HideAt){
        float y=h-269;
        box(m-196,y,392,39,ink);say(m,y+7,hint.IsEmpty()?Message:hint,21,gold,true,378);
        if(p.wardWork>0)meter(m-196,y+36,392,p.wardWork,ice,4);
    }
}
