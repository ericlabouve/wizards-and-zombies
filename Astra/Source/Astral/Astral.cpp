#include "Astral.h"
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
#include "Json.h"
#include "Misc/Base64.h"
THIRD_PARTY_INCLUDES_START
#include "Simulation.h"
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
    #include "Court.inl"
    #include "Actors.inl"
    #include "Audio.inl"
    #include "Magic.inl"
    #include "Party.inl"
    #include "Controls.inl"
    #include "Lens.inl"
    #include "FrontEnd.inl"
    #include "ControlGuide.inl"
    #include "MenuArt.inl"
    #include "Interface.inl"
    FExpedition(AExpeditionMode* Mode):Root(Mode),World(Mode->GetWorld()),PC(World->GetFirstPlayerController()){
        Lens=World->SpawnActor<ACameraActor>();
        PC->bAutoManageActiveCameraTarget=false;
        PC->SetViewTarget(Lens);
        PC->SetInputMode(FInputModeGameOnly());
        PC->bShowMouseCursor=false;
        Lens->GetCameraComponent()->bConstrainAspectRatio=false;
        FParse::Value(FCommandLine::Get(),TEXT("Trial="),Test);
        if(Test==90)Friends=false;
        SetLights(); LoadArt(); Start();
        if(Test){Menu=false;Fixture(Test);}
        else { Menu=true; OpenFront(); }
        UE_LOG(LogTemp,Display,TEXT("ASTRA READY | trial %d | %d assemblies"),Test,Batches.Num());
    }
    bool RenderedWorld=false;
    void Frame(float dt){
        dt=FMath::Min(dt,.10f);
        Input(dt); SyncPointer(); Story(); Sound(dt,SpeechKey);
        if(SoundStage.Player)SoundStage.Player->SetVolumeMultiplier(Volume*.1f);
        if(Menu&&!Reading()){
            if(RenderedWorld){
                for(auto& kv:Batches)kv.Value.Flush();
                Pet->SetVisibility(false);
                RenderedWorld=false;
            }
            return;
        }
        RenderedWorld=true;
        if(!Menu)RecordRun();
        if(!Paused)Time+=dt;
        Eyes=LiveFirst()&&(!Menu||Reading())&&!Cinema()&&!G.soaring(Seat)?Seat:-1;
        PetDraw=false;
        Shore();
        // When the river thaws the arena's props and enemies are gone.
        // No chest, sleeping guardian or dial can linger in the closing shot.
        if(Reversal())Echoes();
        else if(!G.won&&!(G.descending()&&G.crossing.destination==Sim::Heal)){
            Actors();Court();Magic(Paused?0.f:dt);
        }
        Pet->SetVisibility(PetDraw);
        Pet->bPauseAnims=Paused;
        Camera(dt);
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
void AExpeditionMode::EndPlay(const EEndPlayReason::Type Why){if(Run)Run->PartyStop();delete Run;Run=nullptr;Super::EndPlay(Why);}
void AExpeditionHUD::DrawHUD(){
    Super::DrawHUD();
    auto* mode=GetWorld()->GetAuthGameMode<AExpeditionMode>();
    if(Canvas&&mode&&mode->Run)mode->Run->Draw(Canvas);
}

bool UAstralViewport::InputChar(FViewport* View,int32 Id,TCHAR Ch){
    auto* Mode=GetWorld()?GetWorld()->GetAuthGameMode<AExpeditionMode>():nullptr;
    if(Mode&&Mode->Run&&Mode->Run->TypeChar(Ch))return true;
    return Super::InputChar(View,Id,Ch);
}
