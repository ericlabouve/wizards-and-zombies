// Each visible control contributes its rectangle to the same hit map used by
// the mouse, D-pad, left stick and arrow keys. No second navigation layout.
enum class Screen { Home, Choose, Adventure, Guides, Settings, Request, Book, Controls, Shards, Classic, Vigil, ExitCheck };
enum Action {
    Endless=1,Adventure,Online,Guides,Settings,Request,Back,Launch,Classic,Web,
    FriendsToggle,View,Lock,Quality,DimFlashes,SteadyCamera,FlipX,FlipY,MouseScale,PadScale,VolumeScale,PartySize,
    NameField,IdeaField,SaveIdea,Category,Subject,Ground,Book,Controls,Shards,
    ResumeRun,QuitRun,EndRun,EquipSpell,LocalGod,
    Destination=80,ChooseHero=100,ChooseSpell=200
};
Screen Page=Screen::Home;
struct Hit {int Id;float X,Y,W,H;};
TArray<Hit> Buttons;
FString Alias,Idea,Note,Preview;
bool ReduceFlashes=false,ReduceMotion=false;
bool Joining=false,Picked=false,Pointer=false,BookFirst=false;
int SetupLink=0; // Return to the same party draft after Settings or My controls.
int Selected=Endless,Editing=0,Volume=8,BestWave=0,BestBoss=0,Reached=0;
int Chapter=1,ClassicMap=0;
int SubjectIndex=0,GroupIndex=0,GroundIndex=0,Spell=0,PreviewHero=0;
float Ratio=1,Repeat=0,DemoTime=0;
FVector2D PreviousMouse{-1,-1};
FIntPoint LastStep{0,0};
#include "PlayMenu.inl"
bool Reading()const{return Menu&&Page==Screen::Book&&!PartyActive();}
bool LiveFirst()const{return Reading()?BookFirst:First;}
// Keep browser order. Default locks only for shared overhead play.
bool SoloGod=false;
int AimMode=0;
const TCHAR* AimLabel()const{
    return AimMode==1?TEXT("Always on"):AimMode==2?TEXT("Always off"):TEXT("Default");
}
void CycleAim(){AimMode=(AimMode+1)%3;Preferences(true);}
bool QA()const{return Test||!Preview.IsEmpty();}
void Preferences(bool Save){
    if(QA())return;
    const TCHAR* Section=TEXT("Nightward.Astra");
    auto num=[&](const TCHAR* Key,int& Value){
        if(Save)GConfig->SetInt(Section,Key,Value,GGameUserSettingsIni);
        else GConfig->GetInt(Section,Key,Value,GGameUserSettingsIni);
    };
    auto flag=[&](const TCHAR* Key,bool& Value){
        if(Save)GConfig->SetBool(Section,Key,Value,GGameUserSettingsIni);
        else GConfig->GetBool(Section,Key,Value,GGameUserSettingsIni);
    };
    num(TEXT("Wave"),BestWave);num(TEXT("Defeated"),BestBoss);num(TEXT("Reached"),Reached);
    flag(TEXT("SoloGod"),SoloGod);
    flag(TEXT("InvertStickX"),InvertStickX);flag(TEXT("InvertStickY"),InvertStickY);
    num(TEXT("StickSpeed"),StickSpeed);StickSpeed=FMath::Clamp(StickSpeed,1,12);
    num(TEXT("Volume"),Volume);Volume=FMath::Clamp(Volume,0,10);
    flag(TEXT("Allies"),Friends);flag(TEXT("FirstPerson"),First);
    if(!Save&&!GConfig->GetInt(Section,TEXT("AimMode"),AimMode,GGameUserSettingsIni)){
        bool OldLock=false;
        flag(TEXT("AutoAim"),OldLock);
        AimMode=OldLock?1:0;
    }
    AimMode=FMath::Clamp(AimMode,0,2);
    if(Save)num(TEXT("AimMode"),AimMode);
    flag(TEXT("ReduceFlashes"),ReduceFlashes);
    flag(TEXT("ReduceMotion"),ReduceMotion);
    bool Perf=Fast;flag(TEXT("Performance"),Perf);
    if(Perf!=Fast)Picture();
    int Gain=FMath::RoundToInt(MouseGain/.065f);num(TEXT("Look"),Gain);MouseGain=FMath::Clamp(Gain,1,24)*.065f;
    if(Save)GConfig->Flush(false,GGameUserSettingsIni);
}
void RecordRun(){
    if(QA()||G.training)return;
    int Kills=G.crossing.revolutions*6+G.dragonsSlain();
    int Seen=Kills+int(G.dragon.state>=2&&G.dragon.hp>0);
    if(G.wave>BestWave||Kills>BestBoss||Seen>Reached){
        BestWave=FMath::Max(BestWave,int(G.wave));BestBoss=FMath::Max(BestBoss,Kills);Reached=FMath::Max(Reached,Seen);
        Preferences(true);
    }
}
void SyncPointer(){
    if(Pointer==(Menu||InGamePanel))return;
    Pointer=Menu||InGamePanel;PC->bShowMouseCursor=Pointer;
    if(Pointer)PC->SetInputMode(FInputModeGameAndUI().SetHideCursorDuringCapture(false).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock));
    else PC->SetInputMode(FInputModeGameOnly());
}
void Go(Screen Target,int Id){
    Dragging=0;Page=Target;Selected=Id;Editing=0;Buttons.Reset();Note.Reset();
}
void ReturnHome(){
    PartyStop();Start();Menu=true;SetupLink=0;Joining=Picked=false;Go(Screen::Home,Endless);
}
void Demonstrate(){
    G.start(PreviewHero,4,113,true);
    G.configureParty(1,false,(PreviewHero+1)%4,false);
    G.training=true;G.pending=G.living=0;G.learned=1023;G.invulnerable=20;
    G.castMana=G.maxMana=200;
    Seat=0;Bearing=0;Look=-9;Time=Acc=DemoTime=0;Focus=false;
    G.party[0].p={0,4};G.party[0].dir={0,-1};
    for(int i=0;i<7;i++)G.addDead({(i%3-1)*1.7f,-.5f-2*(i/3)},0);
    ResetFX();
}
void Practice(float DT){
    if(DemoTime>FMath::Max(5.5f,G.spell(Spell).duration+1.5f))Demonstrate();
    Acc+=DT;
    while(Acc>=1.f/60){
        G.step(1.f/60,{},V{0,-1},0,DemoTime<.015f?Spell:-1,false,false,false,false,{},false,false);
        AfterStep();Acc-=1.f/60;DemoTime+=1.f/60;
    }
}
bool TypeChar(TCHAR Ch){
    if(!Menu||!Editing)return false;
    FString& Line=Editing==NameField?Alias:Idea;
    if(Ch==8)Line.LeftChopInline(1);
    else if(Ch>=32&&Ch!=127&&Line.Len()<(Editing==NameField?20:320))Line.AppendChar(Ch);
    return true;
}
FString Topic()const{
    const TCHAR* Modes[]={TEXT("Any mode"),TEXT("Endless Survival"),TEXT("Adventure"),TEXT("Online Party")};
    return Modes[GroupIndex];
}
FString SubjectName()const{return SubjectIndex?FString(UTF8_TO_TCHAR(Night::roster[SubjectIndex-1].name)):TEXT("Any wizard");}
FString PlaceName()const{
    const TCHAR* Areas[]={TEXT("Any ground"),TEXT("Astra's World"),TEXT("Vesper Abbey"),TEXT("Mount Pyre"),TEXT("Cursed Elvin Forest")};
    return Areas[GroundIndex];
}
void SubmitIdea(){
    if(Idea.TrimStartAndEnd().IsEmpty()){Editing=Selected=IdeaField;return;}
    const FString Folder=FPaths::ProjectSavedDir()/TEXT("FeatureRequests");
    const FString File=Folder/(FGuid::NewGuid().ToString()+TEXT(".txt"));
    const FString Body=FDateTime::UtcNow().ToIso8601()+TEXT("\n")+Topic()+TEXT(" / ")+SubjectName()+TEXT(" / ")+PlaceName()+TEXT("\n\n")+Idea+TEXT("\n");
    if(IFileManager::Get().MakeDirectory(*Folder,true)&&FFileHelper::SaveStringToFile(Body,*File,FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)){
        Idea.Reset();Note=TEXT("Saved on this Mac in Saved/FeatureRequests");
    }else Note=TEXT("Save failed. Your draft is still here.");
}
void OpenWeb(){
    FString Path=FPaths::GetPath(FPlatformProcess::ExecutablePath())/TEXT("../Resources/Nightward.html");
    FPaths::CollapseRelativeDirectories(Path);
    if(!IFileManager::Get().FileExists(*Path)){Note=TEXT("Browser edition missing. Build the web game before packaging.");return;}
    FString Link=TEXT("file://")+Path.Replace(TEXT("%"),TEXT("%25")).Replace(TEXT(" "),TEXT("%20")).Replace(TEXT("#"),TEXT("%23"));
    if(!Picked){Note=TEXT("Choose a wizard first.");Selected=ChooseHero+Hero;return;}
    Link+=FString::Printf(TEXT("#astral-%d-%d-%d-%d-%d"),Page==Screen::Adventure?3:ClassicMap,Chapter,Hero,int(First),int(Friends));
    FString Error;
    FPlatformProcess::LaunchURL(*Link,nullptr,&Error);
    Note=Error.IsEmpty()?TEXT("Opened in your browser."):TEXT("Could not open the browser.");
}
void Activate(int Id){
    if(PanelAction(Id))return;
    if(Page==Screen::Controls&&GuideAction(Id))return;
    if(PartyActive()&&!InGamePanel){
        if(Id==Back)ReturnHome();
        return;
    }
    if(Id>=Destination&&Id<Destination+4){
        if(Page==Screen::Adventure)Chapter=Id-Destination+1;
        else ClassicMap=Id-Destination;
        return;
    }
    if(Id>=ChooseHero&&Id<ChooseHero+4){
        if(Reading()){PreviewHero=Id-ChooseHero;Spell=0;Demonstrate();}
        else{Hero=Id-ChooseHero;Picked=true;Note.Reset();}
        return;
    }
    if(Id>=ChooseSpell&&Id<ChooseSpell+10){Spell=Id-ChooseSpell;Demonstrate();return;}
    if(Page==Screen::Choose&&Joining&&(Id==Settings||Id==Controls))SetupLink=Id;
    switch(Id){
    case Back:
        if(Editing){Editing=0;break;}
        if(SetupLink&&((Page==Screen::Controls&&SetupLink==Controls)||Page==Screen::Settings)){
            Go(Screen::Choose,SetupLink);SetupLink=0;
        }else if(Page==Screen::Classic)Go(Screen::Choose,Classic);
        else if(Page==Screen::Controls)Go(Screen::Settings,Controls);
        else if(Page==Screen::Book||Page==Screen::Shards){
            Go(Screen::Guides,Page==Screen::Book?Book:Shards);
        }else if(Page!=Screen::Home){
            int Parent=Page==Screen::Settings?Settings:Page==Screen::Request?Request:Page==Screen::Guides?Guides:Page==Screen::Adventure?Adventure:Joining?Online:Endless;
            ReturnHome();Selected=Parent;
        }
        break;
    case Online: case Endless: Joining=Id==Online;Picked=false;Go(Screen::Choose,ChooseHero+Hero);break;
    case Adventure: Picked=false;Go(Screen::Adventure,ChooseHero+Hero);break;
    case Classic: Go(Screen::Classic,Destination+ClassicMap);break;
    case Web: OpenWeb();break;
    case Guides: Go(Screen::Guides,Book);break;
    case Settings: Go(Screen::Settings,View);break;
    case Request: Go(Screen::Request,IdeaField);break;
    case Controls: Go(Screen::Controls,GuideTab+GuideDevice);break;
    case Shards: Go(Screen::Shards,Back);break;
    case Book: PreviewHero=Hero;BookFirst=false;Spell=0;Go(Screen::Book,ChooseSpell);Demonstrate();break;
    case NameField:case IdeaField:Editing=Id;Note.Reset();break;
    case Category:GroupIndex=(GroupIndex+1)%4;break;
    case Subject:SubjectIndex=(SubjectIndex+1)%5;break;
    case Ground:GroundIndex=(GroundIndex+1)%5;break;
    case SaveIdea:SubmitIdea();break;
    case PartySize:PartyCount=PartyCount==4?2:PartyCount+1;break;
    case Launch:
        if(!Picked){Note=TEXT("Choose a wizard first.");Selected=ChooseHero+Hero;break;}
        Preferences(true);Buttons.Reset();
        if(Joining){Alias.TrimStartAndEndInline();Selected=Back;PartyBoot(true);}else Start();
        break;
    case View:if(Reading()){BookFirst=!BookFirst;Demonstrate();return;}First=!First;break;
    case FriendsToggle:Friends=!Friends;break;
    case Quality:Picture();break;
    case DimFlashes:ReduceFlashes=!ReduceFlashes;break;
    case SteadyCamera:ReduceMotion=!ReduceMotion;break;
    case LocalGod:
        SoloGod=!SoloGod;
        if(SoloGod&&LocalSpells.IsEmpty()&&!QA())LoadLocalSpells();
        Preferences(true);return;
    case Lock:CycleAim();return;
    case FlipX:InvertStickX=!InvertStickX;break;
    case FlipY:InvertStickY=!InvertStickY;break;
    default:return;
    }
    if(Id>=FriendsToggle&&Id<=FlipY)Preferences(true);
}
void OpenFront(){
    FParse::Value(FCommandLine::Get(),TEXT("MenuTrial="),Preview);
    Preferences(false);LoadGallery();SyncPointer();
    if(PartyBoot()){Selected=Back;return;}
    if(Preview==TEXT("adventure")){Activate(Adventure);Activate(ChooseHero+2);Activate(Selected=Destination+1);}
    if(Preview==TEXT("shards")){Activate(Guides);Activate(Shards);}
    if(Preview==TEXT("choose")){Activate(Endless);Activate(ChooseHero);}
    if(Preview==TEXT("join"))Activate(Online);
    if((Preview==TEXT("alice")||Preview==TEXT("ben"))&&
       FPlatformMisc::GetEnvironmentVariable(TEXT("ASTRA_PARTY_URL")).StartsWith(TEXT("ws://127.0.0.1:"))){
        Activate(Online);Activate(ChooseHero+int(Preview==TEXT("ben")));
        Alias=Preview;Activate(Launch);
    }
    if(Preview==TEXT("settings"))Activate(Settings);
    if(Preview==TEXT("controls")){
        FParse::Value(FCommandLine::Get(),TEXT("Sample="),GuideDevice);
        GuideDevice=FMath::Clamp(GuideDevice,0,2);Activate(Settings);Activate(Controls);
    }
    if(Preview==TEXT("pause")||Preview==TEXT("fieldbook")||Preview==TEXT("pause_settings")){
        Start();OpenPanel();
        if(Preview==TEXT("fieldbook"))Activate(Book);
        if(Preview==TEXT("pause_settings"))Activate(Settings);
    }
    if(Preview==TEXT("request"))Activate(Request);
    if(Preview==TEXT("book")||Preview==TEXT("hands")){
        int Sample=2;
        FParse::Value(FCommandLine::Get(),TEXT("Sample="),Sample);
        Sample=FMath::Clamp(Sample,0,39);
        Activate(Guides);Activate(Book);Activate(ChooseHero+Sample/10);Activate(Selected=ChooseSpell+Sample%10);
        if(Preview==TEXT("hands"))Activate(View);
    }
}
void Navigate(FIntPoint Dir){
    if(Dir.X&&IsScale(Selected)){AdjustScale(Selected,ScaleValue(Selected)+Dir.X);return;}
    const Hit* Current=Buttons.FindByPredicate([&](const Hit& B){return B.Id==Selected;});
    if(!Current){if(Buttons.Num())Selected=Buttons[0].Id;return;}
    float Cost=MAX_flt;
    for(auto& B:Buttons){
        float X=B.X-Current->X+(B.W-Current->W)*.5f,Y=B.Y-Current->Y+(B.H-Current->H)*.5f;
        float Along=X*Dir.X+Y*Dir.Y,Across=FMath::Abs(X*Dir.Y-Y*Dir.X);
        if(Along<=1||(!Dir.Y&&Across>1))continue;
        float Score=Along+Across*.17f;
        if(Score<Cost){Cost=Score;Selected=B.Id;}
    }
}
int CastFrame=0,CastPage=0;
bool TrialReleased=false;
void MenuInput(float DT){
    if(Preview==TEXT("weave")){
        if(CastFrame==0){
            if(CastPage==80){
                UE_LOG(LogTemp,Display,TEXT("ASTRA WEAVE 80 casts passed"));
                FPlatformMisc::RequestExit(false);return;
            }
            if(!CastPage){Activate(Guides);Activate(Book);}
            TrialReleased=false;BookFirst=CastPage>=40;
            Activate(ChooseHero+(CastPage/10)%4);Activate(Selected=ChooseSpell+CastPage%10);
        }
        Practice(.075f);
        if(++CastFrame==22){
            if(!TrialReleased||G.player(0).windup>0||!Absent.IsEmpty()||!Reading()){
                UE_LOG(LogTemp,Error,TEXT("ASTRA WEAVE failed %d"),CastPage);
                FPlatformMisc::RequestExit(false);return;
            }
            CastFrame=0;++CastPage;
        }
        return;
    }
    if(Preview==TEXT("navigation")){NavigationProbe();return;}
    if(Reading())Practice(DT);
    if(InGamePanel&&(Tap(EKeys::P)||Tap(EKeys::Gamepad_Special_Right))){ClosePanel();return;}
    if(Page==Screen::Controls){
        if(Tap(EKeys::Gamepad_LeftShoulder))GuideAction(Selected=GuideTab+(GuideDevice+2)%3);
        if(Tap(EKeys::Gamepad_RightShoulder))GuideAction(Selected=GuideTab+(GuideDevice+1)%3);
    }
    if(Tap(EKeys::Escape)||Tap(EKeys::Gamepad_FaceButton_Right)){Activate(Back);return;}
    if(Page==Screen::Controls&&GuideInput())return;
    bool Confirm=Tap(EKeys::Enter)||Tap(EKeys::Gamepad_FaceButton_Bottom);
    if(Editing){
        if(Confirm){Editing=0;return;}
        if(!Tap(EKeys::LeftMouseButton))return;
        Editing=0;
    }
    if(!Down(EKeys::LeftMouseButton))Dragging=0;
    float X=0,Y=0;
    if(PC->GetMousePosition(X,Y)){
        FVector2D Mouse(X,Y);
        bool Click=Tap(EKeys::LeftMouseButton);
        if(Dragging){
            for(const auto& B:Buttons)if(B.Id==Dragging){DragScale(B,X/Ratio);break;}
            PreviousMouse=Mouse;return;
        }
        if(Click||!Mouse.Equals(PreviousMouse,.5f)){
            if(Click||PreviousMouse.X>=0){
                for(auto& B:Buttons)if(X>=B.X*Ratio&&X<(B.X+B.W)*Ratio&&Y>=B.Y*Ratio&&Y<(B.Y+B.H)*Ratio){
                    Selected=B.Id;
                    if(Click){
                        PreviousMouse=Mouse;
                        if(IsScale(Selected)){
                            if(X/Ratio>=B.X+TrackLeft-12&&X/Ratio<=B.X+B.W-TrackRight+12){
                                Dragging=Selected;DragScale(B,X/Ratio);
                            }
                        }else Activate(Selected);
                        return;
                    }
                    break;
                }
            }
            PreviousMouse=Mouse;
        }
    }
    auto Held=[&](FKey A,FKey Pad){return Down(A)||Down(Pad)||Tap(A)||Tap(Pad);};
    int H=int(Held(EKeys::Right,EKeys::Gamepad_DPad_Right)||Axis(EKeys::Gamepad_LeftX)>.5f)-int(Held(EKeys::Left,EKeys::Gamepad_DPad_Left)||Axis(EKeys::Gamepad_LeftX)<-.5f);
    int VDir=int(Held(EKeys::Down,EKeys::Gamepad_DPad_Down)||Axis(EKeys::Gamepad_LeftY)<-.5f)-int(Held(EKeys::Up,EKeys::Gamepad_DPad_Up)||Axis(EKeys::Gamepad_LeftY)>.5f);
    FIntPoint Dir(VDir?0:H,VDir);
    Repeat-=DT;
    if(Dir!=FIntPoint::ZeroValue&&(Dir!=LastStep||Repeat<=0)){
        Navigate(Dir);Repeat=Dir!=LastStep?.36f:.14f;
    }
    LastStep=Dir;
    if(Confirm){
        if(Selected==Controls&&Tap(EKeys::Gamepad_FaceButton_Bottom))GuideDevice=2;
        Activate(Selected);return;
    }
    if(PartyActive())return;
    if(Page==Screen::Choose||Reading()){
        if(Tap(EKeys::V)||Tap(EKeys::Gamepad_FaceButton_Top))Activate(View);
        if(!Reading()&&!Joining&&(Tap(EKeys::C)||Tap(EKeys::Gamepad_FaceButton_Left)))Activate(FriendsToggle);
        FKey Keys[]={EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four};
        for(int i=0;i<4;i++)if(Tap(Keys[i]))Activate(Selected=ChooseHero+i);
    }
}
// Exercise the real page changes and hit map in the packaged client without
// modifying player preferences, contacting the relay or writing feedback.
int ProbeStep=0;
void NavigationProbe(){
    if(!Buttons.Num())return;
    auto Verify=[&](bool Result){
        if(!Result)UE_LOG(LogTemp,Fatal,TEXT("Navigation check failed at %d"),ProbeStep);
    };
    auto Right=[&](){Navigate({1,0});};
    auto Downward=[&](){Navigate({0,1});};
    switch(ProbeStep++){
    case 0: Right();Verify(Selected==Adventure);Downward();Verify(Selected==Guides);Activate(Selected);break;
    case 1: Verify(Selected==Book);Activate(Selected);break;
    case 2:
        for(int I=0;I<4;I++){
            Activate(ChooseHero+I);
            for(int J=0;J<10;J++){
                Activate(ChooseSpell+J);Practice(.05f);
                Verify(G.training&&G.party[0].type==I&&G.castMana<200&&G.living==7);
            }
        }
        Activate(Back);break;
    case 3: Activate(Back);break;
    case 4: Downward();Verify(Selected==Request);Activate(Selected);break;
    case 5: Activate(IdeaField);TypeChar('a');Verify(Idea==TEXT("a"));Activate(Back);Activate(Back);break;
    case 6: Navigate({-1,0});Verify(Selected==Settings);Activate(Selected);break;
    case 7:
        Activate(View);Activate(View);
        Downward();Verify(Selected==Lock&&AimMode==0);
        Activate(Selected);Verify(AimMode==1);Activate(Selected);Verify(AimMode==2);
        Activate(Selected);Verify(AimMode==0);Downward();Verify(Selected==Quality);
        Downward();Verify(Selected==DimFlashes);Activate(Selected);Verify(ReduceFlashes);
        Downward();Verify(Selected==SteadyCamera);Activate(Selected);Verify(ReduceMotion);
        Navigate({0,-1});Activate(Selected);Downward();Activate(Selected);
        Verify(!ReduceFlashes&&!ReduceMotion);
        Downward();Verify(Selected==FlipY);Activate(Selected);
        Verify(StickLook(1,InvertStickY)==-1&&StickLook(1,InvertStickX)==1);
        Activate(Selected);Downward();Verify(Selected==FlipX);
        Downward();Verify(Selected==LocalGod);Activate(Selected);Verify(SoloGod);Activate(Selected);
        Downward();Verify(Selected==MouseScale);Right();Verify(ScaleValue(MouseScale)==9);
        Downward();Verify(Selected==PadScale);Right();Verify(StickSpeed==5);
        Downward();Verify(Selected==VolumeScale);Navigate({-1,0});Verify(Volume==7);
        for(const auto& B:Buttons)if(B.Id==VolumeScale){
            DragScale(B,B.X+TrackLeft);Verify(Volume==0);
            DragScale(B,B.X+B.W-TrackRight);Verify(Volume==10);
        }
        Downward();Verify(Selected==Controls);Activate(Selected);
        Verify(Page==Screen::Controls);Activate(Back);Verify(Page==Screen::Settings&&Selected==Controls);
        Activate(Back);break;
    case 8:
        Navigate({0,-1});Verify(Selected==Online);Navigate({0,-1});Verify(Selected==Endless);
        Activate(Online);Activate(ChooseHero);Activate(Settings);Activate(Controls);Activate(Back);
        Verify(Page==Screen::Settings&&Selected==Controls);Activate(Back);
        Verify(Page==Screen::Choose&&Joining&&Picked&&Selected==Settings);Activate(Controls);Activate(Back);
        Verify(Page==Screen::Choose&&Joining&&Picked&&Selected==Controls);
        Activate(Back);Activate(Endless);break;
    case 9: Activate(Launch);Verify(Menu&&!Picked);Right();Activate(Selected);Verify(Hero==1&&Picked);
        Downward();Downward();Downward();if(Selected==Back)Right();
        Verify(Selected==Launch);Activate(Selected);
        Verify(!Menu&&!G.training&&G.party[0].type==1&&G.learned==7&&G.wave==1);
        G.player(0).mana=57;OpenPanel();break;
    case 10:
        Verify(Paused&&InGamePanel&&Selected==ResumeRun);Downward();Verify(Selected==Guides);
        Activate(Selected);break;
    case 11:
        Activate(Book);Activate(ChooseHero+3);Activate(ChooseSpell+8);Activate(Back);
        Verify(!Reading()&&!G.training&&G.party[0].type==1&&G.player(0).mana==57);
        Activate(Back);Activate(Settings);Activate(Controls);break;
    case 12:
        Verify(Page==Screen::Controls&&Buttons.Num()>3);
        Activate(Back);Verify(Page==Screen::Settings&&Selected==Controls);
        Activate(FlipY);Activate(Back);
        Activate(QuitRun);Verify(Selected==Back);Activate(Back);Activate(ResumeRun);
        Verify(!Paused&&!InGamePanel&&!Menu&&G.player(0).mana==57&&InvertStickY);
        UE_LOG(LogTemp,Display,TEXT("ASTRA FRONT navigation passed with 40 spells"));break;
    }
}
