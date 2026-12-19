TMap<FString,TStrongObjectPtr<UTexture2D>> Gallery;
TSharedPtr<FCompositeFont> Cinzel,Barlow;
void LoadGallery(){
    const FString Folder=DataDir()/TEXT("Menu");
    auto Font=[&](const TCHAR* Name){return MakeShared<FCompositeFont>(FName(TEXT("Regular")),Folder/Name,EFontHinting::Default,EFontLoadingPolicy::LazyLoad);};
    Cinzel=Font(TEXT("Cinzel.ttf"));Barlow=Font(TEXT("Barlow.ttf"));
    auto Add=[&](const FString& Name){
        auto* Image=FImageUtils::ImportFileAsTexture2D(Folder/Name);
        if(Image)Gallery.Add(Name,TStrongObjectPtr<UTexture2D>(Image));
        else UE_LOG(LogTemp,Error,TEXT("Missing menu image %s"),*Name);
    };
    for(int I=0;I<3;++I)Add(FString::Printf(TEXT("device%d.png"),I));
    Add(TEXT("logo.png"));Add(TEXT("title.jpg"));Add(TEXT("level4.jpg"));Add(TEXT("level3.jpg"));
    for(int I=0;I<4;I++){Add(FString::Printf(TEXT("hero%d.png"),I));Add(FString::Printf(TEXT("sigil%d.png"),I));}
}
void DrawFront(UCanvas* Canvas,float W,float H,float K){
    using C=FLinearColor;
    Buttons.Reset();Ratio=K;
    C Gold(1,.68f,.30f),White(.94,.96,1),Ivory(1,.914,.68),Fog(.60,.73,.80),Blue(.25,.76,1);
    C Tint[]={C(.23,.85,1),C(1,.31,.09),C(.18,1,.52),C(.70,.38,1)};
    auto Rect=[&](float X,float Y,float Width,float Height,C Color){
        FVector2D P(FMath::RoundToFloat(X*K),FMath::RoundToFloat(Y*K));
        FVector2D D(FMath::RoundToFloat((X+Width)*K),FMath::RoundToFloat((Y+Height)*K));
        FCanvasTileItem Item(P,D-P,Color);Item.BlendMode=SE_BLEND_Translucent;Canvas->DrawItem(Item);
    };
    auto Frame=[&](float X,float Y,float Width,float Height,C Color,float T=1){
        Rect(X,Y,Width,T,Color);Rect(X,Y+Height-T,Width,T,Color);
        Rect(X,Y,T,Height,Color);Rect(X+Width-T,Y,T,Height,Color);
    };
    auto Art=[&](const FString& Name,float X,float Y,float Width,float Height,C Color=C::White,bool Cover=false){
        auto* Entry=Gallery.Find(Name);if(!Entry||!Entry->Get()->GetResource())return;
        auto* Image=Entry->Get();
        FVector2D UV(0,0);
        if(Cover){
            float R=Width/Height*Image->GetSizeY()/Image->GetSizeX();
            if(R<1)UV.X=.5*(1-R);else UV.Y=.5*(1-1/R);
        }
        FCanvasTileItem Item(FVector2D(X*K,Y*K),Image->GetResource(),FVector2D(Width*K,Height*K),UV,FVector2D(1,1)-UV,Color);
        Item.BlendMode=SE_BLEND_Translucent;Canvas->DrawItem(Item);
    };
    auto Text=[&](float X,float Y,const FString& Line,float Size,C Color,bool Title=false,bool Center=false,float Limit=2000){
        struct Label:FCanvasTextItem{using FCanvasTextItem::FCanvasTextItem;using FCanvasTextItem::GetTextSize;};
        Label Item(FVector2D(X*K,Y*K),FText::FromString(Line),GEngine->GetLargeFont(),Color);
        Item.SlateFontInfo=FSlateFontInfo(Title?Cinzel:Barlow,FMath::Max(9.f,FMath::RoundToFloat(Size*K*.72f)));
        auto Ext=Item.GetTextSize(1);
        float S=K*FMath::Min(Size/FMath::Max(1.f,float(Ext.Y)),Limit/FMath::Max(1.f,float(Ext.X)));
        Item.Scale=FVector2D(S,S);Item.bCentreX=Center;Item.Position.Y-=Ext.Y*S*.5;
        Canvas->DrawItem(Item);
    };
    auto Key=[&](int Id,float X,float Y,float Width,float Height,bool Main=false,bool On=false,C Hue=C::White){
        Buttons.Add({Id,X,Y,Width,Height});
        bool Focused=Selected==Id;
        if(Main){
            // A continuous gold gradient, including the two tapered tips.
            float Mid=Y+Height/2,End=X+Width,Tip=Height*.2f;
            FVector2D Corners[]={{X,Mid},{X+Tip,Y},{X+Width/2,Y},{End-Tip,Y},
                                 {End,Mid},{End-Tip,Y+Height},{X+Width/2,Y+Height},{X+Tip,Y+Height}};
            auto Gilt=[&](double Px){
                float U=1-FMath::Abs(float(Px-X)*2/Width-1);
                C Shade=FMath::Lerp(C(.49,.28,.089),C(1,.84,.48),U);
                return Focused?FMath::Lerp(Shade,Ivory,.42f):Shade;
            };
            TArray<FCanvasUVTri> Tris;
            for(int I=0;I<8;I++){
                const auto& A=Corners[I];const auto& B=Corners[(I+1)%8];
                FCanvasUVTri Tri{};
                Tri.V0_Pos=FVector2D(X+Width/2,Mid)*K;Tri.V1_Pos=A*K;Tri.V2_Pos=B*K;
                Tri.V0_Color=Gilt(X+Width/2);Tri.V1_Color=Gilt(A.X);Tri.V2_Color=Gilt(B.X);
                Tris.Add(Tri);
            }
            FCanvasTriangleItem Badge(Tris,GWhiteTexture);
            Canvas->DrawItem(Badge);
            for(float DY:{4.f,Height-5.f})Rect(X+Height*.2,Y+DY,Width-.4*Height,1,C(.16,.07,.015,.7));
        }else{
            C Pane=On?C(Hue.R*.10f,Hue.G*.10f,Hue.B*.10f,.86f):Focused?C(.13,.092,.041,.94):C(.004,.013,.024,.8);
            Rect(X,Y,Width,Height,Pane);
            Frame(X,Y,Width,Height,On?Hue:Focused?Gold:C(.62,.72,.77,.32),On?1.6f:1.f);
        }
        if(Focused)Frame(X-3,Y-3,Width+6,Height+6,Ivory,1.6f);
    };
    auto Button=[&](int Id,float X,float Y,float Width,float Height,const FString& Title,bool Main=false){
        Key(Id,X,Y,Width,Height,Main);
        Text(X+Width/2,Y+Height*.49f,Title,Main?24:21,Main?C(.024,.012,.004):Selected==Id?Ivory:White,true,true,Width-24);
    };
    auto Utf=[](const char* S){return FString(UTF8_TO_TCHAR(S));};
    // Use the same school sigil, typography and focus treatment when
    // choosing a starting wizard or transferring into a surviving ally.
    auto WizardCard=[&](int Id,int School,float Left,float Top,float CW,bool Small,bool On,float Life=-1.f){
        const bool Survivor=Life>=0;
        const float CH=Small?52:Survivor?134:114;
        const C Hue=Tint[School];
        Key(Id,Left,Top,CW,CH,false,On,Hue);
        if(!Small)Art(FString::Printf(TEXT("sigil%d.png"),School),Left+CW*.5-24,Top+(Survivor?11:15),48,48,Hue);
        Text(Left+CW*.5,Top+(Small?26:Survivor?76:86),Utf(Night::roster[School].name),21,On?Hue:White,true,true,CW-10);
        if(Survivor){
            Text(Left+CW*.5,Top+102,FString::Printf(TEXT("%d%% HP"),FMath::CeilToInt(100*Life)),18,White,false,true,CW-18);
            Rect(Left+16,Top+118,CW-32,4,C(.09f,.13f,.16f));
            Rect(Left+16,Top+118,(CW-32)*Life,4,Hue);
        }
    };
    bool Home=Page==Screen::Home&&!PartyActive(),Choose=Page==Screen::Choose&&!PartyActive();
    if(!Menu&&!InGamePanel&&(G.over||G.won)){DrawFinished(Canvas,W,H,K,Rect,Frame,Text,Button,WizardCard);return;}
    if(InGamePanel){
        Rect(0,0,W,H,C(.001,.004,.009,Page==Screen::Vigil?.45f:.66f));
    }else if(!Reading()){
        Art(Home||Page==Screen::Request||Page==Screen::Settings||Page==Screen::LensOptions||Page==Screen::Guides?TEXT("title.jpg"):Page==Screen::Adventure?TEXT("level3.jpg"):TEXT("level4.jpg"),0,0,W,H,C::White,true);
        for(int I=0;I<160;I++)Rect(W*I/220,0,W/220,H,C(.001,.004,.012,.78f*(1-I/160.f)));
    }
    if(Page==Screen::Controls&&(!PartyActive()||InGamePanel||Gathering())){
        DrawControls(W,H,Rect,Frame,Art,Text,Key,Button);return;
    }
    if(InGamePanel&&(Page==Screen::Vigil||Page==Screen::ExitCheck)){
        const bool Exit=Page==Screen::ExitCheck,OnlineNow=PartyPlaying;
        const float PanelW=538,PanelH=Exit?368:556;
        // The virtual canvas is at least 1320 × 800, even in portrait.
        const float M=W*.5f-(Exit?0.f:292.f),L=M-PanelW*.5f,T=(H-PanelH)*.5f;
        if(!Exit){
            if(InSky()||InDraw())DrawChapterChart(L+PanelW+28,T,Rect,Frame,Text);
            else DrawChart(Canvas,L+PanelW+28,T,K,Rect,Frame,Text);
        }
        const auto& Player=G.player(Seat);
        Rect(L,T,PanelW,PanelH,C(.002,.008,.016,.95f));
        Frame(L,T,PanelW,PanelH,C(.63,.43,.2,.72),1.4f);
        for(float D:{T,T+PanelH-2}){
            Rect(M-102,D,204,2,Gold);
            Rect(M-4,D-3,8,8,Gold);
        }
        const TCHAR* Regions[]={TEXT("THE SALT WAKE"),TEXT("THE INVERTED SEA"),TEXT("THE DEAD ENGINE"),TEXT("ASTRA'S WORLD")};
        Text(M,T+43,G.adventure?FString(AdventureTitle(RunChapter)):G.map!=4?FString(RealmName(G.map)):FString(TEXT("ASTRA'S WORLD     /     "))+ (OnlineNow?TEXT("ONLINE PARTY"):G.crossing.depth==3?TEXT("THE LAST HOUR"):Regions[G.crossing.depth]),17,Gold,false,true,PanelW-50);
        Text(M,T+99,Exit?(RestartingLevel?TEXT("Restart chapter?"):OnlineNow?(Waiting.Enabled?TEXT("End the match?"):TEXT("End the party?")):TEXT("Leave this run?")):OnlineNow?TEXT("Party menu"):G.adventure?TEXT("Adventure paused"):TEXT("Vigil paused"),44,Ivory,true,true,PanelW-52);
        Text(M,T+151,G.adventure?ChapterTask():FString::Printf(TEXT("Wave %02d      ·      %d slain      ·      %d XP"),G.wave,G.kills,Player.xp),G.adventure?20:24,White,false,true,PanelW-48);
        Rect(L+45,T+187,PanelW-90,1,C(.9,.68,.36,.4));
        if(Exit){
            Text(M,T+221,RestartingLevel?TEXT("You’ll return to the start of this chapter."):OnlineNow?Waiting.Enabled&&Waiting.Lead()?TEXT("Everyone returns to the party."):TEXT("Leaving ends the run for everyone."):TEXT("Your current run will end."),22,Fog,false,true);
            Button(Back,L+42,T+264,215,59,TEXT("Cancel"),true);
            Button(RestartingLevel?ConfirmRestart:EndRun,L+281,T+264,215,59,RestartingLevel?TEXT("Restart"):OnlineNow?Waiting.Enabled?(Waiting.Lead()?TEXT("End match"):TEXT("Leave party")):TEXT("End party"):TEXT("Main menu"));return;
        }
        const float A=L+45,B=PanelW-90;
        if(OnlineNow){
            // Render the latest synchronized party state even while the panel is open.
            for(int i=0;i<PartyCount;++i){
                const auto& Member=G.party[i];
                const auto& Stats=G.player(i);
                const float Row=T+203+i*30;
                Text(A,Row,PartyNames[i],18,i==Seat?Gold:White,false,false,159);
                Text(A+170,Row,FString::Printf(TEXT("Lv %d"),Stats.characterLevel),17,Fog);
                Text(A+236,Row,Member.hp>0?FString::Printf(TEXT("%d HP"),FMath::CeilToInt(Member.hp)):FString(TEXT("Down")),17,Member.hp>0?White:Gold);
                Text(A+337,Row,FString::Printf(TEXT("%d shards"),Stats.mana),17,Fog,false,false,110);
            }
            Button(ResumeRun,A,T+330,B,53,TEXT("Resume"),true);
            const float Half=(B-16)*.5f;
            Button(Guides,A,T+394,Half,47,TEXT("Guides"));
            Button(Settings,A+Half+16,T+394,Half,47,TEXT("Settings"));
            Button(Controls,A,T+451,Half,47,TEXT("My controls"));
            Button(QuitRun,A+Half+16,T+451,Half,47,Waiting.Enabled&&Waiting.Lead()?TEXT("End match"):TEXT("Leave party"));
            Text(M,T+514,Waiting.Enabled&&Waiting.Lead()?TEXT("End match returns everyone to mode selection."):TEXT("The fight continues. Leaving ends the run for everyone."),17,Gold,false,true,PanelW-46);
            return;
        }
        Button(ResumeRun,A,T+216,B,65,TEXT("Resume"),true);
        Button(Guides,A,T+297,B,53,TEXT("Guides"));
        Button(Settings,A,T+361,B,53,TEXT("Settings"));
        if(G.adventure){
            const float Half=(B-16)*.5f;
            Button(RestartRun,A,T+425,Half,53,TEXT("Restart chapter"));
            Button(QuitRun,A+Half+16,T+425,Half,53,TEXT("Main menu"));
        }else Button(QuitRun,A,T+425,B,53,TEXT("Main menu"));
        Text(M,T+514,
            FString::Printf(TEXT("%s     /     Level %d     /     %d shards"),UTF8_TO_TCHAR(Night::roster[G.party[Seat].type].name),Player.characterLevel,Player.mana),19,Fog,false,true,PanelW-46);
        return;
    }
    if(Home){
        float Width=FMath::Min(W*.421f,641.f),X=W*.255f-Width/2,Y=H*.5f-318;
        float Half=(Width-12)/2;
        Art(TEXT("logo.png"),X-Width*.05f,Y,Width*1.10f,Width*.415f);
        Y+=285;
        Button(Endless,X,Y,Half,66,TEXT("Endless Survival"),true);
        Button(Adventure,X+Half+12,Y,Half,66,TEXT("Adventure"),true);
        Button(Online,X,Y+81,Half,56,TEXT("Online Party"));
        Button(Guides,X+Half+12,Y+81,Half,56,TEXT("Guides"));
        Button(Settings,X,Y+149,Half,56,TEXT("Settings"));
        Button(Request,X+Half+12,Y+149,Half,56,TEXT("Feature Request"));
        Rect(X,Y+235,Width,1,C(.91,.66,.36,.5));
        const TCHAR* Labels[]={TEXT("BEST WAVE"),TEXT("FURTHEST BOSS"),TEXT("BOSSES DEFEATED")};
        const auto record=RecordMap==4?FGroundRecord{BestWave,BestBoss,Reached}:LocalRecords[RecordMap];
        int Records[]={record.Waves,record.Encounter,record.Slain};
        for(int I=0;I<3;I++){
            float Mid=X+Width*(I+.5f)/3;
            Text(Mid,Y+266,Labels[I],15,Gold,false,true);
            Text(Mid,Y+299,FString::Printf(TEXT("%02d"),Records[I]),29,Ivory,true,true);
        }
        const TCHAR* BossNames[]={TEXT("Bell Prior"),TEXT("Sirocco"),TEXT("Asterion"),TEXT("Dawn & Dusk"),TEXT("Last Astronomer"),TEXT("Last Hour")};
        FString Footer=FString(RealmName(RecordMap));
        if(RecordMap==4&&Reached>0)Footer+=FString::Printf(TEXT("     /     %s   ·   Crossing %d"),BossNames[(Reached-1)%6],1+(Reached-1)/6);
        if(RecordMap!=4&&record.Encounter>0){
            const TCHAR* dragons[]={TEXT("Warden"),TEXT("Elder"),TEXT("Ancient"),TEXT("Big Mamma"),TEXT("Big Pappa")};
            Footer+=FString(TEXT("    /    "))+dragons[FMath::Min(4,record.Encounter-1)];
        }
        Text(X+Width*.5f,Y+344,Footer,18,Fog,false,true,Width);
        return;
    }
    float Width=Reading()?610:596,X=W*.045f+34,Y=(H-706)/2;
    const bool DuoDraft=CouchPair&&(Choose||Page==Screen::Adventure)&&!PartyActive();
    if((DuoDraft&&Picked&&SecondPicked)||(InWaitingRoom()&&Waiting.Count>0)){
        const FString pair=InWaitingRoom()?Waiting.Picture():FString::Printf(TEXT("duo%d%d.png"),FMath::Min(Hero,CouchHero),FMath::Max(Hero,CouchHero));
        if(!Gallery.Contains(pair)){
            if(auto* image=FImageUtils::ImportFileAsTexture2D(DataDir()/TEXT("Menu")/pair))
                Gallery.Add(pair,TStrongObjectPtr<UTexture2D>(image));
        }
        if(auto* image=Gallery.Find(pair)){
            const float ratio=float(image->Get()->GetSizeX())/image->Get()->GetSizeY();
            // Frame the faces in the exposed space. The paired paintings
            // are wider than the trio and quartet and have asymmetric poses.
            const float left=X+Width+34,available=W-left;
            // Protect the complete heads and headpieces, with a margin on both
            // sides of the remaining viewport even on a 4:3 window.
            float span=.88f,mid=.5f;
            if(pair==TEXT("duo01.png")){span=.71f;mid=.487f;}
            else if(pair==TEXT("duo02.png")){span=.55f;mid=.56f;}
            else if(pair==TEXT("duo03.png")){span=.58f;mid=.535f;}
            else if(pair==TEXT("duo12.png")){span=.72f;mid=.515f;}
            else if(pair==TEXT("duo13.png")){span=.46f;mid=.5f;}
            else if(pair==TEXT("duo23.png")){span=.69f;mid=.446f;}
            const float height=FMath::Min(H*.99f,available/(span*ratio));
            Art(pair,left+available*.5f-height*ratio*mid,H-height,height*ratio,height);
        }
    }else if((Choose||Page==Screen::Adventure)&&(Picked||(DuoDraft&&SecondPicked))&&!PartyActive()){
        const float left=X+Width+34,available=W-left;
        float Tall=FMath::Min(H*1.14f,available*1.65f);
        Art(FString::Printf(TEXT("hero%d.png"),Picked?Hero:CouchHero),left+available*.5f-Tall/3,FMath::Max(H*.03f,H-Tall),Tall*2/3,Tall);
    }
    Rect(X-34,Y-12,Width+68,730,C(.002,.006,.013,Reading()?.96f:.9f));
    for(float DY:{-12.f,717.f})Rect(X-34,Y+DY,Width+68,1,C(.98,.65,.30,.6));
    auto Heading=[&](const FString& Line,const FString& Caption){
        Text(X,Y+41,Caption,17,Gold);
        Text(X,Y+91,Line,43,Ivory,true,false,Width);
    };
    auto Footer=[&](int Id=0,const FString& Line=TEXT("")){
        Button(Back,X,Y+619,145,55,TEXT("Back"));
        if(Id)Button(Id,X+Width-311,Y+616,311,61,Line,true);
        if(!Note.IsEmpty())Text(X,Y+582,Note,20,Gold,false,false,Width);
    };
    auto Cards=[&](float Top,bool Small){
        for(int I=0;I<4;I++){
            const float CW=(Width-30)/4;
            WizardCard(ChooseHero+I,I,X+I*(CW+10),Top,CW,Small,Small?I==PreviewHero:Picked&&Hero==I);
        }
    };
    if(InWaitingRoom()){
        DrawGather(X,Y,Width,Heading,Rect,Text,Button,Key,WizardCard);return;
    }
    if(PartyActive()&&!InGamePanel&&!Gathering()){
        Heading(TEXT("Online Party"),TEXT("NIGHTWARD    /    PRIVATE RELAY"));
        Text(X,Y+215,PartyStatus,25,PartyFailed?Gold:Blue,false,false,Width);Footer();return;
    }
    if((Choose||Page==Screen::Adventure)&&!Joining)
        Button(CouchToggle,X+Width-152,Y+17,152,44,DuoDraft?TEXT("Players  ·  2"):TEXT("Players  ·  1"));
    if(DuoDraft){
        const bool story=Page==Screen::Adventure;
        const float half=(Width-12)/2;
        Text(X,Y+40,story?TEXT("ADVENTURE    /    TWO WIZARDS"):TEXT("ENDLESS    /    TWO WIZARDS"),17,Gold);
        for(int i=0;i<4;i++){
            const float card=(Width-30)/4, left=X+i*(card+10);
            const bool one=Picked&&Hero==i,two=SecondPicked&&CouchHero==i;
            WizardCard(ChooseHero+i,i,left,Y+81,card,false,one||two);
            if(one||two)Text(left+card/2,Y+207,one?TEXT("P1"):TEXT("P2"),16,one?Blue:Gold,false,true);
        }
        for(int i=0;i<2;i++){
            const float l=X+i*(half+12);
            Key(i?CouchSecond:CouchFirst,l,Y+227,half,45,false,i==Picking,i?Gold:Blue);
            const auto name=(i?SecondPicked:Picked)?Utf(Night::roster[i?CouchHero:Hero].name):FString(TEXT("Choose wizard"));
            Text(l+half/2,Y+249,(i?TEXT("P2   ·   "):TEXT("P1   ·   "))+name,20,i?Gold:Blue,true,true,half-16);
        }
        Text(X,Y+304,story?TEXT("STARTING CHAPTER"):TEXT("CHOOSE YOUR GROUND"),17,Gold);
        for(int i=0;i<4;i++){
            const float l=X+(i%2)*(half+12),y=Y+325+(i/2)*57;
            const bool on=story?Chapter==i+1:GroundChoice==i;
            Key(Destination+i,l,y,half,49,false,on,Blue);
            Text(l+half*.5f,y+24,story?AdventureTitle(i+1):RealmName(i?i-1:4),20,on?Blue:White,true,true,half-16);
        }
        Button(CouchDevice,X,Y+456,story?Width:half,53,TwoPads?TEXT("Two controllers"):TEXT("Keyboard + controller"));
        if(!story)Button(FriendsToggle,X+half+12,Y+456,half,53,Friends?TEXT("CPU allies  ·  On"):TEXT("CPU allies  ·  Off"));
        Text(X,Y+545,TwoPads?FString::Printf(TEXT("Press A on each controller    ·    %d / 2 ready"),int(CouchID[0]>=0)+int(CouchID[1]>=0)):
             CouchID[1]<0?TEXT("Press A on the controller to join."):TEXT("Controller ready    ·    Shared camera"),19,Fog,false,false,Width);
        Footer(Launch,story?TEXT("Begin level"):TEXT("Enter the fray"));return;
    }
    if(Choose){
        Text(X,Y+41,Joining?TEXT("ONLINE PARTY    /    CHOOSE YOUR WIZARD"):TEXT("CHOOSE YOUR WIZARD"),18,Gold);
        Cards(Y+81,false);
        Rect(X,Y+230,Width,1,C(1,.72,.35,.35));
        const bool storyParty=Joining&&PartyAdventure;
        if(Joining)Button(PartyMode,X,Y+239,Width,45,storyParty?TEXT("Mode   ·   Adventure"):TEXT("Mode   ·   Endless Survival"));
        else Text(X,Y+267,TEXT("C H O O S E   Y O U R   G R O U N D"),16,Gold);
        float Half=(Width-12)/2;
        for(int I=0;I<4;++I){
            const float Left=X+(I%2)*(Half+12),Top=Y+293+I/2*61;
            const bool On=storyParty?Chapter==I+1:GroundChoice==I;
            Key(Destination+I,Left,Top,Half,54,false,On,Blue);
            Text(Left+Half*.5,Top+27,storyParty?AdventureTitle(I+1):RealmName(I?I-1:4),21,On?Blue:White,true,true,Half-20);
        }
        if(Joining){
            Button(NameField,X,Y+419,Half,58,Editing==NameField?Alias+TEXT("|"):Alias.IsEmpty()?TEXT("Enter name"):Alias);
            Button(PartySize,X+Half+12,Y+419,Half,58,FString::Printf(TEXT("Players  ·  %d"),PartyCount));
            Button(Controls,X,Y+492,Half,54,TEXT("My controls"));
            Button(Settings,X+Half+12,Y+492,Half,54,TEXT("Settings"));
            if(Note.IsEmpty())Text(X,Y+582,storyParty?TEXT("Everyone must choose the same chapter."):TEXT("The first wizard to join chooses the ground."),20,Fog);
        }else{
            const TCHAR* Lore[]={TEXT("Face six guardians and turn back time to heal a broken world."),TEXT("Restore the mirror gates and open the Sanctum."),TEXT("Climb to the Caldera before the mountain erupts."),TEXT("Wake the dragon or disturb the three ancient trees.")};
            Text(X,Y+450,Lore[GroundChoice],20,Fog,false,false,Width);
            Button(FriendsToggle,X,Y+492,Half,54,Friends?TEXT("CPU allies  ·  On"):TEXT("CPU allies  ·  Off"));
            Button(View,X+Half+12,Y+492,Half,54,First?TEXT("First person"):TEXT("Third person"));
        }
        Footer(Launch,Joining?TEXT("Join party"):TEXT("Enter the fray"));return;
    }
    if(Page==Screen::Adventure){
        Heading(TEXT("Adventure"),TEXT("NIGHTWARD    /    THE PURSUIT"));
        Cards(Y+146,false);
        Text(X,Y+299,TEXT("CHOOSE STARTING LEVEL"),18,Gold);
        float Half=(Width-12)/2;
        for(int I=0;I<4;I++){
            float Left=X+(I%2)*(Half+12),Top=Y+337+I/2*75;
            bool On=Chapter==I+1;
            Key(Destination+I,Left,Top,Half,62,false,On,Blue);
            FString Value=FString::Printf(TEXT("%d   %s%s"),I+1,AdventureTitle(I+1),(ClearedChapters&(1<<I))?TEXT("   ·   Clear"):TEXT(""));
            Text(Left+Half*.5,Top+31,Value,20,On?Blue:White,true,true,Half-22);
        }
        const TCHAR* lore[]={TEXT("Follow the trail into Aster’s flooded crypt."),TEXT("Chase Aster through the storm on a winged unicorn."),TEXT("Call Aster’s bluff in three trials and a smoke duel."),TEXT("Follow three echoes through the veil.")};
        Text(X,Y+516,lore[Chapter-1],21,White,false,false,Width);
        const int capacity=FMath::RoundToInt(Night::capacityAtLevel(Chapter));
        Text(X,Y+558,FString::Printf(TEXT("Level %d     ·     %d HP     ·     %d mana     ·     %.1f× primary attack"),Chapter,capacity,capacity,Night::primaryAttackAtLevel(Chapter)),20,Fog,false,false,Width);
        Footer(Launch,TEXT("Begin adventure"));return;
    }
    if(Page==Screen::ResetStory){
        Heading(TEXT("Reset Adventure?"),TEXT("NIGHTWARD    /    ON THIS DEVICE"));
        Text(X,Y+185,TEXT("Clear chapter completions and return to Chapter 1."),22,White,false,false,Width);
        Text(X,Y+226,TEXT("Endless records and controller layouts will stay saved."),20,Fog,false,false,Width);
        Button(Back,X,Y+322,Width,62,TEXT("Cancel"),true);
        Button(ConfirmReset,X,Y+404,Width,58,TEXT("Reset Adventure"));return;
    }
    if(Page==Screen::Settings||Page==Screen::LensOptions){
        auto Setting=[&](int Id,int Index,const TCHAR* Label,const TCHAR* Value){
            const bool CameraPage=Page==Screen::LensOptions;
            const float Top=Y+(CameraPage?319+Index*42.f:120+Index*27.f);
            Key(Id,X,Top,Width,CameraPage?38:25);
            Text(X+16,Top+(CameraPage?19:13),Label,20,White);
            Text(X+Width-117,Top+(CameraPage?19:13),Value,20,Selected==Id?Ivory:Blue,false,true,208);
        };
        auto Slider=[&](int Id,float Top,const TCHAR* Name,const FString& Value){
            const float L=X+TrackLeft,Len=Width-TrackLeft-TrackRight,Mid=Top+21;
            const float U=float(ScaleValue(Id)-ScaleMin(Id))/(ScaleMax(Id)-ScaleMin(Id)),Knob=L+U*Len;
            const C Accent=Id==Selected?Gold:Blue;
            Key(Id,X,Top,Width,42);
            Text(X+16,Mid,Name,21,White,false,false,TrackLeft-32);
            Rect(L,Mid-3,Len,6,C(.09,.14,.18));
            if(U>0)Rect(L,Mid-3,U*Len,6,Accent);
            Rect(Knob-6,Mid-11,12,22,Accent);Rect(Knob-1,Mid-7,2,14,C(.01,.035,.065));
            Text(X+Width-46,Mid,Value,21,Accent,false,true,70);
        };
        if(Page==Screen::LensOptions){
            Heading(TEXT("Camera"),TEXT("SETTINGS    /    THIS DEVICE"));
            Slider(DistanceScale,Y+126,TEXT("Follow distance"),FString::Printf(TEXT("%d%%"),10*Boom));
            Slider(ShakeScale,Y+172,TEXT("Camera shake"),FString::Printf(TEXT("%d%%"),10*Rumble));
            Slider(SmoothingScale,Y+218,TEXT("Smoothing"),FString::Printf(TEXT("%d%%"),10*Damping));
            Slider(BlurScale,Y+264,TEXT("Motion blur"),FString::Printf(TEXT("%d%%"),10*Blur));
            Setting(AutoFOV,0,TEXT("Dynamic field of view"),DynamicField?TEXT("On"):TEXT("Off"));
            Setting(CineFinish,1,TEXT("Cinematic executions"),ExecutionView?TEXT("On"):TEXT("Off"));
            Setting(LeftSide,2,TEXT("Casting shoulder"),LeftRig?TEXT("Left"):TEXT("Right"));
            Setting(HelpFrame,3,TEXT("Combat framing"),Framing?TEXT("On"):TEXT("Off"));
            Setting(SteadyCamera,4,TEXT("Reduce camera motion"),ReduceMotion?TEXT("On"):TEXT("Off"));
            Setting(HandStyle,5,TEXT("First-person hands"),IllustratedHands?TEXT("Illustrated"):TEXT("Modeled"));
            Text(X,Y+587,ReduceMotion?TEXT("Reduced motion overrides shake, blur, dynamic zoom and execution cuts."):
                TEXT("Follow distance, shoulder and combat framing affect third person."),19,Fog,false,false,Width);
            Footer();return;
        }
        Heading(TEXT("Settings"),TEXT("NIGHTWARD    /    THIS DEVICE"));
        Setting(View,0,TEXT("View"),SharedRun()?TEXT("Shared"):First?TEXT("First person"):TEXT("Third person"));
        Setting(InputPreset,1,TEXT("Input style"),KeyboardName());
        Setting(Lock,2,TEXT("Focus lock  ·  Auto aim"),AimLabel());
        Setting(Quality,3,TEXT("Graphics"),Fast?TEXT("Performance"):TEXT("Full resolution"));
        Setting(DimFlashes,4,TEXT("Reduce flashes"),ReduceFlashes?TEXT("On"):TEXT("Off"));
        Setting(SteadyCamera,5,TEXT("Reduce camera motion"),ReduceMotion?TEXT("On"):TEXT("Off"));
        Setting(FlipY,6,TEXT("Right stick  ·  Vertical (Y)"),InvertStickY?TEXT("Inverted"):TEXT("Normal"));
        Setting(FlipX,7,TEXT("Right stick  ·  Horizontal (X)"),InvertStickX?TEXT("Inverted"):TEXT("Normal"));
        Setting(LocalGod,8,TEXT("God Mode  ·  Saved spells"),SoloGod?TEXT("Solo only"):TEXT("Off"));
        Setting(MusicSwitch,9,TEXT("Music"),MusicMode==0?TEXT("Off"):MusicMode==1?TEXT("Soft"):TEXT("Full"));
        Setting(SoundSwitch,10,TEXT("Sound"),SoundEnabled?TEXT("On"):TEXT("Off"));
        Setting(OpenLens,11,TEXT("Camera"),TEXT("Adjust  ›"));
        Slider(MouseScale,Y+448,TEXT("Mouse / trackpad"),FString::Printf(TEXT("%.1f×"),MouseGain/.13f));
        Slider(PadScale,Y+492,TEXT("Right stick speed"),FString::Printf(TEXT("%.2f×"),StickSpeed*.25f));
        Slider(VolumeScale,Y+536,TEXT("Master volume"),FString::Printf(TEXT("%d%%"),Volume*10));
        const TCHAR* Hint=Selected==Lock?
            (AimMode==0?TEXT("Hold focus to lock. Flick sideways for targets or vertically for weak points."):
             AimMode==1?TEXT("Focus with LT or the mouse wheel to lock on in first or third person."):
             TEXT("Focus narrows your view while you aim manually.")):
            Selected==InputPreset?TEXT("Select mouse or trackpad shortcuts. Xbox controls are always available."):
            Selected==MusicSwitch?TEXT("Change the score without affecting dialogue or combat sounds."):
            Selected==SoundSwitch?TEXT("Mute all sound without changing your volume or music preferences."):
            Selected==LocalGod?(SoloGod&&LocalSpells.IsEmpty()?TEXT("No saved spells found. Create one in the personal launcher."):TEXT("Solo only. Switch with D-pad up or down and tap Y to cast.")):
            Selected==OpenLens?TEXT("Adjust framing, shoulder, shake, zoom, smoothing and execution shots."):
            Selected==Controls?TEXT("See bindings for keyboard, mouse, trackpad and Xbox."):
            Selected==DimFlashes?TEXT("Softens bright effects and removes health bar flashes."):
            Selected==SteadyCamera?TEXT("Steadier cutscenes, less zoom and no motion blur."):
            Selected==FlipY?TEXT("Normal looks up when you push the right stick up."):
            Selected==FlipX?TEXT("Normal looks right when you push the right stick right."):
            TEXT("Drag a slider or use left and right to adjust.");
        Text(X,Y+597,Hint,19,Fog,false,false,Width);
        if(Menu&&!SetupLink&&!Joining&&ClearedChapters){
            Button(Back,X,Y+619,117,55,TEXT("Back"));
            Button(ResetProgress,X+128,Y+619,245,55,TEXT("Reset Adventure"));
            Button(Controls,X+384,Y+619,Width-384,55,TEXT("Controls"),true);
        }else Footer(Controls,TEXT("Controls"));
        return;
    }
    if(Page==Screen::Request){
        Heading(TEXT("Feature Request"),TEXT("NIGHTWARD    /    LOCAL FEEDBACK"));
        Text(X,Y+143,TEXT("What would you change? Your request is saved on this Mac."),21,Fog,false,false,Width);
        Key(IdeaField,X,Y+183,Width,197,false,Editing==IdeaField,Blue);
        FString Draft=Idea+(Editing==IdeaField?TEXT("|"):TEXT(""));
        if(Draft.IsEmpty())Draft=TEXT("Write an idea…");
        for(int I=0;I*50<Draft.Len();I++)Text(X+17,Y+206+24*I,Draft.Mid(50*I,50),20,White,false,false,Width-34);
        float Half=(Width-12)/2;
        Button(Category,X,Y+407,Half,58,Topic());
        Button(Subject,X+Half+12,Y+407,Half,58,SubjectName());
        Button(Ground,X,Y+478,Width,55,PlaceName());
        Footer(SaveIdea,TEXT("Save request"));return;
    }
    if(Page==Screen::Guides){
        if(InGamePanel&&G.nacre.serial){
            struct FWitness {const TCHAR *Name,*Clue,*Story;};
            static const FWitness Journal[]={
#include "Memories.inl"
            };
            float Left=X+Width+80,Span=W-Left-62;
            Rect(Left-24,Y-12,Span+48,730,C(.002,.008,.015,.9));
            Text(Left,Y+54,TEXT("Pearl voices"),32,Ivory,true);
            for(int I=0;I<7;I++){
                const bool Found=(G.nacre.mask&(1<<I))!=0;
                float Top=Y+118+I*82;
                Text(Left,Top,Journal[I].Name,21,Found?Blue:Gold);
                FString Line=Found?Journal[I].Story:Journal[I].Clue;
                int Cut=Line.Len();
                if(Cut>59){Cut=59;while(Cut>0&&Line[Cut]!=TCHAR(' '))--Cut;}
                Text(Left,Top+24,Line.Left(Cut),18,White,false,false,Span);
                if(Cut<Line.Len())Text(Left,Top+45,Line.Mid(Cut+1),18,White,false,false,Span);
            }
        }
        Heading(TEXT("Guides"),TEXT("NIGHTWARD    /    ASTRA'S WORLD"));
        Button(Book,X,Y+241,Width,78,TEXT("Spellbook"),true);
        Button(Shards,X,Y+337,Width,69,TEXT("Shard guide"));
        Footer();return;
    }
    if(Page==Screen::Book){
        if(Reading())for(int I=0;I<Night::MaxDead;I++){
            const auto& Target=G.dead[I];
            FVector2D Pixel;
            if(Target.hp<=0||!PC->ProjectWorldLocationToScreen(EnemyCrown[I]*100.,Pixel,true))continue;
            float Left=Pixel.X/K-22,Top=Pixel.Y/K;
            if(Left<X+Width+36||Top<10||Top>H-10)continue;
            Rect(Left-1,Top-1,46,6,C(.005,.009,.012,.9));
            Rect(Left,Top,44*Target.hp/Target.maxHp,4,C(.93,.17,.11));
        }
        const auto& Mage=Night::roster[PreviewHero];
        Text(X,Y+36,InGallery()?TEXT("God Mode"):TEXT("Spellbook"),36,Ivory,true);
        if(InGamePanel){
            if(PreviewHero!=G.party[Seat].type)Text(X+Width-105,Y+34,TEXT("FIELD GUIDE"),17,Gold,false,true);
        }
        else {
            Button(ReplayDemo,X+Width-346,Y+12,118,47,TEXT("Replay"));
            Button(View,X+Width-218,Y+12,218,47,BookFirst?TEXT("Third person"):TEXT("First person"));
            // Count actual lost HP rather than overkill, and never count the
            // same walker twice during a sustained field or turret burst.
            int Touched=0,Active=0;
            float Lost=0;
            for(int I=0;I<DemoTargets;I++){
                const auto& Target=G.dead[I];
                Lost+=FMath::Clamp(Target.maxHp-Target.hp,0.f,Target.maxHp);
                if(DemoHitMask&(1<<I))++Touched;
            }
            for(const auto& Field:G.zones)if(Field.life>0&&Field.owner==0){
                if(G.spell(Field.slot).kind==Night::sentry)++Active;
                if(PreviewHero==3&&Field.slot==8)Active+=2; // Eclipse's paired demons
            }
            const auto& SubjectPlayer=G.party[0];
            const int Seeds=G.sentryAmmo(0);
            FString Result=FString::Printf(TEXT("%d / %d hit     ·     %d defeated     ·     %.1f HP lost"),Touched,DemoTargets,G.kills,Lost);
            if(DemoRest>0)Result=TEXT("Targets restored");
            else if(SubjectPlayer.shield>0)Result=FString::Printf(TEXT("%.0f shield     ·     %.1fs left"),SubjectPlayer.shield,SubjectPlayer.shieldTime);
            else if(SubjectPlayer.boostTime>0)Result=FString::Printf(TEXT("%.2f× speed     ·     %.1fs left"),SubjectPlayer.boost,SubjectPlayer.boostTime);
            else if(DemoBaseHP==40&&SubjectPlayer.hp>DemoBaseHP){
                const FString Aid=FString::Printf(TEXT("%.0f HP restored"),SubjectPlayer.hp-DemoBaseHP);
                Result=Touched?Result+TEXT("     ·     ")+Aid:Aid;
            }
            const float Centre=.5f*(X+Width+34+W),Panel=FMath::Min(500.f,W-X-Width-76.f);
            const float Floor=H-64;
            Rect(Centre-Panel*.5f,Floor-22,Panel,44,C(.005,.012,.025,.9f));
            Rect(Centre-Panel*.5f,Floor-22,Panel,1,Tint[PreviewHero]);
            Text(Centre,Floor,Result,21,DemoRest>0?Blue:Ivory,false,true,Panel-22);
            if(Active){
                FString Summons=FString::Printf(TEXT("%d summon%s active"),Active,Active==1?TEXT(""):TEXT("s"));
                if(Seeds>0)Summons+=FString::Printf(TEXT("    ·    %d seeds left"),Seeds);
                Rect(Centre-Panel*.5f,Floor-57,Panel,35,C(.005,.012,.025,.84f));
                Text(Centre,Floor-40,Summons,19,Tint[PreviewHero],false,true,Panel-20);
            }
        }
        Cards(Y+83,true);
        if(InGallery()){DrawVault(X,Y,Width,Text,Rect,Button,Key);return;}
        Text(X+9,Y+166,TEXT("SPELL"),16,Gold);
        if(InGamePanel)Text(X+191,Y+166,TEXT("SOURCE"),16,Gold);
        Text(X+(InGamePanel?305:261),Y+166,TEXT("CATEGORY"),16,Gold);
        Text(X+430,Y+166,TEXT("MANA"),16,Gold);Text(X+507,Y+166,TEXT("COOLDOWN"),16,Gold);
        for(int I=0;I<10;I++){
            float Top=Y+186+I*37;
            const auto& Entry=Mage.spells[I];
            Key(ChooseSpell+I,X,Top,Width,33,false,I==Spell,Tint[PreviewHero]);
            const bool Known=FieldLearned(I);
            if(InGamePanel){
                const FString Access=I<3?FString(TEXT("Starter")):I<7?FString::Printf(TEXT("Level %d"),2*(I-2)):FString(TEXT("Chest only"));
                Text(X+191,Top+16,Access,17,Known?Blue:Fog,false,false,107);
                if(Known){
                    Rect(X+10,Top+12,7,7,Blue);
                    if(Spell==I)Frame(X+7,Top+9,13,13,Blue);
                }
            }
            Text(X+(InGamePanel?25:9),Top+16,Utf(Entry.name),19,I==Spell?Tint[PreviewHero]:White,false,false,InGamePanel?159:239);
            Text(X+(InGamePanel?305:261),Top+16,Utf(Entry.category),18,Fog,false,false,InGamePanel?117:157);
            Text(X+448,Top+16,FString::FromInt(Night::spellManaCost(I)),19,White,false,true);
            Text(X+545,Top+16,FString::Printf(TEXT("%.1fs"),Entry.cooldown),19,White,false,true);
        }
        Text(X,Y+582,Utf(Mage.spells[Spell].description),21,Ivory,false,false,Width);
        FString Type=Utf(Mage.spells[Spell].category);
        const TCHAR* Meaning=Type==TEXT("Attack")?TEXT("Deals direct or area damage."):
            Type==TEXT("Defense")?TEXT("Protects against incoming hits."):
            Type==TEXT("Healing")?TEXT("Restores lost health."):
            Type==TEXT("Control")?TEXT("Disrupts enemy movement."):
            Type==TEXT("Summon")?TEXT("Calls an ally to fight for you."):TEXT("Strengthens your party.");
        if(InGamePanel&&!InDraw()&&PreviewHero==G.party[FieldSeat()].type){
            Rect(X+Width-172,Y+31,7,7,Blue);
            Text(X+Width-154,Y+34,TEXT("Learned this run"),18,Blue);
        }
        if(Reading()){
            Button(Back,X,Y+619,133,55,TEXT("Back"));
            Button(OpenVault,X+Width-159,Y+619,159,55,TEXT("God Mode"),true);
            Text(X+147,Y+645,Type+TEXT("   /   ")+Meaning,18,Fog,false,false,Width-316);
        }else if(Spell>=2&&FieldLearned(Spell)){
            const int equipped=SharedRun()?CouchSlots[FieldSeat()]:Slot;
            Footer(EquipSpell,equipped==Spell?TEXT("Equipped"):SharedRun()?(FieldSeat()?TEXT("Equip for P2"):TEXT("Equip for P1")):TEXT("Equip spell"));
        }else{
            Text(X+171,Y+645,Type+TEXT("   /   ")+Meaning,19,Fog,false,false,Width-173);Footer();
        }
        return;
    }

    const auto& ground=Night::arenas[GuideMap];
    Heading(TEXT("Shard guide"),ShardRewards?TEXT("GUIDES    /    REWARDS"):TEXT("GUIDES    /    ROUTES"));
    const TCHAR* tabs[]={TEXT("Astra"),TEXT("Abbey"),TEXT("Pyre"),TEXT("Forest"),TEXT("Story")};
    for(int i=0;i<5;i++){
        const float tw=(Width-24)/5,l=X+(tw+6)*i;
        const bool on=(i?i-1:4)==GuideMap;
        Key(Destination+i,l,Y+139,tw,50,false,on,Blue);
        Text(l+tw*.5f,Y+164,tabs[i],20,on?Blue:White,true,true,tw-6);
    }
    Text(X,Y+225,UTF8_TO_TCHAR(ground.name),24,Gold,true,false,Width);
    int index=0;
    auto row=[&](const FString& caption,const FString& value){
        float yy=Y+268+index++*40;
        Rect(X,yy-19,Width,1,C(.55,.76,.96,.13));
        Text(X,yy,caption,20,White,false,false,247);
        Text(X+254,yy,value,20,Blue,false,false,Width-254);
    };
    FString tip,detail;
    if(!ShardRewards){
        for(int i=0;i<ground.roomCount;i++){
            const auto& gate=ground.seals[i];
            int cost=GuideMap==4?Sim::ShoreCost[i]:gate.cost;
            row(UTF8_TO_TCHAR(gate.name),cost?FString::Printf(TEXT("%d shards"),cost):GuideMap==3?TEXT("Clear the encounter"):TEXT("Open"));
        }
        switch(GuideMap){
        case 0:tip=TEXT("Open both ends of a mirror to travel through it.");
            detail=TEXT("Crypt ↔ Chapel       /       Bell Court ↔ Sanctum");break;
        case 1:tip=TEXT("Save enough for the Caldera before climbing.");
            detail=TEXT("Keep clear of the crater after the eruption.");break;
        case 2:tip=TEXT("Leave the three wandering trees in peace to stay safe.");
            detail=TEXT("Fell all three and watch Briar Hollow for five minutes.");break;
        case 3:tip=TEXT("Clear the meadow, then follow the seals below.");
            detail=TEXT("Defeat each room’s guardians before opening the next.");break;
        default:tip=TEXT("Both beaches are open. Buy the four remaining gates.");
            detail=TEXT("Look for ivory keys to open the chest for free.");break;
        }
    }else{
        if(GuideMap==3){
            row(TEXT("Cave creatures"),TEXT("65 on a kill, 35 on an assist"));
        }else{
            row(TEXT("Common  /  brute"),TEXT("0–1   /   4–5 shards"));
            if(GuideMap!=4)row(TEXT("Dragon  /  Mamma  /  Pappa"),TEXT("10–12   /   50–60   /   75–90"));
            row(TEXT("Centaur"),TEXT("Free   ·   sprint to trample"));
        }
        row(TEXT("Spell chest"),GuideMap==4?TEXT("400 shards or an ivory key"):TEXT("400 shards"));
        row(TEXT("Altar"),GuideMap==4?TEXT("Heal and shield for 180s"):TEXT("Heal and shield for 120s"));
        row(TEXT("Relic"),TEXT("+50% base power for the party"));
        tip=FString::Printf(TEXT("Each player has %d minutes to collect their own drops."),int(Sim::ShardLifetime/60));
        detail=TEXT("Pointed shards pay for gates. Blue orbs restore 1 mana.");
    }
    Text(X,Y+526,tip,20,Fog,false,false,Width);
    Text(X,Y+561,detail,20,Fog,false,false,Width);
    Footer(ShardPage,ShardRewards?TEXT("Gate prices"):TEXT("Rewards and relics"));
}
