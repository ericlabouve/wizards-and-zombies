#include "Astral.h"
#include <cmath>
#include "InputKeyEventArgs.h"
#include "ProceduralMeshComponent.h"
#include "Modules/ModuleManager.h"
#include "Engine/StaticMesh.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/World.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/LocalPlayer.h"
#include "UnrealClient.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "InputCoreTypes.h"
#include "MeshDescription.h"
#include "StaticMeshAttributes.h"
#include "MeshDescriptionBuilder.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/AudioComponent.h"
#include "Sound/SoundWaveProcedural.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Animation/AnimSequence.h"
#include "Materials/MaterialInterface.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/Texture2D.h"
#include "Serialization/MemoryReader.h"
#include "Misc/FileHelper.h"
#include "CanvasItem.h"
#include "GlobalRenderResources.h"
#include "Fonts/CompositeFont.h"
#include "ImageUtils.h"
#include "Misc/ConfigCacheIni.h"
#include "HAL/PlatformApplicationMisc.h"
#include "Styling/CoreStyle.h"
#include "Engine/Font.h"
#include "Misc/Paths.h"
#include "HAL/PlatformFileManager.h"
#include "WebSocketsModule.h"
#include "IWebSocket.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Json.h"
#include "Misc/Base64.h"
THIRD_PARTY_INCLUDES_START
#include "Simulation.h"
#include "Stormflight.h"
THIRD_PARTY_INCLUDES_END
IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, Astral, "Astral");

#include "Weave.inl"

