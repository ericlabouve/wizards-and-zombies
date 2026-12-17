#include "VigilMode.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/GameViewportClient.h"
#include "GripGesture.h"
#include "VigilControls.h"
#include "CanvasItem.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Engine/Canvas.h"
#include "Engine/LocalPlayer.h"
#include "ImageUtils.h"
#include "Engine/Texture2D.h"
#include "TextureResource.h"
#include "Misc/Paths.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "InputCoreTypes.h"
#include "Components/AudioComponent.h"
#include "Sound/SoundWaveProcedural.h"
#include "Misc/ConfigCacheIni.h"
#include "Modules/ModuleManager.h"
#include "Misc/CoreDelegates.h"
#include "Misc/ScopeExit.h"

namespace
{
struct FGripImage
{
    static constexpr int Cols=5, Rows=12;
    FVector2D TopLeft, Size, Elbow, Shift;
    double CosRoll, SinRoll;

    FVector2D Pixel(double U, double V) const
    {
        const FVector2D P(U*Size.X,V*Size.Y), D=P-Elbow;
        const FVector2D Turn(D.X*CosRoll + D.Y*SinRoll, -D.X*SinRoll + D.Y*CosRoll);
        // Spread the bend from the grip to the pinned cuff so the strongest
        // overhead gesture cannot fold the sleeve back across itself.
        double Weight=FMath::Clamp((1.-V)/.72,0.,1.);
        Weight*=Weight*(3.-2.*Weight);
        return TopLeft+P+Weight*(Shift+Turn-D);
    }

    FVector2D RasterPoint(double U,double V) const
    {
        const double X=FMath::Clamp(U,0.,1.)*Cols,Y=FMath::Clamp(V,0.,1.)*Rows;
        const int Col=FMath::Min(int(X),Cols-1),Row=FMath::Min(int(Y),Rows-1);
        const double Fx=X-Col,Fy=Y-Row,Left=double(Col)/Cols,Top=double(Row)/Rows;
        const double Right=double(Col+1)/Cols,Bottom=double(Row+1)/Rows;
        const FVector2D A=Pixel(Left,Top),C=Pixel(Right,Bottom);
        if (Fx>=Fy) return (1.-Fx)*A+(Fx-Fy)*Pixel(Right,Top)+Fy*C;
        return (1.-Fy)*A+Fx*C+(Fy-Fx)*Pixel(Left,Bottom);
    }
};

FGripImage LayoutGrip(const Night::Simulation& G, int Side, float W, float H, bool Focused,int Seat=0)
{
    // Rows follow the wizard roster. Each pair is ordered focus, wand.
    struct FHandling { float RestRoll[2],Carry[2],Travel[2],Turn[2],Sway[2]; };
    static constexpr FHandling Handling[]={
        {{ .018f,-.024f},{ .018f,-.003f},{ .86f, .96f},{ .72f, .91f},{ .45f, .65f}},
        {{-.021f, .053f},{-.032f,-.018f},{ .74f,1.12f},{ .59f,1.04f},{1.36f, .78f}},
        {{-.067f,-.035f},{ .006f,-.021f},{1.06f, .92f},{1.10f,1.08f},{ .81f, .91f}},
        {{ .074f, .043f},{-.008f, .017f},{ .95f,1.03f},{1.20f,1.15f},{ .65f,1.11f}}
    };
    const FHandling& Style=Handling[G.party[Seat].type];
    const float ArtH=FMath::Min(H*.682f,W*.52f), ArtW=ArtH*(1672.f/941.f)*.5f;
    const float Breath=FMath::Sin(G.age*2.3f), Stride=FMath::Sin(G.age*9.5f)*G.party[Seat].moving;
    const auto Stroke=Night::gripGesture(G,Side,Seat);
    const float Sign=Side ? 1.f : -1.f, Lowered=1.f-G.player(Seat).handsReady;
    const float Angle=Style.RestRoll[Side]+Stroke.roll*Style.Turn[Side]+Sign*(Breath*.0028f+Stride*.009f)*Style.Sway[Side];
    const float Left=(Side ? W-ArtW*.985f : -ArtW*.015f)+ArtH*(Stride*.007f+Sign*Lowered*.034f);
    const float Top=H*1.015f+ArtH*(-.99f+Lowered*(Side?.45f:.52f)-Breath*.004f-Stride*.009f+(Focused?.026f:0.f));
    // Canvas Y grows downward. Pixel() accounts for that sign in the wrist rotation.
    return {FVector2D(Left,Top),FVector2D(ArtW,ArtH),FVector2D(ArtW*(Side ? .78f : .22f),ArtH*.92f),
            FVector2D(ArtH*Stroke.x*Style.Travel[Side],-ArtH*(Stroke.y*Style.Travel[Side]+Style.Carry[Side])),
            FMath::Cos(Angle),FMath::Sin(Angle)};
}

void DrawGripImage(UCanvas* Canvas, UTexture2D* Texture, const FGripImage& Image, int Side, FLinearColor Tint)
{
    if (!Texture->GetResource()) return;
    constexpr int Cols=FGripImage::Cols, Rows=FGripImage::Rows;
    FVector2D Pixels[Rows+1][Cols+1], UVs[Rows+1][Cols+1];
    TArray<FCanvasUVTri> Triangles;
    Triangles.Reserve(Rows*Cols*2);
    for (int Y=0; Y<=Rows; ++Y) for (int X=0; X<=Cols; ++X)
    {
        const float U=float(X)/Cols,V=float(Y)/Rows;
        Pixels[Y][X]=Image.Pixel(U,V);
        UVs[Y][X]=FVector2D((U+Side)*.5f,V);
    }
    for (int Y=0; Y<Rows; ++Y) for (int X=0; X<Cols; ++X)
    {
        FCanvasUVTri T;
        T.V0_Color=T.V1_Color=T.V2_Color=Tint;
        T.V0_Pos=Pixels[Y][X]; T.V0_UV=UVs[Y][X];
        T.V1_Pos=Pixels[Y][X+1]; T.V1_UV=UVs[Y][X+1];
        T.V2_Pos=Pixels[Y+1][X+1]; T.V2_UV=UVs[Y+1][X+1];
        Triangles.Add(T);
        T.V1_Pos=T.V2_Pos; T.V1_UV=T.V2_UV;
        T.V2_Pos=Pixels[Y+1][X]; T.V2_UV=UVs[Y+1][X];
        Triangles.Add(T);
    }
    FCanvasTriangleItem Tile(Triangles,Texture->GetResource());
    Tile.BlendMode=SE_BLEND_Translucent;
    Canvas->DrawItem(Tile);
}

const TCHAR* DragonTitle(int Map,int Round=1)
{
    if(Round==5)return TEXT("Big Daddy");
    if(Round==4)return TEXT("Big Mamma");
    static const TCHAR* Names[]={TEXT("Giltmaw"),TEXT("Kilnspine"),TEXT("Hollowbough")};
    return Map==3 ? TEXT("Aster, the Bellkeeper") : Names[Map];
}

void DragonSound(FVigilAudio& Audio,int Map,const Night::Event& E,int Round)
{
    const bool Father=Round==5;
    const float Pitch=Map==0?105.f:Map==1?81.f:117.f;
    if(E.type==Night::DragonWake)
    {
        Audio.DragonRoar(Map,Round);
    }
    else if(E.type==Night::DragonFled) Audio.PlayCue(FVigilAudio::FCue::Retreat,.70f);
    else if(E.type==Night::HordeScream) Audio.PlayCue(FVigilAudio::FCue::Horde,.81f);
    else if(E.type==Night::MotherArrival) Audio.PlayCue(FVigilAudio::FCue::Descent,.71f);
    else if(E.type==Night::MotherLanded){
        Audio.PlayCue(FVigilAudio::FCue::Landing,.74f,Father?.8f:1.f);
        if(Father) Audio.Note(94,31,1.38f,.38f);
    }
    else if(E.type==Night::DragonClaw) Audio.PlayCue(FVigilAudio::FCue::Claw,.66f,Father?.8f:1.f);
    else if(E.type==Night::DragonInhale)
    {
        Audio.Note(130,495,.89f,.13f,1.9f,0,.14f);
        Audio.Note(Pitch*.8f,Pitch*1.5f,.91f,.19f,.52f,.11f,.18f);
    }
    else if(E.type==Night::DragonBreath)
    {
        Audio.Note(Pitch*1.8f,54,.62f,.24f,2.f,0,.26f);
        Audio.Note(690,210,.48f,.16f,1.6f,.04f,.43f);
    }
    else if(E.type==Night::DragonHit && E.size>0 && E.who==0)
    {
        Audio.Note(206,76,.15f,FMath::Clamp(.025f+E.size/1500,.03f,.10f),1.2f,0,.22f);
    }
    else if(E.type==Night::DragonSlain)
    {
        Audio.Note(Pitch,42,1.34f,.25f,1.25f,0,.09f);
        Audio.Note(311.1f,311.1f,.87f,.13f,.02f,.3f);
        Audio.Note(392,392,1.02f,.13f,.02f,.48f);
        Audio.Note(466.2f,466.2f,1.18f,.13f,.02f,.66f);
    }
}

void SpellSound(FVigilAudio& Audio, const Night::Simulation& G, const Night::Event& Event)
{
    Audio.AccentCast(Event.type==Night::Release);
    const float Bases[]={330,174.61f,246.94f,207.65f};
    const int Caster=FMath::Clamp(Event.who,0,G.partySize()-1);
    const float Tone=Bases[G.party[Caster].type];
    const auto Kind=G.spell(Event.slot,Caster).kind;
    if (Event.type==Night::Gather)
    {
        Audio.Note(Tone*.63f,Tone*1.52f,Event.size,.10f,.11f);
        Audio.Note(Tone*1.28f,Tone*2.52f,Event.size*.61f,.088f,.08f,Event.size*.39f);
        return;
    }
    switch (Kind)
    {
    case Night::ward: case Night::heal: case Night::sanctuary: case Night::haste:
        Audio.Note(Tone*1.5f,Tone*1.48f,.45f,.18f);
        Audio.Note(Tone*2.25f,Tone*2,.54f,.14f,0,.038f);
        break;
    case Night::cone: case Night::repel: case Night::nova: case Night::meteor: case Night::storm:
        Audio.Note(Tone*1.2f,45,.39f,.23f,.72f);
        Audio.Note(Tone*.51f,40,.47f,.16f,.18f);
        break;
    case Night::curse: case Night::vortex: case Night::drain:
        Audio.Note(Tone*2.04f,Tone*.67f,.46f,.16f,.19f);
        Audio.Note(Tone*1.91f,Tone*.74f,.39f,.11f,.12f,.025f);
        break;
    default:
        Audio.Note(Tone*2.7f,Tone*.58f,.26f,.19f,.40f);
        Audio.Note(Tone*3.1f,Tone*1.4f,.19f,.075f,.06f,.028f);
        break;
    }
}
}

class FNightwardModule : public FDefaultGameModuleImpl
{
#if WITH_EDITOR
    FDelegateHandle PrepareHandle;
public:
    virtual void StartupModule() override
    {
        FDefaultGameModuleImpl::StartupModule();
        PrepareHandle=FCoreDelegates::OnPostEngineInit.AddStatic(&FVigilScene::PrepareMaterials);
    }
    virtual void ShutdownModule() override
    {
        FCoreDelegates::OnPostEngineInit.Remove(PrepareHandle);
        FDefaultGameModuleImpl::ShutdownModule();
    }
#endif
};
IMPLEMENT_PRIMARY_GAME_MODULE(FNightwardModule, Nightward, "Nightward");

AVigilMode::AVigilMode()
{
    DefaultPawnClass = nullptr;
    PlayerControllerClass = AVigilController::StaticClass();
    HUDClass = AVigilHUD::StaticClass();
}

AVigilController::AVigilController()
{
    bAutoManageActiveCameraTarget = false;
}

FKey AVigilController::Binding(int Profile,int Action) const
{
    return Layout[Profile].Keys[Action];
}

void AVigilController::RefreshMeadowSigns()
{
    if(!Game.meadowActive)return;
    const int Profile=ControlPreset;
    auto Key=[&](VigilInput::Action Action){return VigilInput::KeyName(Binding(Profile,Action),Profile);};
    const FString Walk=Profile==2?TEXT("Left stick"):Key(VigilInput::Forward)+TEXT(" ")+Key(VigilInput::Left)+
        TEXT(" ")+Key(VigilInput::Backward)+TEXT(" ")+Key(VigilInput::Right);
    const TCHAR* Look=Profile==2?TEXT("Right stick"):Profile==0?TEXT("Trackpad"):TEXT("Mouse");
    View.SetMeadowSignText(0,TEXT("Move & look"),FString::Printf(TEXT("Move   %s\nAim   %s"),*Walk,Look));
    if(Profile==1)
        View.SetMeadowSignText(1,TEXT("Spellcasting"),FString::Printf(TEXT("Equipped   %s\nCycle   %s / %s"),
            *Key(VigilInput::Special),*Key(VigilInput::PrevSpell),*Key(VigilInput::NextSpell)));
    else
        View.SetMeadowSignText(1,TEXT("Spellcasting"),FString::Printf(TEXT("Cast   %s\nChange spell   %s"),
            *Key(VigilInput::Primary),*Key(VigilInput::NextSpell)));
    View.SetMeadowSignText(2,TEXT("On the trail"),FString::Printf(TEXT("Jump   %s\nOpen a seal   %s"),
        *Key(VigilInput::Jump),*Key(VigilInput::Use)));
}

void AVigilController::SaveLayout(int Profile)
{
    TArray<FString> Values;
    for(int A=VigilInput::FirstAction(Profile);A<VigilInput::Count;++A)
        Values.Add(Layout[Profile].Keys[A].GetFName().ToString());
    const FString Entry=FString::Printf(TEXT("BindingsV%d_%d"),VigilInput::LayoutVersion(Profile),Profile);
    GConfig->SetString(TEXT("Nightward"),*Entry,*FString::Join(Values,TEXT("|")),GGameUserSettingsIni);
    GConfig->Flush(false,GGameUserSettingsIni);
}

void AVigilController::ReadLayouts()
{
    int PreferredLegacyPad=3;
    GConfig->GetInt(TEXT("Nightward"),TEXT("PadPreset"),PreferredLegacyPad,GGameUserSettingsIni);
    PreferredLegacyPad=FMath::Clamp(PreferredLegacyPad,2,3);
    auto Read=[&](int Profile,int StoredId,int Version,VigilInput::FLayout& Candidate){
        const FString Entry=FString::Printf(TEXT("BindingsV%d_%d"),Version,StoredId);
        FString Stored;
        if(!GConfig->GetString(TEXT("Nightward"),*Entry,Stored,GGameUserSettingsIni)) return false;
        TArray<FString> Values;Stored.ParseIntoArray(Values,TEXT("|"),false);
        const int First=VigilInput::FirstAction(Profile);
        if(Values.Num()!=VigilInput::Count-First)return false;
        Candidate.Reset(Profile);
        for(int I=0;I<Values.Num();++I) Candidate.Keys[First+I]=FKey(FName(*Values[I]));
        if(!Candidate.Valid(Profile))return false;
        if(Profile==1 && Version<3)Candidate.UpgradeMouse();
        if(Profile==1 && Version==3 && Candidate.Keys[VigilInput::Primary]==EKeys::RightMouseButton
           && Candidate.Keys[VigilInput::Ward]==EKeys::LeftMouseButton)
            Candidate.Assign(1,VigilInput::Primary,EKeys::LeftMouseButton);
        if(!Profile && Version==1){
            if(Candidate.Keys[VigilInput::Primary]==EKeys::Z)Candidate.Assign(0,VigilInput::Primary,EKeys::LeftMouseButton);
            if(Candidate.Keys[VigilInput::Focus]==EKeys::C)Candidate.Assign(0,VigilInput::Focus,EKeys::RightMouseButton);
        }
        if(Profile==0 && Version<3){
            auto Free=[&](FKey Key){
                for(const FKey& Existing:Candidate.Keys)if(Existing==Key)return false;
                return true;
            };
            auto& Next=Candidate.Keys[VigilInput::NextSpell];
            auto& Book=Candidate.Keys[VigilInput::Book];
            if(Book==EKeys::Tab){
                if(Free(EKeys::B))Book=EKeys::B;
                else if(Next==EKeys::R){Book=EKeys::R;Next=EKeys::Tab;}
            }
            if(Next==EKeys::R && Free(EKeys::Tab))Next=EKeys::Tab;
        }
        return true;
    };
    for(int Profile=0;Profile<3;++Profile){
        auto& Destination=Layout[Profile];Destination.Reset(Profile);
        VigilInput::FLayout Candidate;
        const int Current=VigilInput::LayoutVersion(Profile);
        bool Loaded=false;
        for(int Version=Current;Version>=2;--Version){
            if(!Read(Profile,Profile,Version,Candidate))continue;
            Destination=Candidate;
            if(Version!=Current)SaveLayout(Profile);
            Loaded=true;
            break;
        }
        if(Loaded)continue;
        const int OldId=Profile==2?PreferredLegacyPad:Profile;
        if(Read(Profile,OldId,1,Candidate) || (Profile==2 && Read(2,5-OldId,1,Candidate))){
            Destination=Candidate; SaveLayout(Profile);
        }
    }
}

