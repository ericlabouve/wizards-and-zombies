#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "Engine/GameViewportClient.h"
#include "Astral.generated.h"
class FViewport;
UCLASS()
class UAstralViewport : public UGameViewportClient {
    GENERATED_BODY()
public:
    virtual bool InputKey(const FInputKeyEventArgs& EventArgs) override;
    virtual bool InputAxis(const FInputKeyEventArgs& EventArgs) override;
    virtual void LostFocus(FViewport* Viewport) override;
    virtual bool InputChar(FViewport*,int32,TCHAR) override;
};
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
