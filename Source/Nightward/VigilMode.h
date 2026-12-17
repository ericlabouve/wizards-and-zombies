#pragma once

#include "CoreMinimal.h"
#include "Camera/CameraActor.h"
#include "VigilSpellPreview.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/HUD.h"
#include "Simulation.h"
#include "Stormflight.h"
#include "VigilScene.h"
#include "VigilAudio.h"
#include "VigilControls.h"
#include "VigilMouse.h"
#include "VigilMenu.h"
#include "VigilMode.generated.h"

// The grimoire uses a single offset view under the HUD, with the same
// camera component available to the modeled first-person hand rig.
UCLASS()
class NIGHTWARD_API AVigilBookCamera : public ACameraActor
{
    GENERATED_BODY()
public:
    virtual void CalcCamera(float DeltaTime, FMinimalViewInfo& OutResult) override;
};

class UAudioComponent;
class USoundWaveProcedural;
enum class EVigilScreen { Home, Guides, Settings, Selection, Playing, Paused, Grimoire, Defeat, Controls, Victory, ShardGuide, ConfirmReset };

UCLASS()
class NIGHTWARD_API AVigilMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AVigilMode();
};

UCLASS()
class NIGHTWARD_API AVigilController : public APlayerController
{
    GENERATED_BODY()
public:
    AVigilController();
    virtual void BeginPlay() override;
    virtual void PlayerTick(float DeltaTime) override;
    virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;
    Night::Simulation Game{};
    Night::Stormflight Storm{};
    bool bStorm=false, bSelectFlight=false;
    int32 AdventureCleared=0;
    int32 BestWave=0, FurthestBoss=0, BossMap=0, BestDefeated=0;
    void UpdateEndlessRecord();
    EVigilScreen Screen = EVigilScreen::Home;
    int32 WizardXP[4]{}, WizardChest[4]{};
    int32 Wizard = 0, LevelIndex = 0, SelectedSpell = 2, LaptopSpell = 0;
    UPROPERTY()
    TObjectPtr<UTexture2D> TitleArt;
    UPROPERTY()
    TObjectPtr<UTexture2D> SelectionMap;
    UPROPERTY()
    TObjectPtr<UTexture2D> SelectionHero;
    UPROPERTY()
    TObjectPtr<UTexture2D> SelectionPair;
    UPROPERTY()
    TObjectPtr<UTexture2D> PortraitCache[4];
    UPROPERTY()
    TObjectPtr<UTexture2D> GripArt[4];
    bool bFirstPerson=false;
    bool bIllustratedHands=false;
    int32 EndlessAim=0;
    bool bAdventureMode=false;
    int32 LocalPlayers=1,PartnerWizard=1,PartnerSpell=2;
    bool bFillParty=true,bKeyboardSeat=false;
    VigilMenu::Picks Picks;
    struct MenuHit {float X,Y,W,H;VigilMenu::Item Item;int Wizard;};
    TArray<MenuHit> MenuHits;
    EVigilScreen HitScreen=EVigilScreen::Home;
    int32 LibraryWizard=0;
    TUniquePtr<Night::SpellPreview> GuidePreview;
    EVigilScreen HubParent=EVigilScreen::Home,BookParent=EVigilScreen::Home;
    UPROPERTY()
    TObjectPtr<AVigilController> SeatTwo;
    bool IsSecondarySeat() const;
    bool bGripFocused=false;
    int32 ControlPreset=0,KeyboardPreset=0,PadPreset=2;
    int32 DiagramPreset=1,DiagramAction=VigilInput::Primary;
    bool bCapturing=false;
    FString BindingNotice;
    EVigilScreen ControlsParent=EVigilScreen::Selection;
    EVigilScreen GuideParent=EVigilScreen::Selection;
    VigilMenu::Item HomeItem=VigilMenu::Item::Survival,GuideItem=VigilMenu::Item::Book,SettingsItem=VigilMenu::Item::View;
    VigilMenu::Item SelectionItem=VigilMenu::Item::Wizard, PauseItem=VigilMenu::Item::Resume, ResultItem=VigilMenu::Item::Replay;
    FKey Binding(int Profile,int Action) const;
    int32 MusicLevel=0;
    bool bAudioMuted=false;
    FString Notice;
    float NoticeTime = 0;
    struct LevelBurst { int From=0,To=0; float Age=3; };
    LevelBurst LevelBursts[2];
    int32 SpellNoticeSlot=0;
    float SpellNoticeTime=0;
private:
    VigilInput::FLayout Layout[3];
    TArray<FKey> CaptureKeys;
    int MenuStickDirection=0;
    bool bLeftTriggerDown=false,bRightTriggerDown=false;
    void SaveLayout(int Profile);
    void UpdateCareer();
    void SaveCheckpoint(int32 Completed);
    void BeginStorm(bool bPortal);
    void UpdateStormCamera();
    void TickStorm(float Dt,bool bSkip);
    float CareerFlushIn=0;
    void ReadLayouts();
    FVigilScene View;
    FVigilAudio Audio;
    UPROPERTY()
    TObjectPtr<UAudioComponent> AudioPlayer;
    UPROPERTY()
    TObjectPtr<USoundWaveProcedural> SoundStream;
    UPROPERTY()
    TObjectPtr<ACameraActor> FollowCamera;
    UPROPERTY()
    TObjectPtr<AVigilBookCamera> BookCamera;
    void TickSpellPreview(float Dt);
    void CloseSpellPreview();
    float DragonSoundClock=0;
    VigilInput::MouseGestures Mouse;
    float WardClickTime=-1.f;
    void SetUpPartner();
    void UpdatePartnerCamera(float Dt);
    void ReadPartner(float Dt);
    float PartnerHeading=0,PartnerPitch=-.12f;
    FVector OverheadCenter=FVector::ZeroVector;
    float OverheadDistance=0;
    bool bOverheadReady=false,bSplitEnabled=false;
    float Heading=0, Elevation=-0.12f, Boom=3.7f;
    int32 ArtMap=-1,ArtHero=-1,ArtPair=-1,PartnerMenuDirection=0;
    double PartnerRepeatAt=0;
    void BrowsePartner();
    void RefreshSelectionArt();
    void RefreshMeadowSigns();
    void BeginVigil();
    Night::AimRay GameplayRay(float Dt,bool bFocus,bool CommitBoom);
    void UpdateCamera(float Dt, bool bFocus);
    void UpdateDialogueCamera(float Dt);
    float DialogueShotTime=0;
    int32 LastBeat=0;
    void UpdateCastScreenPoint();
    void ChangeSpell(int32 Direction,bool Laptop);
    void AnnounceSpell(int32 Slot);
};

UCLASS()
class NIGHTWARD_API AVigilHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