#include "VigilLocalCoop.inl"
#include "VigilStormControl.inl"

void AVigilController::BeginPlay()
{
    Super::BeginPlay();
    if (!IsLocalController() || IsSecondarySeat()) return;
    SetInputMode(FInputModeGameOnly());
    ReadLayouts();
    GConfig->GetInt(TEXT("NightwardEndless"),TEXT("BestWave"),BestWave,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("NightwardEndless"),TEXT("FurthestBoss"),FurthestBoss,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("NightwardEndless"),TEXT("BossMap"),BossMap,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("NightwardEndless"),TEXT("BestDefeated"),BestDefeated,GGameUserSettingsIni);
    BossMap=FMath::Clamp(BossMap,0,2);
    FurthestBoss=FMath::Clamp(FurthestBoss,0,5);
    BestDefeated=FMath::Clamp(BestDefeated,0,FurthestBoss);
    GConfig->GetInt(TEXT("NightwardTraining"),TEXT("AdventureCleared"),AdventureCleared,GGameUserSettingsIni);
    AdventureCleared=FMath::Clamp(AdventureCleared,0,2);
    for(int I=0;I<4;I++){
        GConfig->GetInt(TEXT("NightwardTraining"),*FString::Printf(TEXT("XP%d"),I),WizardXP[I],GGameUserSettingsIni);
        GConfig->GetInt(TEXT("NightwardTraining"),*FString::Printf(TEXT("Chest%d"),I),WizardChest[I],GGameUserSettingsIni);
        WizardXP[I]=FMath::Max(0,WizardXP[I]);
        WizardChest[I]&=896;
    }
    TitleArt=FImageUtils::ImportFileAsTexture2D(FPaths::ProjectContentDir()/TEXT("Data/title.jpg"));
    for(int I=0;I<4;++I)GripArt[I]=FImageUtils::ImportFileAsTexture2D(
        FPaths::ProjectContentDir()/FString::Printf(TEXT("Data/grip%d.png"),I));
    GConfig->GetBool(TEXT("Nightward"),TEXT("FirstPerson"),bFirstPerson,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("Nightward"),TEXT("EndlessAim"),EndlessAim,GGameUserSettingsIni);
    EndlessAim=FMath::Clamp(EndlessAim,0,2);
    GConfig->GetBool(TEXT("Nightward"),TEXT("IllustratedHandsV2"),bIllustratedHands,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("Nightward"),TEXT("MusicLevel"),MusicLevel,GGameUserSettingsIni);
    GConfig->GetBool(TEXT("Nightward"),TEXT("AudioMuted"),bAudioMuted,GGameUserSettingsIni);
    Audio.MusicLevel=MusicLevel=FMath::Clamp(MusicLevel,0,2);
    Audio.bMuted=bAudioMuted;
    GConfig->GetInt(TEXT("Nightward"),TEXT("ControlPreset"),ControlPreset,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("Nightward"),TEXT("KeyboardPreset"),KeyboardPreset,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("Nightward"),TEXT("PadPreset"),PadPreset,GGameUserSettingsIni);
    ControlPreset=FMath::Clamp(ControlPreset,0,2);
    KeyboardPreset=FMath::Clamp(KeyboardPreset,0,1);
    PadPreset=2;
    AudioPlayer=NewObject<UAudioComponent>(this);
    AudioPlayer->bAutoActivate=false;
    AudioPlayer->bIsUISound=true;
    AudioPlayer->bAllowSpatialization=false;
    SoundStream=NewObject<USoundWaveProcedural>(this);
    SoundStream->SetSampleRate(24000);
    SoundStream->NumChannels=1;
    SoundStream->Duration=INDEFINITELY_LOOPING_DURATION;
    Audio.MixScore(3,false,0,0,1.f/60);
    Audio.Fill(SoundStream);
    AudioPlayer->RegisterComponent();
    AudioPlayer->SetSound(SoundStream);
    AudioPlayer->Play();
    FollowCamera = GetWorld()->SpawnActor<ACameraActor>();
    FollowCamera->GetCameraComponent()->bConstrainAspectRatio=false;
    SetViewTarget(FollowCamera);
    Screen=EVigilScreen::Home;
}

void AVigilController::RefreshSelectionArt()
{
    const FString Dir=FPaths::ProjectContentDir()/TEXT("Data/Selection");
    const int SelectedMap=bAdventureMode?3:LevelIndex;
    if(ArtMap!=SelectedMap)
    {
        ArtMap=SelectedMap;
        const FString Backdrop=ArtMap==3?FString(TEXT("starling.jpg")):FString::Printf(TEXT("level%d.jpg"),ArtMap);
        SelectionMap=FImageUtils::ImportFileAsTexture2D(Dir/Backdrop);
    }
    auto Portrait=[&](int32 Id)->UTexture2D*{
        if(!PortraitCache[Id])
            PortraitCache[Id]=FImageUtils::ImportFileAsTexture2D(Dir/FString::Printf(TEXT("hero%d.png"),Id));
        return PortraitCache[Id].Get();
    };
    const int A=Picks.chosen[0],B=LocalPlayers==2?Picks.chosen[1]:-1;
    ArtHero=A>=0?A:B;
    if(A<0||B<0){
        SelectionHero=ArtHero>=0?Portrait(ArtHero):nullptr;
        SelectionPair=nullptr;ArtPair=-1;return;
    }
    const int32 Lower=FMath::Min(A,B),Upper=FMath::Max(A,B),Pair=Lower*4+Upper;
    if(ArtPair!=Pair){
        ArtPair=Pair;
        SelectionPair=FImageUtils::ImportFileAsTexture2D(Dir/FString::Printf(TEXT("duo%d%d.png"),Lower,Upper));
    }
}

void AVigilController::BeginVigil()
{
    if(!Picks.ready(LocalPlayers)||(LocalPlayers==2&&!SeatTwo))return;
    Wizard=Picks.chosen[0];
    if(LocalPlayers==2)PartnerWizard=Picks.chosen[1];
    View.Clear();
    bStorm=false;
    ResultItem=VigilMenu::Item::Replay;
    Audio.ResetFoley();
    DragonSoundClock=0;
    SelectionMap=nullptr;SelectionHero=nullptr;SelectionPair=nullptr;ArtPair=-1;
    for(auto& Portrait:PortraitCache)Portrait=nullptr;
    ArtMap=ArtHero=-1;
    SetUpPartner();bOverheadReady=false;
    bSplitEnabled=SeatTwo&&bFirstPerson;
    UGameplayStatics::SetForceDisableSplitscreen(this,!bSplitEnabled);
    if(bAdventureMode) Game.startAdventure(Wizard,FMath::Rand());
    else Game.start(Wizard,LevelIndex,FMath::Rand());
    Game.configureParty(LocalPlayers,bFillParty,PartnerWizard,!bFirstPerson);
    if(Game.adventure){
        Game.restoreProgress(WizardXP[Wizard],WizardChest[Wizard]);
        if(LocalPlayers==2)Game.restoreSecondProgress(WizardXP[PartnerWizard],WizardChest[PartnerWizard]);
    }
    if(Game.adventure&&bSelectFlight&&AdventureCleared>0){
        Game.enterDungeon();
        View.Build(GetWorld(),Game);
        BeginStorm(false);
        return;
    }
    LastBeat=0;DialogueShotTime=0;
    View.SetHandArtwork(bIllustratedHands && GripArt[Wizard]!=nullptr);
    View.Build(GetWorld(), Game);
    RefreshMeadowSigns();
    View.SetFirstPerson(bFirstPerson);
    Heading=0; Elevation=-0.12f; Boom=3.7f;
    SelectedSpell=2;LaptopSpell=0;SpellNoticeTime=0;
    for(auto& Burst:LevelBursts)Burst={};
    UpdateCamera(0,false);
    UpdateCastScreenPoint();
    View.Update(Game,0);
    Notice=bAdventureMode?TEXT("Starling Meadow    ·    Read the signposts by the old road"):TEXT("Survive the vigil    /    Earn shards to open the seals");
    NoticeTime=4;
    Screen=EVigilScreen::Playing;
}

void AVigilController::UpdateEndlessRecord()
{
    if(Game.adventure)return;
    const int32 Encounter=Game.dragon.state?Game.dragon.round:0;
    const int32 Defeated=Game.dragonsSlain();
    if(Game.wave<=BestWave && Encounter<=FurthestBoss && Defeated<=BestDefeated)return;
    if(Encounter>FurthestBoss){FurthestBoss=Encounter;BossMap=Game.map;}
    BestDefeated=FMath::Max(BestDefeated,Defeated);
    BestWave=FMath::Max(BestWave,Game.wave);
    GConfig->SetInt(TEXT("NightwardEndless"),TEXT("BestWave"),BestWave,GGameUserSettingsIni);
    GConfig->SetInt(TEXT("NightwardEndless"),TEXT("FurthestBoss"),FurthestBoss,GGameUserSettingsIni);
    GConfig->SetInt(TEXT("NightwardEndless"),TEXT("BossMap"),BossMap,GGameUserSettingsIni);
    GConfig->SetInt(TEXT("NightwardEndless"),TEXT("BestDefeated"),BestDefeated,GGameUserSettingsIni);
    GConfig->Flush(false,GGameUserSettingsIni);
}

void AVigilController::UpdateCareer()
{
    if(!Game.adventure)return;
    if(LocalPlayers==2 && (WizardXP[PartnerWizard]!=Game.second.xp || WizardChest[PartnerWizard]!=(Game.second.learned&896))){
        WizardXP[PartnerWizard]=Game.second.xp;
        WizardChest[PartnerWizard]=Game.second.learned&896;
        GConfig->SetInt(TEXT("NightwardTraining"),*FString::Printf(TEXT("XP%d"),PartnerWizard),WizardXP[PartnerWizard],GGameUserSettingsIni);
        GConfig->SetInt(TEXT("NightwardTraining"),*FString::Printf(TEXT("Chest%d"),PartnerWizard),WizardChest[PartnerWizard],GGameUserSettingsIni);
        if(CareerFlushIn<=0)CareerFlushIn=2;
    }
    const int32 Chest=Game.learned&896;
    if(Game.xp==WizardXP[Wizard] && Chest==WizardChest[Wizard]) return;
    WizardXP[Wizard]=Game.xp;
    WizardChest[Wizard]=Chest;
    GConfig->SetInt(TEXT("NightwardTraining"),*FString::Printf(TEXT("XP%d"),Wizard),Game.xp,GGameUserSettingsIni);
    GConfig->SetInt(TEXT("NightwardTraining"),*FString::Printf(TEXT("Chest%d"),Wizard),Chest,GGameUserSettingsIni);
    if(CareerFlushIn<=0) CareerFlushIn=2;
}

void AVigilController::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
    if(CareerFlushIn>0) GConfig->Flush(false,GGameUserSettingsIni);
    if(BookCamera)BookCamera->Destroy();
    if(FollowCamera)FollowCamera->Destroy();
    if(AudioPlayer)AudioPlayer->Stop();
    Audio.Clear();
    View.Clear();
    Super::EndPlay(EndPlayReason);
}

void AVigilController::AnnounceSpell(int32 Slot)
{
    SpellNoticeSlot=Slot;
    SpellNoticeTime=3.9f;
}

void AVigilController::ChangeSpell(int32 Direction,bool Laptop)
{
    int32& Slot=Laptop?LaptopSpell:SelectedSpell;
    const int32 First=Laptop?0:2,Count=10-First;
    do { Slot=First+(Slot-First+Count+Direction)%Count; }
    while (!(Game.learned&(1<<Slot)));
    if(Laptop && Slot>=2)SelectedSpell=Slot;
    AnnounceSpell(Slot);
}

Night::AimRay AVigilController::GameplayRay(float Dt,bool bFocus,bool CommitBoom)
{
    const auto P=Game.party[0].p;
    const float S=FMath::Sin(Heading),C=FMath::Cos(Heading),Slope=FMath::Tan(Elevation);
    if(bFirstPerson)
    {
        // Lean around the centaur's shoulder when looking over its head.
        const float Aligned=Game.centaur.dir.dot({S,-C});
        const float Lean=Game.mounted(0)?.45f*FMath::Clamp((Aligned-.15f)/.7f,0.f,1.f):0.f;
        const float Height=1.64f+Game.jumpHeight+Game.riderLift()+Game.party[0].moving*.018f*FMath::Sin(Game.age*10);
        return {{C*Lean,S*Lean},{S,-C},Height,Slope};
    }
    const float Desired=Game.mounted(0)?(bFocus?2.68f:5.05f):(bFocus?2.08f:3.7f);
    const float Side=Game.mounted(0)?(bFocus?.82f:1.10f):(bFocus?.62f:.86f);
    const float Dx=-S*Desired+C*Side,Dz=C*Desired+S*Side;
    float Limit=1;
    for(int32 I=1;I<=20;++I)
    {
        const float T=I*.05f;
        const Night::V Test={P.x+Dx*T,P.z+Dz*T};
        if(FMath::Abs(Test.x)>23.5f||FMath::Abs(Test.z)>23.5f||!Game.clear(Test,Test,.17f))
        {
            Limit=FMath::Max(.1f,T-.07f);
            break;
        }
    }
    const float Length=FMath::Min(Limit*Desired,Boom+8*Dt);
    if(CommitBoom)Boom=Length;
    const float Ratio=Length/Desired;
    float Height=Game.jumpHeight+(bFocus?2.f:2.46f)+(Game.mounted(0)?.48f:0.f)-Elevation*Length*.59f-(1-Ratio)*.37f;
    if(Game.adventure&&!Game.meadowActive)Height=FMath::Min(Height,4.35f);
    const float Yaw=Heading-FMath::Atan(Side*Ratio/13);
    return {{Dx*Ratio,Dz*Ratio},{FMath::Sin(Yaw),-FMath::Cos(Yaw)},Height,Slope};
}

void AVigilController::UpdateCamera(float Dt,bool bFocus)
{
    bGripFocused=bFocus;
    if(LocalPlayers==2 && SeatTwo && SeatTwo->FollowCamera){
        UpdatePartnerCamera(Dt);
        if(!bFirstPerson)return;
    }
    bOverheadReady=false;
    if((bFirstPerson || LocalPlayers==1) && Game.autoLocked && Game.target>=0){
        const auto Delta=Game.targetPoint(Game.target)-Game.party[0].p;
        const float Weight=1-FMath::Exp(-12.f*Dt);
        Heading+=FMath::FindDeltaAngleRadians(Heading,FMath::Atan2(Delta.x,-Delta.z))*Weight;
        const float Y=Game.target==Night::MaxDead?(Game.adventure?(Game.duelPhase==2?2.9f:1.45f):2.45f*Game.dragon.scale):
            Game.target>Night::MaxDead?2.3f:Game.dead[Game.target].entryLift+(Game.dead[Game.target].type==2?1.85f:1.22f);
        const float Pitch=FMath::Atan2(Y-(bFirstPerson?1.64f:2.f)-Game.jumpHeight-(Game.mounted(0)?.48f:0.f),Delta.length()+(bFirstPerson?0.f:2.08f));
        Elevation+=(FMath::Clamp(Pitch,-.55f,.45f)-Elevation)*Weight;
    }
    const Night::AimRay Ray=GameplayRay(Dt,bFocus,true);
    const auto Eye=Game.party[0].p+Ray.offset;
    const float Yaw=FMath::Atan2(Ray.dir.x,-Ray.dir.z);
    const float Quake=!Game.adventure&&Game.dragon.state==11?FMath::Sin(PI*Game.dragon.phase):0.f;
    const FVector Tremor(0,7.5f*Quake*FMath::Sin(Game.age*31),10.5f*Quake*FMath::Sin(Game.age*43));
    FollowCamera->SetActorLocationAndRotation(FVector(-100*Eye.z,100*Eye.x,100*Ray.height)+Tremor,
        FRotator(FMath::RadiansToDegrees(Elevation),FMath::RadiansToDegrees(Yaw),0));
    FollowCamera->GetCameraComponent()->SetFieldOfView(bFocus?76:92);
}