struct FExpedition {
    Night::Simulation G{};
    AExpeditionMode* Root;
    UWorld* World;
    APlayerController* PC;
    ACameraActor* Lens=nullptr;
    UDirectionalLightComponent *Sun=nullptr,*Rim=nullptr,*Fill=nullptr;
    UPointLightComponent* Lantern=nullptr;
    int Eyes=-1, Hero=0, Seat=0, Slot=2, Test=0;
    bool Menu=true, Paused=false, First=false, Friends=true, Focus=false;
    float Time=0, Bearing=0, Look=0, Acc=0;
    FString DataDir()const{return FPaths::ProjectContentDir()/TEXT("AstraData");}
    FVector Pos(Night::V p,float up=0)const{return FVector(-p.z,p.x,Height(p)+up);}
    float Yaw(Night::V d)const{return FMath::RadiansToDegrees(FMath::Atan2(d.x,-d.z));}
    using V=Night::V;
    using Sim=Night::Simulation;
    V Forward(float yaw)const{float a=FMath::DegreesToRadians(yaw);return {FMath::Sin(a),-FMath::Cos(a)};}
    #include "Bank.inl"
    #include "Witnesses.inl"
    #include "Shore.inl"
    #include "Water.inl"
    #include "LocalSpells.inl"
    #include "Workshop.inl"
    #include "LocalArt.inl"
    #include "Sight.inl"
    #include "Passage.inl"
    #include "Beacon.inl"
    #include "Court.inl"
    #include "Actors.inl"
    #include "Mounts.inl"
    #include "SurvivalWorld.inl"
    #include "SurvivalBosses.inl"
    #include "AdventureWorld.inl"
    #include "Realms.inl"
    #include "Flight.inl"
    #include "SkyBackdrop.inl"
    #include "LastDraw.inl"
    #include "HordeImpact.inl"
    #include "HordePose.inl"
    #include "Audio.inl"
    #include "PickupArt.inl"
    #include "Illustrated.inl"
    #include "Magic.inl"
    #include "Party.inl"
    #include "SoulFlight.inl"
    #include "LocalControls.inl"
    #include "Controls.inl"
    #include "Lens.inl"
    #include "FrontEnd.inl"
    #include "Gather.inl"
    #include "RunChart.inl"
    #include "ControlGuide.inl"
    #include "MenuArt.inl"
    #include "Interface.inl"
    #include "Wheel.inl"
    FExpedition(AExpeditionMode* Mode):Root(Mode),World(Mode->GetWorld()),PC(World->GetFirstPlayerController()){
        Lens=World->SpawnActor<ACameraActor>();
        PC->bAutoManageActiveCameraTarget=false;
        PC->SetViewTarget(Lens);
        PC->SetInputMode(FInputModeGameOnly());
        PC->bShowMouseCursor=false;
        Lens->GetCameraComponent()->bConstrainAspectRatio=false;
        FParse::Value(FCommandLine::Get(),TEXT("Trial="),Test);
        if(Test==90)Friends=false;
        SetLights(); LoadArt();LoadPickupArt();LoadSurfaces(); Start();
        if(Test){Menu=false;
            if(Test>=50&&Test<=59){
                G.invulnerable=120;G.spawn=999;
                if(Test==50){G.wave=2;G.callNacre();G.nacre.introduction-=1.7f;}
                else if(Test==51||Test==52){
                    Bearing=180;Look=-10;First=Test==52;
                    G.party[0].p={0,3};
                }else if(Test>=53&&Test<=56){
                    Hero=Test-53;Start();G.training=true;G.spawn=999;G.invulnerable=60;
                    G.addDead(G.party[0].p+G.party[0].dir*6.f,2);
                }else if(Test==57){Bearing=180;Look=-12;G.party[0].p={0,5};}
            }else if(Test>=70&&Test<=79){
                SoloGod=true;Friends=false;Start();G.spawn=999;G.invulnerable=90;G.training=true;
                G.castMana=G.maxMana=200;
                if(LoadLocalSpells()&&!LocalSpells.IsEmpty()){
                    LocalIndex=0;for(int i=70;i<Test;i++)CycleLocalSpell(1);
                    if(!CastLocalSpell())UE_LOG(LogTemp,Error,TEXT("Local spell cast failed"));
                }else UE_LOG(LogTemp,Error,TEXT("No test spells loaded"));
            }else Fixture(Test);
        }
        else { Menu=true; OpenFront();if(SoloGod&&!QA())LoadLocalSpells(); }
        UE_LOG(LogTemp,Display,TEXT("ASTRA READY | trial %d | %d assemblies"),Test,Batches.Num());
    }
    bool RenderedWorld=false,ShowFPS=false;
    int FramesSeen=0,DisplayFPS=0;
    float FpsSpan=0;
    void Frame(float dt){
        FpsSpan+=dt;++FramesSeen;
        if(FpsSpan>=.5f){DisplayFPS=FMath::RoundToInt(FramesSeen/FpsSpan);FramesSeen=0;FpsSpan=0;}
        GlobalShortcuts();
        dt=FMath::Min(dt,.10f);
        const bool wasCrossing=Passage();
        if(Test>=92&&Test<=95)dt=1.f/30;
        // Keep the input sampler live during the short solo impact beat.
        // A private party always receives unscaled real time.
        if(RigView.ImpactTime>0){
            if(PartyActive()||Menu||Paused||Cinema()||ReduceMotion)RigView.ImpactTime=0;
            else{
                const float elapsed=FMath::Min(dt,RigView.ImpactTime);
                RigView.ImpactTime-=elapsed;
                dt-=elapsed*(RigView.Slip>.1f?.65f:.91f);
            }
        }
        if((Test>=100&&Test<=103)||Test==106||Test==145||(Test>=148&&Test<=161))dt=1.f/60;
        const bool counterTime=!Menu&&G.counterActive();
        PreviewSample=false;
        StudioTick();
        Input(dt);
        if(!PreviewSample)EyePreview={};
        for(auto& device:CouchDevices)device.Value.Pressed.Reset();
        if(G.adventure&&!G.online&&G.won&&!Menu&&!InGamePanel)TravelOn();
        if(counterTime)dt*=Sim::CounterSpeed;
        if(WheelOpen&&!PartyActive())dt*=.15f;
        if(Preview==TEXT("weave"))dt=Spell==0?1.f/30:.075f;
        if(wasCrossing&&!Passage()&&!Menu&&!Reading()){
            Bearing=G.crossing.depth==2?0.f:Yaw(G.party[Seat].dir);Look=-5;ResetButtons();
        }
        UpdateVaultLights();UpdateBreathLight();SyncPointer(); Story(); Sound(dt,SpeechKey);
        if(SoundStage.Player)SoundStage.Player->SetVolumeMultiplier(SoundEnabled?Volume*.1f:0.f);
        TickChant(dt);
        if(Menu&&!Reading()){
            if(RenderedWorld){
                SeaSurface.Commit();Plasma.Commit();Irises.Commit();HairArt.Commit();
                for(auto& kv:Batches)kv.Value.Flush();
                Pet->SetVisibility(false);
                RenderedWorld=false;
            }
            return;
        }
        RenderedWorld=true;
        if(!Menu)RecordRun();
        if(!Paused)Time+=dt;
        Eyes=!InDraw()&&Soul.Host<0&&LiveFirst()&&(!Menu||Reading())&&!Cinema()&&!G.soaring(Seat)?Seat:-1;
        PetDraw=false;
        if(G.map<3)SurvivalWorld();else if(G.adventure)DrawAdventure();else if(Passage())PassageSet();else Shore();
        // When the river thaws the arena's props and enemies are gone.
        // No chest, sleeping guardian or dial can linger in the closing shot.
        if(InSky()||InDraw()){
            Actors();
        }else if(G.map!=4){
            if(G.map<3)SurvivalBosses();
            Actors();Magic(Paused?0.f:dt);GuideLights();
        }else if(Passage())Actors();
        else if(Reversal())Echoes();
        else if(!G.won&&!(G.descending()&&G.crossing.destination==Sim::Heal)){
            Actors();Court();Magic(Paused?0.f:dt);GuideLights();
        }
        Pet->SetVisibility(PetDraw);
        Pet->bPauseAnims=Paused;
        if(Soul.Host>0)DrawSoulFlight();
        else Camera(dt);
        if(Test==95)CheckChargeCamera();
        if(Reversal()||G.won||G.descending())DivineArt.Commit();
        SeaSurface.Commit();Plasma.Commit();Irises.Commit();HairArt.Commit();
        if(Test&&GFrameCounter%90==0)UE_LOG(LogTemp,Display,TEXT("ASTRA BENCH t=%.2f living=%d boss=%.0f mana=%.0f"),Time,G.living,G.dragon.hp,G.castMana);

        const FVector Eye=Lens->GetActorLocation();
        // 12 m at the normal 80-degree field of view. Keep the detailed
        // models farther out when aiming or looking through a narrow lens.
        const double Limit=1000./FMath::Tan(FMath::DegreesToRadians(.5*Lens->GetCameraComponent()->FieldOfView));
        for(auto& kv:Batches)kv.Value.Flush(Eye,Limit);
    }
};
AExpeditionMode::AExpeditionMode(){DefaultPawnClass=nullptr; HUDClass=AExpeditionHUD::StaticClass();PrimaryActorTick.bCanEverTick=true;PrimaryActorTick.bStartWithTickEnabled=true;}
void AExpeditionMode::BeginPlay(){Super::BeginPlay();SetActorHiddenInGame(false);SetActorTickEnabled(true);Run=new FExpedition(this);}
void AExpeditionMode::Tick(float Seconds){Super::Tick(Seconds);if(Run)Run->Frame(Seconds);}
void AExpeditionMode::EndPlay(const EEndPlayReason::Type Why){if(Run){Run->VoiceCancel();Run->PartyStop();}delete Run;Run=nullptr;Super::EndPlay(Why);}
void AExpeditionHUD::DrawHUD(){
    Super::DrawHUD();
    auto* mode=GetWorld()->GetAuthGameMode<AExpeditionMode>();
    if(Canvas&&mode&&mode->Run)mode->Run->Draw(Canvas);
}

bool UAstralViewport::InputKey(const FInputKeyEventArgs& args){
    auto* mode=GetWorld()?GetWorld()->GetAuthGameMode<AExpeditionMode>():nullptr;
    if(mode&&mode->Run)mode->Run->WatchPad(args);
    return Super::InputKey(args);
}
bool UAstralViewport::InputAxis(const FInputKeyEventArgs& args){
    auto* mode=GetWorld()?GetWorld()->GetAuthGameMode<AExpeditionMode>():nullptr;
    if(mode&&mode->Run)mode->Run->WatchPad(args);
    return Super::InputAxis(args);
}
void UAstralViewport::LostFocus(FViewport* view){
    auto* mode=GetWorld()?GetWorld()->GetAuthGameMode<AExpeditionMode>():nullptr;
    if(mode&&mode->Run)mode->Run->ClearPadInputs();
    Super::LostFocus(view);
}
bool UAstralViewport::InputChar(FViewport* View,int32 Id,TCHAR Ch){
    auto* Mode=GetWorld()?GetWorld()->GetAuthGameMode<AExpeditionMode>():nullptr;
    if(Mode&&Mode->Run&&Mode->Run->TypeChar(Ch))return true;
    return Super::InputChar(View,Id,Ch);
}
