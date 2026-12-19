// Each visible control contributes its rectangle to the same hit map used by
// the mouse, D-pad, left stick and arrow keys. No second navigation layout.
enum class Screen { Home, Choose, Adventure, Guides, Settings, Request, Book, Controls, Shards, Vigil, ExitCheck, LensOptions, Gather, ResetStory };
enum Action {
    Endless=1,Adventure,Online,Guides,Settings,Request,Back,Launch,
    FriendsToggle,View,Lock,Quality,DimFlashes,SteadyCamera,FlipX,FlipY,MouseScale,PadScale,VolumeScale,PartySize,
    NameField,IdeaField,SaveIdea,ExportIdeas,Book,Controls,Shards,
    ResumeRun,QuitRun,EndRun,EquipSpell,LocalGod,SoundSwitch,MusicSwitch,ReplayDemo,InputPreset,
    HandStyle,OpenLens,DistanceScale,ShakeScale,SmoothingScale,BlurScale,AutoFOV,CineFinish,LeftSide,HelpFrame,PartyMode,RestartRun,ConfirmRestart,ShardPage,ResetProgress,ConfirmReset,CouchToggle,CouchDevice,CouchFirst,CouchSecond,OpenVault,PrevCreation,NextCreation,RankDown,RankUp,SetInGame,GodLimit,
    IdeaMode=120,IdeaWizard=123,IdeaLevel=127,
    MovementSwitch=79,Destination=80,ChooseHero=100,ChooseSpell=200,LockRoster=400,LeaveRoom,BeginMatch,RoomReady,UseQuick,KickYes,KickIndex,PickCreation=500
};
Screen Page=Screen::Home;
struct Hit {int Id;float X,Y,W,H;};
TArray<Hit> Buttons;
FString Alias,Idea,Note,Preview;
bool ReduceFlashes=false,ReduceMotion=false;
bool PartyAdventure=false;
bool Joining=false,Picked=false,Pointer=false,BookFirst=false;
int SetupLink=0; // Return to the same party draft after Settings or My controls.
int Selected=Endless,Editing=0,Volume=8,BestWave=0,BestBoss=0,Reached=0;
int Chapter=1,GroundChoice=0;
struct FGroundRecord { int Waves=0,Slain=0,Encounter=0; };
FGroundRecord LocalRecords[3]{};
int RecordMap=4,GuideMap=4;
bool ShardRewards=false;
int Spell=0,PreviewHero=0;
float Ratio=1,Repeat=0,DemoTime=0;
FVector2D PreviousMouse{-1,-1};
FIntPoint LastStep{0,0};
#include "PlayMenu.inl"
bool Reading()const{return Menu&&Page==Screen::Book&&!PartyActive();}
bool ShowVault=false;
int GalleryRank=9;
bool InGallery()const{return ShowVault&&Reading();}
#include "Vault.inl"
bool LiveFirst()const{return ChantMix==0&&(Reading()?BookFirst:!SharedRun()&&First);}
// Native Astra defaults to assisted focus. Manual aim remains an explicit choice.
bool Trackpad=false,PadMenu=false;
int ClickSlot=0;
const TCHAR* KeyboardName()const{
    return Trackpad?TEXT("Laptop + trackpad"):TEXT("Keyboard + mouse");
}
bool SoundEnabled=true;
int MusicMode=2;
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
    if(Save)GConfig->SetString(Section,TEXT("PartyName"),*Alias,GGameUserSettingsIni);
    else GConfig->GetString(Section,TEXT("PartyName"),Alias,GGameUserSettingsIni);
    num(TEXT("Wave"),BestWave);num(TEXT("Defeated"),BestBoss);num(TEXT("Reached"),Reached);
    for(int i=0;i<3;i++){
        auto& record=LocalRecords[i];
        num(*FString::Printf(TEXT("Wave_%d"),i),record.Waves);
        num(*FString::Printf(TEXT("Defeated_%d"),i),record.Slain);
        num(*FString::Printf(TEXT("Reached_%d"),i),record.Encounter);
    }
    num(TEXT("RecordMap"),RecordMap);
    if(RecordMap<0||RecordMap>2)RecordMap=4;
    if(!Save){
        int previous=0;num(TEXT("CompletedAdventure"),previous);
        ClearedChapters=(1<<FMath::Clamp(previous,0,4))-1;
    }
    num(TEXT("AdventureClears"),ClearedChapters);
    ClearedChapters&=15;
    if(!Save){
        Chapter=1;
        while(Chapter<4&&(ClearedChapters&(1<<(Chapter-1))))++Chapter;
    }
    flag(TEXT("Trackpad"),Trackpad);BindPreferences(Save,Section);
    flag(TEXT("SoloGod"),SoloGod);
    num(TEXT("GodLimit"),LimitTier);LimitTier=FMath::Clamp(LimitTier,0,9);
    flag(TEXT("InvertStickX"),InvertStickX);flag(TEXT("InvertStickY"),InvertStickY);
    num(TEXT("StickSpeed"),StickSpeed);StickSpeed=FMath::Clamp(StickSpeed,1,12);
    flag(TEXT("SoundEnabled"),SoundEnabled);
    num(TEXT("MusicMode"),MusicMode);MusicMode=FMath::Clamp(MusicMode,0,2);
    num(TEXT("Volume"),Volume);Volume=FMath::Clamp(Volume,0,10);
    flag(TEXT("Allies"),Friends);flag(TEXT("FirstPerson"),First);flag(TEXT("IllustratedHands"),IllustratedHands);
    if(!Save&&!GConfig->GetInt(Section,TEXT("AimMode"),AimMode,GGameUserSettingsIni)){
        bool OldLock=false;
        flag(TEXT("AutoAim"),OldLock);
        AimMode=OldLock?1:0;
    }
    AimMode=FMath::Clamp(AimMode,0,2);
    if(Save)num(TEXT("AimMode"),AimMode);
    flag(TEXT("ReduceFlashes"),ReduceFlashes);
    flag(TEXT("ReduceMotion"),ReduceMotion);
    flag(TEXT("PreviewMovement"),PreviewMovement);
    flag(TEXT("DynamicField"),DynamicField);flag(TEXT("ExecutionView"),ExecutionView);
    flag(TEXT("LeftRig"),LeftRig);flag(TEXT("Framing"),Framing);
    num(TEXT("Boom"),Boom);Boom=FMath::Clamp(Boom,6,15);
    num(TEXT("Rumble"),Rumble);Rumble=FMath::Clamp(Rumble,0,10);
    num(TEXT("Damping"),Damping);Damping=FMath::Clamp(Damping,0,10);
    num(TEXT("Blur"),Blur);Blur=FMath::Clamp(Blur,0,10);
    bool Perf=Fast;flag(TEXT("Performance"),Perf);
    if(Perf!=Fast)Picture();
    int Gain=FMath::RoundToInt(MouseGain/.065f);num(TEXT("Look"),Gain);MouseGain=FMath::Clamp(Gain,1,24)*.065f;
    if(Save)GConfig->Flush(false,GGameUserSettingsIni);
}
void RecordRun(){
    if(QA()||G.training||G.adventure)return;
    int Kills=G.crossing.revolutions*6+G.dragonsSlain();
    int Seen=Kills+int(G.dragon.state>=2&&G.dragon.hp>0);
    if(G.map>=0&&G.map<3){
        auto& record=LocalRecords[G.map];
        if(G.wave>record.Waves||Kills>record.Slain||Seen>record.Encounter||RecordMap!=G.map){
            record.Waves=FMath::Max(record.Waves,int(G.wave));
            record.Slain=FMath::Max(record.Slain,Kills);record.Encounter=FMath::Max(record.Encounter,Seen);
            RecordMap=G.map;Preferences(true);
        }
        return;
    }
    if(G.wave>BestWave||Kills>BestBoss||Seen>Reached||RecordMap!=4){
        RecordMap=4;
        BestWave=FMath::Max(BestWave,int(G.wave));BestBoss=FMath::Max(BestBoss,Kills);Reached=FMath::Max(Reached,Seen);
        Preferences(true);
    }
}
void SyncPointer(){
    const bool show=Soul.Host<0&&(Menu||InGamePanel||G.over||G.won||(SharedRun()&&LocalMouse(0)&&!InSky()&&!InDraw()&&!Cinema()));
    if(Pointer==show)return;
    Pointer=show;PC->bShowMouseCursor=Pointer;
    if(Pointer)PC->SetInputMode(FInputModeGameAndUI().SetHideCursorDuringCapture(false).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock));
    else PC->SetInputMode(FInputModeGameOnly());
}
void Go(Screen Target,int Id){
    CancelBinding();Dragging=0;Page=Target;Selected=Id;Editing=0;Buttons.Reset();Note.Reset();
}
void ReturnHome(){
    VoiceCancel();GodHeld=0;WorkshopTyping=VoiceHeld=false;
    PartyStop();CouchPair=false;ResetJoiningPads();RunGround=4;RunChapter=1;Start();Menu=true;SetupLink=0;Joining=Picked=false;Go(Screen::Home,Endless);
}
static constexpr int DemoTargets=7;
int DemoHitMask=0;
float DemoRest=0,DemoBaseHP=0;
int FieldSeat()const{
    if(SharedRun()&&PreviewHero==G.party[1].type)return 1;
    return Seat;
}
bool FieldLearned(int Index)const{
    const int p=FieldSeat();
    return InGamePanel&&!InDraw()&&PreviewHero==G.party[p].type&&(G.player(p).learned&(1<<Index));
}
void Demonstrate(bool Restore=false){
    if(!Restore)VaultExtent.Init();
    G.start(PreviewHero,4,113,true);
    G.configureParty(1,false,(PreviewHero+1)%4,false);
    G.training=true;G.pending=G.living=0;G.learned=1023;G.invulnerable=20;
    G.castMana=G.maxMana=200;
    Seat=0;Bearing=0;Look=-9;Time=Acc=DemoTime=0;Focus=false;
    G.party[0].p={0,4};G.party[0].dir={0,-1};
    const auto Kind=G.spell(Spell).kind;
    if(Kind==Night::heal||Kind==Night::sanctuary||Kind==Night::drain)G.party[0].hp=40;
    if(InGallery())G.party[0].hp=40;
    DemoBaseHP=G.party[0].hp;
    DemoRest=Restore?.84f:0.f;
    DemoHitMask=0;
    // Discard the expedition's two distant beach sentries. Only the seven
    // visible targets belong to the range or its hit and damage totals.
    for(auto& Walker:G.dead)Walker={};
    for(int i=0;i<DemoTargets;i++)G.addDead({i==6?0.f:(i%3-1)*1.7f,-.5f-2*(i/3)},0);
    ResetFX();
}
void Practice(float DT){
    // Keep every hit visible until the current effect ends. A sentry can
    // fire long after the five-second blast preview would normally reset.
    const bool Firing=G.spell(Spell).kind==Night::sentry&&G.living&&G.sentryAmmo(0)>0;
    const auto* custom=InGallery()&&LocalSpells.IsValidIndex(LocalIndex)?&PracticeDesign().Tiers[GalleryRank]:nullptr;
    const float duration=InGallery()?(custom?custom->duration:0.f):G.spell(Spell).duration;
    if((!InGallery()||custom)&&DemoTime>FMath::Max(5.5f,duration+1.5f)&&(InGallery()||!Firing||DemoTime>24.f))
        Demonstrate(true);
    if(DemoRest>0){DemoRest=FMath::Max(0.f,DemoRest-DT);return;}
    Acc+=DT;
    while(Acc>=1.f/60){
        if(custom&&DemoTime==0){
            if(!CastLocalSpell())Note=TEXT("This spell could not be previewed.");
            else if(Preview.StartsWith(TEXT("vault"))){
                UE_LOG(LogTemp,Display,TEXT("ASTRA VAULT cast tier %d mana %d steps %d"),GalleryRank,custom->mana,custom->count);
            }
        }
        G.step(1.f/60,{},V{0,-1},0,!InGallery()&&DemoTime<.015f?Spell:-1,false,false,false,false,{},false,false);
        for(int i=0;i<DemoTargets;i++){
            const auto& Walker=G.dead[i];
            if(Walker.hp<Walker.maxHp||Walker.stun>0||Walker.hex>0)DemoHitMask|=1<<i;
        }
        AfterStep();Acc-=1.f/60;DemoTime+=1.f/60;
    }
}
#include "FeatureRequest.inl"
bool TypeChar(TCHAR Ch){
    if(StudioChar(Ch))return true;
    if(!Menu||!Editing)return false;
    if(Editing==IdeaField)return IdeaChar(Ch);
    if(Ch==8)Alias.LeftChopInline(1);
    else if(Ch>=32&&Ch!=127&&Alias.Len()<20)Alias.AppendChar(Ch);
    return true;
}
void Activate(int Id){
    if(Page==Screen::Request&&IdeaAction(Id))return;
    if(FinishAction(Id)||PanelAction(Id))return;
    if(Reading()&&VaultAction(Id))return;
    if(Page==Screen::Controls&&GuideAction(Id))return;
    if(InWaitingRoom()&&GatherAction(Id))return;
    if(PartyActive()&&!InGamePanel&&!Gathering()){
        if(Id==Back)ReturnHome();
        return;
    }
    if(Page==Screen::Shards&&Id>=Destination&&Id<Destination+5){
        GuideMap=Id==Destination?4:Id-Destination-1;
        return;
    }
    if(Id>=Destination&&Id<Destination+4){
        if(Page==Screen::Adventure||(Joining&&PartyAdventure))Chapter=Id-Destination+1;
        else GroundChoice=Id-Destination;
        return;
    }
    if(Id>=ChooseHero&&Id<ChooseHero+4){
        if(Reading()){PreviewHero=Id-ChooseHero;Spell=0;Demonstrate();}
        else if(CouchPair)PickPartner(Picking,Id-ChooseHero);
        else{Hero=Id-ChooseHero;Picked=true;Note.Reset();}
        return;
    }
    if(Id>=ChooseSpell&&Id<ChooseSpell+10){Spell=Id-ChooseSpell;Demonstrate();return;}
    if(Page==Screen::Choose&&Joining&&(Id==Settings||Id==Controls))SetupLink=Id;
    switch(Id){
    case Back:
        if(Page==Screen::ResetStory){Go(Screen::Settings,ResetProgress);return;}
        if(Editing){Editing=0;break;}
        if(Page==Screen::LensOptions){Go(Screen::Settings,OpenLens);return;}
        if(SetupLink&&((Page==Screen::Controls&&SetupLink==Controls)||Page==Screen::Settings)){
            Go(Gathering()?Screen::Gather:Screen::Choose,SetupLink);SetupLink=0;
        }
        else if(Page==Screen::Controls)Go(Screen::Settings,Controls);
        else if(Page==Screen::Book||Page==Screen::Shards){
            Go(Screen::Guides,Page==Screen::Book?Book:Shards);
        }else if(Page!=Screen::Home){
            int Parent=Page==Screen::Settings?Settings:Page==Screen::Request?Request:Page==Screen::Guides?Guides:Page==Screen::Adventure?Adventure:Joining?Online:Endless;
            ReturnHome();Selected=Parent;
        }
        break;
    case Online:OpenGather();return;
    case Endless:Joining=false;Picked=false;Go(Screen::Choose,ChooseHero+Hero);break;
    case Adventure: Picked=false;Go(Screen::Adventure,ChooseHero+Hero);break;
    case ResetProgress:if(Menu&&!SetupLink&&!Joining)Go(Screen::ResetStory,Back);return;
    case ConfirmReset:
        if(Menu&&!SetupLink&&Page==Screen::ResetStory){
            Chapter=1;ClearedChapters=0;Preferences(true);
            Go(Screen::Settings,ResetProgress);
        }
        return;
    case Guides: Go(Screen::Guides,Book);break;
    case MovementSwitch:PreviewMovement=!PreviewMovement;EyePreview={};Preferences(true);return;
    case HandStyle:IllustratedHands=!IllustratedHands;Preferences(true);return;
    case OpenLens:Go(Screen::LensOptions,DistanceScale);return;
    case AutoFOV:DynamicField=!DynamicField;Preferences(true);return;
    case CineFinish:ExecutionView=!ExecutionView;Preferences(true);return;
    case LeftSide:LeftRig=!LeftRig;Preferences(true);return;
    case HelpFrame:Framing=!Framing;Preferences(true);return;
    case Settings: Go(Screen::Settings,View);break;
    case Request: OpenIdea();break;
    case Controls:
        if(!QA())GuideDevice=Tap(EKeys::Gamepad_FaceButton_Bottom)?2:Trackpad?1:0;
        Go(Screen::Controls,GuideTab+GuideDevice);break;
    case InputPreset:
        Trackpad=!Trackpad;
        ScrollFocus=false;ClickSlot=0;
        Preferences(true);return;
    case Shards:
        GuideMap=Menu?RecordMap:G.map;ShardRewards=false;
        Go(Screen::Shards,Destination+(GuideMap==4?0:GuideMap+1));break;
    case ShardPage:ShardRewards=!ShardRewards;return;
    case ReplayDemo:if(Reading())Demonstrate();return;
    case Book: ShowVault=false;PreviewHero=Hero;BookFirst=false;Spell=0;Go(Screen::Book,ChooseSpell);Demonstrate();break;
    case NameField:Editing=Id;Note.Reset();break;
    case CouchToggle:
        CouchPair=!CouchPair;ResetJoiningPads();
        Picking=Picked&&CouchPair?1:0;Note.Reset();
        break;
    case CouchFirst:case CouchSecond:
        Picking=Id==CouchSecond?1:0;Selected=ChooseHero+(Picking?CouchHero:Hero);Note.Reset();break;
    case CouchDevice:
        TwoPads=!TwoPads;CouchID[0]=CouchID[1]=-1;Note.Reset();break;
    case PartyMode:PartyAdventure=!PartyAdventure;Note.Reset();break;
    case PartySize:PartyCount=PartyCount==4?2:PartyCount+1;break;
    case Launch:
        if(!Picked){Note=TEXT("Choose a wizard first.");Selected=ChooseHero+Hero;break;}
        if(CouchPair){
            if(!SecondPicked){Picking=1;Note=TEXT("Choose the second wizard.");Selected=ChooseHero+CouchHero;break;}
            if(CouchID[1]<0||(TwoPads&&CouchID[0]<0)){Note=TEXT("Press A on each controller to join.");return;}
        }
        Preferences(true);Buttons.Reset();
        if(Joining){Alias.TrimStartAndEndInline();Selected=Back;PartyBoot(true);}else{
            RunGround=Page==Screen::Adventure?3:GroundChoice?GroundChoice-1:4;
            RunChapter=RunGround==3?Chapter:1;
            Start();
        }
        break;
    case View:if(SharedRun()){Note=TEXT("Two local players share an overhead view.");return;}if(Reading()){BookFirst=!BookFirst;Demonstrate();return;}First=!First;break;
    case FriendsToggle:Friends=!Friends;break;
    case Quality:Picture();break;
    case DimFlashes:ReduceFlashes=!ReduceFlashes;break;
    case SteadyCamera:ReduceMotion=!ReduceMotion;break;
    case SoundSwitch:case MusicSwitch:AudioShortcut(Id==MusicSwitch);return;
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
    Preferences(false);IllustratedHands|=FParse::Param(FCommandLine::Get(),TEXT("InkHands"));LoadGallery();SyncPointer();
    if(PartyBoot()){Selected=Back;return;}
    if((Preview==TEXT("ash")||Preview==TEXT("ivy"))&&
       FPlatformMisc::GetEnvironmentVariable(TEXT("ASTRA_PARTY_URL")).StartsWith(TEXT("ws://127.0.0.1:"))){
        Alias=Preview;Activate(Online);Activate(Launch);return;
    }
    if(Preview.StartsWith(TEXT("vault"))){
        Activate(Guides);Activate(Book);Activate(OpenVault);
        if(Preview==TEXT("vaultstudio"))Activate(EnterStudio);
        if(Preview==TEXT("vaultreview"))StudioReviewTest();
        if(Preview==TEXT("vault1")){GalleryRank=0;Activate(ReplayDemo);}
        if(Preview==TEXT("vaultfirst"))Activate(View);
    }
    if(Preview==TEXT("adventure")){Activate(Adventure);Activate(ChooseHero+2);Activate(Selected=Destination+1);}
    if(Preview.StartsWith(TEXT("shards"))){
        Activate(Guides);Activate(Shards);
        if(Preview!=TEXT("shards"))Activate(Destination+1+(Preview==TEXT("shards4")?3:1));
        if(Preview==TEXT("shardsloot"))Activate(ShardPage);
    }
    if(Preview==TEXT("choose")){Activate(Endless);Activate(ChooseHero);}
    if(Preview==TEXT("join"))Activate(Online);
    if(Preview==TEXT("quad")||Preview==TEXT("room")||Preview==TEXT("portraits")){
        Activate(Online);
        Waiting.Count=4;Waiting.Local=0;Waiting.Host=1;PartyOn=true;
        const TCHAR* names[]={TEXT("Ash"),TEXT("Ivy"),TEXT("Lucien"),TEXT("Mira")};
        for(int i=0;i<4;i++)Waiting.Guests[i]={i+1,i,i!=2,names[i]};
        Alias=names[0];
        if(Preview==TEXT("quad"))Waiting.Step=TEXT("choose");
        Selected=Preview==TEXT("quad")?BeginMatch:LockRoster;
    }
    if(Preview==TEXT("duo")||Preview==TEXT("duorun")||Preview==TEXT("duocave")){
        Activate(Preview==TEXT("duocave")?Adventure:Endless);Activate(CouchToggle);
        Activate(ChooseHero);Activate(ChooseHero+1);CouchID[1]=37;Selected=Launch;
        if(Preview!=TEXT("duo")){Activate(Destination+(Preview==TEXT("duocave")?0:1));Activate(Launch);}
    }
    if((Preview==TEXT("alice")||Preview==TEXT("ben"))&&
       FPlatformMisc::GetEnvironmentVariable(TEXT("ASTRA_PARTY_URL")).StartsWith(TEXT("ws://127.0.0.1:"))){
        Activate(Online);Activate(UseQuick);Activate(ChooseHero+int(Preview==TEXT("ben")));
        int sample=4;
        if(FParse::Value(FCommandLine::Get(),TEXT("PartyMap="),sample)&&sample>=0&&sample<=3){
            if(sample==3){
                Activate(PartyMode);
                int start=1;FParse::Value(FCommandLine::Get(),TEXT("PartyChapter="),start);
                Activate(Destination+FMath::Clamp(start,1,4)-1);
            }else Activate(Destination+sample+1);
        }
        Alias=Preview;Activate(Launch);
    }
    if(Preview==TEXT("settings"))Activate(Settings);
    if(Preview==TEXT("camera")){Activate(Settings);Activate(OpenLens);}
    if(Preview==TEXT("controls")){
        FParse::Value(FCommandLine::Get(),TEXT("Sample="),GuideDevice);
        GuideDevice=FMath::Clamp(GuideDevice,0,2);Activate(Settings);Activate(Controls);
    }
    if(Preview.StartsWith(TEXT("chapterpause"))){
        Activate(Adventure);Activate(ChooseHero+2);
        Activate(Destination+FMath::Clamp(FCString::Atoi(*Preview.Right(1)),1,4)-1);
        Activate(Launch);OpenPanel();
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
    if(StudioEditInput())return;
    if(Page==Screen::Request)CheckFeatureReply();
    // Reflect the last menu input without discarding the keyboard profile.
    if(Tap(EKeys::Gamepad_FaceButton_Bottom)||Tap(EKeys::Gamepad_FaceButton_Right)
        ||Tap(EKeys::Gamepad_DPad_Up)||Tap(EKeys::Gamepad_DPad_Down)
        ||Tap(EKeys::Gamepad_DPad_Left)||Tap(EKeys::Gamepad_DPad_Right)
        ||FMath::Abs(Axis(EKeys::Gamepad_LeftX))>.5f||FMath::Abs(Axis(EKeys::Gamepad_LeftY))>.5f)
        PadMenu=true;
    else if(Tap(EKeys::LeftMouseButton)||Tap(EKeys::Enter)||Tap(EKeys::Escape)
        ||Tap(EKeys::Up)||Tap(EKeys::Down)||Tap(EKeys::Left)||Tap(EKeys::Right))
        PadMenu=false;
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
        // Use the same fixed clock for both simulation and renderer in the plate sweep.
        Practice(Spell==0?1.f/30:.075f);
        // Catch the delayed strikes at contact and the orchard after it branches.
        const int Peak = Spell==5&&PreviewHero<2 ? (PreviewHero==1?20:14) : Spell==3&&PreviewHero==2 ? 18 :
                         Spell==9&&PreviewHero==0 ? 15 : Spell==8 ? 13 : 9;
        if(Spell==0){
            for(const auto& fx:Flares){
                if(fx.E.type!=Night::Beam||fx.E.who!=0||fx.E.slot!=0)continue;
                const float elapsed=Time-fx.StartAt;
                if(elapsed>=.060f&&elapsed<.093f)Plate(TEXT("cast"),CastPage);
            }
        }else if(CastFrame==Peak)Plate(TEXT("cast"),CastPage);
        if(++CastFrame==22){
            if(!TrialReleased||G.player(0).windup>0||!Absent.IsEmpty()||!Reading()){
                UE_LOG(LogTemp,Error,TEXT("ASTRA WEAVE failed %d"),CastPage);
                FPlatformMisc::RequestExit(false);return;
            }
            CastFrame=0;++CastPage;
        }
        return;
    }
    if(Preview==TEXT("portraits")){
        // Render all combinations on a single test connection without contacting a server.
        static constexpr int Masks[]={12,3,5,9,6,10,7,11,13,14,15,1,2,4,8};
        if(ReviewFrame<150){
            const int mask=Masks[ReviewFrame/10];
            Waiting.Count=0;Waiting.Step=TEXT("choose");Waiting.Map=3;Waiting.Chapter=2;
            for(int i=0;i<4;i++)if(mask&(1<<i))Waiting.Guests[Waiting.Count++].School=i;
            Hero=Waiting.Guests[0].School;
            if(ReviewFrame%10==8)Plate(TEXT("partyArt"),mask);
            ++ReviewFrame;
        }
        return;
    }
    if(GatherProbeActive()){RunGatherProbe();return;}
    if(Preview==TEXT("navigation")){NavigationProbe();return;}
    if(Reading())Practice(DT);
    if(Page==Screen::Controls&&BindingActive()){CaptureBinding();return;}
    if(Page==Screen::Book&&ShortcutsAvailable()&&!InGallery()){
        if(Tap(EKeys::Tab)){Activate(Back);return;}
        if(const int digit=NumberSlot();digit>=0){Activate(Selected=ChooseSpell+digit);return;}
    }
    if(InGamePanel&&(Tap(EKeys::P)||Tap(EKeys::Gamepad_Special_Right)||(SharedRun()&&LocalPause()))){ClosePanel();return;}
    if(Page==Screen::Controls){
        if(Tap(EKeys::Gamepad_LeftShoulder))GuideAction(Selected=GuideTab+(GuideDevice+2)%3);
        if(Tap(EKeys::Gamepad_RightShoulder))GuideAction(Selected=GuideTab+(GuideDevice+1)%3);
    }
    if(Tap(EKeys::Escape)||Tap(EKeys::Gamepad_FaceButton_Right)){Activate(Back);return;}
    if(Page==Screen::Controls&&GuideInput())return;
    bool Confirm=Tap(EKeys::Enter)||Tap(EKeys::Gamepad_FaceButton_Bottom);
    if(CouchPair&&Menu&&(Page==Screen::Choose||Page==Screen::Adventure)&&PadSelectWizard())return;
    if(Editing){
        if(Editing==IdeaField&&EditIdea())return;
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
        if(Tap(EKeys::U)||Tap(EKeys::Gamepad_FaceButton_Top))Activate(View);
        if(!Reading()&&!Joining&&(Tap(EKeys::C)||Tap(EKeys::Gamepad_FaceButton_Left)))Activate(FriendsToggle);
        if(Reading())return;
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
        Activate(ChooseHero);Activate(ChooseSpell);Practice(.45f);
        Verify(DemoHitMask!=0);
        Activate(ReplayDemo);Verify(DemoHitMask==0&&DemoTime==0&&G.living==DemoTargets);
        Practice(.5f);DemoTime=6;Practice(.05f);Verify(DemoRest>0&&G.living==DemoTargets);
        Activate(Back);break;
    case 3: Activate(Back);break;
    case 4: Downward();Verify(Selected==Request);Activate(Selected);break;
    case 5:{
        Verify(!FeatureHosted&&Buttons.ContainsByPredicate([](const Hit& B){return B.Id==ExportIdeas;}));
        Activate(IdeaField);TypeChar('a');Verify(Idea==TEXT("a"));
        for(int I=0;I<FFeatureFields::Limit;I++)TypeChar('b');
        Verify(Idea.Len()==FFeatureFields::Limit);TypeChar(8);
        Activate(Back);Activate(IdeaWizard);Activate(IdeaWizard+2);
        Activate(IdeaLevel+3);Activate(IdeaLevel+4);Activate(IdeaMode+2);Activate(IdeaLevel+7);
        Verify(!IdeaTags.Level[3]&&IdeaTags.Level[4]&&IdeaTags.Level[7]);
        FString Body;
        FFeatureStore::FItems Saved;
        Verify(FJsonSerializer::Serialize(FFeatureStore::Item(Idea,IdeaTags),TJsonWriterFactory<>::Create(&Body)));
        Verify(FFeatureStore::ReadItem(Body,Saved)&&Saved.Num()==1);
        Verify(Saved[0]->AsObject()->GetArrayField(TEXT("wizards")).Num()==2&&
               Saved[0]->AsObject()->GetArrayField(TEXT("levels")).Num()==2);
        Verify(FFeatureStore::Legacy(TEXT("2026-01-01T00:00:00Z\nAny mode / Any wizard / The Drowned Orrery\n\nDraft\n"),Saved));
        Verify(Saved[1]->AsObject()->GetArrayField(TEXT("levels"))[0]->AsString()==TEXT("Astra's World"));
        Idea.Reset();IdeaTags={};IdeaCursor=0;Activate(Back);break;
    }
    case 6: Navigate({-1,0});Verify(Selected==Settings);Activate(Selected);break;
    case 7:
        Activate(View);Activate(View);
        Downward();Verify(Selected==InputPreset&&!Trackpad);
        Activate(Selected);Verify(Trackpad);Activate(Selected);Verify(!Trackpad);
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
        Downward();Verify(Selected==MusicSwitch&&MusicMode==2);
        Activate(Selected);Verify(MusicMode==1);Activate(Selected);Verify(MusicMode==0);
        Activate(Selected);Verify(MusicMode==2);
        Downward();Verify(Selected==SoundSwitch&&SoundEnabled);Activate(Selected);
        Verify(!SoundEnabled&&MusicMode==2&&Volume==8);Activate(Selected);
        Downward();Verify(Selected==OpenLens);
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
        Activate(Online);Verify(InWaitingRoom());Activate(UseQuick);Activate(ChooseHero);Activate(Settings);Activate(Controls);Activate(Back);
        Verify(Page==Screen::Settings&&Selected==Controls);Activate(Back);
        Verify(Page==Screen::Choose&&Joining&&Picked&&Selected==Settings);Activate(Controls);Activate(Back);
        Verify(Page==Screen::Choose&&Joining&&Picked&&Selected==Controls);
        Activate(Back);Activate(Endless);break;
    case 9: Activate(Launch);Verify(Menu&&!Picked);Right();Activate(Selected);Verify(Hero==1&&Picked);
        Downward();Downward();Downward();Downward();if(Selected==Back)Right();
        Verify(Selected==Launch);Activate(Selected);
        Verify(!Menu&&!G.training&&G.party[0].type==1&&G.learned==7&&G.wave==1);
        G.player(0).mana=57;OpenPanel();break;
    case 10:
        Verify(Paused&&InGamePanel&&Selected==ResumeRun);Downward();Verify(Selected==Guides);
        Activate(Selected);break;
    case 11:
        Activate(Book);Verify(FieldLearned(2)&&!FieldLearned(3));
        Activate(ChooseHero+3);Activate(ChooseSpell+8);Verify(!FieldLearned(2));Activate(Back);
        Verify(!Reading()&&!G.training&&G.party[0].type==1&&G.player(0).mana==57);
        Activate(Back);Activate(Settings);Activate(Controls);break;
    case 12:
        Verify(Page==Screen::Controls&&Buttons.Num()>3);
        for(int D=0;D<3;D++){
            TSet<FKey> Used;
            for(auto& S:Layout(D)){Verify(Choices(D).Contains(S.Key)&&!Used.Contains(S.Key));Used.Add(S.Key);}
        }
        for(int D=0;D<2;D++)for(FKey K:{EKeys::Tab,EKeys::V,EKeys::M,EKeys::N,EKeys::Slash,EKeys::One,EKeys::Zero})
            Verify(!Choices(D).Contains(K));
        Activate(GuideTab);Activate(GuideRow+6);Verify(ChoosingSlot);
        ChoosingSlot=false;ProposeBinding(EKeys::RightMouseButton);Verify(SwapOther>=0);CancelBinding();
        Verify(GameplayKey(EKeys::LeftMouseButton)==EKeys::LeftMouseButton);
        Activate(GuideRow+1);ProposeBinding(EKeys::J);
        Verify(GameplayKey(EKeys::SpaceBar)==EKeys::J&&Bound(1,EKeys::SpaceBar)==EKeys::SpaceBar);
        Activate(GuideTab+2);Activate(GuideRow+6);ProposeBinding(EKeys::Gamepad_LeftTrigger);
        Verify(SwapOther>=0);AcceptBinding();
        Verify(GameplayKey(EKeys::Gamepad_RightTrigger)==EKeys::Gamepad_LeftTrigger);
        Verify(GameplayKey(EKeys::Gamepad_LeftTrigger)==EKeys::Gamepad_RightTrigger);
        Activate(RestoreKeys);AcceptBinding();
        Verify(Overrides[2].IsEmpty()&&GameplayKey(EKeys::SpaceBar)==EKeys::J);
        Activate(GuideTab);Activate(RestoreKeys);AcceptBinding();Verify(Overrides[0].IsEmpty());
        Activate(Back);Verify(Page==Screen::Settings&&Selected==Controls);
        Activate(InputPreset);Verify(Trackpad&&ClickSlot==0);
        CycleClick(-1);Verify(ClickSlot==2);CycleClick(1);Verify(ClickSlot==0);
        CycleClick(1);Verify(ClickSlot==1);Activate(InputPreset);
        Activate(MusicSwitch);Activate(SoundSwitch);
        Verify(Paused&&!SoundEnabled&&MusicMode==1&&Volume==10);
        Activate(FlipY);Activate(Back);
        Activate(QuitRun);Verify(Selected==Back);Activate(Back);Activate(ResumeRun);
        Verify(!Paused&&!InGamePanel&&!Menu&&G.player(0).mana==57&&InvertStickY);
        OpenPanel();DirectBook=true;Activate(Book);Activate(ChooseSpell+9);
        Verify(Page==Screen::Book&&Spell==9&&Paused&&!Reading());
        Activate(Back);Verify(!InGamePanel&&!Paused&&G.player(0).mana==57);
        UE_LOG(LogTemp,Display,TEXT("ASTRA FRONT navigation passed with 40 spells"));break;
    }
}