void AVigilController::UpdateDialogueCamera(float Dt)
{
    if(Game.dialogue!=LastBeat){LastBeat=Game.dialogue;DialogueShotTime=0;}
    DialogueShotTime+=Dt;
    const Night::V H=Game.party[0].p,A=Game.dragon.p;
    if(Game.duelPhase==3){
        const Night::V Dir=Game.dragon.dir,Side={-Dir.z,Dir.x};
        const float Blend=Game.dialogue==8?.34f:Game.dialogue==9?.54f+.33f*FMath::Clamp(DialogueShotTime/2.6f,0.f,1.f):1.f;
        const Night::V Center=Game.escapeStart+(Game.escapeGate-Game.escapeStart)*Blend;
        const float Range=Game.dialogue==10?4.8f:6.8f;
        Night::V Eye=Center;
        float Best=-1;
        for(float Sign:{1.f,-1.f}){
            const Night::V Desired=Center-Dir*(Range*.65f)+Side*(Range*.84f*Sign);
            for(int I=1;I<=20;I++){
                const Night::V P=Center+(Desired-Center)*(I/20.f);
                if(!Game.inBounds(P)||!Game.clear(Center,P,.14f))break;
                if(I>Best){Best=I;Eye=P;}
            }
        }
        const FVector Camera(-Eye.z*100,Eye.x*100,252), Look(-Center.z*100,Center.x*100,193);
        FollowCamera->SetActorLocationAndRotation(Camera,(Look-Camera).Rotation());
        FollowCamera->GetCameraComponent()->SetFieldOfView(57.f);return;
    }
    Night::V Axis=(A-H).unit();
    if(Axis.dot(Axis)<.01f) Axis={0,-1};
    const Night::V Side={-Axis.z,Axis.x};
    const bool OnAster=Game.dialogue!=2;
    const Night::V Subject=OnAster?A:H;
    const bool Potion=Game.duelPhase==1;
    const float T=Game.potionProgress;
    const float Rise=FMath::SmoothStep(.615f,1.f,T);
    const float Kneel=Potion?FMath::SmoothStep(0.f,.16f,T)*(1-FMath::SmoothStep(.25f,.45f,T)):0.f;
    const float Push=FMath::Clamp(DialogueShotTime*.09f,0.f,.55f);
    const float Distance=Potion?(Game.dialogue==6?2.6f:3.65f+2.55f*Rise):3.4f-Push;
    const Night::V Desired=Subject+Axis*((OnAster?-1.f:1.f)*Distance)+Side*(Potion?-1.0f:.93f);
    Night::V Eye=Subject+(Desired-Subject)*.15f;
    for(int I=3;I<=20;I++){
        const Night::V P=Subject+(Desired-Subject)*(I/20.f);
        if(!Game.inBounds(P)||!Game.clear(Subject,P,.17f))break;
        Eye=P;
    }
    const float EyeHeight=Potion?133.f-65.f*Kneel-35.f*Rise:OnAster?160.f:173.f;
    const float SubjectHeight=Potion?151.f-79.f*Kneel+94.f*Rise:OnAster?160.f:148.f;
    FVector Camera(-Eye.z*100,Eye.x*100,EyeHeight);
    FVector Look(-Subject.z*100,Subject.x*100,SubjectHeight);
    FollowCamera->SetActorLocationAndRotation(Camera,(Look-Camera).Rotation());
    FollowCamera->GetCameraComponent()->SetFieldOfView(OnAster?44.f:51.f);
}

void AVigilController::UpdateCastScreenPoint()
{
    const bool Preview=GuidePreview.IsValid();
    const auto& CastWorld=Preview?GuidePreview->scene:Game;
    if (!(Preview?GuidePreview->firstPerson:bFirstPerson) || !bIllustratedHands || !GripArt[CastWorld.party[0].type]) return;
    int32 W,H;
    GetViewportSize(W,H);
    if(W<=0 || H<=0) return;
    const FVector2D TipUV[]={{.551,.155},{.574,.16},{.574,.156},{.545,.177}};
    const FVector2D FocusUV[]={{.229,.253},{.225,.31},{.215,.368},{.264,.301}};
    for(int Seat=0;Seat<CastWorld.localPlayers;++Seat){
        auto* Viewer=Seat?SeatTwo.Get():this;
        const auto* Local=Viewer?Viewer->GetLocalPlayer():nullptr;
        if(!Local || Local->Size.X<=0 || Local->Size.Y<=0) continue;
        const float Width=Preview?W*.5f:W*Local->Size.X,Height=H*Local->Size.Y;
        const int Id=CastWorld.party[Seat].type;
        const bool Focus=!Preview&&!Seat&&bGripFocused;
        const auto Tip=LayoutGrip(CastWorld,1,Width,Height,Focus,Seat).RasterPoint(TipUV[Id].X*2-1,TipUV[Id].Y);
        const auto Orb=LayoutGrip(CastWorld,0,Width,Height,Focus,Seat).RasterPoint(FocusUV[Id].X*2,FocusUV[Id].Y);
        auto ScreenX=[&](double X){return Preview?.5+.5*X/Width:X/Width;};
        View.SetCastScreenPoint(FVector2D(ScreenX(Tip.X),Tip.Y/Height),Seat);
        View.SetFocusScreenPoint(FVector2D(ScreenX(Orb.X),Orb.Y/Height),Seat);
    }
}

void AVigilBookCamera::CalcCamera(float DeltaTime, FMinimalViewInfo& OutResult)
{
    Super::CalcCamera(DeltaTime,OutResult);
    // Preserve the preview's horizontal FOV across half of the display.
    // Shift its optical axis to 75% screen width without skewing the hands.
    const float HalfAngle=FMath::DegreesToRadians(OutResult.FOV*.5f);
    OutResult.FOV=FMath::RadiansToDegrees(2.f*FMath::Atan(2.f*FMath::Tan(HalfAngle)));
    OutResult.OffCenterProjectionOffset=FVector2D(-.5,0);
}

void AVigilController::TickSpellPreview(float Dt)
{
    auto& Preview=*GuidePreview;
    const bool WasResetting=Preview.resetting;
    Preview.advance(Dt);
    if(Preview.resetting && !WasResetting)View.ResetSpellPreview(false);
    const auto& Study=Preview.scene;
    const auto P=Study.party[0].p;
    const FVector Floor(-P.z*100,P.x*100,0);
    auto* Lens=BookCamera->GetCameraComponent();
    if(Preview.firstPerson){
        BookCamera->SetActorLocationAndRotation(Floor+FVector(0,0,164),FRotator(-7,0,0));
        Lens->SetFieldOfView(90.f);
    }else{
        // Separate the two rows of health bars vertically. Keep the caster
        // and the seed sentry clear of the zombies on the right flank.
        const FVector Eye(-1090,-410,316);
        BookCamera->SetActorLocationAndRotation(Eye,(FVector(-580,0,89)-Eye).Rotation());
        int32 W,H;
        GetViewportSize(W,H);
        const float Aspect=H>0?float(W)/H:1.78f;
        Lens->SetFieldOfView(FMath::Max(57.f,FMath::RadiansToDegrees(2.f*FMath::Atan(Aspect*.28f))));
    }
    View.SetFirstPerson(Preview.firstPerson);
    UpdateCastScreenPoint();
    View.Update(Study,Dt);
    for(int I=0;I<Study.eventCount;I++){
        const auto& Event=Study.events[I];
        if(Event.type==Night::Gather||Event.type==Night::Release)SpellSound(Audio,Study,Event);
    }
}

void AVigilController::CloseSpellPreview()
{
    SetViewTarget(FollowCamera);
    BookCamera->Destroy();
    BookCamera=nullptr;
    GuidePreview.Reset();
    View.Clear();
}

