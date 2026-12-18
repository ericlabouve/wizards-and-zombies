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
    const auto& wizard=Night::roster[Hero];
    if(Menu||Paused||G.over||G.won||(PartyActive()&&!PartyPlaying)){
        float x=w*.06f,y=h*.5f-253;
        box(0,0,x+492,h,ink);box(x+492,0,1,h,C(1,.6f,.21f,.31f));
        say(x,y,TEXT("N I G H T W A R D     /     E N D L E S S"),17,gold);
        say(x,y+36,TEXT("Astra's World"),66,paper,false,450);
        box(x,y+133,430,1,gold);
        if(PartyActive()&&!PartyPlaying){
            say(x,y+179,PartyStatus,24,ice,false,435);say(x,y+399,TEXT("Esc    Leave party"),19,paper);return;
        }
        if(Menu){
            say(x,y+166,TEXT("CHOOSE YOUR WIZARD     /     A   D   or   D-pad"),17,gold);
            say(x,y+205,fmt(wizard.name)+TEXT("   /   ")+fmt(wizard.title),35,ice);
            say(x,y+257,fmt(wizard.spells[0].name)+TEXT("    +    ")+fmt(wizard.spells[1].name)+TEXT("    +    ")+fmt(wizard.spells[2].name),20,paper,false,422);
            say(x,y+325,Friends?TEXT("C  /  X       Three allies"):TEXT("C  /  X       Alone"),20,paper);
            say(x,y+364,First?TEXT("V  /  Y       First person"):TEXT("V  /  Y       Third person"),20,paper);
            say(x,y+399,Fast?TEXT("G  /  Up    Performance"):TEXT("G  /  Up    Full resolution"),20,paper);
            box(x,y+437,430,61,C(.23f,.107f,.036f,.96f));box(x,y+437,430,2,gold);
            say(x+215,y+453,TEXT("Enter the tide     /     Enter  or  A"),25,gold,true);
        }else{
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
            say(x,y+447,TEXT("Enter / A     Return to title"),24,gold);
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
            box(left,y,span*FMath::Clamp(fraction,0.f,1.f),thick,hit?paper:strong?gold:rose);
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
    say(42,65,FString::Printf(TEXT("Wave %02d     /     %d left"),G.wave,G.pending+G.living),24,paper);
    const auto& d=G.dragon;
    const bool danger=d.state>=3&&d.state<=6;
    if(danger){
        const TCHAR* titles[]={TEXT(""),TEXT("The Bell Prior"),TEXT("Sirocco"),TEXT("Asterion"),TEXT("The Syzygy"),TEXT("The Last Astronomer"),TEXT("The Last Hour")};
        box(m-240,23,480,59,ink);
        say(m,32,titles[FMath::Clamp(d.round,0,6)],24,gold,true);
        meter(m-230,69,460,d.hp/FMath::Max(1.f,d.maxHp),rose);
        if(d.state==4||d.state==5){
            box(m-146,86,292,39,ink);
            const TCHAR* warn[]={TEXT(""),TEXT("Jump the toll"),TEXT("Dodge the hammer"),TEXT("Leave the undertow"),TEXT("Cross the meridian"),TEXT("Avoid the falling stars"),TEXT("Jump both clock hands"),TEXT("Sunbreak"),TEXT("Moonfall"),TEXT("Leave the crossing blades")};
            int footing=G.courtFooting(Seat);
            say(m,94,footing>0?TEXT("Clear of the strike"):warn[FMath::Clamp(G.court.move,0,9)],22,footing>0?ice:gold,true);
        }
    }
    if(!danger&&(G.newt.phase||G.ink.slot)){
        const bool hunt=G.newt.phase!=0;
        float fraction=hunt?G.newt.life/FMath::Max(1.f,G.newt.capacity):G.dead[G.ink.slot-1].hp/G.dead[G.ink.slot-1].maxHp;
        box(m-219,23,438,58,ink);
        say(m,32,hunt?(G.belowGlass()?TEXT("Glass Newt   /   Lure it onto a dial"):TEXT("Glass Newt")):TEXT("Ink Regent"),22,gold,true);
        meter(m-208,66,416,fraction,rose);
    }
    if(!danger&&!G.newt.phase&&!G.ink.slot){
        const TCHAR* quest=G.dragon.round==1&&!(G.opened&32)?TEXT("North   /   Open the Crown for 75 shards"):
            G.crossing.depth==3?TEXT("Jump twice to break the salt"):
            G.crossing.depth==2?TEXT("Survive the Dead Engine"):TEXT("Stand on a dial to catch the tide");
        box(24,111,311,33,ink);say(36,118,quest,16,ice,false,287);
    }
    float r=(Down(EKeys::Tab)||Down(EKeys::Gamepad_DPad_Down))?272.f:87.f;
    float cx=w-r-30,cy=r+30,unit=r/27.f;
    box(cx-r,cy-r,2*r,2*r,ink);
    auto dot=[&](V q,float size,C color){
        if(FMath::Abs(q.x)<27&&FMath::Abs(q.z)<27)box(cx+q.x*unit-size*.5,cy+q.z*unit-size*.5,size,size,color);
    };
    auto& map=G.arena();
    for(int i=0;i<map.count;i++){
        const auto& b=map.walls[i];
        box(cx+(b.x-.5f*b.w)*unit,cy+(b.z-.5f*b.d)*unit,b.w*unit,b.d*unit,C(.23f,.34f,.45f,.7f));
    }
    for(int i=0;i<map.roomCount;i++)if(!(G.opened&(1<<i)))for(int j=0;j<map.seals[i].count;j++){
        const auto& gate=map.seals[i].holes[j];dot({gate.x,gate.z},6,gold);
    }
    for(auto& e:G.dead)if(e.hp>0)dot(e.p,3,rose);
    if(danger)dot(d.p,9,rose);
    const auto& ride=G.manta[Seat];
    if(G.soaring(Seat)&&ride.rings<Sim::FlightRings){
        dot(Sim::flightRing(ride,ride.left,false).p,10,ice);
        dot(Sim::flightRing(ride,ride.left,true).p,8,gold);
    }
    dot(map.chest,6,C(.44f,1,.51f));
    for(int i=0;i<G.partySize();i++)if(G.party[i].hp>0)dot(G.party[i].p,5,ice);
    dot(a.p,7,paper);dot(a.p+Forward(Bearing)*(10/unit),3,paper);
    box(cx-53,cy+r,106,24,ink);
    say(cx,cy+r+4,TEXT("Tab   /   Map"),15,paper,true);
    if(G.nacre.serial){
        int count=0;for(int mask=G.nacre.mask;mask;mask>>=1)count+=mask&1;
        box(cx-88,cy+r+25,176,25,ink);
        say(cx,cy+r+29,FString::Printf(TEXT("%d / 7    Pearls"),count),16,ice,true);
    }
    if(G.orrery.serial&&G.orrery.speed>0&&!(G.orrery.crossed&(1<<Seat))){
        const float remaining=(a.p.dot(G.tideHeading())-G.tideFront())/G.orrery.speed;
        if(remaining>0&&remaining<=2.75f&&!G.soaring(Seat)){
            box(m-146,131,292,32,ink);
            say(m,137,G.resonatorAt(a.p)>=0?TEXT("Tide   /   Hold the dial"):TEXT("Tide   /   Jump the crest"),18,ice,true);
            meter(m-146,161,292,remaining/2.75f,ice,3);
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
        say(x+87,h-60,p.cooldown[k]>.01f?FString::Printf(TEXT("%.1f s"),p.cooldown[k]):FString(keys[j]),16,p.cooldown[k]>0?rose:gold,true);
        meter(x,h-25,174,1-p.cooldown[k]/G.spell(k,Seat).cooldown,ice,3);
    }
    box(w-267,h-100,243,78,ink);
    say(w-252,h-92,TEXT("Q E  /  LB RB     Cycle"),17,paper);
    say(w-252,h-61,PartyActive()?TEXT("Esc    Leave party"):TEXT("Esc    Controls"),17,paper);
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
    if(!hint.IsEmpty()||Time<HideAt){
        float y=h-269;
        box(m-196,y,392,39,ink);say(m,y+7,hint.IsEmpty()?Message:hint,21,gold,true,378);
        if(p.wardWork>0)meter(m-196,y+36,392,p.wardWork,ice,4);
    }
}
