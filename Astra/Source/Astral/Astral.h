#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "Astral.generated.h"
struct FExpedition;
UCLASS()
class AExpeditionMode : public AGameModeBase {
    GENERATED_BODY()
public:
    AExpeditionMode();
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Why) override;
    virtual void Tick(float Seconds) override;
    FExpedition* Run=nullptr;
};
UCLASS()
class AExpeditionHUD : public AHUD {
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