void AVigilController::PlayerTick(float DeltaTime)
{
    Super::PlayerTick(DeltaTime);
    if(IsSecondarySeat())return;
    if(CareerFlushIn>0){
        CareerFlushIn-=DeltaTime;
        if(CareerFlushIn<=0) GConfig->Flush(false,GGameUserSettingsIni);
    }
    if (!IsLocalController() || !FollowCamera) return;
    ON_SCOPE_EXIT
    {
        const bool Split=SeatTwo && LocalPlayers==2 && bFirstPerson && Screen==EVigilScreen::Playing && (bStorm?Storm.flying():!Game.dialogue);
        if(SeatTwo && Split!=bSplitEnabled){
            UGameplayStatics::SetForceDisableSplitscreen(this,!Split);
            bSplitEnabled=Split;
        }
        if (SoundStream)
        {
            const bool Playing=Screen==EVigilScreen::Playing && (bStorm||!Game.dialogue);
            float Threat=0;
            if (Playing&&!bStorm) for (const auto& Enemy:Game.dead)
            {
                if (Enemy.hp<=0) continue;
                const float X=Enemy.p.x-Game.party[0].p.x,Z=Enemy.p.z-Game.party[0].p.z;
                Threat+=.10f*FMath::Max(0.f,1.f-(X*X+Z*Z)/144.f);
            }
            if(Playing && Game.dragon.state>=2 && Game.dragon.state<=6)
                Threat=FMath::Max(Threat,Game.dragon.state==4 || Game.dragon.state==5 ? 1.f : .7f);
            const bool InMenu=Screen==EVigilScreen::Home||Screen==EVigilScreen::Selection||
                (HubParent==EVigilScreen::Home&&(Screen==EVigilScreen::ConfirmReset||Screen==EVigilScreen::Settings||Screen==EVigilScreen::Guides||
                 Screen==EVigilScreen::Controls||Screen==EVigilScreen::ShardGuide||
                 (Screen==EVigilScreen::Grimoire&&BookParent==EVigilScreen::Guides)));
            const bool BossBattle=!InMenu && !Game.adventure && !Game.over && !Game.won &&
                Game.dragon.round>=4 && (Game.dragon.hp>0 || Game.dragon.state==11);
            const int32 BossTrack=(Game.dragon.round==5||Game.dragon.state==11)?FVigilAudio::TempestTrack:FVigilAudio::MotherTrack;
            const int32 Track=InMenu?3:bStorm?(Storm.gap>0?FVigilAudio::FlightTrack:FVigilAudio::TempestTrack):BossBattle?BossTrack:Game.adventure?(Game.meadowActive?5:4):Game.map;
            Audio.MixScore(Track,Playing,Game.wave,(BossBattle||bStorm)?1.f:Threat,DeltaTime);
            Audio.Fill(SoundStream);
        }
    };
    const bool PartnerUsesFirstPad=LocalPlayers==2&&bKeyboardSeat&&
        (Screen==EVigilScreen::Playing||Screen==EVigilScreen::Selection);
    const bool LT=!PartnerUsesFirstPad&&GetInputAnalogKeyState(EKeys::Gamepad_LeftTriggerAxis)>(bLeftTriggerDown?.17f:.25f);
    const bool RT=!PartnerUsesFirstPad&&GetInputAnalogKeyState(EKeys::Gamepad_RightTriggerAxis)>(bRightTriggerDown?.15f:.20f);
    const bool LEdge=LT && !bLeftTriggerDown,REdge=RT && !bRightTriggerDown;
    bLeftTriggerDown=LT; bRightTriggerDown=RT;
    const auto Press=[&](const FKey& K){
        if(PartnerUsesFirstPad&&K.IsGamepadKey())return false;
        if(K==EKeys::Gamepad_LeftTrigger) return LEdge || WasInputKeyJustPressed(K);
        if(K==EKeys::Gamepad_RightTrigger) return REdge || WasInputKeyJustPressed(K);
        return WasInputKeyJustPressed(K);
    };
    const auto Held=[&](const FKey& K){return !(PartnerUsesFirstPad&&K.IsGamepadKey())&&IsInputKeyDown(K);};
    const bool ShowPointer=Screen!=EVigilScreen::Playing;
    if(ShowPointer!=bShowMouseCursor){
        bShowMouseCursor=ShowPointer;
        if(ShowPointer){
            FInputModeGameAndUI Mode;Mode.SetHideCursorDuringCapture(false);SetInputMode(Mode);
        }else SetInputMode(FInputModeGameOnly());
    }
    int ClickedIndex=-1;
    VigilMenu::Item Clicked=VigilMenu::Item::None;
    if(ShowPointer&&HitScreen==Screen&&Press(EKeys::LeftMouseButton)){
        float X,Y;
        if(GetMousePosition(X,Y)){
            for(const auto& HitArea:MenuHits){
                if(X<HitArea.X||X>=HitArea.X+HitArea.W||Y<HitArea.Y||Y>=HitArea.Y+HitArea.H)continue;
                Clicked=HitArea.Item;ClickedIndex=HitArea.Wizard;
                if(Clicked==VigilMenu::Item::Wizard&&HitArea.Wizard>=0)Picks.cursor[0]=HitArea.Wizard;
                break;
            }
        }
    }
    const bool Accept=Press(EKeys::Enter)||Press(EKeys::Gamepad_FaceButton_Bottom);
    const bool Back=Clicked==VigilMenu::Item::Back||Press(EKeys::Escape)||Press(EKeys::Gamepad_FaceButton_Right);
    const bool MousePlay=KeyboardPreset==1 && !ShowPointer && (bStorm?Storm.flying():!Game.dialogue);
    if(MousePlay){
        const int Edges=int(Press(EKeys::LeftMouseButton))|2*int(Press(EKeys::RightMouseButton));
        const int Down=int(Held(EKeys::LeftMouseButton))|2*int(Held(EKeys::RightMouseButton));
        const bool CanWeave=(Edges&1)&&!Game.adventure&&Game.wardSite()>=0;
        Mouse.sample(DeltaTime,Edges,Down,CanWeave,Layout[1].Contains(VigilInput::MouseChord()),
                     Press(EKeys::MouseScrollUp),Press(EKeys::MouseScrollDown));
    }else Mouse={};
    const auto Hit=[&](FKey K,bool Edge){
        if(MousePlay){
            const int State=Edge?Mouse.pressed:Mouse.down;
            if(K==EKeys::LeftMouseButton)return (State&VigilInput::MouseGestures::LeftButton)!=0;
            if(K==EKeys::RightMouseButton)return (State&VigilInput::MouseGestures::RightButton)!=0;
            if(K==EKeys::MouseScrollUp)return Edge?Press(K):Mouse.focused;
        }
        if(K==VigilInput::MouseChord())return ((Edge?Mouse.pressed:Mouse.down)&VigilInput::MouseGestures::Both)!=0;
        if (!K.IsValid()) return false;
        if (K==EKeys::LeftShift) return Edge ? Press(K)||Press(EKeys::RightShift) : Held(K)||Held(EKeys::RightShift);
        if (!Edge && K==EKeys::Gamepad_LeftTrigger) return LT||Held(K);
        if (!Edge && K==EKeys::Gamepad_RightTrigger) return RT||Held(K);
        return Edge?Press(K):Held(K);
    };
    const auto Act=[&](VigilInput::Action A,bool Edge){
        return Hit(Binding(KeyboardPreset,A),Edge)||Hit(Binding(PadPreset,A),Edge);
    };
    if(Screen!=EVigilScreen::Playing || Game.dialogue) WardClickTime=-1.f;
    const bool Book=Act(VigilInput::Book,true);
    const bool PauseKey=(Screen==EVigilScreen::Playing ? Act(VigilInput::Pause,true) : Press(EKeys::P)||Press(EKeys::Gamepad_Special_Right)) || (SeatTwo && (bKeyboardSeat?this:SeatTwo.Get())->WasInputKeyJustPressed(Binding(PadPreset,VigilInput::Pause)));
    using Menu=VigilMenu::Item;
    const auto Stick=PartnerUsesFirstPad?0:VigilMenu::StickDirection(GetInputAnalogKeyState(EKeys::Gamepad_LeftX),GetInputAnalogKeyState(EKeys::Gamepad_LeftY),MenuStickDirection);
    const int StickEdge=Stick!=MenuStickDirection ? Stick : 0;
    MenuStickDirection=Stick;
    const bool Prev=Press(EKeys::Left)||Press(EKeys::Gamepad_DPad_Left)||StickEdge==-1;
    const bool Next=Press(EKeys::Right)||Press(EKeys::Gamepad_DPad_Right)||StickEdge==1;
    const bool Up=Press(EKeys::Up)||Press(EKeys::Gamepad_DPad_Up)||StickEdge==-2;
    const bool Down=Press(EKeys::Down)||Press(EKeys::Gamepad_DPad_Down)||StickEdge==2;
    const int Horizontal=int(Next)-int(Prev),Vertical=int(Down)-int(Up);
    const bool IsSelection=Screen==EVigilScreen::Selection, IsPaused=Screen==EVigilScreen::Paused;
    const bool IsResult=Screen==EVigilScreen::Victory || Screen==EVigilScreen::Defeat;
    Menu Activated=Menu::None;
    int Change=1;
    const bool Home=Screen==EVigilScreen::Home,Guides=Screen==EVigilScreen::Guides,Settings=Screen==EVigilScreen::Settings;
    if(Screen==EVigilScreen::ConfirmReset){
        if(Vertical||Horizontal)SettingsItem=VigilMenu::Step(VigilMenu::Page::ConfirmReset,true,SettingsItem,1);
        if(Back||Accept||Clicked!=Menu::None){
            if(!Back&&((Accept&&SettingsItem==Menu::ResetStory)||Clicked==Menu::ResetStory))SaveCheckpoint(0);
            Screen=EVigilScreen::Settings;SettingsItem=Menu::View;
        }
        return;
    }
    if(IsSelection||IsPaused||IsResult||Home||Guides||Settings){
        auto& Current=IsSelection?SelectionItem:IsPaused?PauseItem:IsResult?ResultItem:Home?HomeItem:Guides?GuideItem:SettingsItem;
        using Page=VigilMenu::Page;
        const Page Which=IsSelection?(bAdventureMode&&AdventureCleared>0?Page::Chapters:Page::Selection):
            IsPaused?Page::Pause:IsResult?Page::Result:Home?Page::Home:Guides?Page::Guides:
            HubParent==EVigilScreen::Home?Page::MainSettings:Page::Settings;
        // The unlocked chapter toggle occupies the same slot as the Survival map row.
        if(Vertical)Current=VigilMenu::Step(Which,bAdventureMode,Current,Vertical,LocalPlayers==2);
        else if(Horizontal){
            if(IsSelection&&Current==Menu::Wizard)Picks.move(0,Horizontal);
            else if(Current==Menu::Players||Current==Menu::Fill||Current==Menu::Inputs||Current==Menu::Map||
                    Current==Menu::View||Current==Menu::Hands||Current==Menu::Aim||Current==Menu::Music){Activated=Current;Change=Horizontal;}
            else Current=VigilMenu::Step(Which,bAdventureMode,Current,Horizontal,LocalPlayers==2);
        }
        if(Accept)Activated=Current;
        if(Clicked!=Menu::None){Current=Clicked;Activated=Clicked;}
    }
    const bool MusicKey=Activated==Menu::Music||Press(EKeys::N)||(Settings&&Press(EKeys::Gamepad_LeftShoulder));
    const bool MuteKey=Press(EKeys::K) || Press(EKeys::Gamepad_Special_Left);
    if (!bCapturing && (MusicKey || MuteKey))
    {
        if (MusicKey) Audio.MusicLevel=MusicLevel=(MusicLevel+3+Change)%3;
        if (MuteKey) Audio.bMuted=bAudioMuted=!bAudioMuted;
        GConfig->SetInt(TEXT("Nightward"),TEXT("MusicLevel"),MusicLevel,GGameUserSettingsIni);
        GConfig->SetBool(TEXT("Nightward"),TEXT("AudioMuted"),bAudioMuted,GGameUserSettingsIni);
        GConfig->Flush(false,GGameUserSettingsIni);
    }
    if(Screen==EVigilScreen::Controls)
    {
        if(bCapturing)
        {
            if(Back) { bCapturing=false; BindingNotice=TEXT("Binding unchanged"); return; }
            for(const FKey& Key:CaptureKeys)
            {
                if(!Press(Key)) continue;
                FKey K=Key==EKeys::RightShift ? EKeys::LeftShift : Key;
                if(DiagramPreset==1){
                    if(K==EKeys::MouseScrollDown)K=EKeys::MouseScrollUp;
                    if((K==EKeys::LeftMouseButton&&Held(EKeys::RightMouseButton))||
                       (K==EKeys::RightMouseButton&&Held(EKeys::LeftMouseButton)))K=VigilInput::MouseChord();
                }
                if(Layout[DiagramPreset].Assign(DiagramPreset,DiagramAction,K))
                {
                    SaveLayout(DiagramPreset);
                    BindingNotice=TEXT("Binding saved");
                    bCapturing=false;
                    break;
                }
                BindingNotice=TEXT("Choose another button on this device");
            }
            return;
        }
        if(Back || Press(EKeys::H)) { RefreshMeadowSigns();Screen=ControlsParent;return; }
        if(Prev||Next)
        {
            DiagramPreset=(DiagramPreset+3+int(Next)-int(Prev))%3;
            DiagramAction=FMath::Max(DiagramAction,VigilInput::FirstAction(DiagramPreset));
            BindingNotice.Empty();
        }
        const int First=VigilInput::FirstAction(DiagramPreset),Size=VigilInput::Count-First;
        const int Move=Vertical;
        if(Move){
            do {DiagramAction=First+(DiagramAction-First+Size+Move)%Size;}
            while(DiagramPreset==1 && Binding(1,DiagramAction)==FKey());
            BindingNotice.Empty();
        }
        if(DiagramPreset==1 && Binding(1,DiagramAction)==FKey())DiagramAction=VigilInput::Primary;
        if(Press(EKeys::SpaceBar)||Press(EKeys::Gamepad_FaceButton_Left))
        {
            if(CaptureKeys.IsEmpty()) EKeys::GetAllKeys(CaptureKeys);
            bCapturing=true;
            BindingNotice.Empty();
            return;
        }
        if(Press(EKeys::Delete)||Press(EKeys::Gamepad_FaceButton_Top))
        {
            Layout[DiagramPreset].Reset(DiagramPreset);
            SaveLayout(DiagramPreset);
            BindingNotice=TEXT("Defaults restored");
            return;
        }
        if(Accept)
        {
            ControlPreset=DiagramPreset;
            if(ControlPreset<2) KeyboardPreset=ControlPreset; else PadPreset=ControlPreset;
            GConfig->SetInt(TEXT("Nightward"),TEXT("ControlPreset"),ControlPreset,GGameUserSettingsIni);
            GConfig->SetInt(TEXT("Nightward"),TEXT("KeyboardPreset"),KeyboardPreset,GGameUserSettingsIni);
            GConfig->SetInt(TEXT("Nightward"),TEXT("PadPreset"),PadPreset,GGameUserSettingsIni);
            GConfig->Flush(false,GGameUserSettingsIni);
        }
        if(Accept) BindingNotice=TEXT("Preset applied");
        return;
    }
    if(Screen==EVigilScreen::ShardGuide){
        if(Back||Accept||PauseKey) Screen=GuideParent;
        return;
    }
    if(Activated==Menu::Shards){
        GuideParent=Screen;Screen=EVigilScreen::ShardGuide;
        return;
    }
    if (Settings && (Activated==Menu::Controls||Press(EKeys::H)||Press(EKeys::Gamepad_RightThumbstick)))
    {
        ControlsParent=Screen;
        DiagramPreset=ControlPreset;
        DiagramAction=VigilInput::Primary;
        BindingNotice.Empty();
        Screen=EVigilScreen::Controls;
        return;
    }
    if(Settings && Activated==Menu::Aim){
        EndlessAim=(EndlessAim+Change+3)%3;
        GConfig->SetInt(TEXT("Nightward"),TEXT("EndlessAim"),EndlessAim,GGameUserSettingsIni);
        GConfig->Flush(false,GGameUserSettingsIni);
        return;
    }
    if (Settings && (Activated==Menu::Hands||Press(EKeys::J)||Press(EKeys::Gamepad_LeftThumbstick)))
    {
        bIllustratedHands=!bIllustratedHands;
        GConfig->SetBool(TEXT("Nightward"),TEXT("IllustratedHandsV2"),bIllustratedHands,GGameUserSettingsIni);
        GConfig->Flush(false,GGameUserSettingsIni);
        if(!bStorm&&HubParent==EVigilScreen::Paused)View.SetHandArtwork(bIllustratedHands && GripArt[Wizard]!=nullptr);
        return;
    }
    if (Settings
        && (Activated==Menu::View||Press(EKeys::C)||Press(EKeys::Gamepad_RightShoulder)))
    {
        bFirstPerson=!bFirstPerson;
        if(HubParent==EVigilScreen::Paused)Game.setSharedCamera(!bFirstPerson);
        GConfig->SetBool(TEXT("Nightward"),TEXT("FirstPerson"),bFirstPerson,GGameUserSettingsIni);
        GConfig->Flush(false,GGameUserSettingsIni);
        if(!bStorm&&HubParent==EVigilScreen::Paused){UpdateCamera(0,false);View.SetFirstPerson(bFirstPerson);}
        return;
    }
    if(Activated==Menu::Guides||Activated==Menu::Settings){
        HubParent=Screen;
        Screen=Activated==Menu::Guides?EVigilScreen::Guides:EVigilScreen::Settings;
        GuideItem=Menu::Book;SettingsItem=Menu::View;return;
    }
    if(Home){
        if(Activated==Menu::Survival||Activated==Menu::Adventure){
            bAdventureMode=Activated==Menu::Adventure;
            bSelectFlight=bAdventureMode&&AdventureCleared>0;
            bStorm=false;
            Picks={};PartnerMenuDirection=0;SelectionItem=Menu::Wizard;
            Screen=EVigilScreen::Selection;SetUpPartner();RefreshSelectionArt();
        }
        return;
    }
    if(Settings&&HubParent==EVigilScreen::Home&&Activated==Menu::ResetStory){
        Screen=EVigilScreen::ConfirmReset;SettingsItem=Menu::Cancel;return;
    }
    if(Guides||Settings){
        if(Back||Activated==Menu::Back){Screen=HubParent;return;}
        if(Activated==Menu::Book){
            LibraryWizard=HubParent==EVigilScreen::Paused?Wizard:0;
            BookParent=EVigilScreen::Guides;Screen=EVigilScreen::Grimoire;
            // Never replace a paused world. The interactive gallery belongs
            // to the main menu only, and has no access to progression saves.
            if(HubParent==EVigilScreen::Home){
                BookCamera=GetWorld()->SpawnActor<AVigilBookCamera>();
                if(BookCamera){
                    BookCamera->GetCameraComponent()->bConstrainAspectRatio=false;
                    SetViewTarget(BookCamera);
                    GuidePreview=MakeUnique<Night::SpellPreview>();
                    GuidePreview->prepare(LibraryWizard,0,true);
                    View.Clear();
                    View.SetHandArtwork(bIllustratedHands&&GripArt[LibraryWizard]!=nullptr);
                    View.SetFirstPerson(false);
                    View.Build(GetWorld(),GuidePreview->scene);
                    View.ResetSpellPreview(false);
                    TickSpellPreview(0);
                }
            }
        }
        return;
    }
    if(IsSelection){
        if(Back||Activated==Menu::Back){Screen=EVigilScreen::Home;return;}
        if(Activated==Menu::Players){
            LocalPlayers=LocalPlayers==1?2:1;
            Picks.chosen[1]=-1;Picks.cursor[1]=Picks.chosen[0]==0?1:0;SetUpPartner();
        }
        if(Activated==Menu::Fill)bFillParty=!bFillParty;
        if(Activated==Menu::Inputs){bKeyboardSeat=!bKeyboardSeat;PartnerMenuDirection=0;}
        if(Activated==Menu::Wizard)Picks.confirm(0);
        BrowsePartner();
        if(Activated==Menu::Map&&bAdventureMode&&AdventureCleared>0)bSelectFlight=!bSelectFlight;
        if(Activated==Menu::Map&&!bAdventureMode)LevelIndex=(LevelIndex+3+Change)%3;
        if(Activated==Menu::Begin&&Picks.ready(LocalPlayers))BeginVigil();
        else RefreshSelectionArt();
        return;
    }
    if (IsResult){
        if(Activated==Menu::Replay)BeginVigil();
        else if(Activated==Menu::Home||Back||Press(EKeys::M))Screen=EVigilScreen::Home;
        return;
    }
    if(Screen==EVigilScreen::Grimoire){
        if(GuidePreview){
            if(Book||Back||PauseKey){
                CloseSpellPreview();
                Screen=BookParent;
                return;
            }
            auto& Preview=*GuidePreview;
            const int OldWizard=LibraryWizard;
            if(Horizontal)LibraryWizard=(LibraryWizard+4+Horizontal)%4;
            if(Clicked==Menu::PreviewWizard)LibraryWizard=ClickedIndex;
            if(Vertical)Preview.slot=(Preview.slot+10+Vertical)%10;
            if(Clicked==Menu::PreviewSpell)Preview.slot=ClickedIndex;
            const bool Toggle=Clicked==Menu::View||Press(EKeys::C)||Press(EKeys::Gamepad_FaceButton_Left)||Press(EKeys::Gamepad_RightShoulder);
            if(Toggle)Preview.firstPerson=!Preview.firstPerson;
            const bool Changed=OldWizard!=LibraryWizard;
            if(Changed||Vertical||Accept||Clicked==Menu::PreviewSpell||Toggle){
                View.ResetSpellPreview(Changed);
                if(Changed)View.SetHandArtwork(bIllustratedHands&&GripArt[LibraryWizard]!=nullptr);
                Preview.prepare(LibraryWizard,Preview.slot,true);
            }
            TickSpellPreview(FMath::Min(DeltaTime,.05f));
            return;
        }
        if(BookParent==EVigilScreen::Guides&&Horizontal)LibraryWizard=(LibraryWizard+4+Horizontal)%4;
        if(Book||Back||Accept||PauseKey)Screen=BookParent;
        return;
    }
    if(IsPaused){
        if(Activated==Menu::Home||Press(EKeys::M))Screen=EVigilScreen::Home;
        else if(Back||PauseKey||Activated==Menu::Resume)Screen=EVigilScreen::Playing;
        return;
    }
    if(bStorm){
        if(PauseKey||Back){PauseItem=Menu::Resume;HubParent=EVigilScreen::Paused;Screen=EVigilScreen::Paused;return;}
        if(Book&&Storm.flying()){
            BookParent=EVigilScreen::Playing;HubParent=EVigilScreen::Paused;LibraryWizard=Wizard;
            Screen=EVigilScreen::Grimoire;return;
        }
        TickStorm(FMath::Min(DeltaTime,.075f),Press(EKeys::Enter)||Press(EKeys::Gamepad_FaceButton_Top));
        return;
    }
    if(Game.adventure && Game.dialogue>0)
    {
        const bool Potion=Game.duelPhase==1;
        const bool Escape=Game.duelPhase==3;
        const int PreviousBeat=Game.dialogue;
        if(Accept||Back) Game.advanceDialogue(Back);
        const float StoryDt=FMath::Min(DeltaTime,.05f);
        if((Potion||Escape) && Game.storyMoving() && !Game.won)
            Game.step(StoryDt,{},Game.party[0].dir,0,-1,false,false,false,false);
        if(Potion||Escape){
            if(PreviousBeat!=Game.dialogue){
                if(Escape && Game.dialogue==9) Audio.Note(154,750,.8f,.25f,.17f);
                if(Escape && Game.dialogue==10) Audio.Note(326,78,1.1f,.23f,.14f);
                if(Game.dialogue==6) Audio.Note(530,188,.31f,.18f,.19f);
                if(Game.dialogue==7 || Game.duelPhase==2){
                    Audio.Note(56,118,1.1f,.29f,.31f);
                    Audio.Note(223,445,.8f,.13f,.27f,.15f);
                }
            }
            View.Update(Game,StoryDt);
        }
        if(Game.won){BeginStorm(true);return;}
        if(Game.dialogue>0) UpdateDialogueCamera(DeltaTime);
        else{
            View.SetFirstPerson(bFirstPerson);
            const auto Aim=Game.dragon.p-Game.party[0].p;
            Heading=FMath::Atan2(Aim.x,-Aim.z);
            UpdateCamera(0,false);
            Notice=Potion?TEXT("The second duel begins"):TEXT("Break Aster’s hold on the dead"); NoticeTime=2.5f;
        }
        return;
    }
    if (PauseKey||Back||Book)
    {
        PauseItem=Menu::Resume;
        BookParent=EVigilScreen::Playing;HubParent=EVigilScreen::Paused;LibraryWizard=Wizard;
        Screen=Book?EVigilScreen::Grimoire:EVigilScreen::Paused;
        return;
    }
    const float Dt=FMath::Min(DeltaTime,0.05f);
    const auto Axis=[&](const FKey& K){
        if(PartnerUsesFirstPad)return 0.f;
        const float V=GetInputAnalogKeyState(K);
        return FMath::Sign(V)*FMath::Max(0.f,(FMath::Abs(V)-.14f)/.86f);
    };
    const auto LaptopAlternate=[&](VigilInput::Action A,FKey Main,FKey Alternate){
        if(KeyboardPreset!=0 || Binding(0,A)!=Main || !Held(Alternate))return false;
        for(int I=0;I<VigilInput::Count;I++)if(Binding(0,I)==Alternate)return false;
        return true;
    };
    const bool Focus=Act(VigilInput::Focus,false)||LaptopAlternate(VigilInput::Focus,EKeys::RightMouseButton,EKeys::C);
    float MouseX=0, MouseY=0;
    GetInputMouseDelta(MouseX,MouseY);
    const float LookX=int(Act(VigilInput::LookRight,false))-int(Act(VigilInput::LookLeft,false));
    const float LookY=int(Act(VigilInput::LookUp,false))-int(Act(VigilInput::LookDown,false));
    Heading+=(MouseX*.003f+(LookX+Axis(EKeys::Gamepad_RightX))*Dt*2.85f)*(Focus?.55f:1.f);
    Elevation=FMath::Clamp(Elevation+(MouseY*.003f+(LookY+Axis(EKeys::Gamepad_RightY))*Dt*1.8f)*(Focus?.55f:1.f),-.72f,.5f);
    const float X=Act(VigilInput::Right,false)-Act(VigilInput::Left,false)+Axis(EKeys::Gamepad_LeftX);
    const float Z=Act(VigilInput::Forward,false)-Act(VigilInput::Backward,false)+Axis(EKeys::Gamepad_LeftY);
    const bool Overhead=LocalPlayers==2&&!bFirstPerson;
    if(Overhead){
        const float RX=Axis(EKeys::Gamepad_RightX),RY=Axis(EKeys::Gamepad_RightY);
        if(RX||RY)Heading=FMath::Atan2(RX,RY);
        else if((X||Z) && !MouseX)Heading=FMath::Atan2(X,Z);
        Elevation=0;
    }
    const float S=FMath::Sin(Heading),C=FMath::Cos(Heading);
    const bool Laptop=KeyboardPreset==0;
    if (Hit(Binding(KeyboardPreset,VigilInput::PrevSpell),true))ChangeSpell(-1,Laptop);
    if (Hit(Binding(KeyboardPreset,VigilInput::NextSpell),true))ChangeSpell(1,Laptop);
    if (Hit(Binding(PadPreset,VigilInput::PrevSpell),true))ChangeSpell(-1,false);
    if (Hit(Binding(PadPreset,VigilInput::NextSpell),true))ChangeSpell(1,false);
    const bool CanWard=!Game.adventure && Game.wardSite()>=0;
    if(Laptop && CanWard && Press(EKeys::LeftMouseButton))WardClickTime=Game.age;
    const bool WardClick=WardClickTime>=0 && Held(EKeys::LeftMouseButton);
    const bool Tap=WardClickTime>=0 && !WardClick && Game.age-WardClickTime<.25f;
    if(!WardClick) WardClickTime=-1.f;
    int32 Slot=-1;
    if(Laptop && Binding(KeyboardPreset,VigilInput::Primary)==EKeys::LeftMouseButton
        ? Tap || (!WardClick && Held(EKeys::LeftMouseButton)) : Hit(Binding(KeyboardPreset,VigilInput::Primary),false))
        Slot=Laptop?LaptopSpell:0;
    if(Hit(Binding(PadPreset,VigilInput::Primary),false)||LaptopAlternate(VigilInput::Primary,EKeys::LeftMouseButton,EKeys::Z))Slot=0;
    if (Act(VigilInput::Ward,false)) Slot=1;
    if (Act(VigilInput::Special,false)) Slot=SelectedSpell;
    static const FKey Digits[]={EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five,EKeys::Six,EKeys::Seven,EKeys::Eight,EKeys::Nine,EKeys::Zero};
    for(int32 I=0;I<10;++I)if(Held(Digits[I])&&(Game.learned&(1<<I))){
        Slot=I;
        if(I>=2 && I!=SelectedSpell){
            SelectedSpell=I;
            AnnounceSpell(I);
        }
    }
    const bool WasMeadow=Game.meadowActive;
    const bool WasAirborne=Game.jumpHeight>0.f;
    const Night::V Previous=Game.party[0].p;
    ReadPartner(Dt);
    Game.step(Dt,{Overhead?X:C*X+S*Z,Overhead?-Z:S*X-C*Z},{S,-C},Elevation,Slot,
        Act(VigilInput::Jump,true),!CanWard && Act(VigilInput::Use,true),
        Focus,Act(VigilInput::Sprint,false),Game.mounted(0)?GameplayRay(Dt,Focus,false):Night::AimRay{},
        WardClick||Mouse.weaving||Act(VigilInput::Use,false),Game.adventure?!Hit(Binding(PadPreset,VigilInput::Focus),false):
        (EndlessAim!=0&&((EndlessAim==1)!=Overhead)));
    if(WasMeadow && !Game.meadowActive){
        // Keep the same simulation, spell selection and career when descending.
        // Only the scenery and camera need replacing at the dungeon threshold.
        Heading=0;Elevation=-.12f;Boom=3.7f;bOverheadReady=false;
        View.Build(GetWorld(),Game);
    }
    UpdateCareer();
    UpdateEndlessRecord();
    float Nearest=12.f;
    int VoiceKind=0;
    for (const auto& Enemy:Game.dead)
    {
        if (Enemy.hp<=0 || Enemy.stun>0) continue;
        const float Range=(Enemy.p-Game.party[0].p).length();
        if (Range<Nearest) { Nearest=Range; VoiceKind=Enemy.type; }
    }
    const float Traveled=(Game.party[0].p-Previous).length();
    Audio.Travel(Dt,Game.party[0].moving,Game.jumpHeight==0.f && Traveled>.003f && Traveled<1.f && Game.party[0].hp>0,Game.adventure?(Game.meadowActive?3:0):Game.map,Nearest,VoiceKind,Game.mounted(0));
    DragonSoundClock-=Dt;
    if(!Game.adventure && Game.dragon.state==5 && DragonSoundClock<=0)
    {
        const float Distance=(Game.party[0].p-Game.dragon.p).length();
        const float Gain=.18f*FMath::Clamp(1-Distance/36,.08f,1.f);
        Audio.Note(128,71,.26f,Gain,2.3f,0,.31f);
        Audio.Note(517,205,.23f,Gain*.61f,1.8f,.028f,.42f);
        DragonSoundClock=.19f;
    }
    if(WasAirborne && Game.jumpHeight==0.f && Game.party[0].hp>0 && !Game.dialogue){
        const bool Soft=Game.meadowActive || (!Game.adventure && Game.map==2);
        Audio.Note(Game.mounted(0)?115.f:155.f,45,.12f,Soft?.11f:.16f,.3f);
        Audio.Note(Soft?400.f:670.f,Soft?140.f:340.f,.055f,.065f,1.2f);
    }
    NoticeTime-=Dt;
    for(auto& Burst:LevelBursts)Burst.Age+=Dt;
    SpellNoticeTime=FMath::Max(0.f,SpellNoticeTime-DeltaTime);
    bool PlayedLevelCue=false,PlayedLearnCue=false;
    for (int32 I=0; I<Game.eventCount; I++)
    {
        const auto& Event=Game.events[I];
        if(!Game.adventure) DragonSound(Audio,Game.map,Event,Game.dragon.round);
        if(Event.type==Night::CentaurRide)
        {
            const bool Mounted=Event.slot!=0;
            Audio.Note(Mounted?392.f:494.f,Mounted?394.f:496.f,.27f,.12f);
            Audio.Note(Mounted?494.f:392.f,Mounted?496.f:394.f,.27f,.1f,0,.075f);
            if(Mounted)Audio.Note(587,590,.29f,.10f,0,.15f);
        }
        else if(Event.type==Night::MirrorReturn){
            Audio.Note(1430,602,.36f,.20f,.13f);
            Audio.Note(725,1450,.22f,.11f,.06f,.05f);
        }
        else if(Event.type==Night::DuelTell || Event.type==Night::DuelRelease){
            const bool Release=Event.type==Night::DuelRelease;
            const float F=112.f+Game.attackKind*38.f;
            Audio.Note(Release?F*3:F,Release?F*.55f:F*3,Release?.61f:1.f,.23f,.32f);
            Audio.Note(F*1.51f,F*2.05f,.68f,.12f,.25f,.08f);
        }
        if(Event.type==Night::Gather||Event.type==Night::Release)SpellSound(Audio,Game,Event);
        if(Event.type==Night::Hit&&Event.who==0)Audio.Note(93,35,.39f,.32f,.35f);
        if(Event.type==Night::Fall)Audio.Note(310,65,.26f,.12f,.71f);
        if(Event.type==Night::Strike||Event.type==Night::BlinkTravel)Audio.Note(155,37,.55f,.25f,.64f);
        if(Event.type==Night::Pulse)Audio.Note(320,95,.44f,.10f,.18f);
        if(Event.type==Night::Opened || Event.type==Night::AdventureRoom || Event.type==Night::MeadowOpened) Audio.OpenObject(true,Game.adventure?0:Game.map);
        if(Event.type==Night::Purchase || (Event.type==Night::Learned && Event.slot>=7)) Audio.OpenObject(false,Game.map);
        if((Event.type==Night::Learned && Event.slot<7 && !PlayedLearnCue)||Event.type==Night::Round){
            PlayedLearnCue=true;
            Audio.Note(220,220,.85f,.13f);
            Audio.Note(330,330,.9f,.12f,0,.12f);
            Audio.Note(440,440,1.1f,.13f,0,.24f);
        }
        if(Event.type==Night::Learned){
            SelectedSpell=Event.slot;
            AnnounceSpell(Event.slot);
            Notice=Event.slot>=7?FString(TEXT("Rare spell    /    "))+UTF8_TO_TCHAR(Game.spell(Event.slot).name)
                :FString::Printf(TEXT("Level %d    ·    %s learned    ·    Health and mana restored"),Game.characterLevel,UTF8_TO_TCHAR(Game.spell(Event.slot).name));
        }else if(Event.type==Night::LevelUp){
            if(Event.who>=0&&Event.who<2){
                auto& Burst=LevelBursts[Event.who];
                if(Burst.Age>.12f||Burst.To!=Event.slot-1)Burst.From=Event.slot-1;
                Burst.To=Event.slot;Burst.Age=0;
            }
            Notice=Event.slot%2?FString::Printf(TEXT("Level %d    ·    Primary damage ×%.1f    ·    Max HP and mana +20%%"),Event.slot,Event.size):
                FString::Printf(TEXT("Level %d    ·    Health and mana restored"),Event.slot);
            if(!PlayedLevelCue){Audio.Note(660,880,.65f,.15f);PlayedLevelCue=true;}
        }else if(Event.type==Night::CentaurRide){
            Notice=Event.slot?TEXT("The Rowan Guide    ·    Ride through zombies to knock them back"):TEXT("Dismounted    ·    Your guide waits here");
        }else if(Event.type==Night::Opened){
            Notice=FString(UTF8_TO_TCHAR(Game.arena().seals[Event.slot-1].name))+TEXT(" opened");
        }else if(Event.type==Night::Round && !Game.adventure) Notice=FString::Printf(TEXT("Wave %d"),Game.wave);
        else if(Event.type==Night::Rescue && Event.slot==1) Notice=FString::Printf(TEXT("Player %d revived    ·    Full health restored"),Event.who+1);
        else if(Event.type==Night::MeadowOpened) Notice=FString(UTF8_TO_TCHAR(Night::meadowArena.seals[Event.slot-1].name))+TEXT(" opened");
        else if(Event.type==Night::MeadowCleared) Notice=Event.slot<3?FString::Printf(TEXT("The trail is clear    ·    +%d shards for the next gate"),int(Event.size)):TEXT("Lantern Rise is clear    ·    Find the vault below the arch");
        else if(Event.type==Night::DungeonEntered) Notice=TEXT("Flooded Vestibule    ·    Find Aster beyond the five seals");
        else if(Event.type==Night::AdventureClue) Notice=TEXT("Aster passed through here. Trace the bell’s echo.");
        else if(Event.type==Night::AdventureRoom) Notice=Game.chapter==5?TEXT("Find Aster at the bell"):TEXT("Follow the sound of the bell");
        else if(Event.type==Night::DuelStart) Notice=TEXT("Break Aster’s hold on the dead");
        else if(Event.type==Night::MirrorReturn && Event.who==0) Notice=TEXT("Your spell is returning   ·   Keep moving");
        else if(Event.type==Night::AdventureVictory) Notice=TEXT("The binding is broken");
        else if(Event.type==Night::Purchase) Notice=TEXT("Spell power increased by 15%");
        else if(Event.type==Night::DragonFled) Notice=FString::Printf(TEXT("%s takes flight    ·    %d shards    ·    Returns next wave"),DragonTitle(Game.map),int(Event.size));
        else if(Event.type==Night::DragonRelocated) Notice=FString::Printf(TEXT("Wingbeats over %s    ·    Encounter %d of 3"),UTF8_TO_TCHAR(Game.arena().seals[Event.slot].name),int(Event.size));
        else if(Event.type==Night::HordeScream) Notice=Game.dragon.round==4?TEXT("The horde flees    ·    A shadow sweeps over the lair"):TEXT("The horde screams    ·    The ground is shaking");
        else if(Event.type==Night::MotherArrival) Notice=Game.dragon.round==5?TEXT("Big Daddy swoops in    ·    Watch the sky"):TEXT("Big Mamma descends    ·    Watch the sky");
        else if(Event.type==Night::DragonWake) Notice=FString(DragonTitle(Game.map,Game.dragon.round))+TEXT(" roars");
        else if(Event.type==Night::DragonSlain) Notice=Game.adventure?TEXT("The binding is broken"):FString(DragonTitle(Game.map,Game.dragon.round))+FString::Printf(TEXT(" slain    ·    %d shards dropped"),int(Event.size));
        else if(Event.type==Night::Offering) Notice=Event.slot==6?TEXT("Party shields restored"):TEXT("Relic claimed    /    +50% spell damage");
        else continue;
        NoticeTime=2.8f;
    }
    UpdateCamera(Dt,Focus);
    UpdateCastScreenPoint();
    if(Game.adventure && Game.dialogue>0){
        View.SetFirstPerson(false);
        UpdateDialogueCamera(0);
    }
    View.Update(Game,Dt);
    if(Game.won) BeginStorm(true);
    else if (Game.over) Screen=EVigilScreen::Defeat;
}

void AVigilHUD::DrawHUD()
{
    Super::DrawHUD();
    auto* PC=Cast<AVigilController>(GetOwningPlayerController());
    if (!PC || !Canvas || !GEngine) return;
    const bool Companion=PC->IsSecondarySeat();
    if(Companion){
        PC=Cast<AVigilController>(UGameplayStatics::GetPlayerController(this,0));
        if(!PC || PC->Screen!=EVigilScreen::Playing || !PC->bFirstPerson ||
           PC->Game.localPlayers!=2 || (PC->bStorm?!PC->Storm.flying():PC->Game.dialogue!=0)) return;
    }
    const auto& G=PC->Game;
    const int Seat=Companion?1:0;
    const auto& Player=G.player(Seat);
    const float W=Canvas->SizeX,H=Canvas->SizeY;
    const float K=FMath::Min(W/1280.f,H/720.f), CX=W*.5f,CY=H*.5f;
    const FLinearColor Gold(1,.75f,.34f), Blue(.39f,.85f,1), White(1,.96f,.85f), Dark(.008f,.017f,.036f,.86f);
    auto Write=[&](const FString& S,float X,float Y,float Scale,FLinearColor Color,bool Center=false){
        UFont* Font=GEngine->GetMediumFont();
        float TW=0,TH=0;
        if(Center)GetTextSize(S,TW,TH,Font,Scale*K);
        DrawText(S,Color,X-TW*.5f,Y,Font,Scale*K);
    };
    auto Label=[&](const FString& S,float Row,float Scale,FLinearColor Color){
        Write(S,CX,CY+Row*K,Scale,Color,true);
    };
    auto Txt=[](const char* S){return FString(UTF8_TO_TCHAR(S));};
    const FString Perspective=PC->bFirstPerson?TEXT("First person"):TEXT("Third person");
    const FString CameraLine=TEXT("C / RB     View     <  ")+Perspective+TEXT("  >");
    const FString HandLine=FString::Printf(TEXT("J / Left stick click    First-person hands    ‹ %s ›"),
        PC->bIllustratedHands?TEXT("Illustrated"):TEXT("Modeled"));
    const FString MusicLine=FString::Printf(TEXT("N / LB   Music %s     ·     K / View   Sound %s"),
        PC->MusicLevel==2?TEXT("off"):PC->MusicLevel==1?TEXT("soft"):TEXT("full"),PC->bAudioMuted?TEXT("off"):TEXT("on"));
    const auto Keys=[&](VigilInput::Action A){
        if(Companion)return VigilInput::KeyName(PC->Binding(PC->PadPreset,A),PC->PadPreset);
        return VigilInput::KeyName(PC->Binding(PC->KeyboardPreset,A),PC->KeyboardPreset)+TEXT(" / ")+
               VigilInput::KeyName(PC->Binding(PC->PadPreset,A),PC->PadPreset);
    };
    using Menu=VigilMenu::Item;
    const EVigilScreen Screen=PC->Screen;
    if(!Companion){PC->MenuHits.Reset();PC->HitScreen=Screen;}
    auto HitRect=[&](Menu Item,float X,float Y,float Width,float Height,int Wizard=-1){
        if(!Companion&&Item!=Menu::None)PC->MenuHits.Add(AVigilController::MenuHit{X,Y,Width,Height,Item,Wizard});
    };
    if(Screen==EVigilScreen::Playing && PC->bStorm){
        #include "VigilStormHUD.inl"
        return;
    }
    if(Screen==EVigilScreen::ConfirmReset){
        DrawRect(Dark,0,0,W,H);
        Label(TEXT("Reset Adventure?"),-160,2.2f,Gold);
        Label(TEXT("Clear completed levels, XP and spells for all four wizards?"),-82,1.45f,White);
        Label(TEXT("Endless records and settings stay intact."),-40,1.23f,White);
        Label(PC->SettingsItem==Menu::Cancel?TEXT("› Cancel"):TEXT("Cancel"),32,1.36f,Blue);
        Label(PC->SettingsItem==Menu::ResetStory?TEXT("› Reset Adventure"):TEXT("Reset Adventure"),90,1.36f,Gold);
        HitRect(Menu::Cancel,CX-220*K,CY+26*K,440*K,44*K);
        HitRect(Menu::ResetStory,CX-220*K,CY+84*K,440*K,44*K);
        return;
    }
    if(Screen!=EVigilScreen::Playing)
    {
        if(Screen==EVigilScreen::Home||Screen==EVigilScreen::Guides||Screen==EVigilScreen::Settings){
            const bool IsHome=Screen==EVigilScreen::Home, Guides=Screen==EVigilScreen::Guides;
            if(PC->TitleArt&&PC->TitleArt->GetSizeX()>0&&PC->TitleArt->GetSizeY()>0){
                const float Scale=FMath::Max(W/PC->TitleArt->GetSizeX(),H/PC->TitleArt->GetSizeY());
                DrawTextureSimple(PC->TitleArt,(W-PC->TitleArt->GetSizeX()*Scale)*.5f,(H-PC->TitleArt->GetSizeY()*Scale)*.5f,Scale);
            }
            DrawRect(FLinearColor(.012f,.022f,.032f,.85f),CX-350*K,CY-260*K,700*K,520*K);
            Label(IsHome?TEXT("N I G H T W A R D"):Guides?TEXT("Guides"):TEXT("Settings"),-208,2.48f,Gold);
            const Menu Current=IsHome?PC->HomeItem:Guides?PC->GuideItem:PC->SettingsItem;
            float Y=-100;
            auto Choice=[&](Menu Item,const FString& Name){
                Label(Current==Item?FString(TEXT("›  "))+Name:Name,Y,1.35f,Current==Item?Gold:White);
                HitRect(Item,CX-330*K,CY+(Y-8)*K,660*K,42*K);Y+=IsHome||Guides?52:42;
            };
            if(IsHome){
                Choice(Menu::Survival,TEXT("Endless Survival"));Choice(Menu::Adventure,TEXT("Adventure"));
                Choice(Menu::Guides,TEXT("Guides"));Choice(Menu::Settings,TEXT("Settings"));
                const int32 N=PC->FurthestBoss;
                const TCHAR* Name=DragonTitle(PC->BossMap,N);
                Label(FString::Printf(TEXT("Best wave  %d     ·     Bosses defeated  %d / 5"),PC->BestWave,PC->BestDefeated),117,1.23f,Gold);
                if(N)Label(FString::Printf(TEXT("Furthest boss  #%d  ·  %s"),N,Name),151,1.12f,White);
            }else if(Guides){
                Choice(Menu::Book,TEXT("Spellbook"));Choice(Menu::Shards,TEXT("Shard guide"));Choice(Menu::Back,TEXT("Back"));
            }else{
                Choice(Menu::View,CameraLine);Choice(Menu::Hands,HandLine);
                Choice(Menu::Aim,PC->EndlessAim==1?TEXT("Endless auto aim · Always on"):PC->EndlessAim==2?TEXT("Endless auto aim · Always off"):TEXT("Endless auto aim · Default"));
                Choice(Menu::Controls,TEXT("Controls"));Choice(Menu::Music,MusicLine);
                if(PC->HubParent==EVigilScreen::Home)Choice(Menu::ResetStory,TEXT("Reset Adventure"));
                Choice(Menu::Back,TEXT("Back"));
            }
            Label(TEXT("↑ ↓  Navigate     ·     Enter / A  Select"),200,1.f,Blue);
        }
        else if(Screen==EVigilScreen::Selection)
        {
            UTexture2D* Backdrop=PC->SelectionMap?PC->SelectionMap.Get():PC->TitleArt.Get();
            if(Backdrop && Backdrop->GetSizeX()>0 && Backdrop->GetSizeY()>0)
            {
                const float Scale=FMath::Max(W/Backdrop->GetSizeX(),H/Backdrop->GetSizeY());
                DrawTextureSimple(Backdrop,(W-Backdrop->GetSizeX()*Scale)*.5f,(H-Backdrop->GetSizeY()*Scale)*.5f,Scale);
            }
            else DrawRect(Dark,0,0,W,H);
            DrawRect(FLinearColor(.012f,.022f,.032f,.16f),0,0,W,H);
            const float Panel=FMath::Min(W*(PC->LocalPlayers==2?.465f:.53f),665*K),X=Panel*.092f;
            const float Gallery=W-Panel;
            auto Portrait=[&](UTexture2D* Image,float CenterX,float MaxW,float MaxH,bool Mirror=false){
                if(!Image || Image->GetSizeX()<=0 || Image->GetSizeY()<=0)return;
                const float Scale=FMath::Min(MaxH/Image->GetSizeY(),MaxW/Image->GetSizeX());
                const float PW=Image->GetSizeX()*Scale,PH=Image->GetSizeY()*Scale;
                DrawTexture(Image,CenterX-PW*.5f,H-PH,PW,PH,Mirror?1.f:0.f,0,Mirror?-1.f:1.f,1,FLinearColor::White,BLEND_Translucent);
            };
            const int A=PC->Picks.chosen[0],B=PC->LocalPlayers==2?PC->Picks.chosen[1]:-1;
            if(A>=0&&B>=0){
                // The forest and moon pair is asymmetric, so the focal point follows the mirror.
                const bool Mirror=A>B;
                const int Lower=FMath::Min(A,B),Upper=FMath::Max(A,B);
                const float Center=Lower==2&&Upper==3?(Mirror?.43f:.57f):.5f;
                const float Width=Lower==0&&Upper==2?1.59f:1.48f;
                Portrait(PC->SelectionPair,Panel+Center*Gallery,Width*Gallery,.975f*H,Mirror);
                Write(TEXT("P1  ")+Txt(Night::roster[A].name),Panel+.24f*Gallery,H-44*K,1.2f,Blue,true);
                Write(TEXT("P2  ")+Txt(Night::roster[B].name),Panel+.75f*Gallery,H-44*K,1.2f,Gold,true);
            }else if(A>=0||B>=0)Portrait(PC->SelectionHero,Panel+.5f*Gallery,.96f*Gallery,.94f*H);
            DrawRect(FLinearColor(.009f,.017f,.025f,.87f),0,0,Panel,H);
            for(int I=0;I<18;I++)
                DrawRect(FLinearColor(.009f,.017f,.025f,.76f*(1-float(I)/18)),Panel+I*3*K,0,3*K,H);
            auto Row=[&](const FString& S,float Y,float Scale,FLinearColor C,Menu Item=Menu::None){
                if(PC->SelectionItem==Item)Write(TEXT("›"),X-22*K,CY+(Y-360)*K,Scale,Gold);
                Write(S,X,CY+(Y-360)*K,Scale,C);
                if(Item!=Menu::Wizard)HitRect(Item,X-24*K,CY+(Y-367)*K,Panel-X,38*K);
            };
            Row(PC->bAdventureMode?TEXT("Adventure"):TEXT("Endless Survival"),54,2.25f,Gold);
            Row(TEXT("Choose your wizard"),128,1.44f,White,Menu::Wizard);
            for(int I=0;I<4;I++){
                const float Center=X+(I+.5f)*(Panel-2*X)/4;
                HitRect(Menu::Wizard,Center-(Panel-2*X)/8,CY-202*K,(Panel-2*X)/4,93*K,I);
                Write(Txt(Night::roster[I].name),Center,CY-172*K,1.31f,White,true);
                if(A==I)Write(TEXT("P1 ✓"),Center,CY-201*K,.96f,Blue,true);
                else if(PC->Picks.cursor[0]==I&&PC->SelectionItem==Menu::Wizard)
                    Write(TEXT("P1 ▾"),Center,CY-201*K,.96f,Blue,true);
                if(B==I)Write(TEXT("P2 ✓"),Center,CY-142*K,.96f,Gold,true);
                else if(PC->LocalPlayers==2&&PC->Picks.cursor[1]==I)
                    Write(TEXT("P2 ▾"),Center,CY-142*K,.96f,Gold,true);
            }
            if(PC->bAdventureMode){
                const FString Chapter=PC->bSelectFlight?TEXT("Level 2   ·   Stormflight"):TEXT("Level 1   ·   The Drowned Reliquary");
                Row(PC->AdventureCleared?FString(TEXT("‹  "))+Chapter+TEXT("  ›"):Chapter,270,1.42f,Gold,PC->AdventureCleared?Menu::Map:Menu::None);
            }else Row(Txt(Night::arenas[PC->LevelIndex].name),270,1.53f,Gold,Menu::Map);
            Row(FString::Printf(TEXT("Players   ‹ %d ›"),PC->LocalPlayers),329,1.25f,White,Menu::Players);
            float NextRow=374;
            if(!PC->bAdventureMode){
                Row(PC->bFillParty?TEXT("CPU allies   ‹ On ›"):TEXT("CPU allies   ‹ Off ›"),NextRow,1.15f,White,Menu::Fill);
                NextRow+=45;
            }
            if(PC->LocalPlayers==2){
                Row(PC->bKeyboardSeat?TEXT("Inputs   ‹ Keyboard + Xbox ›"):TEXT("Inputs   ‹ Two Xbox controllers ›"),NextRow,1.15f,White,Menu::Inputs);
                NextRow+=45;
            }
            const bool Ready=PC->Picks.ready(PC->LocalPlayers)&&(PC->LocalPlayers==1||PC->SeatTwo);
            Row(Ready?TEXT("Begin"):PC->LocalPlayers==2&&!PC->SeatTwo?TEXT("Begin   ·   Second player unavailable"):TEXT("Begin   ·   Waiting for wizard selection"),NextRow+35,1.32f,Ready?Gold:FLinearColor(.53f,.55f,.58f),Menu::Begin);
            Row(TEXT("Back"),NextRow+90,1.15f,White,Menu::Back);
        }
        else if(Screen==EVigilScreen::Controls)
        {
            DrawRect(Dark,0,0,W,H);
            using namespace VigilInput;
            const int Id=PC->DiagramPreset;
            Label(TEXT("Controls"),-318,2.25f,Gold);
            Label(FString::Printf(TEXT("‹    %s    ›"),ProfileName(Id)),-260,1.85f,Blue);
            const FLinearColor Frame(.20f,.31f,.37f), Panel(.052f,.076f,.095f);
            auto Box=[&](float X,float Y,float SX,float SY,FLinearColor Col){
                DrawRect(Col,CX+X*K,CY+Y*K,SX*K,SY*K);
            };
            auto Line=[&](float X,float Y,float X2,float Y2,float Width=2){
                DrawLine(CX+X*K,CY+Y*K,CX+X2*K,CY+Y2*K,Frame,Width*K);
            };
            auto Keycap=[&](float X,float Y,float SX,const FString& Key,const FString& Meaning){
                Box(X-SX*.5f,Y-29,SX,57,Frame);
                Box(X-SX*.5f+2,Y-27,SX-4,52,Panel);
                Write(Key,CX+X*K,CY+(Y-22)*K,1.11f,Gold,true);
                Write(Meaning,CX+X*K,CY+(Y+2)*K,1.0f,White,true);
            };
            auto PhysicalCap=[&](float X,float Y,float SX,FKey Fixed){
                int Assigned=-1;
                for(int I=FirstAction(Id);I<Count;++I) if(PC->Binding(Id,I)==Fixed) {Assigned=I;break;}
                if(Assigned==PC->DiagramAction) Box(X-SX*.5f-3,Y-32,SX+6,63,PC->bCapturing?Blue:Gold);
                Keycap(X,Y,SX,KeyName(Fixed,Id),Assigned>=0?Name(Action(Assigned),Id):TEXT(""));
            };
            auto Cap=[&](float X,float Y,float SX,Action A){PhysicalCap(X,Y,SX,Default(Id,A));};
            if(Id<2)
            {
                Box(-576,-181,834,336,Panel);
                // Keys are staggered in the same rows as a physical laptop.
                Keycap(-520,-136,82,TEXT("Esc"),TEXT("Pause"));
                Cap(-423,-136,90,Pause);
                Cap(-515,-62,91,Id==0?NextSpell:Book); Cap(-412,-62,84,Id==0?Ward:PrevSpell); Cap(-320,-62,84,Forward);
                Cap(-228,-62,84,Id==0?Special:NextSpell);
                if(Id==1)PhysicalCap(-136,-62,84,EKeys::R);
                PhysicalCap(-44,-62,84,EKeys::T);
                Cap(-386,3,84,Left); Cap(-294,3,84,Backward); Cap(-202,3,84,Right); Cap(-110,3,84,Use);
                Cap(-495,68,124,Sprint);
                if(!Id){
                    auto AliasCap=[&](float X,FKey Physical,const TCHAR* Key,Action A){
                        FString Meaning;
                        for(int I=0;I<Count;I++)if(PC->Binding(0,I)==Physical)Meaning=Name(Action(I),Id);
                        if(Meaning.IsEmpty() && PC->Binding(0,A)==Default(0,A))Meaning=A==Primary?TEXT("Quick basic"):Name(A,Id);
                        Keycap(X,68,98,Key,Meaning);
                    };
                    Cap(-24,68,84,Book);
                    AliasCap(-365,EKeys::Z,TEXT("Z"),Primary);AliasCap(-177,EKeys::C,TEXT("C"),Focus);
                }
                Cap(-201,128,230,Jump);
                if(!Id){
                    const float Arrows=112;
                    Cap(Arrows,55,84,LookUp);Cap(Arrows-91,118,84,LookLeft);
                    Cap(Arrows,118,84,LookDown);Cap(Arrows+91,118,84,LookRight);
                    Box(284,-123,253,224,Frame); Box(287,-120,247,218,Panel);
                    const FKey MainLeft=EKeys::LeftMouseButton,MainRight=EKeys::RightMouseButton;
                    auto TouchCap=[&](float X,FKey Physical,const TCHAR* Button){
                        int Bound=-1;
                        for(int I=0;I<Count;I++)if(PC->Binding(0,I)==Physical){Bound=I;break;}
                        if(Bound==PC->DiagramAction)Box(X-56,-53,112,62,Blue);
                        Keycap(X,-22,106,Button,Bound>=0?Name(Action(Bound),Id):TEXT(""));
                    };
                    Write(TEXT("Trackpad"),CX+410*K,CY-104*K,1.1f,Gold,true);
                    TouchCap(350,MainLeft,TEXT("Click"));TouchCap(472,MainRight,TEXT("2-finger"));
                    Write(TEXT("Slide one finger to aim"),CX+410*K,CY+49*K,.93f,White,true);
                }else{
                    // Mouse silhouette and the division between its two buttons.
                    const float Pts[][2]={{308,-114},{327,-144},{382,-158},{464,-158},{517,-135},{535,-91},
                        {535,70},{510,111},{464,143},{389,143},{336,119},{307,73},{308,-114}};
                    for(int I=1;I<UE_ARRAY_COUNT(Pts);++I)Line(Pts[I-1][0],Pts[I-1][1],Pts[I][0],Pts[I][1],4);
                    Line(422,-157,422,4,3);Line(307,4,535,4);
                    PhysicalCap(365,-83,92,EKeys::LeftMouseButton);PhysicalCap(477,-83,92,EKeys::RightMouseButton);
                    Cap(422,-18,161,Special);
                    Cap(422,48,161,Focus);
                    Write(TEXT("Move to look"),CX+422*K,CY+93*K,1.1f,White,true);
                }
            }
            else
            {
                const float Shell[][2]={{-394,-36},{-356,-126},{-281,-158},{-171,-139},{-119,-118},
                    {119,-118},{171,-139},{281,-158},{356,-126},{394,-36},{454,134},
                    {441,178},{395,192},{332,153},{260,105},{161,100},{100,123},
                    {-100,123},{-161,100},{-260,105},{-332,153},{-395,192},{-441,178},{-454,134},{-394,-36}};
                for(int I=1;I<UE_ARRAY_COUNT(Shell);++I) Line(Shell[I-1][0],Shell[I-1][1],Shell[I][0],Shell[I][1],5);
                Cap(-277,-176,104,Focus);Cap(277,-176,104,Primary);
                Cap(-272,-111,104,Ward);Cap(272,-111,104,Special);
                Keycap(-273,-20,128,TEXT("Left stick"),TEXT("Move"));Cap(-273,42,85,Sprint);
                Keycap(-70,-54,116,TEXT("View/Back"),TEXT("Sound"));Cap(70,-54,116,Pause);
                Cap(-171,83,96,PrevSpell);Cap(-70,83,96,NextSpell);Cap(260,-46,78,Book);
                Cap(177,13,78,Use);Keycap(343,13,78,TEXT("B"),TEXT("Back"));Cap(260,76,78,Jump);
                Keycap(65,68,121,TEXT("Right stick"),TEXT("Look"));
            }
            const FString Selected=FString::Printf(TEXT("%s    ·    %s"),Name(Action(PC->DiagramAction),Id),
                *KeyName(PC->Binding(Id,PC->DiagramAction),Id));
            Label(PC->bCapturing?TEXT("Press a new input for ")+Selected:Selected,206,1.38f,Gold);
            if(!PC->BindingNotice.IsEmpty()) Label(PC->BindingNotice,237,1.02f,Blue);
            else if(!PC->bCapturing)Label(PC->ControlPreset==Id?TEXT("Active preset"):TEXT("Enter / A   Apply preset"),237,1.0f,Blue);
            if(PC->bCapturing)Label(TEXT("Esc / B   Cancel"),276,1.15f,White);
            else
            {
                Label(TEXT("← →   Preset     ·     ↑ ↓   Action     ·     Space / X   Rebind     ·     Enter / A   Apply"),273,1.08f,White);
                Label(TEXT("Delete / Y   Restore defaults      ·      Esc / B   Return"),305,1.08f,White);
            }
        }
        else if(Screen==EVigilScreen::ShardGuide){
            DrawRect(Dark,0,0,W,H);
            const bool InRun=PC->HubParent==EVigilScreen::Paused&&!G.adventure;
            const auto& Arena=InRun?G.arena():Night::arenas[PC->LevelIndex];
            Label(TEXT("Endless vigil    /    Shards"),-311,2.1f,Gold);
            Label(InRun?FString::Printf(TEXT("%s    ·    %d shards"),*Txt(Arena.name),G.mana):Txt(Arena.name),-255,1.45f,Blue);
            Label(TEXT("Walk over teal shards within 3 minutes to collect them. Only you can pick them up."),-197,1.35f,White);
            Label(TEXT("Zombie  0–1    ·    Brute  4–5    ·    Guardian  10–12    ·    Big Mamma  50–60    ·    Big Daddy  75–90"),-155,1.0f,Blue);
            Label(TEXT("Blue orbs restore 1 mana. Cave enemies drop 0 or 1 orb with equal odds."),-121,1.12f,Blue);
            Label(TEXT("Mystery chest   400 shards per use, including spell empowerment"),-80,1.25f,White);
            Label(TEXT("Area seals"),-39,1.4f,Gold);
            for(int I=0;I<Arena.roomCount;++I){
                const auto& Gate=Arena.seals[I];
                Write(Txt(Gate.name),CX-215*K,CY+(12+I*32)*K,1.15f,White);
                Write(FString::Printf(TEXT("%d shards"),Gate.cost),CX+120*K,CY+(12+I*32)*K,1.15f,Blue);
            }
            Label(TEXT("Altar, relic and centaur mount   ·   Free"),216,1.2f,White);
            Label(TEXT("A / B    Return"),294,1.17f,Blue);
            HitRect(Menu::Back,CX-180*K,CY+285*K,360*K,46*K);
        }
        else if(Screen==EVigilScreen::Victory){
            DrawRect(Dark,0,0,W,H);
            Label(TEXT("The storm breaks"),-126,2.7f,Gold);
            Label(TEXT("Aster is cornered. Both levels cleared. Progress saved."),-49,1.42f,White);
            Label(FString::Printf(TEXT("%d foes defeated    ·    %d XP"),G.kills,G.xp),7,1.28f,Blue);
            HitRect(Menu::Replay,CX-220*K,CY+100*K,440*K,40*K);
            HitRect(Menu::Home,CX-220*K,CY+144*K,440*K,40*K);
            Label(PC->ResultItem==Menu::Replay?TEXT("›  Replay"):TEXT("Replay"),109,1.27f,Gold);
            Label(PC->ResultItem==Menu::Home?TEXT("›  Main menu"):TEXT("Main menu"),153,1.15f,Blue);
        }
        else if(Screen==EVigilScreen::Grimoire)
        {
            const int Id=PC->LibraryWizard;
            const bool InRun=PC->HubParent==EVigilScreen::Paused;
            int Learned=7;
            if(!InRun||G.adventure){
                const int Level=Night::levelForXP(PC->WizardXP[Id]);
                Learned=((1<<(3+FMath::Min(Level,Night::LastSpellLevel)/2))-1)|PC->WizardChest[Id];
            }
            if(InRun&&Id==PC->Wizard)Learned=G.learned;
            if(InRun&&G.localPlayers==2&&Id==PC->PartnerWizard)Learned=G.second.learned;
            if(PC->GuidePreview){
                #include "VigilSpellbookHUD.inl"
                return;
            }
            DrawRect(Dark,0,0,W,H);
            Label(Txt(Night::roster[Id].name)+TEXT("    /    Spellbook"),-303,2.2f,Gold);
            for(int I=0;I<10;++I)
            {
                const bool Known=(Learned&(1<<I))!=0;
                const FString Source=Known?FString::Printf(TEXT("%d mana"),Night::spellManaCost(I)):I<7?FString::Printf(TEXT("Level %d"),2*(I-2)):TEXT("Chest");
                const auto& S=Night::roster[Id].spells[I];
                const float Y=CY+(-230+I*45)*K;
                Write(FString::Printf(TEXT("%d   %s"),(I+1)%10, *Txt(S.name)),CX-533*K,Y,1.27f,Known?Blue:Gold);
                Write(Txt(S.description),CX-270*K,Y,1.13f,White);
                Write(Txt(S.category),CX+327*K,Y,1.13f,Blue);
                Write(Source,CX+438*K,Y,1.14f,Gold);
            }
            HitRect(Menu::Back,CX-350*K,CY+238*K,700*K,40*K);
            Label(PC->BookParent==EVigilScreen::Guides?FString(TEXT("← →  Browse wizards     ·     B  Return")):Keys(VigilInput::Book)+TEXT("    Return to the vigil"),247,1.5f,Blue);
        }
        else
        {
            DrawRect(Dark,0,0,W,H);
            const bool Paused=Screen==EVigilScreen::Paused;
            Label(PC->bStorm?(Paused?TEXT("Flight paused"):TEXT("Aster slipped away")):Paused?TEXT("Vigil paused"):TEXT("The veil falls"),-280,2.7f,Gold);
            const FString Summary=G.meadowActive?FString::Printf(TEXT("Starling Meadow    ·    %d defeated    ·    %d XP"),G.kills,G.xp):G.adventure?FString::Printf(TEXT("Chamber %d    ·    %d defeated    ·    %d XP"),G.chapter+1,G.kills,G.xp)
                :FString::Printf(TEXT("Wave %d    ·    %d defeated    ·    %d shards"),G.wave,G.kills,G.mana);
            if(PC->bStorm){
                Label(Paused?TEXT("Catch Aster in 2:30, then defeat Aster and Vyr."):PC->Storm.timedOut?TEXT("Time’s up! Hit Aster to slow him."):TEXT("Your flight ended in the storm."),-210,1.4f,White);
                Label(TEXT("WASD / Stick    Fly      Space / LT    Drift      Click / F / RT    Primary"),100,1.1f,Blue);
                Label(Keys(VigilInput::Ward)+TEXT("    Defense      ")+Keys(VigilInput::Special)+TEXT("    Equipped      ")+Keys(VigilInput::NextSpell)+TEXT("    Cycle      1–0    Cast spell"),135,1.1f,Blue);
                Label(TEXT("Line up for a lock. Hit Aster to close the gap to 0 m. Both fights are untimed."),175,1.12f,Gold);
            }else Label(Summary,-210,1.4f,White);
            auto Choice=[&](Menu Item,const FString& Name,int Y){
                HitRect(Item,CX-220*K,CY+(Y-8)*K,440*K,40*K);
                const bool Selected=(Paused?PC->PauseItem:PC->ResultItem)==Item;
                Label(Selected?FString(TEXT("›  "))+Name:Name,Y,1.2f,Selected?Gold:Blue);
            };
            if(Paused){
                Choice(Menu::Resume,TEXT("Resume"),-136);
                Choice(Menu::Guides,TEXT("Guides"),-80);
                Choice(Menu::Settings,TEXT("Settings"),-24);
            }else Choice(Menu::Replay,PC->bStorm?TEXT("Retry Level 2"):TEXT("Try again"),-94);
            Choice(Menu::Home,TEXT("Main menu"),Paused?32:0);
            Label(TEXT("D-pad or left stick    Navigate       A    Select"),241,1.12f,White);
        }
        return;
    }
    if(G.adventure && G.dialogue>0){
        const int Beat=FMath::Clamp(G.dialogue,1,10)-1;
        DrawRect(FLinearColor::Black,0,0,W,H*.082f);
        DrawRect(FLinearColor(.025f,.014f,.035f,.94f),0,H*.77f,W,H*.23f);
        const TCHAR* Lines[]={
            TEXT("I raised the gravedigger first. Guess who dug up the rest?"),
            TEXT("Come home, Aster. Let them rest. You can still stop this."),
            TEXT("Stop? I sent a dead man home last night. His wife opened the door."),
            TEXT("Oh, that scream! I’ll raise the whole city just to hear it again."),
            TEXT("Aster? No pulse."),
            TEXT("You should know better by now."),
            TEXT("Next time, I’m raising you."),
            TEXT("You won this time. Think I’m running scared?"),
            TEXT("I’m leaving so I can break you on my terms."),
            TEXT("Catch me if you can, lil’ bitches!")};
        Write(Beat!=1 && Beat!=4?TEXT("ASTER"):Txt(Night::roster[PC->Wizard].name),CX,H*.79f,1.3f,Gold,true);
        Write(Lines[Beat],CX,H*.85f,1.38f,White,true);
        Write(TEXT("Enter / A   Continue       Esc / B   Skip"),CX,H*.93f,.99f,Blue,true);
        return;
    }
    const auto& Lead=G.party[Seat];
    const int Character=Lead.type;
    const FString SeatName=(G.localPlayers==2?FString(Companion?TEXT("P2  "):TEXT("P1  ")):FString{})+Txt(Night::roster[Character].name);
    if(PC->bFirstPerson&&PC->bIllustratedHands&&PC->GripArt[Character])
    {
        const FLinearColor Tint[3]={{.79f,.86f,.94f},{.94f,.84f,.76f},{.78f,.86f,.8f}};
        for(int Side=0;Side<2;++Side)
            DrawGripImage(Canvas,PC->GripArt[Character],LayoutGrip(G,Side,W,H,Companion?false:PC->bGripFocused,Seat),Side,Tint[G.adventure?0:G.map]);
    }
    DrawRect(Dark,20*K,20*K,365*K,100*K);
    if(G.meadowActive){
        const int Stage=G.meadowStage,Left=G.encounterLeft();
        Write(Txt(Stage?G.arena().seals[Stage-1].name:G.arena().name),34*K,29*K,1.37f,Gold);
        const FString Goal=!G.meadowStarted?(Stage?TEXT("Follow the trail through the open gate"):TEXT("Read the signposts, then leave camp"))
            :Left?FString::Printf(TEXT("Clear the trail    ·    %d undead"),Left)
            :Stage<3?FString::Printf(TEXT("%s    ·    %d shards"),*Txt(G.arena().seals[Stage].name),G.arena().seals[Stage].cost)
            :TEXT("Enter the vault beneath Lantern Rise");
        Write(Goal,34*K,62*K,1.15f,White);
    }else if(G.adventure){
        Write(Txt(G.chapter>0?G.arena().seals[G.chapter-1].name:G.arena().name),34*K,29*K,1.37f,Gold);
        const int Left=G.encounterLeft();
        const FString Objective=G.dragon.state>=2?TEXT("Defeat Aster"):G.awaitingRoom?TEXT("Enter the newly unsealed chamber"):Left?FString::Printf(TEXT("Clear the chamber    ·    %d foes"),Left)
            :G.chapter==5?TEXT("Approach Aster and speak to him"):TEXT("Find the next sealed passage");
        Write(Objective,34*K,62*K,1.15f,White);
    }else{
    Write(FString::Printf(TEXT("Wave %02d    /    %s"),G.wave,*Txt(G.arena().name)),34*K,29*K,1.45f,Gold);
    Write(G.pause>0?FString::Printf(TEXT("Next wave in %d"),FMath::CeilToInt(G.pause)):FString::Printf(TEXT("%d undead left"),G.living+G.pending),34*K,62*K,1.15f,White);
    }
    for(int I=0;I<G.localPlayers&&I<2;++I){
        const auto& Burst=PC->LevelBursts[I];
        const float T=Burst.Age;
        if(T>=2.75f||(PC->bFirstPerson&&I!=Seat))continue;
        const auto Pos=G.party[I].p;
        const auto Mark=Canvas->Project(FVector(-100*Pos.z,100*Pos.x,248+100*G.player(I).jumpHeight));
        if(!PC->bFirstPerson&&Mark.Z<=0)continue;
        const float X=PC->bFirstPerson?CX:float(Mark.X);
        const float Y=PC->bFirstPerson?H*.29f:float(Mark.Y)-24*K;
        const float Rise=FMath::Min(T,1.f),Pop=FMath::Max(0.f,T-1.f);
        if(Pop<1.f)for(int J=0;J<64;++J){
            const float U=J/64.f,A=Rise*9-U*12.57f+Pop*J;
            const float R=(1-Rise*Rise*Rise)*60+Pop*(65+J%4*30);
            const float Lift=PC->bFirstPerson?0.f:(1-Rise)*(126+U*56);
            FLinearColor Ink=FLinearColor::MakeFromHSV8(uint8(J*4),170,255);
            Ink.A=1-Pop;
            DrawRect(Ink,X+K*R*FMath::Cos(A),Y+K*(Lift+R*FMath::Sin(A)*(.25f+Pop)+45*Pop*Pop),4*K,6*K);
        }
        DrawRect(Dark,X-105*K,Y-16*K,210*K,32*K);
        DrawRect(Gold,X-105*K,Y-16*K,210*K,1*K);
        Write(FString::Printf(TEXT("Level %d  →  Level %d"),Burst.From,Burst.To),X,Y-10*K,1.18f,Gold,true);
    }
    const int AreaTotal=G.meadowActive?3:5;
    int OpenAreas=0;
    for(int Area=0;Area<AreaTotal;++Area)if(G.opened&(1<<Area))++OpenAreas;
    Write(FString::Printf(TEXT("%d / %d %s open"),OpenAreas,AreaTotal,G.meadowActive?TEXT("trails"):TEXT("areas")),34*K,88*K,1.0f,White);
    Write(Keys(VigilInput::Pause)+TEXT(" Pause    ·    ")+Keys(VigilInput::Book)+TEXT(" Spells"),W-332*K,32*K,1.16f,White);
    int SentryRow=0;
    for(int OwnerSeat=0;OwnerSeat<G.localPlayers;++OwnerSeat){
        if(!G.sharedCamera && OwnerSeat!=Seat)continue;
        const int Pods=G.sentryAmmo(OwnerSeat);
        if(Pods<=0)continue;
        const float Y=(125+33*SentryRow++)*K;
        const FString Prefix=G.localPlayers>1?FString::Printf(TEXT("P%d   "),OwnerSeat+1):FString{};
        DrawRect(Dark,20*K,Y,268*K,30*K);
        Write(Prefix+FString::Printf(TEXT("Seed Sentry    %d / %d pods"),Pods,Night::SentryCapacity),
            34*K,Y+5*K,1.f,Pods<=10?Gold:FLinearColor(.37f,1,.69f));
    }
    const float StatusHeight=G.partySize()==1?76.f:137.f;
    DrawRect(Dark,20*K,H-(21+StatusHeight)*K,325*K,(StatusHeight+18)*K);
    for(int Row=1;Row<G.partySize();++Row){
        const int I=Row==Seat?0:Row;
        const auto& Ally=G.party[I];
        Write(Txt(Night::roster[Ally.type].name),32*K,H-(164-21*Row)*K,1.03f,White);
        DrawRect(Blue,122*K,H-(158-21*Row)*K,FMath::Clamp(Ally.hp/Ally.maxHp,0.f,1.f)*190*K,5*K);
    }
    Write(FString::Printf(TEXT("%s    %d / %d HP    +%d ward"),*SeatName,FMath::Min(FMath::CeilToInt(Lead.hp),FMath::RoundToInt(Lead.maxHp)),FMath::RoundToInt(Lead.maxHp),int(Lead.shield)),32*K,H-76*K,1.35f,White);
    DrawRect(FLinearColor(.95f,.2f,.15f),32*K,H-51*K,290*K*FMath::Clamp(Lead.hp/Lead.maxHp,0.f,1.f),8*K);
    DrawRect(Blue,32*K,H-28*K,290*K*FMath::Clamp(Player.castMana/Player.maxMana,0.f,1.f),5*K);
    Write(FString::Printf(TEXT("%d / %d mana"),FMath::FloorToInt(Player.castMana),FMath::RoundToInt(Player.maxMana)),32*K,H-43*K,.85f,Blue);
    const FString XP=!Player.nextLevelXP?FString(TEXT("Mastery")):Player.nextLevelXP>=100000?
        FString::Printf(TEXT("%d%% to next level"),int(100LL*Player.levelXP/Player.nextLevelXP)):
        FString::Printf(TEXT("%d / %d XP"),Player.levelXP,Player.nextLevelXP);
    Write(FString::Printf(TEXT("Level %d   ·   %s"),Player.characterLevel,*XP),32*K,H-22*K,.91f,White);
    const FString Shards=FString::Printf(TEXT("%d shards"),Player.mana);
    float ShardWidth=0,ShardHeight=0;
    GetTextSize(Shards,ShardWidth,ShardHeight,GEngine->GetMediumFont(),.91f*K);
    Write(Shards,322*K-ShardWidth,H-22*K,.91f,Blue);
    for(int I=0;I<3;++I){
        const bool LaptopCard=!Companion && I==0 && PC->ControlPreset==0;
        const int Slot=LaptopCard?PC->LaptopSpell:I==2?(Companion?PC->PartnerSpell:PC->SelectedSpell):I;
        const float X=CX+(I-1)*181*K;
        DrawRect(Dark,X-87*K,H-89*K,174*K,67*K);
        Write(Txt(G.spell(Slot,Seat).name),X,H-81*K,1.17f,Slot>=7?Gold:White,true);
        const FString Key=LaptopCard?VigilInput::KeyName(PC->Binding(0,VigilInput::Primary),0)+TEXT("   Cast"):Keys(I==0?VigilInput::Primary:I==1?VigilInput::Ward:VigilInput::Special);
        const bool Deployed=G.spell(Slot,Seat).kind==Night::sentry && G.activeSentry(Seat);
        const FString Action=Deployed?FString(TEXT("Deployed")):
            Player.cooldown[Slot]>.5f?FString::Printf(TEXT("%.1fs"),Player.cooldown[Slot]):Key;
        Write(Action,X,H-55*K,1.1f,Blue,true);
    }
    Write(Keys(VigilInput::NextSpell)+TEXT("    Next spell"),W-274*K,H-83*K,1.08f,White);
    Write(Keys(VigilInput::Jump)+TEXT("    Jump"),W-274*K,H-53*K,1.1f,Blue);
    const int Id=G.nearby(Seat), Entry=G.aimedEntry(Seat);
    if(Entry>=0 && G.entryWards[Entry].hp>0){
        Write(FString::Printf(TEXT("Ward integrity    %d%%"),FMath::CeilToInt(G.entryWards[Entry].hp*100)),CX,H-146*K,1.38f,Blue,true);
    }else if(Entry>=0){
        const FString Input=PC->ControlPreset==2?Keys(VigilInput::Use):FString(TEXT("Click / "))+Keys(VigilInput::Use);
        const FString Action=Player.wardWork>0?FString::Printf(TEXT("Weaving wall    %d%%"),int(Player.wardWork*100)):TEXT("Hold to weave a wall    ·    3.5 s");
        Write(Input+TEXT("    ")+Action,CX,H-146*K,1.38f,Gold,true);
    }else if(Id>=0){
        FString Action;
        if(Id==0) Action=(Player.learned&896)==896?TEXT("Empower spells    ·    400 shards"):TEXT("Mystery chest    ·    400 shards");
        else if(Id<=5||Id==13){
            const auto& Gate=G.arena().seals[Id==13?5:Id-1];
            if(G.meadowActive) Action=G.encounterLeft()>0?TEXT("Clear the trail to open this gate"):
                FString::Printf(TEXT("Open %s    ·    %d shards"),*Txt(Gate.name),Gate.cost);
            else if(G.adventure) Action=G.encounterLeft()>0?TEXT("Clear this chamber to break the seal"):FString(TEXT("Unseal "))+Txt(Gate.name);
            else Action=FString::Printf(TEXT("Open %s    ·    %d shards"),*Txt(Gate.name),Gate.cost);
        }else if(Id==8) Action=TEXT("Speak to Aster");
        else if(Id==9) Action=TEXT("Ride the Rowan Guide");
        else if(Id==10) Action=TEXT("Dismount");
        else if(Id==12) Action=TEXT("Revive your partner");
        else if(Id==11) Action=G.encounterLeft()>0?TEXT("Clear Lantern Rise first"):TEXT("Descend into the dungeon");
        else Action=Id==6?TEXT("Claim party shields"):TEXT("Claim ancient relic");
        Write(Keys(VigilInput::Use)+TEXT("    ")+Action,CX,H-146*K,1.38f,Gold,true);
    }
    const auto& Boss=G.dragon;
    if(!G.adventure && Boss.round>1 && Boss.state!=8 && Boss.state!=10)
        Write(Txt(G.arena().seals[Boss.room].name),W-332*K,65*K,1.05f,Gold);
    if(!G.adventure && Boss.state==1)
        Write(FString::Printf(TEXT("%s stirs    ·    %ds"),DragonTitle(G.map),FMath::Max(1,FMath::CeilToInt(3.f*(1.f-Boss.phase)))),CX,52*K,1.2f,Gold,true);
    if((Boss.state>=2 && Boss.state<=6)||(!G.adventure && Boss.state==13))
    {
        static const FLinearColor Tints[]={FLinearColor(.96f,.64f,.23f),FLinearColor(.96f,.35f,.17f),FLinearColor(.44f,.83f,.54f)};
        const FLinearColor Color=G.adventure?FLinearColor(.85f,.48f,1.f):Boss.round==5?FLinearColor(1.f,.16f,.11f):Tints[G.map];
        const float Life=Boss.maxHp>0 ? FMath::Clamp(Boss.hp/Boss.maxHp,0.f,1.f) : 0.f;
        DrawRect(Dark,CX-189*K,21*K,378*K,72*K);
        const FString BossName=G.adventure?FString(G.duelPhase==2?TEXT("Aster, the Twice-Risen"):DragonTitle(G.map)):
            Boss.round>=4?FString(DragonTitle(G.map,Boss.round)):FString::Printf(TEXT("%s    ·    %d / 3"),DragonTitle(G.map),Boss.round);
        Write(BossName,CX,22*K,1.35f,Color,true);
        DrawRect(FLinearColor(.20f,.16f,.16f),CX-166*K,55*K,332*K,7*K);
        DrawRect(Color,CX-166*K,55*K,332*K*Life,7*K);
        if(G.adventure && G.mirrorActive>0)
            Write(TEXT("Mirror raised   ·   Hold your cast"),CX,65*K,1.f,Blue,true);
        else if(G.adventure && G.mirrorWindup>0)
            Write(TEXT("Aster is raising his mirror"),CX,65*K,1.f,White,true);
        else if(G.adventure && (Boss.state==4 || Boss.state==5)){
            static const TCHAR* Calls[]={TEXT("Soul lance   ·   Sidestep"),TEXT("Grave nova   ·   Leave the circle"),TEXT("Raise dead   ·   Watch the flanks")};
            Write(Calls[FMath::Clamp(G.attackKind,0,2)],CX,65*K,1.f,White,true);
        }
        if(!G.adventure && Boss.state==4) Write(TEXT("Inhaling    ·    Move sideways"),CX,65*K,1.00f,White,true);
        if(!G.adventure && Boss.state==13) Write(TEXT("Claw swipe    ·    Back away"),CX,65*K,1.f,Gold,true);
        if(!G.adventure && Boss.state==5) Write(TEXT("Dragonfire"),CX,65*K,1.00f,White,true);
        if(Boss.state==6 && !(G.adventure && (G.mirrorActive>0 || G.mirrorWindup>0))) Write(TEXT("Staggered"),CX,65*K,1.00f,White,true);
    }
    if(PC->NoticeTime>0) Write(PC->Notice,CX,120*K,1.45f,Gold,true);
    if(!Companion && PC->SpellNoticeTime>0){
        const auto& Selection=G.spell(PC->SpellNoticeSlot);
        const FString Category=Txt(Selection.category);
        const FString Name=Txt(Selection.name), Description=Txt(Selection.description);
        UFont* Font=GEngine->GetMediumFont();
        float BadgeText=0,NameWidth=0,DescriptionWidth=0,TextHeight=0;
        GetTextSize(Category,BadgeText,TextHeight,Font,.95f*K);
        GetTextSize(Name,NameWidth,TextHeight,Font,1.35f*K);
        GetTextSize(Description,DescriptionWidth,TextHeight,Font,1.06f*K);
        const float BadgeWidth=BadgeText+18*K,TitleWidth=BadgeWidth+11*K+NameWidth;
        const float Width=FMath::Max(TitleWidth,DescriptionWidth)+32*K;
        const float Y=166*K, TitleX=CX-TitleWidth*.5f;
        const FColor Ink=Category==TEXT("Attack")?FColor(255,174,143):
            Category==TEXT("Defense")?FColor(149,219,255):Category==TEXT("Healing")?FColor(145,233,167):
            Category==TEXT("Control")?FColor(213,178,255):
            Category==TEXT("Mobility")?FColor(143,231,219):FColor(244,215,140);
        const FLinearColor Tint=FLinearColor::FromSRGBColor(Ink);
        DrawRect(Dark,CX-Width*.5f,Y,Width,64*K);
        DrawRect(Tint,TitleX,Y+8*K,BadgeWidth,21*K);
        Write(Category,TitleX+BadgeWidth*.5f,Y+9*K,.95f,FLinearColor(.025f,.04f,.06f),true);
        Write(Name,TitleX+BadgeWidth+11*K,Y+4*K,1.35f,White);
        Write(Description,CX,Y+35*K,1.06f,White,true);
    }
    if(G.localPlayers==2 && G.sharedCamera && !Companion){
        const auto& Ally=G.party[1];
        const auto& Partner=G.second;
        DrawRect(Dark,W-332*K,H-196*K,312*K,93*K);
        Write(FString::Printf(TEXT("P2   %s    ·    %d / %d HP"),*Txt(Night::roster[Ally.type].name),FMath::CeilToInt(Ally.hp),FMath::RoundToInt(Ally.maxHp)),W-320*K,H-188*K,1.1f,White);
        Write(FString::Printf(TEXT("%d / %d mana    ·    %d shards"),int(Partner.castMana),int(Partner.maxMana),Partner.mana),W-320*K,H-162*K,1.f,Blue);
        Write(FString::Printf(TEXT("Level %d    ·    %s"),Partner.characterLevel,*Txt(G.spell(PC->PartnerSpell,1).name)),W-320*K,H-136*K,1.f,Gold);
    }
    if(Lead.hp<=0 && G.localPlayers==2)Write(TEXT("Downed   ·   Your partner can revive you"),CX,H*.70f,1.40f,Gold,true);
    if(G.sharedCamera){
        for(int I=0;I<G.localPlayers;++I){
            const auto& Caster=G.player(I);
            if(!Caster.autoLocked||Caster.target<0||!G.targetAlive(Caster.target))continue;
            const auto Point=G.targetPoint(Caster.target);
            const float Height=Caster.target==Night::MaxDead?(G.adventure?170.f:210.f*G.dragon.scale):
                Caster.target>Night::MaxDead?230.f:100*G.dead[Caster.target].entryLift+(G.dead[Caster.target].type==2?190.f:120.f);
            const auto Mark=Canvas->Project(FVector(-100*Point.z,100*Point.x,Height));
            if(Mark.Z<=0)continue;
            const auto& Hue=I==0?Blue:Gold;
            const float R=(15.f+5.f*I)*K;
            for(int J=0;J<4;++J){
                const float Angle=J*PI*.5f;
                const float X=FMath::Cos(Angle)*R,Y=FMath::Sin(Angle)*R;
                DrawLine(Mark.X+X-Y*.35f,Mark.Y+Y+X*.35f,Mark.X+X+Y*.35f,Mark.Y+Y-X*.35f,Hue,2*K);
            }
        }
    }
    if(G.sharedCamera && G.localPlayers==2){
        for(int I=0;I<2;++I){
            const auto& Hero=G.party[I];
            const auto& Color=I==0?Blue:Gold;
            const auto ScreenAt=[&](Night::V At,float Height){return Canvas->Project(FVector(-100*At.z,100*At.x,Height));};
            const auto LabelAt=ScreenAt(Hero.p,201.f+100*(G.player(I).jumpHeight+G.riderLift(I)));
            if(LabelAt.Z>0)Write(I==0?TEXT("P1"):TEXT("P2"),LabelAt.X,LabelAt.Y,1.f,Color,true);
            if(Hero.hp<=0)continue;
            const auto Start=ScreenAt(Hero.p+Hero.dir*.53f,11.f);
            const auto Tip=ScreenAt(Hero.p+Hero.dir*1.45f,11.f);
            if(Start.Z>0 && Tip.Z>0)DrawLine(Start.X,Start.Y,Tip.X,Tip.Y,Color,2*K);
        }
        return;
    }
    if(G.sharedCamera&&Player.autoLocked&&Player.target>=0)return;
    const FLinearColor Aim=Player.target>=0?Gold:White;
    DrawRect(Aim,CX-9*K,CY-K,18*K,2*K);
    DrawRect(Aim,CX-K,CY-9*K,2*K,18*K);
}
